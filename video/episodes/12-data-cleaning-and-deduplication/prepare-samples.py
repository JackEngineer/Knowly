"""从已审口播和原声制作样片音轨。只有 --record 会调用既有 Agent Plan 合成缺少的音段。"""
import argparse
from array import array
import hashlib
import json
import math
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
LESSON = HERE.parents[2] / 'lessons' / HERE.name
sys.path.insert(0, str(HERE.parents[1] / 'lesson'))
from prepare_voice import SAMPLE_RATE, SPEAKER, MODEL, letters, subtitle_cues, word_starts, write_json

sys.path.insert(0, str(HERE.parent / '11-ocr-text-recognition'))
from voice import synthesize

FPS = 30
FRAME_BYTES = 2 * SAMPLE_RATE // FPS
GROUPS = {'merge': (5, 6, 7), 'practice': (12, 13)}
PARTS = {5: ('05-question', '05-answer'), 6: ('06',), 7: ('07',), 12: ('12',), 13: ('13',)}
PAUSES = {'05-question': 90, '12': 150}
# 词组、词组内需要定位的词。两次“不能”的语境各不相同。
ANCHORS = {
    5: {'sources': ('两张原页留着', '两张原页留着')},
    6: {'threshold': ('达到八十五分', '八十五分')},
    7: {'compare': ('轮到旧版', '轮到旧版'), 'second': ('接近九十四分', '接近九十四分'),
        'merge': ('于是二十四小时也被并进', '于是二十四小时也被并进')},
    13: {'basic': ('可基础版写的是“不能”', '不能'), 'pro': ('专业版写的是“可以”', '可以')},
}


def read_inputs(parts=PARTS):
    story = json.loads((HERE / 'story.json').read_text())
    script = (LESSON / '口播稿.txt').read_text().strip()
    starts = [script.index(s['start']) for s in story] + [len(script)]
    if starts[0] != 0 or any(a >= b for a, b in zip(starts, starts[1:])):
        raise ValueError('已审口播与镜头顺序不符')
    chunks, designs = {}, {}
    for s, a, b in zip(story, starts, starts[1:]):
        scene = s['id']
        if scene not in parts:
            continue
        text = script[a:b].strip()
        if scene == 5:
            cut = text.index('所以整理正文时')
            pieces = [text[:cut], text[cut:]]
        else:
            pieces = [text]
        chunks.update(zip(parts[scene], pieces, strict=True))
        designs[scene] = s
    return chunks, designs


def record_missing(chunks, parts=PARTS):
    directory = HERE / 'voice'
    directory.mkdir(exist_ok=True)
    for scene, names in parts.items():
        for name in names:
            audio = directory / (name + '.mp3')
            meta = audio.with_suffix('.json')
            if audio.exists() or meta.exists():
                check_source(audio, name, scene, chunks[name])
                print(f'{name} 沿用已保存的录音', flush=True)
                continue
            with tempfile.TemporaryDirectory(dir=directory) as temp:
                local, info = synthesize(scene, chunks[name], Path(temp).resolve())
                if not info['words']:
                    raise ValueError(f'{name} 缺词级时标')
                info['part'] = name
                pending_meta = Path(temp) / 'source.json'
                write_json(pending_meta, info)
                shutil.move(local, audio)
                pending_meta.replace(meta)
            print(f'{name} 已保存刘飞 2.0 音频及时标', flush=True)


def check_source(audio, name, scene, narration):
    info = json.loads(audio.with_suffix('.json').read_text())
    expected = (scene, name, MODEL, SPEAKER, narration, hashlib.sha256(audio.read_bytes()).hexdigest())
    if tuple(info[key] for key in ('scene', 'part', 'model', 'speaker', 'narration', 'sha256')) != expected:
        raise ValueError(f'{name} 的录音、原稿或音色与归档元数据不符')
    return info


def frame(value):
    return math.ceil(value * FPS - 1e-8)


def prepare_shot(scene, chunks, design):
    parts = PARTS[scene]
    text = ''.join(chunks[part] for part in parts)
    anchors = {name: (s['at'], s['at']) for name, s in zip(('first', 'second', 'third'), design['states'])}
    anchors.update(ANCHORS.get(scene, {}))
    positions = {name: len(letters(text[:text.index(context) + context.index(word)]))
                 for name, (context, word) in anchors.items()}
    if any(text.count(context) != 1 for context, word in anchors.values()):
        raise ValueError(f'第 {scene} 镜含歧义锚点')
    pcm, starts, sources, consumed = bytearray(), {}, [], 0
    pause = None
    for name in parts:
        audio = HERE / 'voice' / (name + '.mp3')
        info = check_source(audio, name, scene, chunks[name])
        raw = subprocess.check_output(['ffmpeg', '-nostdin', '-v', 'error', '-xerror', '-i', str(audio),
                                      '-ac', '1', '-ar', str(SAMPLE_RATE), '-f', 's16le', '-'])
        at = len(pcm) // FRAME_BYTES
        timestamps = word_starts(info, chunks[name], len(raw) / (2 * SAMPLE_RATE))
        starts.update({consumed + n: at / FPS + t for n, t in timestamps.items()})
        consumed += len(letters(chunks[name]))
        pcm.extend(raw)
        pcm.extend(bytes(-len(pcm) % FRAME_BYTES))
        sources.append({'part': name, 'from': at, 'sha256': info['sha256']})
        if name in PAUSES:
            end = len(pcm) // FRAME_BYTES
            samples = array('h', raw)
            # 记录高于约 -60 dBFS 的最后一个采样，问句尾音全部保留后再插入整数帧静音。
            last_voice = next(i for i in range(len(samples) - 1, -1, -1) if abs(samples[i]) > 33)
            pause = {'from': end, 'to': end + PAUSES[name],
                     'lastWord': info['words'][-1]['word'], 'wordEndSeconds': at / FPS + info['words'][-1]['endTime'],
                     'lastActiveSeconds': at / FPS + last_voice / SAMPLE_RATE}
            pcm.extend(bytes(PAUSES[name] * FRAME_BYTES))
    # 末镜把答案多留 1 秒供读屏，保留已审原句。
    if scene in (7, 13):
        pcm.extend(bytes(FPS * FRAME_BYTES))
    length = len(pcm) // FRAME_BYTES
    events = {name: frame(starts[pos]) for name, pos in positions.items()}
    breaks = {positions[name] for name in ({6: ('threshold',), 7: ('second', 'third'), 13: ('basic', 'pro')}.get(scene, ()))}
    cues = subtitle_cues(text, starts, length, FPS, breaks)
    shot = {'id': scene, 'length': length, 'events': events, 'cues': cues, 'sources': sources}
    if pause:
        if any(pcm[pause['from'] * FRAME_BYTES:pause['to'] * FRAME_BYTES]):
            raise ValueError(f'第 {scene} 镜作答期间存在非零 PCM')
        shot['pause'] = pause
    return shot, pcm


def prepare(chunks, designs):
    timing = {'fps': FPS, 'samples': {}}
    with tempfile.TemporaryDirectory(dir=HERE) as tempdir:
        temp = Path(tempdir)
        for name, scenes in GROUPS.items():
            track, shots = bytearray(), []
            for scene in scenes:
                shot, audio = prepare_shot(scene, chunks, designs[scene])
                shot['from'] = len(track) // FRAME_BYTES
                shots.append(shot)
                track.extend(audio)
            audio_file = name + '.m4a'
            subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-f', 's16le', '-ar', str(SAMPLE_RATE),
                            '-ac', '1', '-i', 'pipe:0', '-c:a', 'aac', '-aac_pns', '0', '-b:a', '128k',
                            '-movflags', '+faststart', '-movie_timescale', str(SAMPLE_RATE), str(temp / audio_file)],
                           input=track, check=True)
            timing['samples'][name] = {'audio': audio_file, 'frames': len(track) // FRAME_BYTES, 'shots': shots,
                                       'pcmSha256': hashlib.sha256(track).hexdigest(),
                                       'audioSha256': hashlib.sha256((temp / audio_file).read_bytes()).hexdigest()}
        write_json(temp / 'sample-timing.json', timing)
        for output in temp.iterdir():
            output.replace(HERE / output.name)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--record', action='store_true', help='只对缺少的原稿音段发起语音合成，并保存原始时标')
    args = parser.parse_args()
    chunks, designs = read_inputs()
    if args.record:
        record_missing(chunks)
    prepare(chunks, designs)
