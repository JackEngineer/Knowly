"""用留存的刘飞 2.0 原声和词时标离线重建开场旁白、30 fps 时间线与字幕。"""

import hashlib
import json
import math
import subprocess
import wave
from pathlib import Path


HERE = Path(__file__).resolve().parent
LESSON = HERE.parents[3] / 'lessons/08-knowledge-data-sources'
RATE = 48000
FPS = 30
SAMPLES_PER_FRAME = RATE // FPS

# 每个分界均选在服务端一个完整词的起点；短提示与随后揭晓的词各占一条字幕。
LINES = {
    '01': ['第一份 PDF，', '程序从里面读出了这句话。', '看后半句，', '“打开正文需要联网。”'],
    '02-question': ['换第二份。', '还是这一页，还是这句话。', '同一个程序，', '还能读出来吗？'],
    '02-answer': ['你看，', '一个字都没取出来。', '字明明就在那儿，', '差在哪儿？'],
    '03': ['差别藏在文件里面。', '第一份把这句话', '存成了文字，', '程序能直接取出来。',
           '第二份把', '整页存成了一张图，', '就像给说明书拍了张照片。',
           '我们还能看见那些字，', '刚才的程序却只会取文件里现成的文字。'],
}
ANCHORS = {
    '“打开正文需要联网。”': 'quote', '还能读出来吗？': 'question',
    '一个字都没取出来。': 'empty', '存成了文字，': 'textStored', '整页存成了一张图，': 'imageStored',
}


def letters(text):
    return ''.join(char.lower() for char in text if char.isalnum())


def decode(path):
    return subprocess.check_output(['ffmpeg', '-nostdin', '-loglevel', 'error', '-i', str(path),
                                    '-ac', '1', '-ar', str(RATE), '-f', 's16le', 'pipe:1'])


def clock(frame):
    ms = (frame * 1000 + FPS - 1) // FPS
    minutes, ms = divmod(ms, 60000)
    hours, minutes = divmod(minutes, 60)
    seconds, ms = divmod(ms, 1000)
    return f'{hours:02}:{minutes:02}:{seconds:02},{ms:03}'


def prepare():
    metadata = json.loads((HERE / 'voice/words.json').read_text())
    takes = metadata['takes']
    assert [take['name'] for take in takes] == list(LINES)
    script = (LESSON / '口播稿-重审版.txt').read_text().strip().split('\n\n')[:3]
    narrations = [''.join(LINES['01']), ''.join(LINES['02-question'] + LINES['02-answer']), ''.join(LINES['03'])]
    assert script == narrations, '字幕必须覆盖当前开场口播的全部原句'

    audio = bytearray()
    shots, cues, events = [], [], {}
    shot_start = 0
    for take in takes:
        name = take['name']
        source = HERE / 'voice' / (name + '.mp3')
        assert take['sha256'] == hashlib.sha256(source.read_bytes()).hexdigest()
        pcm = decode(source)
        start_frame = len(audio) // (2 * SAMPLES_PER_FRAME)
        frame_count = math.ceil(len(pcm) / (2 * SAMPLES_PER_FRAME))
        end_frame = start_frame + frame_count
        audio.extend(pcm)
        audio.extend(bytes(frame_count * 2 * SAMPLES_PER_FRAME - len(pcm)))

        # 保留这段的所有采样，包括问句的尾音，然后另留完整的 60 帧静音。
        if name == '02-question':
            events.update(pauseStart=end_frame, pauseEnd=end_frame + 2 * FPS)
            audio.extend(bytes(2 * RATE * 2))
            end_frame += 2 * FPS

        offsets = {}
        transcript = ''
        last_start = 0
        for word in take['words']:
            assert last_start <= word['start'] <= word['end']
            last_start = word['start']
            token = letters(word['text'])
            if token:
                offsets[len(transcript)] = start_frame + math.ceil(word['start'] * FPS)
                transcript += token
        lines = LINES[name]
        assert transcript == letters(''.join(lines)), f'{name} 原声词时标与口播不同'
        char = 0
        local = []
        for text in lines:
            first = offsets[char]
            char += len(letters(text))
            local.append({'from': first, 'text': text})
            if text in ANCHORS:
                events[ANCHORS[text]] = first
        for index, cue in enumerate(local):
            cue['to'] = local[index + 1]['from'] if index + 1 < len(local) else end_frame
            assert cue['from'] < cue['to'] <= end_frame
        cues.extend(local)
        if name != '02-question':
            shots.append({'id': int(name[:2]), 'from': shot_start, 'to': end_frame})
            shot_start = end_frame

    timing = {'fps': FPS, 'durationInFrames': shots[-1]['to'], 'shots': shots, 'cues': cues, 'events': events}
    interval = slice(events['pauseStart'] * 2 * SAMPLES_PER_FRAME, events['pauseEnd'] * 2 * SAMPLES_PER_FRAME)
    assert events['pauseEnd'] - events['pauseStart'] == 60 and not any(audio[interval])
    assert len(audio) == timing['durationInFrames'] * 2 * SAMPLES_PER_FRAME
    with wave.open(str(HERE / 'narration.wav'), 'wb') as out:
        out.setparams((1, 2, RATE, 0, 'NONE', 'not compressed'))
        out.writeframes(audio)
    (HERE / 'timing.json').write_text(json.dumps(timing, ensure_ascii=False, indent=2) + '\n')
    subtitles = [f"{i}\n{clock(cue['from'])} --> {clock(cue['to'])}\n{cue['text']}\n" for i, cue in enumerate(cues, 1)]
    (HERE / 'subtitles.srt').write_text('\n'.join(subtitles))
    print(json.dumps({'frames': timing['durationInFrames'], 'shots': shots, 'events': events, 'cues': len(cues)}))


if __name__ == '__main__':
    prepare()
