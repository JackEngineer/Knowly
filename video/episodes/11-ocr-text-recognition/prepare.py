import hashlib
import json
import math
import subprocess
import wave

from voice import HERE, LESSON, MODEL, SPEAKER

FPS = 30
SAMPLE_RATE = 48000
FRAME_BYTES = SAMPLE_RATE // FPS * 2
SAMPLES = {"reversal": (4, 5, 6, 7), "practice": (11, 12)}
PAUSES = {6: 4, 11: 4}
LINGER_FRAMES = {7: 39}
LINES = {
    4: [
        "为了做实验，", "我们把这页说明做成一张图片，", "再放进 PDF，", "模拟只有图像的扫描件。",
        "这里的字和照片里的字一样，", "都是图片的一部分。", "直接取字只会读取 ",
        "PDF 里已经存好的文字。", "这一页只存了图片，", "所以结果是", "空的。",
    ],
    5: [
        "那怎么让程序读到这些字呢？", "我们先把 PDF 里的图片取出来，", "再交给 OCR。",
        "OCR 会找出图片上的文字，", "认出写了什么。", "结果出来了，", "两行正文都读到了。",
        "对照原图，", "有效期是四十八小时，", "过期后可以重新生成。",
    ],
    6: [
        "接下来，", "我们把同一页说明的图片缩小，", "再放回原来的大小。", "字的内容没变，",
        "边缘却变模糊了。", "现在，", "用刚才的程序和设置再识别一次。", "你猜，这回还能认出四十八吗？",
    ],
    7: [
        "结果出来了。", "标题认对了，", "最后一句“链接过期后，", "可重新生成”也认对了。",
        "再看有效期。", "原图上的数字是 48。", "前面的 4 认对了，",
        "后面的 8 却被认成了大写字母 ", "B。",
    ],
    11: [
        "换一页，你来试试。", "这份《会员续费说明》上写着：", "“关闭自动续费后，",
        "到期时不会自动扣费。”", "假设识别结果是：", "“关闭自动续费后，", "到期时会自动扣费。”",
        "这时用户来问：", "“我已经关了自动续费，", "到期还会扣费吗？”", "对照原图看看，",
        "哪个字决定了答案？",
    ],
    12: [
        "是“不会”的", "“不”。", "少了这个字，", "意思就反过来了。", "按原图回答，",
        "关闭自动续费后，", "到期时不会自动扣费。", "课程笔记里有这两页说明，",
        "你可以自己跑一遍，", "再对照图片。", "下一课，我们讲数据清洗与去重，",
        "看看读进来的资料里有哪些重复和杂项，", "怎么处理。",
    ],
}
EVENTS = {
    4: {"image": "我们把", "pdf": "再放进", "glyphs": "这里的字", "direct": "直接取字", "result": "空的。"},
    5: {"extract": "我们先把", "ocr": "再交给", "output": "结果出来了", "verify": "对照原图"},
    6: {"resize": "缩小", "swap": "边缘却变模糊了", "control": "用刚才的程序", "question": "你猜"},
    7: {
        "title": "标题认对了", "last": "最后一句", "focus": "再看有效期",
        "original": "原图上的数字", "four": "前面的 4", "reveal": "B。",
    },
    11: {"original": "这份《会员续费说明》", "hypothesis": "假设识别结果", "user": "这时用户来问", "question": "哪个字决定了答案"},
    12: {
        "intro": "是“不会”", "reveal": "不”。",
        "reason": "少了这个字", "answer": "按原图回答", "notes": "课程笔记", "next": "下一课",
    },
}
REVEALS = {4: ("result", "空的。"), 7: ("reveal", "B。"), 12: ("reveal", "“不”。")}
CALIBRATIONS = {
    4: ("ca5ab56e1c7ca89716d7536171db654fbd2e30438b04b09c4c523e5c8d2d75e4", {"空的。": 16.02}),
    6: ("06831404029dda265e2efa5de9311aca0ee1cc40ca9edcc6954bea7005c178cc", {"边缘却变模糊了": 6.34}),
    7: ("dc19960fe7452f6327bdf477f838267db1292c008451c7a30f8fe3f52bbc0424", {"B。": 14.08}),
    12: (
        "f1bfb71630d9dd117745bb476426190795f29a48b1447d60b1e7ee66a646a473",
        {"是“不会”": 0.04, "不”。": 0.88, "少了这个字": 1.12},
    ),
}


def letters(value):
    return "".join(char.casefold() for char in value if char.isalnum())


def frames(seconds):
    return math.ceil(seconds * FPS)


def timecode(frame):
    minutes, millis = divmod(math.ceil(frame * 1000 / FPS), 60000)
    hours, minutes = divmod(minutes, 60)
    seconds, millis = divmod(millis, 1000)
    return f"{hours:02}:{minutes:02}:{seconds:02},{millis:03}"


def prepare_shot(scene, narration):
    source = HERE / "voice" / f"{scene:02d}.mp3"
    meta = json.loads(source.with_suffix(".json").read_text())
    lines = LINES[scene]
    assert narration == "".join(lines) == meta["narration"], scene
    assert meta["scene"] == scene and (meta["model"], meta["speaker"]) == (MODEL, SPEAKER)
    assert meta["sha256"] == hashlib.sha256(source.read_bytes()).hexdigest()
    raw = subprocess.check_output([
        "ffmpeg", "-nostdin", "-v", "error", "-i", str(source),
        "-ac", "1", "-ar", str(SAMPLE_RATE), "-f", "s16le", "pipe:1",
    ])
    timestamps = []
    heard = []
    previous_start = 0
    for token in meta["words"]:
        start, end = token["startTime"], token["endTime"]
        assert previous_start <= start <= end, (scene, token)
        previous_start = start
        word = letters(token["word"])
        if word:
            heard.append(word)
            timestamps.extend([(start, True)] + [(end, False)] * (len(word) - 1))
    assert "".join(heard) == letters(narration), f"第 {scene:02d} 镜词时标与确认口播不一致"
    calibrations = {}
    if scene in CALIBRATIONS:
        digest, anchors = CALIBRATIONS[scene]
        assert meta["sha256"] == digest, f"第 {scene:02d} 镜换音后需重新校对关键词起音"
        calibrations = {len(letters(narration[: narration.index(phrase)])): value for phrase, value in anchors.items()}

    length = max(math.ceil(len(raw) / FRAME_BYTES), frames(max(word["endTime"] for word in meta["words"])))
    pause_frames = PAUSES.get(scene, 0) * FPS
    linger_frames = LINGER_FRAMES.get(scene, 0)
    total = length + pause_frames + linger_frames
    cues = []
    index = 0
    for line in lines:
        start, at_word_start = timestamps[index]
        assert at_word_start, (scene, line)
        cues.append({"from": frames(calibrations.get(index, start)), "text": line.strip()})
        index += len(letters(line))
    for index, cue in enumerate(cues):
        cue["to"] = cues[index + 1]["from"] if index + 1 < len(cues) else total
        assert cue["from"] < cue["to"], (scene, cue)
    events = {}
    for event, token in EVENTS[scene].items():
        index = len(letters(narration[: narration.index(token)]))
        start, at_word_start = timestamps[index]
        assert at_word_start, (scene, event, token)
        events[event] = frames(calibrations.get(index, start))
    if scene in REVEALS:
        event, line = REVEALS[scene]
        answer = next(cue for cue in cues if cue["text"] == line)
        assert events[event] == answer["from"], scene
    waveform = raw.ljust(total * FRAME_BYTES, b"\0")
    if pause_frames or linger_frames:
        silence = waveform[length * FRAME_BYTES:]
        assert len(silence) == (pause_frames + linger_frames) * FRAME_BYTES and not any(silence)
    timing = {
        "id": scene, "length": total, "speechEnd": length, "pauseFrames": pause_frames,
        "lingerFrames": linger_frames, "cues": cues, "events": events,
    }
    return timing, waveform


def read_ocr():
    experiment = LESSON / "实验"
    for line in (experiment / "输入.sha256").read_text().splitlines():
        digest, path = line.split(maxsplit=1)
        assert hashlib.sha256((experiment / path).read_bytes()).hexdigest() == digest, path
    output = (experiment / "实测输出.txt").read_text()
    rows = {}
    for key, filename in {"clear": "导出链接-清晰.png", "blur": "导出链接-模糊.png"}.items():
        rows[key] = output.split(f"【{filename}】Vision OCR\n", 1)[1].split("\n\n", 1)[0].splitlines()
        assert len(rows[key]) == 4, (filename, rows[key])
    assert rows["clear"][2] == "导出链接的有效期为 48小时。"
    assert rows["blur"][2] == "导出链接的有效期为 4B小时。"
    return rows


def main():
    script = (LESSON / "口播稿.txt").read_text().strip().split("\n\n")
    build = HERE / ".build"
    build.mkdir(exist_ok=True)
    timing = {"ocr": read_ocr()}
    for key, scenes in SAMPLES.items():
        pcm, shots, captions = bytearray(), [], []
        for scene in scenes:
            shot, waveform = prepare_shot(scene, script[scene - 1])
            start = len(pcm) // FRAME_BYTES
            shot.update({"from": start, "to": start + shot["length"]})
            pcm.extend(waveform)
            shots.append(shot)
            for cue in shot["cues"]:
                begin, end = (timecode(start + cue[side]) for side in ("from", "to"))
                captions.append(f"{len(captions) + 1}\n{begin} --> {end}\n{cue['text']}\n")
        wave_path = build / f"{key}.wav"
        with wave.open(str(wave_path), "wb") as output:
            output.setparams((1, 2, SAMPLE_RATE, 0, "NONE", "not compressed"))
            output.writeframes(pcm)
        subprocess.run([
            "ffmpeg", "-nostdin", "-v", "error", "-y", "-i", str(wave_path),
            "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", str(HERE / f"{key}.m4a"),
        ], check=True)
        (HERE / f"{key}.srt").write_text("\n".join(captions))
        timing[key] = {"fps": FPS, "durationInFrames": len(pcm) // FRAME_BYTES, "shots": shots}
    (HERE / "timing.json").write_text(json.dumps(timing, ensure_ascii=False, indent=2) + "\n")


if __name__ == "__main__":
    main()
