"""渲染第 04–12 镜，接入主公通过的 v3 开场，验证后交付完整审片。"""

import hashlib
import json
import subprocess
import wave
from pathlib import Path
from tempfile import TemporaryDirectory

import av


HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
DIST = ROOT / 'dist'
LESSON = ROOT / 'lessons/08-knowledge-data-sources'
OPENING = DIST / '样片/第08课/Knowly-第08课-开场01至03镜-拆开图片PDF-v3.mp4'
OPENING_SHA = '05581061202c44f94f100bfdda415f8ee8b5dfda84a36a5f16f8f5d05d121cd5'
OUTPUT = DIST / 'Knowly-第08课-知识数据来源-完整审片-v1.mp4'
FPS, RATE = 30, 48000
FFMPEG = ['ffmpeg', '-nostdin', '-v', 'error']


def run(*args):
    subprocess.run(args, check=True)


def probe(path, *args):
    result = subprocess.check_output(['ffprobe', '-v', 'error', *args, '-of', 'json', path])
    return json.loads(result)


def sound(path, frames):
    with wave.open(str(path), 'rb') as wav:
        if (wav.getframerate(), wav.getnchannels(), wav.getsampwidth(), wav.getnframes()) != (
                RATE, 1, 2, frames * RATE // FPS):
            raise ValueError(f'{path.name} 的声道、采样率或长度与时标不符')
        return wav.readframes(wav.getnframes())


def join_sound(stage, first, total):
    prefix = sound(HERE.parent / 'revised-opening/narration.wav', first)
    tail = sound(HERE / 'tail.wav', total - first)
    source = stage / 'encoded.m4a'
    subprocess.run([*FFMPEG, '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', 'pipe:0',
                    '-c:a', 'aac', '-aac_pns', '0', '-b:a', '144k', '-movie_timescale',
                    str(RATE), source], check=True, input=prefix + tail)
    # AAC 包与视频切点不齐，要求第 04 镜开头有足够的静音覆盖最后一包。
    with av.open(str(OPENING)) as approved, av.open(str(source)) as fresh, av.open(
            str(stage / 'sound.m4a'), 'w', options={'movie_timescale': str(RATE)}) as output:
        old, new = approved.streams.audio[0], fresh.streams.audio[0]
        if (old.time_base, old.codec_context.extradata) != (new.time_base, new.codec_context.extradata):
            raise ValueError('整片及样片音频配置不同')
        track = output.add_stream_from_template(new)
        packets = {p.pts: bytes(p) for p in approved.demux(old) if p.pts is not None}
        spill = (max(packets) + 1024) - first * RATE // FPS
        if spill > 0 and any(tail[:spill * 2]):
            raise ValueError('第 04 镜在开场最后一个 AAC 包结束前已有声音')
        for pkt in fresh.demux(new):
            if pkt.pts is None:
                continue
            payload = packets.pop(pkt.pts, None)
            if payload is not None:
                copy = av.Packet(payload)
                copy.pts, copy.dts, copy.time_base, copy.duration = pkt.pts, pkt.dts, pkt.time_base, pkt.duration
                pkt = copy
            pkt.stream = track
            output.mux(pkt)
        if packets:
            raise ValueError('有样片音频包未接入整片')


def video_profile(path):
    fields = 'codec_name,width,height,pix_fmt,avg_frame_rate,time_base,extradata_hash,nb_frames'
    stream = probe(path, '-select_streams', 'v:0', '-show_entries', 'stream=' + fields,
                   '-show_data_hash', 'sha256')['streams'][0]
    count = int(stream.pop('nb_frames'))
    return count, stream


def verify(output, first, total):
    count, profile = video_profile(OPENING)
    if count != first or video_profile(output) != (total, profile):
        raise ValueError('全片帧数或编码配置错误')
    for selector in ('v:0', 'a:0'):
        def packets(path):
            return [(p['pts'], p['dts'], p['data_hash']) for p in probe(path, '-select_streams', selector,
                    '-show_packets', '-show_data_hash', 'sha256', '-show_entries',
                    'packet=pts,dts,data_hash')['packets']]
        expected = packets(OPENING)
        if packets(output)[:len(expected)] != expected:
            raise ValueError('通过版的时标或压缩包有变化：' + selector)
    def waveform(path):
        return subprocess.check_output([*FFMPEG, '-i', path, '-map', '0:a:0', '-af',
            f'atrim=end_sample={first * RATE // FPS}', '-c:a', 'pcm_s32le', '-f', 'hash', '-hash', 'sha256', '-'])
    if waveform(OPENING) != waveform(output):
        raise ValueError('整片开场的解码波形与通过版不同')
    media = probe(output, '-show_streams', '-show_chapters')
    audio = next(s for s in media['streams'] if s['codec_type'] == 'audio')
    if int(audio['duration_ts']) != total * RATE // FPS or len(media['chapters']) != 12:
        raise ValueError('完整旁白时长或章节数错误')


def render():
    if hashlib.sha256(OPENING.read_bytes()).hexdigest() != OPENING_SHA:
        raise ValueError('开场文件与已通过 v3 的 SHA-256 不同')
    timing = json.loads((HERE / 'timing.json').read_text())
    head = json.loads((HERE.parent / 'revised-opening/timing.json').read_text())
    boards = json.loads((LESSON / '分镜/重审版/镜头数据.json').read_text())
    shots = head['shots'] + timing['shots']
    first, total = timing['shots'][0]['from'], shots[-1]['to']
    if (timing['fps'] != FPS or [s['id'] for s in shots] != list(range(1, 13))
            or shots[0]['from'] != 0 or any(a['to'] != b['from'] for a, b in zip(shots, shots[1:]))):
        raise ValueError('12 镜时间线未连续覆盖全片')
    with TemporaryDirectory(prefix='.sources-review-', dir=DIST) as folder:
        stage = Path(folder)
        join_sound(stage, first, total)
        run('node', HERE / 'render-tail.mjs', stage)
        run(*FFMPEG, '-i', OPENING, '-map', '0:v:0', '-c', 'copy', stage / 'opening.mp4')
        if video_profile(stage / 'tail.mp4') != (total - first, video_profile(OPENING)[1]):
            raise ValueError('续片规格与通过版不同')
        playlist = stage / 'pictures.ffconcat'
        playlist.write_text(f"ffconcat version 1.0\nfile opening.mp4\nduration {first / FPS:.9f}\nfile tail.mp4\n")
        chapters = [';FFMETADATA1']
        for shot, page in zip(shots, boards):
            chapters.extend(['[CHAPTER]', f'TIMEBASE=1/{FPS}', f'START={shot["from"]}', f'END={shot["to"]}',
                             f'title={shot["id"]:02} · {page["title"]}'])
        metadata = stage / 'chapters.txt'
        metadata.write_text('\n'.join(chapters) + '\n')
        assembled = stage / 'review.mp4'
        run(*FFMPEG, '-f', 'concat', '-safe', '0', '-auto_convert', '0', '-i', playlist,
            '-i', stage / 'sound.m4a', '-f', 'ffmetadata', '-i', metadata,
            '-map', '0:v:0', '-map', '1:a:0', '-map_metadata', '2', '-map_chapters', '2',
            '-c', 'copy', '-video_track_timescale', '90000', '-movie_timescale', str(RATE),
            '-movflags', '+faststart', assembled)
        verify(assembled, first, total)
        assembled.replace(OUTPUT)
    print(OUTPUT)


if __name__ == '__main__':
    render()
