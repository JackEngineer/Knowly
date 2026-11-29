"""用方舟原声和词级时标重建第 09–10 镜的配音、时间线与 SRT。"""

import array
import hashlib
import json
import math
import re
import subprocess
import unicodedata
from pathlib import Path

HERE = Path(__file__).resolve().parent
ASSETS = HERE / "assets"
SOURCE = ASSETS / "source"
SCRIPT = HERE.parents[2] / "lessons/06-tokens-and-context-window/口播稿.txt"
FPS = 24
RATE = 48_000
SAMPLES_PER_FRAME = RATE // FPS
BYTES_PER_FRAME = 2 * SAMPLES_PER_FRAME

# 竖屏每次显示一个语意单位。片段首尾拉齐视频帧，再留出读屏时间。
CAPTIONS = {
    "09a": [
        "先把资料放在一边，", "看看已经要发哪些文字。",
        "应用有一条答题要求：", "“只根据资料回答。", "资料不足就说无法确认。”",
        "再带上你上一轮说的：", "“我用的是新版笔记应用。”",
        "最后放进你这次问的：", "“没网时能打开笔记正文吗？”",
    ],
    "09b": [
        "把三行拼起来，", "连同行首的“规则”“上一轮”“问题”和换行，",
        "一共三十七个 Token。", "还记得输入最多用七十五个吗？",
        "七十五减三十七，", "接下来加资料，", "整份输入最多还能增加", "三十八个 Token。",
    ],
    "10": [
        "现在把三段原文都加进去，", "再数整份输入，是八十二个。",
        "光看输入，", "八十二个装得进一百个的窗口。", "可给回答还能留多少？",
        "一百减八十二，", "只剩十八个，", "比原先想留的二十五个", "少了七个。",
    ],
}

# 横线右侧第一个读音触发画面。在数字揭晓前，只允许显示已读出的字幕前缀。
CUES = {
    "09a": {
        "rule": "|只根据资料回答", "history": "|我用的是新版笔记应用",
        "question": "|没网时能打开笔记正文吗",
    },
    "09b": {
        "joinLines": "|把三行拼起来", "base37": "一共|三十七个",
        "budget75": "输入最多用|七十五个", "calc38": "|七十五减三十七",
        "addDocs": "|接下来加资料", "result38": "还能增加|三十八个",
    },
    "10": {
        "all82": "再数整份输入是|八十二个", "window100": "八十二个装得进|一百个",
        "ask18": "|可给回答还能留多少", "calc18": "|一百减八十二",
        "result18": "只剩|十八个", "reserve25": "比原先想留的|二十五个",
        "short7": "少了|七个",
    },
}
GATED = {"base37", "budget75", "result38", "all82", "window100", "result18", "reserve25", "short7"}
TAIL_FRAMES = {"09a": 7, "09b": 26, "10": 32}
THINK_FRAMES = 26


def normalized(text):
    return "".join(c for c in unicodedata.normalize("NFKC", text).lower() if c.isalnum())


def first_frame(seconds):
    return max(0, math.ceil(seconds * FPS - 1e-7))


def read_marks(path, expected):
    subtitles = json.loads(path.read_text())
    if isinstance(subtitles, dict):
        subtitles = subtitles["subtitles"]
    if normalized("".join(s["text"] for s in subtitles)) != expected:
        raise ValueError(f"{path.name} 服务字幕与已审原稿不同")
    chars, starts = [], []
    for sub in subtitles:
        for word in sub["words"]:
            token = normalized(word["word"])
            begin, end = word["startTime"], word["endTime"]
            if not (0 <= begin <= end):
                raise ValueError(f"{path.name} 词级时标越界")
            for n, char in enumerate(token):
                chars.append(char)
                starts.append(begin + (end - begin) * n / len(token))
    if "".join(chars) != expected:
        raise ValueError(f"{path.name} 缺少与原稿对应的逐词时标")
    return starts


def locate_cues(take, text):
    result = {}
    for key, target in CUES[take].items():
        prefix, suffix = target.split("|")
        phrase = normalized(prefix + suffix)
        if text.count(phrase) != 1:
            raise ValueError(f"不能唯一定位 {key}：{phrase}")
        result[key] = text.index(phrase) + len(normalized(prefix))
    return result


def quiet_cut(pcm, anchor):
    """在下一句前的呼吸间隙，寻找最靠近目标且连续 20 ms 安静的位置。"""
    samples = array.array("h", pcm)
    step = RATE // 100
    center = int(anchor * RATE)
    choices = []
    for pos in range(max(step, center - int(0.65 * RATE)), min(len(samples) - step, center), step):
        if max(map(abs, samples[pos-step:pos+step])) < 220:
            choices.append(pos)
    if not choices:
        raise ValueError("提问后的两句间未找到安静切点，请重新核对原音")
    return min(choices, key=lambda pos: abs(pos - (center - 0.15 * RATE)))


def write_take(take, script, offset, corrections):
    if "".join(CAPTIONS[take]) != script:
        raise ValueError(f"{take} 分句与已审口播不符")
    script_chars = normalized(script)
    marks = read_marks(SOURCE / f"{take}.json", script_chars)
    positions = locate_cues(take, script_chars)
    mp3 = SOURCE / f"{take}.mp3"
    digest = hashlib.sha256(mp3.read_bytes()).hexdigest()
    pcm = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(mp3),
                                   "-ar", str(RATE), "-ac", "1", "-f", "s16le", "-"])
    correction = corrections.get(take)
    if correction:
        if correction["sha256"] != digest:
            raise ValueError(f"{take} 配音有变，需重新校准答案起音")
        for key, seconds in correction["cueStarts"].items():
            marks[positions[key]] = seconds

    gap_start = None
    if take == "10":
        cut = quiet_cut(pcm, marks[positions["calc18"]])
        gap_start = cut / RATE
        pcm = pcm[:2*cut] + bytes(THINK_FRAMES * BYTES_PER_FRAME) + pcm[2*cut:]

    def aligned(index):
        seconds = marks[index]
        if gap_start is not None and seconds >= gap_start:
            seconds += THINK_FRAMES / FPS
        return offset + first_frame(seconds)

    cues = {key: aligned(pos) for key, pos in positions.items()}
    numeric = {pos for key, pos in positions.items() if key in GATED}
    captions = []
    cursor = 0
    for part in CAPTIONS[take]:
        normalized_part = normalized(part)
        events = []
        for pos in sorted(numeric):
            local = pos - cursor
            if 0 < local < len(normalized_part):
                # 保留原文引号和标点，逐字揭晓时仍能与原完整短句拼合。
                char_index = next(i for i in range(len(part)) if len(normalized(part[:i+1])) > local)
                events.append((pos, part[:char_index]))
        first = cursor
        for pos, prefix in events:
            captions.append({"start": aligned(first), "text": prefix})
            first = pos
        captions.append({"start": aligned(first), "text": part})
        cursor += len(normalized_part)

    frames = math.ceil(len(pcm) / BYTES_PER_FRAME) + TAIL_FRAMES[take]
    pcm += bytes(frames * BYTES_PER_FRAME - len(pcm))
    stop = offset + frames
    for cap, end in zip(captions, [c["start"] for c in captions[1:]] + [stop]):
        cap["end"] = end
        if cap["start"] >= end:
            raise ValueError(f"字幕帧区间无效：{cap}")
    info = {"source": mp3.name, "sha256": digest, "from": offset, "end": stop}
    if gap_start is not None:
        info.update(questionGapAtSourceSeconds=gap_start, questionExtraFrames=THINK_FRAMES)
    return pcm, cues, captions, info


def srt_time(frame):
    ms = round(frame * 1000 / FPS)
    hours, ms = divmod(ms, 3600000)
    minutes, ms = divmod(ms, 60000)
    seconds, ms = divmod(ms, 1000)
    return f"{hours:02}:{minutes:02}:{seconds:02},{ms:03}"


def main():
    paragraphs = SCRIPT.read_text().strip().split("\n\n")[8:11]
    correction_path = HERE / "cue-calibration.json"
    corrections = json.loads(correction_path.read_text())["takes"]
    cues, captions, tracks = {}, [], []
    audio = bytearray()
    for take, paragraph in zip(CAPTIONS, paragraphs, strict=True):
        pcm, local_cues, subs, info = write_take(take, paragraph, len(audio) // BYTES_PER_FRAME, corrections)
        audio.extend(pcm)
        cues.update(local_cues)
        captions.extend(subs)
        tracks.append(info)
    result = {"fps": FPS, "durationInFrames": len(audio) // BYTES_PER_FRAME, "shot10Start": tracks[-1]["from"],
              "cues": cues, "captions": captions, "takes": tracks}
    subprocess.run(["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-f", "s16le",
                    "-ar", str(RATE), "-ac", "1", "-i", "-", "-c:a", "aac", "-b:a", "144k",
                    "-movie_timescale", str(RATE),
                    str(ASSETS/"sample.m4a")], input=audio, check=True)
    (ASSETS/"sample.json").write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")
    (ASSETS/"sample.srt").write_text("\n".join(
        f"{i}\n{srt_time(c['start'])} --> {srt_time(c['end'])}\n{c['text']}\n"
        for i, c in enumerate(captions, 1)))
    print(f"{result['durationInFrames']} 帧，38 的揭晓帧为 {cues['result38']}，18 为 {cues['result18']}")


if __name__ == "__main__":
    main()
