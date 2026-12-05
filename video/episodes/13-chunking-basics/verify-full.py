"""核验第 13 课成片内两段获审样片的视频包、声音、字幕、停顿和章节。"""
import argparse
from array import array
from fractions import Fraction as F
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys

DEFAULT = 'video/episodes/13-chunking-basics/full-timing.json'
APPROVED = {'restoration': (1008, 1128, '这位用户照做能找回笔记吗？'),
            'practice': (631, 781, '哪一句决定了答案？')}


def run(*args):
    return subprocess.check_output([str(x) for x in args])


def probe(path, *args):
    return json.loads(run('ffprobe', '-v', 'error', *args, '-of', 'json', path))


def require(value, message):
    if not value:
        raise ValueError(message)


def packets(path, selector='v:0'):
    data = probe(path, '-select_streams', selector, '-show_packets', '-show_entries',
                 'packet=data_hash,pts,dts,duration', '-show_data_hash', 'sha256')
    return data['packets']


def pcm(path, format='s16le'):
    return run('ffmpeg', '-nostdin', '-v', 'error', '-xerror', '-i', path, '-map', '0:a:0',
               '-c:a', 'pcm_' + format, '-f', format, '-')


def digest(data):
    return hashlib.sha256(data).hexdigest()


def msframe(ms, fps):
    f = round(F(ms * fps, 1000))
    require(round(F(f * 1000, fps)) == ms, f'字幕时间 {ms}ms 未落在 {fps}fps 帧格')
    return f


def srt(path, fps):
    def frame(stamp):
        m = re.fullmatch(r'(\d{2,}):(\d\d):(\d\d),(\d{3})', stamp)
        require(m, f'{path} 时间格式错误 {stamp}')
        h, m, s, ms = map(int, m.groups())
        return msframe((((h * 60 + m) * 60 + s) * 1000 + ms), fps)
    cues = []
    for i, block in enumerate(re.split(r'\n\s*\n', path.read_text(encoding='utf-8-sig').strip()), 1):
        num, time, text = block.split('\n', 2)
        require(int(num) == i, f'{path} 序号跳变 {i}')
        a, b = map(frame, time.split(' --> '))
        require(a < b and (not cues or a >= cues[-1][1]), f'{path} 第 {i} 条重叠或为空')
        cues.append((a, b, text))
    return cues


def streams(meta):
    by_kind = [[s for s in meta['streams'] if s['codec_type'] == k] for k in ('video','audio')]
    require(all(len(group) == 1 for group in by_kind), '应各有一条视频和音频流')
    return [group[0] for group in by_kind]


def check_media(v, a, frames, fps, codec=None):
    for s in (v, a):
        tb = F(s['time_base'])
        require(s['start_pts'] == 0 and s['duration_ts'] * tb == F(frames, fps),
                f"{s['codec_type']} 起点或轨时长不符")
    require(int(v['nb_frames']) == frames and F(v['avg_frame_rate']) == fps, '视频帧率或帧数不符')
    require(v['codec_name'] == 'h264' and (v['width'], v['height']) == (1080, 1920)
            and v['pix_fmt'] in ('yuv420p', 'yuvj420p') and v['color_range'] == 'pc', '视频编码或画幅不符')
    require(int(a['sample_rate']) == 48000 and a['channels'] == 1, '音轨应为 48 kHz 单声道')
    if codec:
        require(a['codec_name'] == codec, '全片音频编码不符')


def verify(args, result):
    t = json.loads((args.root / args.timing).read_text())
    fps, total = t['fps'], t['frames']
    require(fps == 30, '须为 30 fps')
    sections = t['samples']
    require(len(sections) == 2 and {s['kind'] for s in sections} == set(APPROVED), '需分别包含两段样片')
    x, y = sorted(sections, key=lambda s: s['from'])
    require(0 <= x['from'] < x['from'] + x['frames'] == y['from'] < y['from'] + y['frames'] <= total,
            '两段通过样片必须在全片中连续接入')
    meta = probe(args.mp4, '-show_streams', '-show_chapters', '-show_data_hash', 'sha256')
    v, a = streams(meta)
    check_media(v, a, total, fps, args.audio_codec)
    master = (args.root / args.timing).parent / t['audio']
    require(digest(master.read_bytes()) == t['audioSha256'], '整课音轨与时轴摘要不一致')
    sound = packets(args.mp4, 'a:0')
    require(a['time_base'] == '1/48000' and sound == packets(master, 'a:0'), '封装后 AAC 包有变化')
    chapters = meta.get('chapters', [])
    shots = t['shots']
    require(len(chapters) == len(shots) == 12, '需有 12 个逐镜章节')
    source = args.root / 'lessons/13-chunking-basics/口播稿.txt'
    narration = re.split(r'\n\s*\n', source.read_text().strip())
    require(len(narration) == len(shots), '分镜与口播段数不符')
    expected = []
    cursor = 0
    for i, (chapter, shot) in enumerate(zip(chapters, shots), 1):
        length = shot['length']
        require(shot['id'] == i and shot['from'] == cursor and length > 0, '镜号或镜头时轴不连续')
        tb = F(chapter['time_base'])
        for key, pos in [('start', cursor), ('end', cursor + length)]:
            require(abs(chapter[key] * tb - F(pos, fps)) <= min(tb, F(1, 1000)), f'第 {i} 章 {key} 越界')
        title = chapter.get('tags', {}).get('title', '')
        require(title.strip(), f'第 {i} 章无标题')
        if shot.get('title'):
            require(title == shot['title'], f'第 {i} 章标题与时轴不符：{title}')
        require(''.join(cue['text'] for cue in shot['cues']) == narration[i - 1], f'第 {i} 镜口播有变化')
        for cue in shot['cues']:
            require(0 <= cue['from'] < cue['to'] <= length, f'第 {i} 镜字幕越界')
            expected.append((cursor+cue['from'],cursor+cue['to'],cue['text']))
        cursor += length
    require(cursor == total, '镜头总长不符')
    subtitles = srt(args.srt, fps)
    require(subtitles == expected, '完整 SRT 与逐镜时轴不一致')
    all_packets = packets(args.mp4)
    timebase = F(v['time_base'])
    require(sorted(F(p['pts'])*timebase*fps for p in all_packets)==list(range(total)), '全片显示时间戳有空档或重复')
    full = pcm(args.mp4)
    full32 = pcm(args.mp4, 's32le')
    per_frame = 48000//fps
    require(len(full) >= total*per_frame*2, '全片解码 PCM 比轨时长短')
    result.update(frames=total, fps=fps, audioCodec=a['codec_name'], masterAudioPacketsCompared=len(sound),
                  chapters=len(chapters), subtitles=len(subtitles),
                  fullDecodedPaddingSamples=len(full)//2-total*per_frame, samples={})
    approved_path = (args.root / args.timing).parent / 'sample-verification.json'
    approved = json.loads(approved_path.read_text())['samples']
    failures = []
    for section in sections:
        k, start, n = section['kind'], section['from'], section['frames']
        movie, subs = (args.root/section[key] for key in ('movie','srt'))
        require(digest(movie.read_bytes()) == approved[k]['movieSha256'] and digest(subs.read_bytes()) == approved[k]['srtSha256'],f'{k} 参照样片或字幕与审阅存档不同')
        sv, sa = streams(probe(movie, '-show_streams', '-show_data_hash', 'sha256'))
        check_media(sv, sa, n, fps)
        require(sv['extradata_hash'] == v['extradata_hash'], f'{k} H.264 的解码参数有变化')
        pk = packets(movie)
        require(len(pk) == n,f'{k} 源包数有误')
        tb = F(sv['time_base'])
        for i,(p,q) in enumerate(zip(pk, all_packets[start:start+n])):
            require(p['data_hash'] == q['data_hash'] and p['duration']*tb == q['duration']*timebase and
                    all(q[field]*timebase - p[field]*tb == F(start,fps) for field in ('pts','dts')),
                    f'{k} 第 {i} 个包的内容、时长或 PTS/DTS 不符')
        reference = pcm(movie)
        count = n*per_frame*2
        require(len(reference) >= count, f'{k} 基准 PCM 不足')
        original = reference[:count]
        actual = full[start*per_frame*2:(start+n)*per_frame*2]
        same = actual == original
        notes = dict(fromFrame=start, frames=n, packetsCompared=len(pk), ptsDtsOffsetFrames=start, pcmSamplesCompared=n*per_frame, baselinePcmSha256=digest(original),
                     actualPcmSha256=digest(actual), pcmIdentical=same, independentDecodedPaddingSamples=(len(reference)-count)//2)
        result['samples'][k] = notes
        if not same:
            first = next(i//2 for i,(u,w) in enumerate(zip(actual,original)) if u!=w)
            notes['firstDifferentPcmSample']=first
            failures.append(f'{k} 区段内第 {first} 个 48kHz 采样不同')
        ref32 = pcm(movie, 's32le')[:count * 2]
        actual32 = full32[start * per_frame * 4:(start + n) * per_frame * 4]
        require(len(ref32) == len(actual32) == count * 2, f'{k} 的 32 位 PCM 长度不符')
        if ref32 == actual32:
            notes['pcmS32Comparison'] = {'differentSamples': 0}
        else:
            ref_values, actual_values = array('i', ref32), array('i', actual32)
            if sys.byteorder != 'little':
                ref_values.byteswap()
                actual_values.byteswap()
            number = peak = 0
            first = last = None
            for i, (u, w) in enumerate(zip(ref_values, actual_values)):
                if u != w:
                    if first is None:
                        first = i
                    last = i
                    number += 1
                    peak = max(peak, abs(u - w))
            notes['pcmS32Comparison'] = {
                'differentSamples': number, 'firstSample': first,
                'lastSample': last, 'maximumAbsDifference': peak,
            }
        local = srt(subs, fps)
        segment = [(u-start,w-start,z) for u,w,z in subtitles if u < start+n and w > start]
        require(local == segment, f'{k} 与原样片 SRT 的帧或文字有差异')
        lo,hi,question = APPROVED[k]
        require(0<=lo<hi<=n and [lo,hi] == approved[k]['holdFrames'], f'{k} 作答区间有误')
        require(any(u <= lo and w>=hi and text==question for u,w,text in local), f'{k} 停顿时的题目字幕有误')
        samples = array('h')
        samples.frombytes(actual[lo*per_frame*2:hi*per_frame*2])
        if sys.byteorder!='little':
            samples.byteswap()
        peak = max(map(abs,samples))
        notes.update(subtitles=len(local), holdFrames=[start+lo,start+hi], holdFrameCount=hi-lo, holdPeakS16=peak)
        require(peak<=33, f'{k} 作答期间有非微弱声音')
    require(not failures,'；'.join(failures))


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('mp4', type=Path)
    ap.add_argument('srt', type=Path)
    ap.add_argument('--root', type=Path, default=Path.cwd())
    ap.add_argument('--timing', type=Path, default=Path(DEFAULT))
    ap.add_argument('--audio-codec', default='aac')
    ap.add_argument('--report', type=Path)
    args=ap.parse_args()
    result={'passed':False}
    try:
        verify(args,result)
        result['passed']=True
    except (ValueError, OSError, KeyError, IndexError, subprocess.CalledProcessError) as exc:
        result['error']=str(exc)
    serialized=json.dumps(result,ensure_ascii=False,indent=2)
    if args.report:
        args.report.write_text(serialized+'\n')
    print(serialized)
    return 0 if result['passed'] else 1


if __name__=='__main__':
    sys.exit(main())
