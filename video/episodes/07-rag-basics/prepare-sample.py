"""从第七课 11–14 镜的刘飞原声、词级时标和已审分镜重建样片音轨与字幕。"""

import array
import hashlib
import json
import math
from pathlib import Path
import re
import subprocess
import unicodedata

HERE = Path(__file__).resolve().parent
ASSETS = HERE / "assets"
SOURCE = ASSETS / "source"
BOARD = HERE.parents[2] / "lessons/07-rag-basics/分镜/分镜表.md"
FPS = 24
RATE = 48000
BYTES_PER_FRAME = 2 * RATE // FPS
RECALL_PADDING = 15

# 每行是一条字幕；竖线右侧从相应关键词起音起才可读。
SUBTITLES = {
    11: [
        "接下来做两次对照。",
        "模型、问题和答题要求都一样。",
        "我们先改搜索，",
        "只取第一段。",
        "你还记得谁排第一吗？",
        "是|旧版说明 |A。",
        "按刚才的规则，",
        "程序筛掉了这段旧版说明。",
    ],
    12: [
        "模型仍然收到了上一轮的",
        "“我用的是新版笔记应用”，",
        "也收到了这次的问题",
        "“没网时能打开笔记正文吗？”",
        "这回没有附上任何一段说明书原文。",
        "模型回了一句",
        "“根据本轮资料，|无法确认。”",
        "那新版说明是在哪一步漏掉的？",
        "搜索只取了第一段，",
        "排第二的 |B 就没进候选。",
    ],
    13: [
        "再试一次。",
        "搜索恢复取前两段，",
        "A 和 B 都找到了。",
        "可这回，",
        "应用准备材料时",
        "错把第一段 |A |发给了模型。",
    ],
    14: [
        "模型怎么回的？",
        "“没网时可以查看已下载的笔记。”",
        "句末还标了 |A。",
        "回看原文，",
        "A 讲的确实是离线查看已下载的笔记，",
        "可那是|旧版说明。",
        "用户问的是|新版能不能打开正文。",
        "按这次的答题要求，",
        "模型应该说|无法确认，",
        "可它还是拿旧版资料答了。",
    ],
}
# 每个短语只在本镜出现一次，竖线定位动画落点。
CUES = {
    11: {
        "compare": "|接下来做两次对照",
        "topOne": "|只取第一段",
        "askFirst": "|你还记得谁",
        "firstA": "是|旧版说明",
        "letterA11": "是旧版说明|A",
        "filterA": "程序|筛掉",
    },
    12: {
        "history": "|我用的是新版",
        "question": "|没网时能打开",
        "noDocs": "这回|没有附上",
        "replyLead": "|根据本轮资料",
        "cannot": "|无法确认",
        "findMiss": "|那新版说明",
        "cutoff": "|搜索只取了第一段",
        "missB": "排第二的|B",
    },
    13: {
        "restoreTwo": "搜索|恢复取前两段",
        "foundAB": "|A和B都找到了",
        "sendWrongA": "|错把第一段",
        "sentA": "错把第一段|A",
        "deliver": "A|发给了模型",
    },
    14: {
        "askReply": "|模型怎么回的",
        "replyA": "|没网时可以",
        "citeA": "句末还标了|A",
        "sourceA": "|回看原文",
        "oldVersion": "可那是|旧版说明",
        "newVersion": "用户问的是|新版",
        "expectedCannot": "模型应该说|无法确认",
        "actualOld": "|可它还是",
    },
}


def normalized(s):
    return "".join(c for c in unicodedata.normalize("NFKC", s).upper() if c.isalnum())


def word_marks(subtitles, plain):
    chars, marks = [], []
    for sentence in subtitles:
        for word in sentence["words"]:
            token = normalized(word["word"])
            start, end = word["startTime"], word["endTime"]
            if not (0 <= start <= end):
                raise ValueError(word)
            for i, char in enumerate(token):
                chars.append(char)
                marks.append(start + (end - start) * i / len(token))
    if "".join(chars) != plain:
        raise ValueError("方舟词级时标与口播不符")
    return marks


def cut_after_question(pcm, start, end):
    """选择问句与揭晓之间安静的位置，加上原声的停顿，留一秒供观众回想。"""
    samples = array.array("h", pcm)
    half = RATE // 100
    quiet = [
        pos
        for pos in range(round(start * RATE) + half, round(end * RATE) - half, half)
        if max(map(abs, samples[pos - half : pos + half])) < 160
    ]
    if not quiet:
        raise ValueError("提问与揭晓之间缺少可安全延长的静音")
    cut = quiet[len(quiet) // 2]
    return (
        pcm[: 2 * cut] + bytes(RECALL_PADDING * BYTES_PER_FRAME) + pcm[2 * cut :],
        cut / RATE,
    )


def srt_time(frame):
    milliseconds = round(frame * 1000 / FPS)
    minutes, milliseconds = divmod(milliseconds, 60000)
    hours, minutes = divmod(minutes, 60)
    seconds, milliseconds = divmod(milliseconds, 1000)
    return f"{hours:02}:{minutes:02}:{seconds:02},{milliseconds:03}"


def main():
    board = dict(
        re.findall(
            r"^\| \[(11|12|13|14) [^\n]+?\) \| (.+?) \|", BOARD.read_text(), re.M
        )
    )
    manifest = json.loads((SOURCE / "manifest.json").read_text())
    calibration = json.loads((HERE / "cue-calibration.json").read_text())
    shots, captions, cues, audio = [], [], {}, bytearray()
    for shot, lines in SUBTITLES.items():
        key = str(shot)
        text = "".join(lines).replace("|", "")
        take = manifest[key]
        if text != board[key] or text != take["text"]:
            raise ValueError(f"镜 {shot} 字幕未完整覆盖已审口播")
        raw = SOURCE / take["audio"]
        sha = hashlib.sha256(raw.read_bytes()).hexdigest()
        if sha != calibration[key]["sha256"]:
            raise ValueError(f"镜 {shot} 原声变化，请重新校准起音")
        data = json.loads((SOURCE / take["subtitles"]).read_text())
        plain = normalized(text)
        marks = word_marks(data, plain)
        positions = {}
        for name, cue in CUES[shot].items():
            left, right = cue.split("|")
            phrase = normalized(left + right)
            if plain.count(phrase) != 1:
                raise ValueError(f"镜 {shot} 无法唯一定位 {name}")
            positions[name] = plain.index(phrase) + len(normalized(left))
        for name, sec in calibration[key]["cueStarts"].items():
            marks[positions[name]] = sec
        pcm = subprocess.check_output(
            [
                "ffmpeg",
                "-v",
                "error",
                "-i",
                str(raw),
                "-ac",
                "1",
                "-ar",
                str(RATE),
                "-f",
                "s16le",
                "-",
            ]
        )
        cut = None
        if shot == 11:
            q_idx = next(i for i, s in enumerate(data) if "谁排第一吗" in s["text"])
            pcm, cut = cut_after_question(
                pcm,
                data[q_idx]["words"][-1]["endTime"],
                data[q_idx + 1]["words"][0]["startTime"],
            )
        start = len(audio) // BYTES_PER_FRAME
        duration = math.ceil(len(pcm) / BYTES_PER_FRAME) + (18 if shot == 14 else 7)
        audio.extend(pcm)
        audio.extend(bytes(duration * BYTES_PER_FRAME - len(pcm)))

        def frame_at(index):
            frame = math.ceil(marks[index] * FPS - 1e-7)
            return (
                start
                + frame
                + (RECALL_PADDING if cut is not None and marks[index] >= cut else 0)
            )

        cues.update({name: frame_at(index) for name, index in positions.items()})
        shot_info = {
            "shot": shot,
            "from": start,
            "durationInFrames": duration,
            "sourceSha256": sha,
        }
        if cut is not None:
            shot_info.update(pauseAtSourceSeconds=cut, pauseAddedFrames=RECALL_PADDING)
        shots.append(shot_info)
        local, pos = [], 0
        for line in lines:
            prefix = ""
            for part in line.split("|"):
                prefix += part
                local.append({"startFrame": frame_at(pos), "text": prefix.rstrip()})
                pos += len(normalized(part))
        for cap, end in zip(
            local, [c["startFrame"] for c in local[1:]] + [start + duration]
        ):
            if cap["startFrame"] >= end:
                raise ValueError(cap)
            cap["endFrame"] = end
        captions.extend(local)
    timing = {
        "fps": FPS,
        "durationInFrames": len(audio) // BYTES_PER_FRAME,
        "shots": shots,
        "captions": captions,
        "cues": cues,
    }
    subprocess.run(
        [
            "ffmpeg",
            "-nostdin",
            "-loglevel",
            "error",
            "-y",
            "-f",
            "s16le",
            "-ar",
            str(RATE),
            "-ac",
            "1",
            "-i",
            "-",
            "-c:a",
            "aac",
            "-b:a",
            "144k",
            "-movie_timescale",
            str(RATE),
            str(ASSETS / "sample.m4a"),
        ],
        input=audio,
        check=True,
    )
    (ASSETS / "sample.json").write_text(
        json.dumps(timing, indent=2, ensure_ascii=False) + "\n"
    )
    (ASSETS / "sample.srt").write_text(
        "\n".join(
            f"{i}\n{srt_time(c['startFrame'])} --> {srt_time(c['endFrame'])}\n{c['text']}\n"
            for i, c in enumerate(captions, 1)
        )
    )
    print(f"{timing['durationInFrames']} 帧，{len(captions)} 条字幕")


if __name__ == "__main__":
    main()
