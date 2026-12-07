"""从音轨检查第 14 课旧录音中约 700 Hz 的四声标记。仅测量，不改音频。"""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import subprocess

import numpy as np


RATE = 8000
WINDOW = 320
HOP = 40


def find_marks(pcm):
    """以 40 ms 窗、5 ms 步长寻找短长、短短两组音，再按脉冲与间隔比例核对。"""
    if len(pcm) < WINDOW:
        return []
    frames = np.lib.stride_tricks.sliding_window_view(pcm, WINDOW)[::HOP]
    weights = np.hanning(WINDOW)
    weights /= weights.sum()
    phase = 2 * np.pi * 700 * np.arange(WINDOW) / RATE
    cosine, sine = weights * np.cos(phase), weights * np.sin(phase)
    detected = []
    for chunk in range(0, len(frames), 1024):
        samples = frames[chunk:chunk + 1024]
        real = np.einsum("ij,j->i", samples, cosine)
        imag = np.einsum("ij,j->i", samples, sine)
        tone_power = 2 * (real ** 2 + imag ** 2)
        power = np.einsum("ij,ij,j->i", samples, samples, weights)
        detected.extend((tone_power > 10 ** (-35 / 10)) & (tone_power > .84 * power))

    changes = np.flatnonzero(np.diff(np.r_[False, detected, False].astype(np.int8)))
    pulses = [((start * HOP + WINDOW / 2) / RATE, (end * HOP + WINDOW / 2) / RATE)
              for start, end in changes.reshape(-1, 2) if (end - start) * HOP / RATE >= .035]
    marks = []
    for i in range(len(pulses) - 3):
        four = pulses[i:i + 4]
        lengths = np.array([end - start for start, end in four])
        gaps = np.array([right[0] - left[1] for left, right in zip(four, four[1:])])
        unit = float(np.median(lengths[[0, 2, 3]]))
        if (.035 <= unit <= .085
                and np.allclose(lengths, unit * np.array([1, 3, 1, 1]), rtol=.25, atol=.012)
                and np.allclose(gaps, unit * np.array([1, 3, 1]), rtol=.32, atol=.022)):
            marks.append({"fromSeconds": round(four[0][0], 3), "toSeconds": round(four[-1][1], 3),
                          "pulseMs": (lengths * 1000).round().astype(int).tolist()})
    return marks


def scan(file):
    pcm = subprocess.check_output([
        "ffmpeg", "-nostdin", "-v", "error", "-xerror", "-i", str(file),
        "-map", "0:a:0", "-ac", "1", "-ar", str(RATE), "-f", "f32le", "pipe:1",
    ])
    return {"file": file.name, "sha256": sha256(file.read_bytes()).hexdigest(),
            "marks": find_marks(np.frombuffer(pcm, dtype="<f4"))}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file", type=Path)
    parser.add_argument("--expect", type=int, default=0, help="预期的四声组数，默认 0")
    args = parser.parse_args()
    result = scan(args.file)
    print(json.dumps(result, ensure_ascii=False))
    raise SystemExit(len(result["marks"]) != args.expect)
