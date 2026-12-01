import hashlib
import json
import math
import subprocess
import wave
from pathlib import Path

HERE = Path(__file__).resolve().parent
LESSON = HERE.parents[3] / "lessons/09-pdf-word-parsing"
FPS, SAMPLE_RATE = 30, 48000
FRAME_BYTES = SAMPLE_RATE // FPS * 2
SAMPLES = {"word": (7, 8, 9, 10), "practice": (13, 14)}
PAUSES = {7: 3, 13: 4}
LINES = {
    7: [
        "刚才连导出的 PDF 都读到了“不能”。", "现在打开导出前的 Word 文件，",
        "文件名以 DOCX 结尾。", "看，同一张表还在，", "“不能”也在原来那一格。",
        "换一种方法读这份 Word，", "你猜，结果里还能找到这两个字吗？",
    ],
    8: [
        "结果出来了。", "先读到“新版说明”，", "接着是“下表适用于新版笔记应用。”",
        "最后是表名，“离线功能表”。", "到这里就结束了。",
        "表名读出来了，", "表里的“不能”却没读到。",
    ],
    9: [
        "为什么会漏？", "这个 Word 文件用不同的标记区分段落和表格。",
        "刚才的读法只找了表格外的段落。", "顺着这一步看，",
        "程序读到了标题、", "说明和", "表名，", "下面的整张表都跳过了。",
    ],
    10: [
        "现在把表格也读一遍。", "先读第一行的表头，", "再读第二行的每个格子。",
        "你看，", "“不能”回来了。", "往左找到“新版”，", "往上找到“能否离线打开正文”。",
        "有了这一行和这一列，", "就知道“不能”说的是哪件事。",
    ],
    13: [
        "换一张表，你来试试。", "用户问，基础版能导出全部笔记吗？",
        "假设知识库里找到的记录只有“支持”两个字。", "看看这张表，",
        "这条记录能回答用户的问题吗？", "你会查哪一行、哪一列？",
    ],
    14: [
        "找到“基础版”这一行，", "再找到“导出全部”这一列。",
        "交叉的格子写的是", "“不支持”。", "那条只写“支持”的记录少了版本和功能，",
        "答不了这道题。", "课程笔记里有这份 Word 和读取命令。",
        "你可以自己跑一遍，", "再翻回原表核对。", "下一课，我们看看怎么从网页里提取正文。",
    ],
}
EVENTS = {
    7: {"labels": 1, "question": 6},
    8: {"line1": 1, "line2": 2, "line3": 3, "miss": 6},
    9: {"trace1": 4, "trace2": 5, "trace3": 6, "skip": 7},
    10: {"table": 1, "data": 2, "reveal": 4, "row": 5, "column": 6},
    13: {"question": 1, "table": 1, "record": 2, "practice": 5},
    14: {"row": 0, "column": 1, "reveal": 3, "record": 4, "practice": 6, "next": 9},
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


def load_shot(scene, narration):
    source = HERE / "voice" / f"{scene:02d}.mp3"
    return prepare_shot(scene, narration, LINES[scene], EVENTS[scene], source, PAUSES.get(scene, 0))


def prepare_shot(scene, narration, lines, anchors, source, pause_seconds=0):
    meta = json.loads(source.with_suffix(".json").read_text())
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
    pause_frames = pause_seconds * FPS
    length = body_frames + pause_frames

    character = 0
    cues = []
    for line in lines:
        timestamp, at_word_start = by_char[character]
        if scene in (10, 14) and line in ("“不能”回来了。", "“不支持”。"):
            assert at_word_start, f"第 {scene} 镜答案需用词起音"
        cues.append({"from": frame_at(timestamp), "text": line})
        character += len(letters(line))
    for index, cue in enumerate(cues):
        cue["to"] = cues[index + 1]["from"] if index + 1 < len(cues) else length
        assert cue["from"] < cue["to"], (scene, cue)
    events = {event: cues[index]["from"] for event, index in anchors.items()}
    return {"id": scene, "length": length, "speechEnd": body_frames, "pauseFrames": pause_frames,
            "cues": cues, "events": events}, raw.ljust(length * FRAME_BYTES, b"\0")


def main():
    script = (LESSON / "口播稿.txt").read_text().strip().split("\n\n")
    build = HERE / ".build"
    build.mkdir(exist_ok=True)
    pack = {}
    for key, scene_ids in SAMPLES.items():
        pcm, shots, captions = bytearray(), [], []
        for scene in scene_ids:
            shot, waveform = load_shot(scene, script[scene - 1])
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
