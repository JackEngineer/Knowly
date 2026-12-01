"""用已审开场、系列问候原声及第 04–12 镜原始合成词时标重建尾段音轨和全片字幕。"""

import hashlib
import json
import math
import subprocess
import tempfile
import wave
from pathlib import Path


HERE = Path(__file__).resolve().parent
EPISODE = HERE.parent
SERIES = EPISODE.parent
COURSE = SERIES.parents[1] / 'lessons' / EPISODE.name
RATE = 48000
FPS = 30
FRAME_BYTES = 2 * RATE // FPS
GREETING = '大家好，我是吗喽小李。'
LINES = {
    4: '大家好，我是吗喽小李。|今天是《知识库实战学习》第八课，|《知识数据来源》。|你问知识库一个问题，|它能拿什么来回答？|能帮我们查到答案、|核对原话的资料，|就可以做知识来源。',
    5: '比如上节课那个虚构的笔记应用。|你用的是新版，|没网能打开正文吗？|《新版说明》第一页写着，|“离线时只能看到笔记标题，|打开正文需要联网。”|刚才两份文件，|都出自这一页。',
    6: '那份只存了图片的说明书，|也能当资料用吗？|能。|要用文字来检索，|可以先做光学字符识别，|也叫 OCR，|把图里的字转成文字，|再和原页对一遍。|刚才的实验没有做 OCR。|有些扫描件已经附带识别好的文字，|拿到手可以先试着直接提取。',
    7: '假如开发者在一次答疑里|也讲过离线功能，|那段录音也可以做来源。|把相关的几句话转成文字，|记下从几分几秒开始。|下次有人问“他真这么说过吗”，|你就能回去听原话。',
    8: '现在换你当客服。|又有人来问：|新版笔记应用没网时，|能打开正文吗？|为了下次好查，|你把说明书上那句话|整理成一张离线功能表。|看新版这一行：|标题能看，|正文不能打开。|如果你只把“不能”这一格|存进知识库，|别人搜到的就只剩这两个字。|要让没看过原表的人也读得懂，|还得带上哪两样信息？',
    9: '先往上看，|列名是“能否离线打开正文”。|再往左看，|这一行写的是“新版”。|把列名和版本补回去，|就能读成一句完整的话：|新版不能离线打开正文。|再记下这张表的名字，|以后就能按这一行、这一列，|回原表核对。',
    10: '开头那句“打开正文需要联网”呢？|它的出处是《新版说明》第一页。|上节课的旧版说明写的是|“离线时可以查看已下载的笔记”。|两句话都有出处。|用哪一句，|还得看提问的人用的是哪一版。',
    11: '那网页和视频怎么留出处？|网页可以留下相关的那段正文|和原网址。|视频里有些操作只在画面上演示，|光听声音会漏掉。|把那一步写下来，|再记下它出现的时间。|入库前还得确认，|这份资料能不能这样用，|哪些人有权看。',
    12: '下次整理资料，|挑一句你希望以后能搜到的话，|在程序提取出来的文字里找一遍。|找到了，|看看还能不能读出它说的是哪种情况，|再试试能不能翻回原处。|下一课，我们就拿 PDF 和 Word 文档动手，|把正文取出来。'
}


def read_json(path):
    return json.loads(path.read_text(encoding='utf-8'))


def checked_audio(path, digest):
    if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError(f'原始音频指纹不符：{path}')
    return subprocess.check_output(['ffmpeg', '-nostdin', '-v', 'error', '-i', str(path),
                                    '-ac', '1', '-ar', str(RATE), '-f', 's16le', 'pipe:1'])


def read_take(n, narration):
    prefix = b''
    words = []
    if n == 4:
        source = SERIES / '07-rag-basics/assets/full-voice/source'
        approved = read_json(source / 'manifest.json')['01']['approvedIntro']
        assert approved['text'] == GREETING and narration.startswith(GREETING)
        prefix = checked_audio(source / approved['audio'], approved['sha256'])
        words = [{'text': w['word'], 'start': w['startTime'], 'end': w['endTime']} for w in approved['words']]
        narration = narration.removeprefix(GREETING)

    stem = HERE / 'voice' / f'{n:02}'
    take = read_json(stem.with_suffix('.json'))
    assert take['request'] == narration and take['model'] == 'doubao-seed-tts-2.0'
    assert take['speaker'] == 'zh_male_liufei_uranus_bigtts'
    pcm = checked_audio(stem.with_suffix('.mp3'), take['sha256'])
    offset_seconds = len(prefix) / (2 * RATE)
    words.extend({'text': w['text'], 'start': offset_seconds + w['start'], 'end': offset_seconds + w['end']}
                 for w in take['words'])
    return prefix + pcm, words


def letters(value):
    return ''.join(char.lower() for char in value if char.isalnum())


def subtitle_clock(frame):
    millis = math.ceil(frame * 1000 / FPS)
    hours, millis = divmod(millis, 3600000)
    minutes, millis = divmod(millis, 60000)
    seconds, millis = divmod(millis, 1000)
    return f'{hours:02}:{minutes:02}:{seconds:02},{millis:03}'


def make_cues(texts, words, end):
    offsets = {}
    transcript = ''
    for word in words:
        token = letters(word['text'])
        if token:
            offsets[len(transcript)] = word['from']
            transcript += token
    assert letters(''.join(texts)) == transcript, '录音的词时标与重审口播不一致'
    offset = 0
    starts = []
    for line in texts:
        starts.append(offsets[offset])
        offset += len(letters(line))
    return [{'from': first, 'to': last, 'text': caption}
            for first, last, caption in zip(starts, starts[1:] + [end], texts, strict=True)]


def main():
    opening = EPISODE / 'revised-opening'
    approved = read_json(opening / 'timing.json')
    start = approved['durationInFrames']
    assert start == 997 and approved['fps'] == FPS
    narration = (COURSE / '口播稿-重审版.txt').read_text().strip().split('\n\n')
    assert len(narration) == 12
    pcm = bytearray()
    shots = []
    for n, groups in LINES.items():
        lines = groups.split('|')
        assert ''.join(lines) == narration[n - 1], f'第 {n} 镜字幕与完整口播不符'
        source, timing = read_take(n, narration[n - 1])
        first = start + len(pcm) // FRAME_BYTES
        lead = 6 if n == 4 else 0
        pcm.extend(bytes(lead * FRAME_BYTES))
        pcm.extend(source)
        pcm.extend(bytes(-len(pcm) % FRAME_BYTES))
        speech_end = start + len(pcm) // FRAME_BYTES
        if n == 8:
            pcm.extend(bytes(2 * FPS * FRAME_BYTES))
        last = start + len(pcm) // FRAME_BYTES
        words = [{'text': w['text'], 'from': first + lead + math.ceil(w['start'] * FPS),
                  'to': min(speech_end, first + lead + math.ceil(w['end'] * FPS))} for w in timing]
        assert all(first <= w['from'] <= w['to'] <= speech_end for w in words)
        cues = make_cues(lines, words, last)
        assert all(first <= c['from'] < c['to'] <= last for c in cues)
        shot = {'id': n, 'from': first, 'to': last, 'cues': cues, 'words': words}
        if n == 8:
            shot['pause'] = {'from': speech_end, 'to': last}
            assert last - speech_end == 60 and not any(pcm[-60 * FRAME_BYTES:])
        shots.append(shot)

    duration = shots[-1]['to']
    timing = {'fps': FPS, 'durationInFrames': duration, 'shots': shots}
    assert len(pcm) == (duration - start) * FRAME_BYTES and not any(pcm[:6 * FRAME_BYTES])
    first_srt = (opening / 'subtitles.srt').read_text()
    cues = [cue for shot in shots for cue in shot['cues']]
    blocks = [f"{i}\n{subtitle_clock(cue['from'])} --> {subtitle_clock(cue['to'])}\n{cue['text']}"
              for i, cue in enumerate(cues, 1 + len(approved['cues']))]
    srt = first_srt.rstrip() + '\n\n' + '\n\n'.join(blocks) + '\n'
    with tempfile.TemporaryDirectory(dir=HERE) as temp:
        work = Path(temp)
        with wave.open(str(work / 'tail.wav'), 'wb') as audio:
            audio.setparams((1, 2, RATE, 0, 'NONE', 'not compressed'))
            audio.writeframes(pcm)
        (work / 'timing.json').write_text(json.dumps(timing, ensure_ascii=False, indent=2) + '\n')
        (work / 'captions.srt').write_text(srt)
        (work / 'tail.wav').replace(HERE / 'tail.wav')
        (work / 'captions.srt').replace(COURSE / '中文字幕-完整审片.srt')
        (work / 'timing.json').replace(HERE / 'timing.json')
    print(f'{duration} 帧，{len(approved["cues"]) + len(cues)} 条字幕；第 08 镜问完停顿 60 帧。')


if __name__ == '__main__':
    main()
