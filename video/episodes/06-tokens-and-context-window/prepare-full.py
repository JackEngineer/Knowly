"""从原始刘飞录音、分镜表和通过的 v2 样片重建整课音轨与逐帧字幕。"""

import argparse
import hashlib
import json
import math
import re
import subprocess
import tempfile
import unicodedata
from pathlib import Path

import av

HERE = Path(__file__).resolve().parent
ASSETS = HERE / 'assets'
ROOT = HERE.parents[2]
COURSE = ROOT / 'lessons' / HERE.name
SOURCE = ASSETS / 'full-voice/source'
SAMPLE = ROOT / 'dist/Knowly-第06课-Token与上下文窗口-第09至10镜带声样片-v2.mp4'
FPS = 24
RATE = 48_000
PER_FRAME = RATE // FPS
BYTES_PER_FRAME = 2 * PER_FRAME
AAC_SAMPLES = 1024

# 每个锚点由原稿中的唯一短语定位。有竖线时取它右边那个字的起音。
ANCHORS = {
    1: {'lesson': '第六课', 'title': 'Token与上下文窗口'},
    2: {
        'question': '没网时能打开笔记正文吗',
        'history': '在这之前',
        'version': '我用的是|新版',
        'refocus': '该看哪份说明',
    },
    3: {
        'old': '旧版说明',
        'newer': '新版说明',
        'tag': '给笔记加标签',
        'choose': '挑出其中几段',
        'send': '跟问题一起发给模型',
        'room': '够不够地方写回答',
    },
    4: {
        'tokenizer': '分词器按规则',
        'chunks': '切成小块',
        'token': '每一块叫一个|Token',
        'ids': '有自己的编号',
        'sequence': '这样一串编号',
    },
    5: {
        'rules': '我用两种分词规则',
        'first': '一种规则把|知识',
        'last': '合成一块|库',
        'two': '合起来是|两个',
        'other': '换一种规则',
        'four': '占了|四个',
        'singles': '这次|知',
        'center': '中间的|识',
        'bytes': '占|三个字节',
        'split': '分进了|两个Token',
        'conclusion': '所以光看',
    },
    6: {
        'period': '添一个句号',
        'three': '变成了|三个',
        'full': '等会儿算一整段话',
        'newline': '标点和|换行',
    },
    7: {
        'window': '上下文窗口',
        'model': 'GPT-4o',
        'size': '十二万八千个',
        'share': '这个容量要由',
        'question': '你问的问题',
        'history': '聊天记录',
        'docs': '参考资料',
        'answer': '模型写回答',
        'some': '有些模型',
        'reasoning': '内部推理',
    },
    8: {
        'total': '只有|一百个',
        'reserve': '留|二十五个',
        'subtract': '一百减二十五',
        'max': '最多用|七十五个',
    },
    11: {
        'docs': '三段原文都留着',
        'remove': '只把上一轮',
        'from82': '八十二个',
        'to71': '七十一个',
        'budget': '七十五个',
    },
    12: {
        'question': '没网时',
        'old': '旧版',
        'newer': '新版',
        'unknown': '哪个版本',
        'absent': '找不到',
        'split': '分版本说明',
        'ask': '先问你',
        'history': '聊天页面',
        'bring': '带进这一轮',
    },
    13: {
        'returnVersion': '我用的是新版',
        'showDocs': '听听',
        'old': '旧版说明',
        'newer': '新版说明',
        'tags': '标签说明',
    },
    14: {'choose': '挑哪一段', 'evidence': '哪几个字'},
    15: {
        'choose': '我会挑|新版说明',
        'version': '用户说的是新版',
        'question': '能不能打开正文',
        'quote': '打开正文需要联网',
        'network': '需要联网',
        'answer': '没网时只能看到标题',
        'reconnect': '得联网',
        'assemble': '保留答题要求',
        'count': '五十四个',
        'source': '答案出自哪句话',
    },
    16: {
        'switch': '换掉哪个条件',
        'version': '是|版本',
        'model': '设备型号',
        'date': '日期',
        'proof': '支持答案的原文',
        'message': '消息格式',
        'tool': '工具说明',
        'max': '最大输出',
        'limit': '单次回答',
    },
    17: {
        'total': '一百个',
        'reserve': '三十个',
        'version': '我用的是新版',
        'first': '第一份',
        'count65': '六十五个',
        'second': '第二份',
        'count54': '五十四个',
        'fit': '哪几份放得下',
        'answer': '再看原文',
        'evidence': '你的依据',
    },
    18: {'search': '找资料', 'pick': '选原文', 'reply': '根据原文回答', 'rag': 'RAG'},
}
# 镜内口播的自然短句。空格、英文大小写和标点均从审定原稿保留。
LINES = {
    1: '大家好，我是吗喽小李。｜今天是《知识库实战学习》第六课｜《Token 与上下文窗口》。',
    2: '上一课，｜我们从笔记应用的帮助文档里找资料。｜今天接着问一句：｜“没网时能打开笔记正文吗？”｜在这之前，你还说过：｜“我用的是新版笔记应用。”｜假如应用省掉了前面这句话，｜模型还能判断该看哪份说明吗？',
    3: '假设搜索找回了三段资料。｜一段是旧版说明，｜一段是新版说明，｜还有一段教你给笔记加标签。｜三段原文都存在库里，｜应用可以挑出其中几段，｜跟问题一起发给模型。｜那三段全带上，｜够不够地方写回答？',
    4: '先看“知识库”这三个字。｜模型处理文字时，有一步叫分词。｜分词器按规则把文字切成小块，｜每一块叫一个 Token，｜在这套规则里有自己的编号。｜模型接收到的就是这样一串编号。',
    5: '你猜，“知识库”会占几个 Token？｜我用两种分词规则各数了一遍。｜一种规则把“知识”合成一块，｜“库”单独一块，｜合起来是两个。｜换一种规则，｜同样三个字占了四个。｜怎么会比字数还多？｜这次，“知”和“库”各占一个。｜中间的“识”用 UTF-8 编码时｜占三个字节。｜这套分词规则把这三个字节｜分进了两个 Token。｜所以光看有几个汉字，｜推不出准确的 Token 数。',
    6: '接下来都用把“知识库”｜数成两个的那套规则。｜就在“库”后面添一个句号，｜再数，变成了三个。｜等会儿算一整段话，｜我们会连标点和换行一起交给分词器。',
    7: '那模型一次能处理多少内容？｜要看它的上下文窗口有多大。｜比如 GPT-4o 的接口文档里，｜窗口大小是十二万八千个 Token。｜这个容量要由输入和生成的内容共用。｜你问的问题、｜应用带进来的聊天记录和参考资料，｜都算输入。｜模型写回答也要占空间。｜有些模型还会用 Token 做内部推理，｜这部分也算在生成用量里。',
    8: '为了看清每一步，｜我们在本地数一段纯文本，｜假设窗口只有一百个 Token。｜我们想给生成回答留二十五个。｜一百减二十五，｜这次发给模型的全部文字，｜合起来最多用七十五个。',
    11: '有个省空间的办法，看起来很划算。｜三段原文都留着，｜只把上一轮的话拿掉。｜我们试了一次，｜输入从八十二个降到七十一个，｜已经落在七十五个的输入预算里了。',
    12: '这时再读一遍准备发给模型的问题：｜“没网时能打开笔记正文吗？”｜旧版和新版的说明都在，｜用户用的是哪个版本呢？｜这份输入里找不到。｜根据这些材料，可以分版本说明，｜也可以先问你用的是哪一版。｜你在聊天页面里或许还能翻到那句话，｜要让模型用上这个条件，｜应用得把版本信息带进这一轮。',
    13: '我们把“我用的是新版笔记应用”｜放回来，改选资料。｜听听这三段原文。｜旧版说明写的是：｜“离线时可以查看已下载的笔记。”｜新版说明写的是：｜“离线时只能看到笔记标题，｜打开正文需要联网。”｜标签说明写的是：｜“给笔记添加标签，｜可以按主题整理。”',
    14: '如果只挑一段给这位用户，｜你会挑哪一段？｜再找一找，｜原文里哪几个字能直接回答他的问题？',
    15: '我会挑新版说明。｜用户说的是新版，｜问的是能不能打开正文。｜原文里有一句｜“打开正文需要联网”。｜所以给这位用户的回答可以很短：｜“没网时只能看到标题。｜要打开正文，得联网。”｜保留答题要求、版本和问题，｜资料只放新版这一段，｜整份输入是五十四个 Token。｜这样既留足了回答空间，｜也能指出答案出自哪句话。',
    16: '做自己的知识库时，｜可以问自己一句：｜“换掉哪个条件，答案也可能跟着变？”｜这道题里是版本，换一道题，｜也可能是设备型号或日期。｜把这个条件带进来，｜再选支持答案的原文。｜实际接入模型时，｜消息格式和用到的工具说明｜也可能占用输入空间。｜模型文档里还有一个数叫“最大输出”，｜说的是单次回答最多能生成多少个 Token。',
    17: '最后留一道题。｜窗口还是一百个，｜这次给回答留三十个。｜我们准备了两份输入，｜两份都带着用户说的那句｜“我用的是新版笔记应用”。｜第一份附上旧版说明和标签说明，｜合计六十五个 Token。｜第二份只附新版说明，｜合计五十四个。｜先算算，哪几份放得下？｜再看原文，你会用哪一份回答｜“没网时能打开笔记正文吗”？｜你的依据是哪句话？',
    18: '下一课，我们把找资料、选原文、｜根据原文回答这几步连起来，｜看看 RAG 是怎么工作的。',
}
GATED = {
    5: {'two', 'four', 'bytes', 'split'},
    6: {'three'},
    7: {'size'},
    8: {'total', 'reserve', 'max'},
    11: {'from82', 'to71', 'budget'},
    15: {'choose', 'network', 'count'},
    16: {'max'},
    17: {'total', 'reserve', 'count65', 'count54'},
    18: {'rag'},
}


def norm(text):
    return ''.join(c for c in unicodedata.normalize('NFKC', text).lower() if c.isalnum())


def frame_at(t):
    return math.ceil(t * FPS - 1e-7)


def script_and_titles():
    rows = re.findall(
        r'^\| \[(\d+) · (.+?)\]\(\d+\.jpg\) \| (.+?) \|', (COURSE / '分镜/分镜表.md').read_text(), re.M
    )
    if [int(row[0]) for row in rows] != list(range(1, 19)):
        raise ValueError('分镜表的镜号不连续')
    scripts = {int(i): text.replace('<br><br>', '') for i, _, text in rows}
    if ''.join(scripts.values()) != (COURSE / '口播稿.txt').read_text().strip().replace('\n\n', ''):
        raise ValueError('分镜表口播与第三稿不匹配')
    return scripts, {int(i): title for i, title, _ in rows}


def read_take(shot, script, corrections):
    source = SOURCE / f'{shot:02}.mp3'
    subs = json.loads(source.with_suffix('.json').read_text())
    if norm(''.join(sub['text'] for sub in subs)) != norm(script):
        raise ValueError(f'第{shot}镜服务字幕不匹配')
    chars, starts = [], []
    for sub in subs:
        for w in sub['words']:
            tokens = norm(w['word'])
            for i, ch in enumerate(tokens):
                chars.append(ch)
                starts.append(w['startTime'] + (w['endTime'] - w['startTime']) * i / len(tokens))
    text = ''.join(chars)
    if text != norm(script) or ''.join(LINES[shot].split('｜')) != script:
        raise ValueError(f'第{shot}镜词级时标或分句与原文不同')
    positions = {}
    for key, anchor in ANCHORS[shot].items():
        lead, _, word = anchor.rpartition('|')
        phrase = norm(lead + word)
        if text.count(phrase) != 1:
            raise ValueError(f'{shot} {key} 无法唯一定位 {anchor}')
        positions[key] = text.index(phrase) + len(norm(lead))
    settings = corrections.get(f'{shot:02}', {})
    if settings and hashlib.sha256(source.read_bytes()).hexdigest() != settings['sha256']:
        raise ValueError(f'第{shot}镜校正表需要与新录音重新核对')
    gain = ['-af', f"volume={settings['gainDb']}dB"] if 'gainDb' in settings else []
    pcm = bytearray(
        subprocess.check_output(
            [
                'ffmpeg',
                '-v',
                'error',
                '-i',
                str(source),
                *gain,
                '-ac',
                '1',
                '-ar',
                str(RATE),
                '-f',
                's16le',
                '-',
            ]
        )
    )
    for key, seconds in settings.get('onsets', {}).items():
        starts[positions[key]] = seconds
    cues = {}
    if shot == 5:
        # 在问句和“我用两种…”间的低能量区截接，使收音后的作答时间为48整帧。
        question_end = frame_at(settings['questionEnd'])
        resume = question_end + 2 * FPS
        inserted = round((resume / FPS - settings['onsets']['rules']) * RATE)
        cut = round(settings['quietCut'] * RATE)
        pcm[2 * cut : 2 * cut] = bytes(2 * inserted)
        starts = [t if i < positions['rules'] else t + inserted / RATE for i, t in enumerate(starts)]
        cues['questionEnd'] = question_end
    cues.update({k: frame_at(starts[p]) for k, p in positions.items()})
    return pcm, starts, positions, cues


def captions_for(shot, starts, positions, start_frame, end_frame):
    gated = {positions[key] for key in GATED.get(shot, ())}
    result = []
    cursor = 0
    for part in LINES[shot].split('｜'):
        visible = [i for i, char in enumerate(part) if norm(char)]
        end = cursor + len(visible)
        events = [cursor] + sorted(p for p in gated if cursor < p < end)
        for i, p in enumerate(events):
            prefix = part if i + 1 == len(events) else part[: visible[events[i + 1] - cursor]].rstrip()
            result.append({'startFrame': start_frame + frame_at(starts[p]), 'text': prefix})
        cursor = end
    for cap, end in zip(result, [c['startFrame'] for c in result[1:]] + [end_frame]):
        cap['endFrame'] = end
    return result


def copy_sample(start, scripts, titles):
    data = json.loads((ASSETS / 'sample.json').read_text())
    if data['fps'] != FPS:
        raise ValueError('样片帧率不符')
    shots = []
    for shot, a, b in [(9, 0, data['shot10Start']), (10, data['shot10Start'], data['durationInFrames'])]:
        rows = [c for c in data['captions'] if a <= c['start'] < b]
        complete = [
            c
            for i, c in enumerate(rows)
            if i + 1 == len(rows) or not rows[i + 1]['text'].startswith(c['text'])
        ]
        if ''.join(c['text'] for c in complete) != scripts[shot] or any(c['end'] > b for c in rows):
            raise ValueError(f'第{shot}镜样片字幕与稿件不同')
        shots.append(
            {
                'shot': shot,
                'title': titles[shot],
                'from': start + a,
                'durationInFrames': b - a,
                'cues': {k: v - a for k, v in data['cues'].items() if a <= v < b},
            }
        )
    result = [
        {'startFrame': start + c['start'], 'endFrame': start + c['end'], 'text': c['text']}
        for c in data['captions']
    ]
    return shots, result, data['durationInFrames']


def timestamp(frame):
    ms = round(frame * 1000 / FPS)
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f'{h:02}:{m:02}:{s:02},{ms:03}'


def encode_voice(pcm, sample_from, destination):
    """在整帧和 AAC 边界相交处，将已经审过的 AAC 包按原 PTS 平移进总轨。"""
    base_pts = sample_from * PER_FRAME
    if base_pts % AAC_SAMPLES:
        raise ValueError('样片起点不在 AAC 包边界')
    with tempfile.TemporaryDirectory() as folder:
        staged = Path(folder) / 'other.m4a'
        # 新录的单声道在左右声道得到相同增益，匹配原样片的双声道封装。
        subprocess.run(
            [
                'ffmpeg',
                '-v',
                'error',
                '-f',
                's16le',
                '-ar',
                str(RATE),
                '-ac',
                '1',
                '-i',
                'pipe:0',
                '-ac',
                '2',
                '-c:a',
                'aac',
                '-b:a',
                '192k',
                '-movie_timescale',
                str(RATE),
                str(staged),
            ],
            input=pcm,
            check=True,
        )
        with av.open(str(SAMPLE)) as sample, av.open(str(staged)) as fresh, av.open(
            str(destination), 'w', options={'movie_timescale': str(RATE)}
        ) as out:
            reference, source = sample.streams.audio[0], fresh.streams.audio[0]
            if (
                reference.time_base != source.time_base
                or reference.codec_context.layout != source.codec_context.layout
            ):
                raise ValueError('样片 AAC 声道数、时基与新录音不兼容')
            stream = out.add_stream_from_template(source)
            packets = {base_pts + p.pts: p for p in sample.demux(reference) if p.pts is not None}
            total = len(packets)
            for packet in fresh.demux(source):
                if packet.pts is None:
                    continue
                original = packets.pop(packet.pts, None)
                if original is not None:
                    # PTS<0 的两个启动包移到前一镜的静音尾部，保留 AAC 解码的预热状态。
                    # 只转移包的编码数据。整轨的首尾裁切与时间戳来自输出时间线。
                    replacement = av.Packet(bytes(original))
                    replacement.pts, replacement.dts = packet.pts, packet.dts
                    replacement.duration, replacement.time_base = packet.duration, packet.time_base
                    packet = replacement
                packet.stream = stream
                out.mux(packet)
            if packets:
                raise ValueError('部分通过版音频包未进入总轨')
    return total


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--assets', type=Path, default=ASSETS)
    parser.add_argument('--srt', type=Path, default=COURSE / '中文字幕.srt')
    args = parser.parse_args()
    args.assets.mkdir(parents=True, exist_ok=True)
    scripts, titles = script_and_titles()
    corrections = json.loads((HERE / 'full-cue-calibration.json').read_text())
    timing, tracks, lengths = {}, {}, {}
    for shot in ANCHORS:
        pcm, starts, positions, cues = read_take(shot, scripts[shot], corrections)
        tracks[shot] = pcm
        source_length = math.ceil(len(pcm) / BYTES_PER_FRAME)
        tail = {13: 12, 14: 4 * FPS, 17: 6 * FPS, 18: 24}.get(shot, 8)
        if shot in (14, 17):
            # 从收音后首帧开始作答。源音尾部的自然静音已包含在这段停顿中。
            last = frame_at(corrections[f'{shot:02}']['speechEnd'])
            cues['pause'] = last
            length = last + tail
        else:
            if shot == 13:
                cues['clear'] = source_length
            length = source_length + tail
        timing[shot] = starts, positions, cues
        lengths[shot] = length
    # 48 kHz / 24 fps = 2000 样本。每64个视频帧也是整 AAC 包数。
    # 将至多32帧的调整均摊到前八镜原有的读屏尾段，每镜最多微调4帧。
    first_length = sum(lengths[i] for i in range(1, 9))
    delta = 64 * round(first_length / 64) - first_length
    for i in range(abs(delta)):
        lengths[1 + i % 8] += 1 if delta > 0 else -1
    audio = bytearray()
    shots, segments, captions = [], [], []
    for shot in range(1, 19):
        offset = len(audio) // BYTES_PER_FRAME
        if shot == 9:
            sample_from = offset
            copied, subs, length = copy_sample(offset, scripts, titles)
            shots.extend(copied)
            captions.extend(subs)
            segments.append(
                {'id': '09-10', 'kind': 'sample', 'from': offset, 'durationInFrames': length}
            )
            audio.extend(bytes(length * BYTES_PER_FRAME))
            continue
        if shot == 10:
            continue
        starts, positions, cues = timing[shot]
        length = lengths[shot]
        if len(tracks[shot]) > length * BYTES_PER_FRAME:
            raise ValueError(f'第{shot}镜音轨超出画面')
        audio.extend(tracks[shot])
        audio.extend(bytes(length * BYTES_PER_FRAME - len(tracks[shot])))
        shots.append(
            {
                'shot': shot,
                'title': titles[shot],
                'from': offset,
                'durationInFrames': length,
                'cues': cues,
            }
        )
        segments.append({'id': f'{shot:02}', 'kind': 'shot', 'from': offset, 'durationInFrames': length})
        captions.extend(captions_for(shot, starts, positions, offset, offset + length))
    frames = len(audio) // BYTES_PER_FRAME
    result = {
        'fps': FPS,
        'durationInFrames': frames,
        'shots': shots,
        'segments': segments,
        'captions': captions,
    }
    srt = []
    last = 0
    for i, c in enumerate(captions, 1):
        a, b = c['startFrame'], c['endFrame']
        if not (last <= a < b <= frames):
            raise ValueError(f'字幕越界或重叠 {i} {c}')
        last = b
        srt.append(f"{i}\n{timestamp(a)} --> {timestamp(b)}\n{c['text']}\n")
    args.srt.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=args.assets) as folder:
        stage = Path(folder)
        count = encode_voice(audio, sample_from, stage / 'lesson-liufei.m4a')
        (stage / 'full-timing.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')
        (stage / '中文字幕.srt').write_text('\n'.join(srt))
        (stage / 'lesson-liufei.m4a').replace(args.assets / 'lesson-liufei.m4a')
        (stage / 'full-timing.json').replace(args.assets / 'full-timing.json')
        (stage / '中文字幕.srt').replace(args.srt)
    print(
        f'全课 {frames} 帧，{len(shots)} 镜，{len(srt)} 条字幕。v2 原音自第 {sample_from} 帧起，直接复制 {count} 个 AAC 包。'
    )


if __name__ == '__main__':
    main()
