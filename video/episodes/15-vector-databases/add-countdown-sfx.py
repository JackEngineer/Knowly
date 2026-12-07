#!/usr/bin/env python3
"""为第 15 课全片音轨的两处 4 秒思考倒计时叠加木质滴答音效。"""

from __future__ import annotations

import array
import hashlib
import json
import math
import sys
import wave
from pathlib import Path

EXPECTED_VOICE_SHA256 = "63386084c9cf52de24db4bbf68a28202d14c47d31db2844a4c8b85b93b1dbb94"
EXPECTED_SAMPLE_RATE = 48000
EXPECTED_CHANNELS = 1
EXPECTED_SAMPWIDTH = 2
EXPECTED_PAUSE_SHOTS = (
    (8, 5325, 306, 120),
    (11, 7414, 516, 120),
)


def sha256_file(path: Path) -> str:
    """计算文件的 SHA-256 十六进制摘要。"""
    digest = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def synth_tone(
    sample_rate: int,
    duration_sec: float,
    base_freq: float,
    peak_gain: float,
    decay_tau: float,
    attack_sec: float,
    harmonics: tuple[tuple[float, float], ...],
) -> list[float]:
    """合成带短起音与指数衰减的温润短音。"""
    total = int(round(sample_rate * duration_sec))
    attack_samples = max(1, int(round(sample_rate * attack_sec)))
    raw: list[float] = []
    max_abs = 0.0

    for idx in range(total):
        t = idx / sample_rate
        env = min(1.0, (idx + 1) / attack_samples) * math.exp(-t / decay_tau)
        # 尾端 4 ms 平滑淡出，避免截断爆音
        tail_samples = int(round(sample_rate * 0.004))
        if idx >= total - tail_samples:
            env *= max(0.0, (total - idx) / tail_samples)

        val = 0.0
        for mult, weight in harmonics:
            val += weight * math.sin(2.0 * math.pi * (base_freq * mult) * t)
        sample = val * env
        raw.append(sample)
        abs_val = abs(sample)
        if abs_val > max_abs:
            max_abs = abs_val

    if max_abs <= 0.0:
        return [0.0] * total
    scale = peak_gain / max_abs
    return [x * scale for x in raw]


def build_countdown_track(sample_rate: int, fps: int, pause_frames: int) -> list[float]:
    """生成单段 4 秒（120 帧）思考倒计时的木击滴答 + 收尾轻提示音轨。"""
    total_samples = int(round(pause_frames * sample_rate / fps))
    track = [0.0] * total_samples

    # 避开 700 Hz 电子蜂鸣，采用温润木击滴答（880 Hz 为主，第 4 声微升至 1046.5 Hz）
    tick_harmonics = ((1.0, 1.0), (2.0, 0.35), (3.0, 0.15))
    tick_normal = synth_tone(
        sample_rate=sample_rate,
        duration_sec=0.065,
        base_freq=880.0,
        peak_gain=0.18,
        decay_tau=0.016,
        attack_sec=0.002,
        harmonics=tick_harmonics,
    )
    tick_last = synth_tone(
        sample_rate=sample_rate,
        duration_sec=0.065,
        base_freq=1046.5,
        peak_gain=0.18,
        decay_tau=0.016,
        attack_sec=0.002,
        harmonics=tick_harmonics,
    )
    chime_end = synth_tone(
        sample_rate=sample_rate,
        duration_sec=0.140,
        base_freq=1318.5,
        peak_gain=0.13,
        decay_tau=0.040,
        attack_sec=0.003,
        harmonics=((1.0, 1.0), (2.0, 0.25)),
    )

    events = (
        (0, tick_normal),
        (30, tick_normal),
        (60, tick_normal),
        (90, tick_last),
        (115, chime_end),
    )

    for offset_frames, sfx in events:
        start_idx = int(round(offset_frames * sample_rate / fps))
        for i, val in enumerate(sfx):
            pos = start_idx + i
            if 0 <= pos < total_samples:
                track[pos] += val
    return track


def main() -> int:
    episode_dir = Path(__file__).resolve().parent
    build_dir = episode_dir / "full-build"
    voice_path = build_dir / "voice.wav"
    timing_path = build_dir / "timing.json"
    out_path = build_dir / "voice-with-countdown.wav"

    if not voice_path.is_file() or not timing_path.is_file():
        print("缺少 voice.wav 或 timing.json", file=sys.stderr)
        return 1

    voice_sha = sha256_file(voice_path)
    if voice_sha != EXPECTED_VOICE_SHA256:
        raise AssertionError(f"voice.wav SHA-256 不匹配：期望 {EXPECTED_VOICE_SHA256}，实际 {voice_sha}")

    timing = json.loads(timing_path.read_text(encoding="utf-8"))
    fps = int(timing["fps"])
    if fps != 30:
        raise AssertionError(f"fps 异常：{fps}")

    pause_shots = [s for s in timing["shots"] if int(s.get("pauseFrames", 0)) > 0]
    actual_pause_meta = tuple(
        (int(s["id"]), int(s["from"]), int(s["speechEnd"]), int(s["pauseFrames"]))
        for s in pause_shots
    )
    if actual_pause_meta != EXPECTED_PAUSE_SHOTS:
        raise AssertionError(f"倒计时镜头校验失败：期望 {EXPECTED_PAUSE_SHOTS}，实际 {actual_pause_meta}")

    with wave.open(str(voice_path), "rb") as wf:
        nchannels = wf.getnchannels()
        sampwidth = wf.getsampwidth()
        framerate = wf.getframerate()
        nframes = wf.getnframes()
        raw_bytes = wf.readframes(nframes)

    if (nchannels, sampwidth, framerate) != (EXPECTED_CHANNELS, EXPECTED_SAMPWIDTH, EXPECTED_SAMPLE_RATE):
        raise AssertionError(
            f"WAV 参数不符：channels={nchannels}, sampwidth={sampwidth}, framerate={framerate}"
        )

    samples = array.array("h")
    samples.frombytes(raw_bytes)
    if sys.byteorder != "little":
        samples.byteswap()
    orig_samples = array.array("h", samples)

    samples_per_frame = framerate // fps
    if framerate % fps != 0:
        raise AssertionError(f"采样率 {framerate} 不能整除 fps {fps}")

    windows: list[tuple[int, int, int, float]] = []
    for shot_id, shot_from, speech_end, pause_frames in actual_pause_meta:
        global_start_frame = shot_from + speech_end
        start_sample = global_start_frame * samples_per_frame
        end_sample = (global_start_frame + pause_frames) * samples_per_frame
        sfx_track = build_countdown_track(framerate, fps, pause_frames)
        if len(sfx_track) != end_sample - start_sample:
            raise AssertionError("倒计时窗口样本数不一致")

        peak_abs = 0
        for idx, sfx_val in enumerate(sfx_track):
            pos = start_sample + idx
            mixed = int(round(samples[pos] + sfx_val * 32767.0))
            if mixed > 32767:
                mixed = 32767
            elif mixed < -32767:
                mixed = -32767
            samples[pos] = mixed
            abs_m = abs(mixed)
            if abs_m > peak_abs:
                peak_abs = abs_m

        peak_dbfs = 20.0 * math.log10(peak_abs / 32767.0) if peak_abs > 0 else float("-inf")
        if not (-20.0 <= peak_dbfs <= -10.0):
            raise AssertionError(f"第 {shot_id} 镜倒计时峰值越界：{peak_dbfs:.2f} dBFS")
        windows.append((shot_id, start_sample, end_sample, peak_dbfs))

    # 校验总样本数完全一致且窗口外逐样本零改动
    assert len(samples) == len(orig_samples), "总样本数发生变化"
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
        wf.setnchannels(EXPECTED_CHANNELS)
        wf.setsampwidth(EXPECTED_SAMPWIDTH)
        wf.setframerate(EXPECTED_SAMPLE_RATE)
        wf.writeframes(out_bytes.tobytes())

    out_sha = sha256_file(out_path)
    print(f"生成完成：{out_path}")
    print(f"总样本数：{len(samples)}（{len(samples) / framerate:.6f}s）")
    print(f"SHA-256：{out_sha}")
    for shot_id, ws, we, peak_dbfs in windows:
        print(
            f"第 {shot_id:02d} 镜倒计时：{ws / framerate:.3f}s – {we / framerate:.3f}s "
            f"（样本 {ws}..{we}），窗口峰值 {peak_dbfs:.2f} dBFS"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
