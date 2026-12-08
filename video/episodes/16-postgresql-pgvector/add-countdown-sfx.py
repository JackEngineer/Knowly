#!/usr/bin/env python3
"""为第 16 课全片音轨的两处 4 秒思考倒计时（第 07、11 镜）叠加清脆克制的木质滴答音效。"""

from __future__ import annotations

import array
import hashlib
import json
import math
from pathlib import Path
import sys
import wave

EXPECTED_SAMPLE_RATE = 48000
EXPECTED_CHANNELS = 1
EXPECTED_SAMPWIDTH = 2


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def synth_tone(sample_rate, duration_sec, base_freq, peak_gain, decay_tau, attack_sec, harmonics):
    total = int(round(sample_rate * duration_sec))
    attack_samples = max(1, int(round(sample_rate * attack_sec)))
    raw = []
    max_abs = 0.0
    for idx in range(total):
        t = idx / sample_rate
        env = min(1.0, (idx + 1) / attack_samples) * math.exp(-t / decay_tau)
        tail_samples = int(round(sample_rate * 0.004))
        if idx >= total - tail_samples:
            env *= max(0.0, (total - idx) / tail_samples)
        val = sum(w * math.sin(2.0 * math.pi * (base_freq * m) * t) for m, w in harmonics)
        sample = val * env
        raw.append(sample)
        max_abs = max(max_abs, abs(sample))
    if max_abs <= 0.0:
        return [0.0] * total
    scale = peak_gain / max_abs
    return [x * scale for x in raw]


def build_countdown_track(sample_rate: int, fps: int, pause_frames: int) -> list[float]:
    total_samples = int(round(pause_frames * sample_rate / fps))
    track = [0.0] * total_samples
    tick_harmonics = ((1.0, 1.0), (2.0, 0.35), (3.0, 0.15))
    tick_normal = synth_tone(sample_rate, 0.065, 880.0, 0.18, 0.016, 0.002, tick_harmonics)
    tick_last = synth_tone(sample_rate, 0.065, 1046.5, 0.18, 0.016, 0.002, tick_harmonics)
    chime_end = synth_tone(sample_rate, 0.140, 1318.5, 0.13, 0.040, 0.003, ((1.0, 1.0), (2.0, 0.25)))
    for offset_frames, sfx in ((0, tick_normal), (30, tick_normal), (60, tick_normal), (90, tick_last), (115, chime_end)):
        start_idx = int(round(offset_frames * sample_rate / fps))
        for i, val in enumerate(sfx):
            pos = start_idx + i
            if 0 <= pos < total_samples:
                track[pos] += val
    return track


def main() -> int:
    build_dir = Path(__file__).resolve().parent / "full-build"
    voice_path = build_dir / "voice.wav"
    timing_path = build_dir / "timing.json"
    out_path = build_dir / "voice-with-countdown.wav"

    timing = json.loads(timing_path.read_text(encoding="utf-8"))
    fps = int(timing["fps"])
    pause_shots = [s for s in timing["shots"] if int(s.get("pauseFrames", 0)) > 0]
    assert [s["id"] for s in pause_shots] == [7, 11], f"预期第 07、11 镜有倒计时，实际为 {[s['id'] for s in pause_shots]}"

    with wave.open(str(voice_path), "rb") as wf:
        assert (wf.getnchannels(), wf.getsampwidth(), wf.getframerate()) == (EXPECTED_CHANNELS, EXPECTED_SAMPWIDTH, EXPECTED_SAMPLE_RATE)
        raw_bytes = wf.readframes(wf.getnframes())

    samples = array.array("h")
    samples.frombytes(raw_bytes)
    if sys.byteorder != "little":
        samples.byteswap()
    orig_samples = array.array("h", samples)
    samples_per_frame = EXPECTED_SAMPLE_RATE // fps

    windows = []
    for shot in pause_shots:
        g_start = int(shot["from"]) + int(shot["speechEnd"])
        ws = g_start * samples_per_frame
        we = (g_start + int(shot["pauseFrames"])) * samples_per_frame
        sfx_track = build_countdown_track(EXPECTED_SAMPLE_RATE, fps, int(shot["pauseFrames"]))
        peak_abs = 0
        for idx, val in enumerate(sfx_track):
            pos = ws + idx
            mixed = max(-32767, min(32767, int(round(samples[pos] + val * 32767.0))))
            samples[pos] = mixed
            peak_abs = max(peak_abs, abs(mixed))
        peak_dbfs = 20.0 * math.log10(peak_abs / 32767.0)
        assert -20.0 <= peak_dbfs <= -10.0, f"峰值异常：{peak_dbfs:.2f} dBFS"
        windows.append((shot["id"], ws, we, peak_dbfs))

    in_window = [False] * len(samples)
    for _, ws, we, _ in windows:
        for i in range(ws, we):
            in_window[i] = True
    for i in range(len(samples)):
        if not in_window[i] and samples[i] != orig_samples[i]:
            raise AssertionError(f"窗口外样本 {i} 被修改")

    out_bytes = array.array("h", samples)
    if sys.byteorder != "little":
        out_bytes.byteswap()
    with wave.open(str(out_path), "wb") as wf:
        wf.setparams((EXPECTED_CHANNELS, EXPECTED_SAMPWIDTH, EXPECTED_SAMPLE_RATE, 0, "NONE", "not compressed"))
        wf.writeframes(out_bytes.tobytes())

    print(f"已生成含木击倒计时音效音轨：{out_path}")
    print(f"SHA-256：{sha256_file(out_path)}")
    for sid, ws, we, peak in windows:
        print(f"第 {sid:02d} 镜倒计时：{ws / EXPECTED_SAMPLE_RATE:.3f}s – {we / EXPECTED_SAMPLE_RATE:.3f}s，峰值 {peak:.2f} dBFS")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
