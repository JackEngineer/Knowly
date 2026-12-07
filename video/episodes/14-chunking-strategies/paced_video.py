"""按最终 EDL 拼接第十四课画面；音轨由调用方按同一 EDL 另行处理。

第 01–02 镜直接沿用通过的 1181 帧开头，第 04–11 镜连续复制 v1。
``keep=False`` 的镜头必须提供已经按最终时长渲染的替代视频，不在这里
二次变速，以免烧录字幕与旁白事件使用不同的时钟。替代片的帧零点对应
该镜的新首帧；字典键为整数镜号。所有输入均只读，输出先验证再原子替换。
"""

from dataclasses import dataclass
from fractions import Fraction
from hashlib import sha256
from pathlib import Path
import json
import os
import subprocess
import tempfile

import av


FPS = 30
TIME_BASE = Fraction(1, 90000)
TICKS = 90000 // FPS
LOCKED_SHOTS = frozenset((1, 2, *range(4, 12)))
READING_SHOTS = frozenset((15, 17, 18, 21))


def _require(condition, message):
    if not condition:
        raise ValueError(message)


@dataclass(frozen=True)
class _Packet:
    pts: int
    dts: int
    duration: int
    keyframe: bool
    payload: bytes

    def moved(self, offset):
        return _Packet(self.pts + offset, self.dts + offset, self.duration,
                       self.keyframe, self.payload)


def _signature(packets):
    """同时绑定包序、画包内容及 PTS/DTS；不把容器元数据混入证据。"""
    digest = sha256()
    for packet in packets:
        digest.update(f'{packet.pts},{packet.dts},{packet.duration},{int(packet.keyframe)}:'.encode())
        digest.update(sha256(packet.payload).digest())
    return digest.hexdigest()


def _read_media(path):
    with av.open(str(path)) as container:
        _require(len(container.streams.video) == 1, f'{path}: 需要单一视频流')
        stream = container.streams.video[0]
        context = stream.codec_context
        _require(context.name == 'h264' and (context.width, context.height) == (1080, 1920),
                 f'{path}: 需要 1080×1920 H.264')
        _require(stream.time_base == TIME_BASE and stream.average_rate == FPS,
                 f'{path}: 需要 30fps、1/90000 时基')
        packets = []
        for packet in container.demux(stream):
            if packet.pts is None:
                continue
            _require(packet.dts is not None and packet.duration == TICKS,
                     f'{path}: 视频包缺少 DTS 或不是整帧时长')
            packets.append(_Packet(packet.pts, packet.dts, packet.duration,
                                   packet.is_keyframe, bytes(packet)))
        return packets, bytes(context.extradata)


def _check_packets(packets, frames, label):
    _require(len(packets) == frames, f'{label}: 画包数量与 {frames} 帧不符')
    _require(packets and packets[0].keyframe and packets[0].pts == 0,
             f'{label}: 必须从零时标的关键帧开始')
    _require(sorted(packet.pts for packet in packets) == list(range(0, frames * TICKS, TICKS)),
             f'{label}: PTS 缺帧、重复或越界')
    # 各段必须使用与 v1 相同的两帧解码前移，才能在切口直接接续 DTS。
    _require([packet.dts for packet in packets] == list(range(-2 * TICKS, (frames - 2) * TICKS, TICKS)),
             f'{label}: DTS 与原片的 B 帧重排时钟不同')


def _slice(packets, start, end):
    offset = start * TICKS
    return [packet.moved(-offset) for packet in packets if offset <= packet.pts < end * TICKS]


def _check_edl(clips, replacements, starts):
    _require(len(clips) == 23, 'EDL 必须包含顺序排列的全部 23 镜')
    cursor = 0
    for index, clip in enumerate(clips):
        shot = index + 1
        _require(all(type(clip.get(key)) is int for key in ('id', 'start', 'end', 'frames', 'at'))
                 and type(clip.get('keep')) is bool, f'第 {shot} 镜 EDL 字段类型无效')
        _require(clip['id'] == shot and clip['start'] == starts[index]
                 and clip['start'] < clip['end'] <= starts[index + 1]
                 and clip['frames'] > 0 and clip['at'] == cursor,
                 f'第 {shot} 镜的 v1 区间或新时轴不连续')
        if clip['keep']:
            _require(clip['frames'] == clip['end'] - clip['start'],
                     f'第 {shot} 镜标为 keep，但时长发生变化')
        else:
            _require(shot in replacements, f'第 {shot} 镜加速后必须提供最终时长的 replacements')
        if shot in LOCKED_SHOTS | READING_SHOTS:
            _require(clip['keep'] and clip['end'] == starts[index + 1],
                     f'第 {shot} 镜必须保留完整 1x 时长')
        cursor += clip['frames']
    _require(not (set(replacements) & LOCKED_SHOTS), '第 01–02、04–11 镜不得替换画面')
    _require(all(type(shot) is int and 1 <= shot <= 23 for shot in replacements),
             'replacements 的键必须是 1 至 23 的整数镜号')
    return cursor


def build_video(source, hook, clips, workdir, destination, *, replacements=None) -> dict:
    """导出无声 MP4，并返回可写入总验收报告的画包与解码验证结果。

    ``replacements={镜号: Path}`` 中每段已按该镜最终 ``frames`` 渲染；
    允许修复原速镜的画面，但开头和第 04–11 镜只接已通过的原包。
    可在同一工作目录重复调用，旧素材不会被改写。
    """
    source, hook, workdir, destination = map(Path, (source, hook, workdir, destination))
    replacements = {shot: Path(path) for shot, path in (replacements or {}).items()}
    clips = [dict(clip) for clip in clips]
    timing = json.loads(Path(__file__).with_name('full-timing.json').read_text())
    starts = [s['from'] for s in timing['shots']] + [timing['frames']]
    frames = _check_edl(clips, replacements, starts)
    inputs = [source, hook, *replacements.values()]
    _require(all(path.is_file() for path in inputs), '原片、开头或替代片不存在')
    _require(destination.resolve() not in {path.resolve() for path in inputs},
             '输出路径不得覆盖任何输入素材')
    workdir.mkdir(parents=True, exist_ok=True)
    destination.parent.mkdir(parents=True, exist_ok=True)
    original, configuration = _read_media(source)
    approved_hook, hook_configuration = _read_media(hook)
    _check_packets(original, timing['frames'], '完整审片 v1')
    _check_packets(approved_hook, starts[2], '已通过的误删 25 天开头')
    _require(hook_configuration == configuration, '开头 H.264 SPS/PPS 与 v1 不同')
    parts = []
    shot_index = 0
    while shot_index < len(clips):
        clip = clips[shot_index]
        shot, at = clip['id'], clip['at']
        if shot == 1:
            packets, count, ids = approved_hook, starts[2], [1, 2]
            origin, origin_start, mode = hook, 0, 'approved-hook-copy'
            shot_index += 2
        elif shot == 4:
            packets = _slice(original, starts[3], starts[11])
            count, ids = starts[11] - starts[3], list(range(4, 12))
            origin, origin_start, mode = source, starts[3], 'approved-sample-copy'
            shot_index += 8
        elif shot in replacements:
            origin = replacements[shot]
            packets, extra = _read_media(origin)
            _require(extra == configuration, f'第 {shot} 镜替代片 H.264 SPS/PPS 与 v1 不同')
            count, ids, origin_start, mode = clip['frames'], [shot], 0, 'replacement-copy'
            shot_index += 1
        else:
            origin, origin_start = source, clip['start']
            packets = _slice(original, clip['start'], clip['end'])
            count, ids, mode = clip['frames'], [shot], 'original-copy'
            shot_index += 1
        _check_packets(packets, count, f'第 {ids} 镜')
        parts.append({'shots': ids, 'at': at, 'frames': count, 'source': str(origin.resolve()),
                      'sourceStart': origin_start, 'mode': mode, 'packets': packets})

    expected = [packet.moved(part['at'] * TICKS) for part in parts for packet in part['packets']]
    _check_packets(expected, frames, '最终拼接时轴')
    # 临时成片与目标位于同一目录，验证后才原子替换，失败不破坏既有导出。
    descriptor, temporary = tempfile.mkstemp(prefix='.knowly14-paced-', suffix='.mp4',
                                             dir=destination.parent)
    os.close(descriptor)
    temporary = Path(temporary)
    try:
        with av.open(str(source)) as reference, av.open(str(temporary), 'w', options={
            'movflags': '+faststart', 'movie_timescale': '48000',
            'video_track_timescale': '90000',
        }) as output:
            # PyAV 14 默认会为模板打开编码器并改写 SPS，必须显式透传。
            # 透传流不设置 codec time_base，容器时基由选项固定为 90000。
            stream = output.add_stream_from_template(reference.streams.video[0], opaque=True)
            for item in expected:
                packet = av.Packet(item.payload)
                packet.pts, packet.dts, packet.duration = item.pts, item.dts, item.duration
                packet.time_base, packet.stream = TIME_BASE, stream
                packet.is_keyframe = item.keyframe
                output.mux(packet)
        actual, output_configuration = _read_media(temporary)
        _check_packets(actual, frames, '最终 MP4')
        _require(output_configuration == configuration, '最终 MP4 改变了 H.264 SPS/PPS')
        _require(actual == expected, '最终 MP4 有画包、PTS、DTS 或 duration 变化')
        # 一次完整解码同时覆盖所有切口，避免只查容器帧数而漏掉解码依赖。
        subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-xerror', '-threads', '2',
                        '-i', str(temporary), '-map', '0:v:0', '-f', 'null', '-'], check=True)
        os.replace(temporary, destination)
    finally:
        temporary.unlink(missing_ok=True)

    evidence = []
    cursor = 0
    for part in parts:
        count = part['frames']
        shifted_back = [packet.moved(-part['at'] * TICKS) for packet in actual[cursor:cursor + count]]
        _require(shifted_back == part['packets'], f"第 {part['shots']} 镜相对时钟变化")
        evidence.append({key: value for key, value in part.items() if key != 'packets'} | {
            'packets': count, 'relativePacketSha256': _signature(shifted_back),
            'packetBytesEqual': True, 'relativePtsDtsEqual': True,
            'timestampOffsetTicks': (part['at'] - part['sourceStart']) * TICKS,
        })
        cursor += count
    return {'file': str(destination.resolve()), 'fps': FPS, 'frames': frames,
            'timeBase': '1/90000', 'durationTicks': frames * TICKS,
            'silent': True, 'spsPpsEqual': True, 'continuousPtsDts': True,
            'allPacketsEqual': True, 'fullDecode': True,
            'extradataSha256': sha256(configuration).hexdigest(),
            'videoPacketSha256': _signature(actual), 'parts': evidence}
