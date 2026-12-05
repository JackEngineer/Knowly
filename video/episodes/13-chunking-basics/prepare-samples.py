"""用已确认口播和保存的刘飞 2.0 原声准备两段样片。"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
LESSON = HERE.parents[2] / "lessons" / HERE.name
sys.path.insert(0, str(HERE.parents[1] / "lesson"))
from prepare_voice import MODEL, SPEAKER, calibrate, letters, phrase_position, subtitle_cues, word_starts, write_json
from sample_audio import SAMPLE_RATE, WINDOW, decode, sustained_windows

sys.path.insert(0, str(HERE.parent / "11-ocr-text-recognition"))
from voice import synthesize

FPS = 30
FRAME_SAMPLES = SAMPLE_RATE // FPS
FRAME_BYTES = FRAME_SAMPLES * 2
VOICE_FLOOR = 33
TAIL_GUARD = 2 * WINDOW
GROUPS = {"restoration": (5, 6, 7, 8, 9), "practice": (10, 11)}
PAUSES = {
    6: (4 * FPS, "这位用户照做能找回笔记吗？"),
    10: (5 * FPS, "哪一句决定了答案？"),
}
VOICE = HERE / "voice"


def inputs():
    story = json.loads((HERE / "story.json").read_text())
    paragraphs = re.split(r"\n\s*\n", (LESSON / "口播稿.txt").read_text().strip())
    if len(story) != len(paragraphs) or [shot["id"] for shot in story] != list(range(1, 13)):
        raise ValueError("已审分镜与口播段数不符")
    return {shot["id"]: (shot, text) for shot, text in zip(story, paragraphs, strict=True)}


def check_source(scene, narration):
    audio = VOICE / f"{scene:02d}.mp3"
    info = json.loads(audio.with_suffix(".json").read_text())
    expected = (scene, MODEL, SPEAKER, narration, hashlib.sha256(audio.read_bytes()).hexdigest())
    if tuple(info[key] for key in ("scene", "model", "speaker", "narration", "sha256")) != expected:
        raise ValueError(f"第 {scene:02d} 镜录音与确认原稿或元数据不符")
    return audio, info


def record_missing(shot_inputs):
    VOICE.mkdir(exist_ok=True)
    for scenes in GROUPS.values():
        for scene in scenes:
            narration = shot_inputs[scene][1]
            target = VOICE / f"{scene:02d}.mp3"
            if target.exists() or target.with_suffix(".json").exists():
                check_source(scene, narration)
                print(f"第 {scene:02d} 镜沿用原声", flush=True)
                continue
            with tempfile.TemporaryDirectory(dir=VOICE) as directory:
                audio, info = synthesize(scene, narration, Path(directory).resolve())
                metadata = Path(directory) / "voice.json"
                write_json(metadata, info)
                shutil.move(audio, target)
                metadata.replace(target.with_suffix(".json"))
            print(f"第 {scene:02d} 镜已保存刘飞 2.0 音频和时标", flush=True)


def frame(seconds):
    return math.ceil(seconds * FPS - 1e-8)


def prepare_shot(scene, design, narration, calibration):
    source, info = check_source(scene, narration)
    samples = decode(source)
    duration = len(samples) / SAMPLE_RATE
    starts = word_starts(info, narration, duration)
    calibrate({"calibration": calibration}, narration, starts, info["sha256"], duration)
    pcm = samples.tobytes()
    anchors = {key: state["at"] for key, state in zip(("first", "second", "third"), design["states"], strict=True)}
    if scene == 8:
        anchors["third"] = "三十天"
    positions = {name: phrase_position(name, phrase, narration, starts) for name, phrase in anchors.items()}
    events = {name: frame(starts[position]) for name, position in positions.items()}
    if not events["first"] < events["second"] < events["third"]:
        raise ValueError(f"第 {scene:02d} 镜揭晓时刻未依次出现")
    breaks = set(positions.values())
    pause = None
    if scene in PAUSES:
        hold, question = PAUSES[scene]
        question_position = phrase_position("末句", question, narration, starts)
        if not narration.endswith(question):
            raise ValueError(f"第 {scene:02d} 镜最后一句必须是作答提问")
        breaks.add(question_position)
        events["question"] = frame(starts[question_position])
        band = decode(source, speech_band=True)
        speech_end = sustained_windows(band, 0, len(band))[-1] + 2 * WINDOW
        end = math.ceil((speech_end + TAIL_GUARD) / FRAME_SAMPLES)
        terminal = next(word for word in reversed(info["words"]) if letters(word["word"]))
        if speech_end < terminal["startTime"] * SAMPLE_RATE or events["question"] >= end:
            raise ValueError(f"第 {scene:02d} 镜末字与实际波形不符")
        tail = samples[:end * FRAME_SAMPLES]
        fade = min(WINDOW, len(tail) - speech_end)
        for offset in range(fade):
            index = len(tail) - fade + offset
            tail[index] = round(tail[index] * (fade - offset - 1) / fade)
        pcm = tail.tobytes().ljust(end * FRAME_BYTES, b"\x00")
        pause = {
            "from": end, "to": end + hold, "terminalWord": terminal["word"],
            "serviceWordEndSeconds": terminal["endTime"], "sourceSpeechEndSample": speech_end,
            "voiceFloorS16": VOICE_FLOOR, "sourceDecodedSamples": len(samples),
        }
        pcm += bytes(hold * FRAME_BYTES)
    else:
        pcm += bytes(-len(pcm) % FRAME_BYTES)
    if scene in (9, 11):
        pcm += bytes(FPS * FRAME_BYTES)
    length = len(pcm) // FRAME_BYTES
    cues = subtitle_cues(narration, starts, length, FPS, breaks)
    shot = {"id": scene, "length": length, "events": events, "cues": cues, "sourceSha256": info["sha256"]}
    if pause:
        if cues[-1]["text"] != question or any(pcm[pause["from"] * FRAME_BYTES:pause["to"] * FRAME_BYTES]):
            raise ValueError(f"第 {scene:02d} 镜作答字幕或静音不符")
        shot["pause"] = pause
    return shot, pcm


def prepare(shot_inputs):
    _, *practice = re.split(r"\n\s*\n", (LESSON / "实验/原件/离线附件说明.txt").read_text().strip())
    if len(practice) != 2:
        raise ValueError("离线附件说明必须包含标题和两段原文")
    timing = {"fps": FPS, "practice": practice, "samples": {}}
    calibrations = json.loads((HERE / "sample-calibration.json").read_text())
    with tempfile.TemporaryDirectory(dir=HERE) as directory:
        staging = Path(directory)
        for name, scenes in GROUPS.items():
            pcm, shots = bytearray(), []
            for scene in scenes:
                shot, samples = prepare_shot(scene, *shot_inputs[scene], calibrations.get(str(scene)))
                shot["from"] = len(pcm) // FRAME_BYTES
                shots.append(shot)
                pcm.extend(samples)
            audio = staging / f"{name}.m4a"
            subprocess.run([
                "ffmpeg", "-nostdin", "-v", "error", "-f", "s16le", "-ar", str(SAMPLE_RATE),
                "-ac", "1", "-i", "pipe:0", "-c:a", "aac", "-aac_pns", "0", "-b:a", "128k",
                "-movflags", "+faststart", "-movie_timescale", str(SAMPLE_RATE), str(audio),
            ], input=pcm, check=True)
            timing["samples"][name] = {"audio": audio.name, "frames": len(pcm) // FRAME_BYTES, "shots": shots,
                "pcmSha256": hashlib.sha256(pcm).hexdigest(),
                "audioSha256": hashlib.sha256(audio.read_bytes()).hexdigest()}
        write_json(staging / "sample-timing.json", timing)
        for output in staging.iterdir():
            output.replace(HERE / output.name)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--record", action="store_true", help="只合成缺少的第 05–11 镜音段")
    args = parser.parse_args()
    shot_inputs = inputs()
    if args.record:
        record_missing(shot_inputs)
    prepare(shot_inputs)
