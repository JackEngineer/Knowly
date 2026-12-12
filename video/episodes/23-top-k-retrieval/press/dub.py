"""刘飞 2.0 正文。只调整气口，不伸缩音节，不调用在线服务。"""

from hashlib import sha256
import json
from pathlib import Path
import subprocess

import numpy as np
import soundfile as sf

SOURCE = Path(__file__).resolve().parent / "liufei"
RATE = 48000
STEP = RATE // 24
MS = RATE // 1000
GAIN = 10 ** (3.8 / 20)


def load_recording(lines):
    meta = json.loads((SOURCE / "cuts.json").read_text())
    cuts = meta["cuts"]
    if (meta["model"], meta["speaker"], meta["fps"]) != (
        "doubao-seed-tts-2.0",
        "zh_male_liufei_uranus_bigtts",
        24,
    ):
        raise ValueError("刘飞 2.0 音色、模型或帧率不匹配")
    records = (SOURCE / "word-timings.jsonl").read_text().splitlines()
    transcript = "".join(json.loads(row)["text"] for row in records)
    if [r[3] for r in cuts] != lines or transcript.splitlines() != lines:
        raise ValueError("录音、剪辑表和口播稿不一致")
    audio = SOURCE / "source.flac"
    pcm, rate = sf.read(audio, dtype="int16")
    if (
        rate != 24000
        or pcm.ndim != 1
        or sha256(pcm.astype("<i2").tobytes()).hexdigest() != meta["pcm_sha256"]
    ):
        raise ValueError("干声母带不匹配")
    raw = subprocess.check_output(
        [
            "ffmpeg",
            "-v",
            "error",
            "-xerror",
            "-i",
            audio,
            "-ar",
            str(RATE),
            "-f",
            "f32le",
            "-",
        ]
    )
    return np.frombuffer(raw, "<f4"), cuts, meta["frames"]


def adjust_pause(clip, start, left, right, pause):
    """以干声绝对毫秒为界，剪短静音或在字间加入停顿。"""
    a, b = (left - start) * MS, (right - start) * MS
    fade = 6 * MS
    if not fade <= a <= b <= len(clip) - fade:
        raise ValueError("气口不在录音范围内")
    ramp = np.sin(np.linspace(0, np.pi / 2, fade)) ** 2
    clip[a - fade : a] *= ramp[::-1]
    clip[b : b + fade] *= ramp
    return np.concatenate([clip[:a], np.zeros(pause * MS), clip[b:]])


def fit_track(source, cuts, frames):
    track = np.zeros(frames * STEP)
    previous = 0
    for i, ((frame, start, stop, _), end) in enumerate(
        zip(cuts, [r[0] for r in cuts[1:]] + [frames]), 1
    ):
        if not previous <= start < stop <= len(source) / MS:
            raise ValueError(f"第 {i} 句录音范围无效")
        previous = stop
        clip = source[start * MS : stop * MS].astype(float)
        if i == 6:  # 「片段」与「按分数」之间
            clip = adjust_pause(clip, start, 17646, 17691, 0)
        if i == 22:  # 「注意」与「未满」之间
            clip = adjust_pause(clip, start, 66770, 66960, 0)
        if i == 29:  # 在「一共」收音后留出气口，让「四百四十三」单独起音。
            clip = adjust_pause(clip, start, 90476, 90476, 155)
        if i == 31:  # 分开「二」和「是」，避免连读成「二十」
            clip = adjust_pause(clip, start, 96873, 96873, 210)
        if len(clip) > (end - frame) * STEP:
            raise ValueError(f"第 {i} 句放不下完整录音")
        if i > 1:
            clip[: 16 * MS] *= np.sin(np.linspace(0, np.pi / 2, 16 * MS)) ** 2
        clip[-32 * MS :] *= np.cos(np.linspace(0, np.pi / 2, 32 * MS)) ** 2
        track[frame * STEP : frame * STEP + len(clip)] = clip * GAIN
    if abs(track).max() >= 1:
        raise ValueError("人声超过满幅")
    return track
