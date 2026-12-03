import hashlib
import json
import math
import subprocess
import wave

from prepare import FPS, FRAME_BYTES, SAMPLE_RATE, frames, letters, prepare_shot, read_ocr, timecode
from voice import HERE, LESSON, MODEL, SPEAKER

LINES = {
    1: [
        "刚生成的笔记导出链接，", "多久会过期？", "客服手里有一份扫描版说明，", "答案就写在上面。",
        "人一看就知道，", "知识库又怎么读出图片里的字呢？",
    ],
    2: [
        "大家好，我是吗喽小李。", "今天是《知识库实战学习》第十一课，", "《OCR 文本识别》。",
        "OCR 的中文名叫光学字符识别。", "它能认出图片里的字，", "把结果变成可以复制和搜索的文字。",
        "比如拍下一张纸质通知，", "想从照片里搜索通知日期，", "就可以先用 OCR 识别照片上的文字。",
    ],
    3: [
        "先打开这份《导出链接使用说明》。", "正文就两行：", "“导出链接的有效期为 48 小时。",
        "链接过期后，可重新生成。”",
    ],
    8: [
        "假如把这条识别结果存进知识库，", "客服以后就可能搜到“4B 小时”。", "这个有效期到底是多少？",
        "我们得找到这条文字来自哪一页，", "再打开清晰原件核对。", "原页上写的是四十八小时。",
        "如果手里只有模糊图，", "数字又看不清，", "就先把有效期标成待核对。",
    ],
    9: [
        "现在可以回答开头的问题了。", "按照这份说明，", "导出链接的有效期是四十八小时，",
        "过期后可以重新生成。", "把核对过的文字存进知识库时，", "也记下出处，",
        "是《导出链接使用说明》的第一页。", "下次查到这条，就能翻回原页。",
    ],
    10: [
        "刚才这份 PDF 只有图片。", "有些扫描 PDF 已经做过 OCR，", "里面还有可以搜索的文字。",
        "导入时，", "我们可以先试着直接取字，", "再对照页面，", "看看有没有读错或漏掉关键内容。",
        "如果关键内容只在图片里，", "就对那部分做 OCR。", "识别出来以后，", "日期、金额，",
        "还有“能”还是“不能”，", "都值得回原图多看一眼。",
    ],
}
EVENTS = {
    1: {"question": "刚生成", "document": "客服手里", "task": "知识库又怎么"},
    2: {
        "lesson": "今天是", "name": "OCR 的中文名", "convert": "它能认出",
        "photo": "比如拍下", "search": "想从照片里",
    },
    3: {"original": "先打开", "duration": "导出链接的有效期", "renew": "链接过期后"},
    8: {
        "hypothetical": "假如把", "question": "这个有效期", "source": "我们得找到",
        "original": "再打开", "verified": "原页上写", "pending": "如果手里",
    },
    9: {
        "question": "现在可以", "answer": "按照这份", "renew": "过期后",
        "store": "把核对过的", "source": "是《导出链接使用说明》", "return": "下次查到",
    },
    10: {
        "imageOnly": "刚才这份", "searchable": "有些扫描", "extract": "导入时", "compare": "再对照",
        "fallback": "如果关键内容", "check": "识别出来", "date": "日期", "amount": "金额", "negation": "还有“能”",
    },
}


def prepare_new_shot(scene, narration):
    source = HERE / "voice" / f"{scene:02d}.mp3"
    meta = json.loads(source.with_suffix(".json").read_text())
    assert meta["scene"] == scene and (meta["model"], meta["speaker"]) == (MODEL, SPEAKER)
    assert hashlib.sha256(source.read_bytes()).hexdigest() == meta["sha256"], scene
    assert narration == meta["narration"] == "".join(LINES[scene]), scene
    pcm = subprocess.check_output([
        "ffmpeg", "-nostdin", "-v", "error", "-i", str(source),
        "-ac", "1", "-ar", str(SAMPLE_RATE), "-f", "s16le", "pipe:1",
    ])
    starts = {}
    transcript = ""
    previous = 0
    for word in meta["words"]:
        start, end = word["startTime"], word["endTime"]
        assert previous <= start <= end, (scene, word)
        previous = start
        spelled = letters(word["word"])
        if spelled:
            starts[len(transcript)] = frames(start)
            transcript += spelled
    assert transcript == letters(narration), (scene, transcript)

    length = max(math.ceil(len(pcm) / FRAME_BYTES), frames(max(word["endTime"] for word in meta["words"])))
    cues = []
    position = 0
    for line in LINES[scene]:
        assert position in starts, (scene, line)
        cues.append({"from": starts[position], "text": line.strip()})
        position += len(letters(line))
    for index, cue in enumerate(cues):
        cue["to"] = cues[index + 1]["from"] if index + 1 < len(cues) else length
        assert cue["from"] < cue["to"], (scene, cue)
    events = {}
    for name, phrase in EVENTS[scene].items():
        position = len(letters(narration[: narration.index(phrase)]))
        assert position in starts and starts[position] < length, (scene, phrase)
        events[name] = starts[position]
    return {
        "id": scene, "length": length, "speechEnd": length, "pauseFrames": 0, "lingerFrames": 0,
        "cues": cues, "events": events,
    }, pcm.ljust(length * FRAME_BYTES, b"\0")


def main():
    narration = (LESSON / "口播稿.txt").read_text().strip().split("\n\n")
    samples = json.loads((HERE / "timing.json").read_text())
    assert len(narration) == 12 and samples["ocr"] == read_ocr()
    original = {}
    for key in ("reversal", "practice"):
        sample = samples[key]
        assert sample["fps"] == FPS
        frame = 0
        for timing in sample["shots"]:
            scene = timing["id"]
            assert scene not in original
            assert timing["from"] == frame and timing["to"] == frame + timing["length"], timing
            original[scene] = {name: value for name, value in timing.items() if name not in ("from", "to")}
            frame = timing["to"]
        assert frame == sample["durationInFrames"]
    assert set(original).isdisjoint(LINES) and set(original) | set(LINES) == set(range(1, 13))

    build = HERE / ".build"
    build.mkdir(exist_ok=True)
    pcm, shots, captions = bytearray(), [], []
    for scene, text in enumerate(narration, start=1):
        if scene in original:
            shot, clip = prepare_shot(scene, text)
            assert shot == original[scene], f"第 {scene:02d} 镜时间线与已确认样片不一致"
        else:
            shot, clip = prepare_new_shot(scene, text)
        start = len(pcm) // FRAME_BYTES
        assert len(clip) == shot["length"] * FRAME_BYTES
        shot.update({"from": start, "to": start + shot["length"]})
        pcm.extend(clip)
        shots.append(shot)
        for cue in shot["cues"]:
            begin, end = (timecode(start + cue[side]) for side in ("from", "to"))
            captions.append(f"{len(captions) + 1}\n{begin} --> {end}\n{cue['text']}\n")

    audio = build / "full.wav"
    with wave.open(str(audio), "wb") as output:
        output.setparams((1, 2, SAMPLE_RATE, 0, "NONE", "not compressed"))
        output.writeframes(pcm)
    subprocess.run([
        "ffmpeg", "-nostdin", "-v", "error", "-y", "-i", str(audio),
        "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", str(HERE / "lesson-liufei.m4a"),
    ], check=True)
    (LESSON / "中文字幕-完整审片.srt").write_text("\n".join(captions))
    timing = {"fps": FPS, "durationInFrames": len(pcm) // FRAME_BYTES, "shots": shots, "ocr": samples["ocr"]}
    (HERE / "full-timing.json").write_text(json.dumps(timing, ensure_ascii=False, indent=2) + "\n")


if __name__ == "__main__":
    main()
