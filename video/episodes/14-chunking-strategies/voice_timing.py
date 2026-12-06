"""用第 14 课逐镜原声生成画面事件和字幕。"""

from hashlib import sha256
import math
from pathlib import Path
import subprocess
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "lesson"))
from prepare_voice import (
    MODEL, SAMPLE_RATE, SPEAKER, load_story, phrase_position, read_json, subtitle_cues,
    word_starts, write_json,
)

FPS = 30
FRAME_SAMPLES = SAMPLE_RATE // FPS
FRAME_BYTES = FRAME_SAMPLES * 2
VOICE = HERE / "voice"
SAMPLE_SCENES = tuple(range(4, 12))
SAMPLE_TIMING = "sample-timing-v2.json"
SAMPLE_AUDIO = "sample-v2.m4a"
FULL_TIMING = "full-timing-v2.json"
FULL_AUDIO = "full-audio-v2.m4a"


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def story():
    fps, shots = load_story(HERE / "notes-story.json")
    if fps != FPS or [shot["id"] for shot, _ in shots] != list(range(1, 24)):
        raise ValueError("第 14 课必须使用 30 fps 和连续的 23 段确认口播")
    return {shot["id"]: (shot, narration) for shot, narration in shots}


def voice_source(voice_dir, scene, narration):
    audio = voice_dir / f"{scene:02d}.mp3"
    metadata = audio.with_suffix(".json")
    info = read_json(metadata)
    audio_hash = digest(audio)
    if (not isinstance(info, dict)
            or type(info.get("scene")) is not int or info["scene"] != scene
            or info.get("narration") != narration
            or (info.get("model"), info.get("speaker")) != (MODEL, SPEAKER)
            or info.get("sha256") != audio_hash):
        raise ValueError(f"第 {scene:02d} 镜原声镜号、口播、刘飞 2.0 音色或 SHA-256 不符")
    log_id = info.get("log_id")
    if not isinstance(log_id, str) or not log_id.strip() or not isinstance(info.get("usage"), dict):
        raise ValueError(f"第 {scene:02d} 镜原声缺少合成日志号或使用量")
    source = {"scene": scene, "file": audio.name, "model": MODEL, "speaker": SPEAKER,
              "sha256": audio_hash, "timingSha256": digest(metadata), "logId": log_id}
    return audio, info, source


def decode(path):
    pcm = subprocess.check_output([
        "ffmpeg", "-nostdin", "-v", "error", "-xerror", "-i", str(path), "-map", "0:a:0",
        "-ac", "1", "-ar", str(SAMPLE_RATE), "-f", "s16le", "pipe:1",
    ])
    if not pcm or len(pcm) % 2:
        raise ValueError(f"不能解码为有效的 48 kHz 单声道 PCM：{path}")
    return pcm


def encode_aac(pcm, output):
    subprocess.run([
        "ffmpeg", "-nostdin", "-v", "error", "-xerror", "-f", "s16le", "-ar", str(SAMPLE_RATE),
        "-ac", "1", "-i", "pipe:0", "-c:a", "aac", "-aac_pns", "0", "-b:a", "128k",
        "-movie_timescale", str(SAMPLE_RATE), "-movflags", "+faststart", str(output),
    ], input=pcm, check=True)


def prepare_shot(design, narration, voice_dir, anchors, hold, caption_breaks=(), lead=0):
    scene = design["id"]
    try:
        audio, info, source = voice_source(voice_dir, scene, narration)
        voice = decode(audio)
        starts = word_starts(info, narration, len(voice) / (2 * SAMPLE_RATE))
        positions = {name: phrase_position(name, phrase, narration, starts) for name, phrase in anchors.items()}
        # 分别计算局部帧和静音偏移，避免整数帧边界的浮点进位。
        events = {name: math.ceil(starts[position] * FPS) + lead for name, position in positions.items()}
        if list(events.values()) != sorted(set(events.values())):
            raise ValueError("画面事件未按顺序依次出现，请核对原声时标")
        speech_end = math.ceil(len(voice) / FRAME_BYTES) + lead
        length = speech_end + hold
        breaks = {positions[name] for name in caption_breaks}
        cues = subtitle_cues(narration, starts, length - lead, FPS, breaks)
        if lead:
            cues = [{**cue, "from": cue["from"] + lead, "to": cue["to"] + lead} for cue in cues]
        timing = {
            "id": scene, "length": length, "speechEnd": speech_end, "pauseFrames": hold,
            "title": design["heading"], "events": events, "cues": cues, "sourceSha256": source["sha256"],
        }
        pcm = (bytes(lead * FRAME_BYTES) + voice).ljust(length * FRAME_BYTES, b"\0")
        return timing, pcm, source
    except (OSError, ValueError, subprocess.CalledProcessError) as exc:
        raise ValueError(f"第 {scene:02d} 镜：{exc}") from exc
