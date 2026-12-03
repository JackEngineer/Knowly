"""把已归档的刘飞逐镜录音整理成同一版本的音轨和时间线；不调用配音服务。"""

import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import re
import subprocess
import tempfile
import wave

MODEL = "doubao-seed-tts-2.0"
SPEAKER = "zh_male_liufei_uranus_bigtts"
SAMPLE_RATE = 48000
MAX_CUE_CHARS = 32
PUNCTUATION = re.compile(r"[，。！？；：、,.!?;:…][”’」』）】》]*\s*$")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def letters(value):
    return "".join(char.casefold() for char in value if char.isalnum())


def integer(value, minimum=0):
    return type(value) is int and minimum <= value <= 2**53 - 1


def seconds(value):
    return type(value) in (int, float) and math.isfinite(value) and value >= 0


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def load_story(path, selected=None):
    story = read_json(path)
    require(isinstance(story, dict) and "design" not in story, "请直接提供含 shots 的原始 story.json")
    fps = story.get("fps")
    require(integer(fps, 1) and fps <= 120 and SAMPLE_RATE % fps == 0,
            "fps 必须是 1 至 120 中可整除 48000 的整数")
    require(isinstance(story.get("lessonNumber"), str)
            and re.fullmatch(r"[0-9]{2}", story["lessonNumber"]), "lessonNumber 必须为两位课号")
    script = story.get("script")
    require(isinstance(script, str) and script.strip() and not Path(script).is_absolute()
            and not re.match(r"^[a-zA-Z][\w+.-]*:", script), "script 必须是相对原稿路径")
    text = (path.parent / script).read_text(encoding="utf-8").strip()
    require(bool(text), "口播稿为空")
    narration = [part.strip() for part in re.split(r"\n\s*\n", text)]
    shots = story.get("shots")
    require(isinstance(shots, list) and shots and len(shots) == len(narration), "口播稿段数必须与 shots 一致")
    ids = []
    for shot in shots:
        require(isinstance(shot, dict) and integer(shot.get("id"), 1)
                and shot["id"] not in ids, "每镜 id 必须是唯一正整数")
        require("frames" not in shot and "cues" not in shot, "自动配音设计不能同时手写 frames 或 cues")
        ids.append(shot["id"])
    if selected is not None:
        require(isinstance(selected, list) and selected
                and all(integer(scene, 1) for scene in selected), "--shots 必须为非空正整数镜号列表")
        require(selected[0] in ids, "--shots 镜号不在设计中")
        start = ids.index(selected[0])
        require(ids[start:start + len(selected)] == selected
                and selected == list(range(selected[0], selected[0] + len(selected))),
                "--shots 必须按原稿顺序选择数值连续的镜头")
    else:
        selected = ids
    require(story.get("gridOrigin", ids[0]) in selected, "所选镜头必须包含 gridOrigin；请为样片选择共有网格起点")
    return fps, [(shot, line) for shot, line in zip(shots, narration) if shot["id"] in selected]


def word_starts(meta, narration, duration):
    """用逐词起点建立原稿字符索引；不猜词内字符起音。"""
    words = meta.get("words")
    require(isinstance(words, list) and words, "录音缺少 words 词级时标")
    heard, starts, previous_end = "", {}, 0
    for word in words:
        require(isinstance(word, dict) and isinstance(word.get("word"), str)
                and word["word"], "words 必须包含非空 word")
        start, end = word.get("startTime"), word.get("endTime")
        require(seconds(start) and seconds(end) and previous_end <= start <= end
                and end <= duration + 1 / SAMPLE_RATE, "词时标必须有限、非负、同序不重叠且在音频时长内")
        previous_end = end
        normalized = letters(word["word"])
        if normalized:
            require(start < end, "有声词的时标必须有正时长")
            starts[len(heard)] = start
            heard += normalized
    require(heard and heard == letters(narration), "词时标文字与确认口播不一致")
    return starts


def subtitle_cues(narration, starts, length, fps, break_positions=()):
    # 标点留在上一句，开引号随下一句；切点只选真实词起点。
    boundaries, offset = [0], 0
    for index, char in enumerate(narration):
        if not char.isalnum():
            continue
        if offset and offset in starts:
            point = index
            while point > boundaries[-1] and narration[point - 1] in "“‘「『（【《":
                point -= 1
            boundaries.append(point)
        offset += len(char.casefold())
    boundaries.append(len(narration))
    offsets = [len(letters(narration[:point])) for point in boundaries]
    cues, cursor = [], 0
    while cursor < len(boundaries) - 1:
        begin = boundaries[cursor]
        limit = next((i for i in range(cursor + 1, len(boundaries)) if offsets[i] in break_positions),
                     len(boundaries) - 1)
        candidates = [i for i in range(cursor + 1, limit + 1)
                      if len(narration[begin:boundaries[i]]) <= MAX_CUE_CHARS]
        require(candidates, "单个时标词过长，无法按词边界分字幕；请使用本课人工时间线")
        stop = next((i for i in candidates if PUNCTUATION.search(narration[begin:boundaries[i]])), candidates[-1])
        chunk = narration[begin:boundaries[stop]]
        position = len(letters(narration[:begin]))
        at = math.ceil(starts[position] * fps)
        if cues and at == cues[-1]["from"]:
            require(len(cues[-1]["text"] + chunk) <= 40, "字幕起音挤在同一帧，请使用本课人工时间线")
            cues[-1]["text"] += chunk
        else:
            cues.append({"from": at, "text": chunk})
        cursor = stop
    for index, cue in enumerate(cues):
        cue["to"] = cues[index + 1]["from"] if index + 1 < len(cues) else length
        require(0 <= cue["from"] < cue["to"] <= length, "字幕起止帧无效，请核对词时标")
    require("".join(cue["text"] for cue in cues) == narration, "自动字幕未完整保留原稿")
    return cues


def phrase_position(name, phrase, narration, starts):
    require(isinstance(phrase, str) and phrase.strip() and letters(phrase), f"事件 {name} 需要非空原文词组")
    positions = [match.start() for match in re.finditer(r"(?=" + re.escape(phrase) + r")", narration)]
    require(len(positions) == 1, f"事件 {name} 的原文词组须唯一出现：{phrase}")
    position = len(letters(narration[:positions[0]]))
    require(position in starts, f"事件 {name} 未落在词起点；请扩大原文词组或使用本课人工时间线")
    return position


def event_frame(name, phrase, narration, starts, fps):
    return math.ceil(starts[phrase_position(name, phrase, narration, starts)] * fps)


def calibrate(shot, narration, starts, digest, duration):
    calibration = shot.get("calibration")
    if calibration is None:
        return set()
    require(isinstance(calibration, dict) and set(calibration) == {"sha256", "starts"},
            "calibration 必须包含 sha256 和 starts")
    require(calibration["sha256"] == digest, "calibration sha256 与当前录音不一致，请重新校准")
    corrections = calibration["starts"]
    require(isinstance(corrections, dict) and corrections, "calibration.starts 必须是原文词组到秒值的非空对象")
    positions = set()
    for phrase, value in corrections.items():
        position = phrase_position("校准", phrase, narration, starts)
        require(position not in positions, "同一词起点不能重复校准")
        positions.add(position)
        require(seconds(value) and value < duration, "校准起音必须是音频时长内的有效非负秒值")
        starts[position] = value
    # 人工起音可跨过相邻单字服务时标；最终字幕和卡片仍须同序且不越界。
    return positions


def prepare_shot(shot, narration, voice_dir, fps):
    scene = shot["id"]
    source = voice_dir / f"{scene:02d}.mp3"
    metadata = source.with_suffix(".json")
    metadata_bytes = metadata.read_bytes()
    meta = json.loads(metadata_bytes)
    require(isinstance(meta, dict), "录音元数据必须是对象")
    require(type(meta.get("scene")) is int and meta["scene"] == scene, "录音 scene 与镜号不一致")
    require(meta.get("narration") == narration, "录音 narration 与确认原稿不一致，请检查旧录音")
    require((meta.get("model"), meta.get("speaker")) == (MODEL, SPEAKER), "录音必须使用刘飞 2.0 模型和音色")
    audio = source.read_bytes()
    require(meta.get("sha256") == hashlib.sha256(audio).hexdigest(), "录音 sha256 不一致，请检查音频与元数据版本")
    result = subprocess.run([
        "ffmpeg", "-nostdin", "-v", "error", "-xerror", "-i", "pipe:0",
        "-map", "0:a:0", "-ac", "1", "-ar", str(SAMPLE_RATE), "-f", "s16le", "pipe:1",
    ], input=audio, capture_output=True, check=True)
    pcm = result.stdout
    require(pcm and len(pcm) % 2 == 0, "音频未解码为有效单声道 PCM")
    duration = len(pcm) / (SAMPLE_RATE * 2)
    starts = word_starts(meta, narration, duration)
    calibrated = calibrate(shot, narration, starts, meta["sha256"], duration)
    frame_bytes = SAMPLE_RATE // fps * 2
    speech_end = math.ceil(len(pcm) / frame_bytes)
    pause = shot.get("pauseFrames", 0)
    require(integer(pause), "pauseFrames 必须是非负整数帧")
    length = speech_end + pause
    anchors = shot.get("anchors", {})
    require(isinstance(anchors, dict) and all(isinstance(key, str) and key.strip() for key in anchors),
            "anchors 必须是事件名到原文词组的对象")
    events = {name: event_frame(name, phrase, narration, starts, fps) for name, phrase in anchors.items()}

    def resolve(value):
        if isinstance(value, str):
            if value not in events:
                events[value] = event_frame(value, value, narration, starts, fps)
            value = events[value]
        require(integer(value) and value < length, "卡片/boardFrame 必须是镜内局部帧或原文事件")
        return value

    cards = shot.get("cards")
    require(isinstance(cards, list) and 1 <= len(cards) <= 3, "每镜必须有一至三张 cards")
    previous = -1
    for card in cards:
        require(isinstance(card, dict), "cards 必须是卡片对象")
        at = resolve(card.get("at"))
        require(at > previous, "卡片起音必须按顺序逐一出现；请核对原文事件")
        previous = at
    if "boardFrame" in shot:
        resolve(shot["boardFrame"])
    require(all(integer(at) and at < length for at in events.values()), "事件起音超出本镜")
    timing = {
        "id": scene, "length": length, "speechEnd": speech_end, "pauseFrames": pause,
        "cues": subtitle_cues(narration, starts, length, fps, calibrated), "events": events,
        "sourceSha256": meta["sha256"],
        "voiceSettings": {"anchors": anchors, "pauseFrames": pause, "calibration": shot.get("calibration")},
    }
    return timing, pcm.ljust(length * frame_bytes, b"\0")


def prepare(story_file, voice_dir, output_dir, selected=None):
    story_file, voice_dir, output_dir = (Path(value).resolve() for value in (story_file, voice_dir, output_dir))
    require(not output_dir.exists() or output_dir.is_dir() and not any(output_dir.iterdir()),
            "输出目录已存在且非空，请另建版本目录")
    fps, shots = load_story(story_file, selected)
    output_dir.parent.mkdir(parents=True, exist_ok=True)
    # 整组在同文件系统临时目录生成，全部成功后一次改名；异常自动移除临时文件。
    with tempfile.TemporaryDirectory(prefix=".prepare-voice-", dir=output_dir.parent) as temporary:
        staging = Path(temporary) / "version"
        staging.mkdir()
        timeline = {"fps": fps, "durationInFrames": 0, "shots": []}
        with wave.open(str(staging / "voice.wav"), "wb") as output:
            output.setparams((1, 2, SAMPLE_RATE, 0, "NONE", "not compressed"))
            for shot, narration in shots:
                try:
                    timing, pcm = prepare_shot(shot, narration, voice_dir, fps)
                except (ValueError, OSError, subprocess.CalledProcessError) as error:
                    raise ValueError(f"第 {shot['id']:02d} 镜：{error}") from error
                start = timeline["durationInFrames"]
                timing.update({"from": start, "to": start + timing["length"]})
                timeline["durationInFrames"] = timing["to"]
                timeline["shots"].append(timing)
                output.writeframes(pcm)
        with (staging / "voice.wav").open("rb") as track:
            digest = hashlib.sha256()
            for block in iter(lambda: track.read(1024 * 1024), b""):
                digest.update(block)
        timeline["audioSha256"] = digest.hexdigest()
        write_json(staging / "timing.json", timeline)
        config = {"design": os.path.relpath(story_file, output_dir), "audio": "voice.wav", "timing": {"file": "timing.json"}}
        if selected is not None:
            config["shotIds"] = selected
        write_json(staging / "lesson.json", config)
        # 目标若在执行期间被填入内容，rename 也会拒绝覆盖非空目录。
        staging.rename(output_dir)
    return timeline


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("story", type=Path)
    parser.add_argument("voice_dir", type=Path)
    parser.add_argument("new_output_dir", type=Path)
    parser.add_argument("--shots", help="按原稿顺序选择连续镜号，例如 4,5")
    args = parser.parse_args()
    try:
        selected = [int(value) for value in args.shots.split(",")] if args.shots is not None else None
        timeline = prepare(args.story, args.voice_dir, args.new_output_dir, selected)
    except (ValueError, OSError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"准备失败：{error}\n")
    print(f"已整理 {len(timeline['shots'])} 镜，{timeline['durationInFrames']} 帧；配置：{args.new_output_dir / 'lesson.json'}")


if __name__ == "__main__":
    main()
