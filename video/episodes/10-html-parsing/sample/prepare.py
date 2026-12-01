import hashlib
import json
import math
import subprocess
import wave
from pathlib import Path

HERE = Path(__file__).resolve().parent
LESSON = HERE.parents[3] / "lessons/10-html-parsing"
FPS, SAMPLE_RATE = 30, 48000
FRAME_BYTES = SAMPLE_RATE // FPS * 2
SAMPLES = {"reversal": (3, 4, 5)}
PAUSES = {4: 3}
REVEALS = {5: "旧版那句也在。"}
LINES = {
    3: [
        "先在浏览器里打开这一页。", "最上面一排是导航，", "首页、帮助中心、下载、登录。",
        "中间是文章《离线功能说明》，", "下面有两个按钮，“新版”和“旧版”。", "现在选中的是新版，",
        "框里写着：", "“离线时只能看到笔记标题，", "打开正文需要联网。”", "点一下“旧版”，",
        "框里马上换成：", "“离线时可以查看已下载的笔记。”", "这两句话，", "都是我们前几课见过的原句。",
    ],
    4: [
        "现在切回新版，", "让程序来读。", "这次的读法最简单。", "程序不点按钮，",
        "直接拿到这一页的 HTML，", "把标签全部去掉，", "只留下文字。", "你猜，",
        "读出来的字里，有旧版那句话吗？",
    ],
    5: [
        "结果出来了。", "开头是导航，", "首页、帮助中心、下载、登录。",
        "接着是标题和“请先选择你使用的版本。”", "然后是两个按钮上的字，", "“新版”“旧版”。",
        "再往下，", "新版那句在，", "旧版那句也在。", "最后还跟着相关文章和页脚。",
    ],
}
EVENTS = {
    3: {"nav": 1, "title": 3, "tabs": 4, "selected": 5, "newText": 7, "click": 9, "recap": 12},
    4: {"read": 1, "noClick": 3, "html": 4, "strip": 5, "text": 6, "question": 7},
    5: {"nav": 1, "title": 3, "tabs": 4, "new": 7, "old": 8, "tail": 9},
}


def letters(text):
    return "".join(char.casefold() for char in text if char.isalnum())


def frame_at(seconds):
    return math.ceil(seconds * FPS)


def timecode(frame):
    total_ms = math.ceil(frame * 1000 / FPS)
    minutes, millis = divmod(total_ms, 60000)
    hours, minutes = divmod(minutes, 60)
    seconds, millis = divmod(millis, 1000)
    return f"{hours:02}:{minutes:02}:{seconds:02},{millis:03}"


def prepare_shot(scene, narration):
    source = HERE / "voice" / f"{scene:02d}.mp3"
    meta = json.loads(source.with_suffix(".json").read_text())
    lines = LINES[scene]
    assert meta["scene"] == scene and meta["narration"] == narration == "".join(lines)
    assert meta["sha256"] == hashlib.sha256(source.read_bytes()).hexdigest()
    assert meta["model"] == "doubao-seed-tts-2.0" and meta["speaker"] == "zh_male_liufei_uranus_bigtts"

    raw = subprocess.check_output(["ffmpeg", "-nostdin", "-v", "error", "-i", str(source),
                                   "-ac", "1", "-ar", str(SAMPLE_RATE), "-f", "s16le", "pipe:1"])
    heard, by_char = "", []
    previous_start = 0
    for token in meta["words"]:
        start, end = token["startTime"], token["endTime"]
        assert previous_start <= start <= end, (scene, token)
        previous_start = start
        word = letters(token["word"])
        if word:
            heard += word
            by_char.extend([(start, True)] + [(end, False)] * (len(word) - 1))
    assert heard == letters(narration), f"第 {scene} 镜服务端词时标与确认口播不一致"
    body_frames = max(math.ceil(len(raw) / FRAME_BYTES), frame_at(max(w["endTime"] for w in meta["words"])))
    pause_frames = PAUSES.get(scene, 0) * FPS
    length = body_frames + pause_frames

    character = 0
    cues = []
    for line in lines:
        timestamp, at_word_start = by_char[character]
        if REVEALS.get(scene) == line:
            assert at_word_start, f"第 {scene} 镜揭晓需用词起音"
        cues.append({"from": frame_at(timestamp), "text": line})
        character += len(letters(line))
    for index, cue in enumerate(cues):
        cue["to"] = cues[index + 1]["from"] if index + 1 < len(cues) else length
        assert cue["from"] < cue["to"], (scene, cue)
    events = {event: cues[index]["from"] for event, index in EVENTS[scene].items()}
    return {"id": scene, "length": length, "speechEnd": body_frames, "pauseFrames": pause_frames,
            "cues": cues, "events": events}, raw.ljust(length * FRAME_BYTES, b"\0")


def load_page():
    lab = LESSON / "实验"
    result = json.loads((lab / "网页实测.json").read_text())
    assert hashlib.sha256((lab / result["file"]).read_bytes()).hexdigest() == result["sha256"]
    panels = [block for block in result["main_blocks"] if "tab" in block]
    return {"host": result["url"].removeprefix("https://"), "title": result["main_blocks"][0]["text"],
            "tabs": [block["tab"] for block in panels], "sentences": [block["text"] for block in panels],
            "allText": result["all_text"]}


def main():
    script = (LESSON / "口播稿.txt").read_text().strip().split("\n\n")
    build = HERE / ".build"
    build.mkdir(exist_ok=True)
    pack = {"page": load_page()}
    for key, scene_ids in SAMPLES.items():
        pcm, shots, captions = bytearray(), [], []
        for scene in scene_ids:
            shot, waveform = prepare_shot(scene, script[scene - 1])
            start = len(pcm) // FRAME_BYTES
            shot["from"] = start
            shot["to"] = start + shot["length"]
            if shot["pauseFrames"]:
                silence = waveform[shot["speechEnd"] * FRAME_BYTES:]
                assert len(silence) == shot["pauseFrames"] * FRAME_BYTES and not any(silence)
            pcm.extend(waveform)
            shots.append(shot)
            for cue in shot["cues"]:
                begin, end = (timecode(start + cue[k]) for k in ("from", "to"))
                captions.append(f"{len(captions) + 1}\n{begin} --> {end}\n{cue['text']}\n")
        with wave.open(str(build / f"{key}.wav"), "wb") as output:
            output.setparams((1, 2, SAMPLE_RATE, 0, "NONE", "not compressed"))
            output.writeframes(pcm)
        (HERE / f"{key}.srt").write_text("\n".join(captions))
        pack[key] = {"fps": FPS, "durationInFrames": len(pcm) // FRAME_BYTES, "shots": shots}
    (HERE / "timing.json").write_text(json.dumps(pack, ensure_ascii=False, indent=2) + "\n")


if __name__ == "__main__":
    main()
