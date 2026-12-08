#!/usr/bin/env python3
"""用 Seed Audio 1.5 生成的第 08–10 镜干声构建 48 kHz 样片音轨（含倒计时木击滴答）、时间线与 SRT 字幕。"""

from __future__ import annotations

import array
import hashlib
import json
import math
from pathlib import Path
import subprocess
import sys
import wave

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE.parents[1] / "lesson"))
from prepare_voice import SAMPLE_RATE, letters, load_story, phrase_position, subtitle_cues, write_json

EXPECTED_AUDIO_SHA256 = "a88335ca9cafb2c22ea9575cdd89d1c93b89313449d138e3f56c8760a85bbd15"
EXPECTED_TIMINGS_SHA256 = "a0a4fb88ed52308db43e06bddcd4d2dfc0d41dc8df8bfd28f5a05a2ce7b6f83c"
TRAILING_TAIL_FRAMES = 15

ANIMATION_ANCHORS = {
    8: {
        "stretch": "把它的每个分量乘三",
        "keepRest": "问句和另外五段都保持原样",
        "baseScores": "原来五十四号的点积",
        "guess": "先猜一下",
    },
    9: {
        "dotWin": "是点积",
        "dotTriple": "变成约一点三三",
        "cosStay": "看余弦",
        "l2Drop": "再看欧氏距离",
        "summary": "只拉长同一根箭头",
    },
    10: {
        "hnsw": "分层可导航小世界图",
        "idxDef": "建了余弦索引",
        "defaultPlan": "在原来的设置下",
        "offMode": "尽量避开顺序扫描",
        "cosHit": "计划选了这条索引",
        "mismatch": "只把符号换成负内积",
        "costNote": "即使符号配对",
    },
}


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def decode_pcm_48k(audio_path: Path) -> bytes:
    return subprocess.check_output([
        "ffmpeg", "-nostdin", "-v", "error", "-xerror", "-i", str(audio_path),
        "-map", "0:a:0", "-ac", "1", "-ar", str(SAMPLE_RATE), "-f", "s16le", "pipe:1",
    ])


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


def split_items_by_shot(items, shots_with_text):
    grouped = []
    cursor = 0
    for shot, narration in shots_with_text:
        need = letters(narration)
        chunk = []
        collected = ""
        while cursor < len(items):
            item = items[cursor]
            chunk.append(item)
            collected += letters(item["char"])
            cursor += 1
            if len(collected) == len(need):
                while cursor < len(items) and not letters(items[cursor]["char"]):
                    chunk.append(items[cursor])
                    cursor += 1
                break
            if len(collected) > len(need):
                raise ValueError(f"第 {shot['id']:02d} 镜字符边界无法对齐：{collected[-20:]!r} vs {need[-20:]!r}")
        if collected != need:
            raise ValueError(f"第 {shot['id']:02d} 镜正文与原稿不符：{collected!r} != {need!r}")
        grouped.append((shot, narration, chunk))
    if cursor != len(items):
        raise ValueError(f"字级时标尾部存在多余字符：{''.join(i['char'] for i in items[cursor:])!r}")
    return grouped


def build_shot_timing(shot, narration, chunk, slice_start_sec, length, speech_end, fps):
    starts = {}
    heard = ""
    previous_end = 0.0
    duration = length / fps
    for item in chunk:
        start = max(0.0, item["start"] - slice_start_sec)
        end = max(start, item["end"] - slice_start_sec)
        if not (previous_end <= start <= end <= duration + 1 / SAMPLE_RATE):
            raise ValueError(f"第 {shot['id']:02d} 镜局部时标倒序或越界：{item}")
        previous_end = end
        norm = letters(item["char"])
        if norm:
            if start >= end:
                raise ValueError(f"第 {shot['id']:02d} 镜有声字时长为零：{item}")
            for i in range(len(norm)):
                starts[len(heard) + i] = start + (end - start) * (i / len(norm))
            heard += norm
    if heard != letters(narration):
        raise ValueError(f"第 {shot['id']:02d} 镜时标正文不一致")

    anchors = shot.get("anchors", {})
    events = {
        name: math.ceil(starts[phrase_position(name, phrase, narration, starts)] * fps)
        for name, phrase in anchors.items()
    }
    previous = -1
    for card in shot["cards"]:
        at = card["at"]
        frame = events[at] if isinstance(at, str) and at in events else (
            at if isinstance(at, int) else math.ceil(starts[phrase_position(at, at, narration, starts)] * fps)
        )
        if not (previous < frame < length):
            raise ValueError(f"第 {shot['id']:02d} 镜卡片 {card['label']} 起音异常：{frame}")
        previous = frame

    cues = subtitle_cues(narration, starts, length, fps)
    anim_events = {
        name: math.ceil(starts[phrase_position(name, phrase, narration, starts)] * fps)
        for name, phrase in ANIMATION_ANCHORS.get(shot["id"], {}).items()
    }
    if shot.get("pauseFrames", 0) > 0:
        anim_events["countdownStart"] = speech_end

    return {
        "id": shot["id"],
        "length": length,
        "speechEnd": speech_end,
        "pauseFrames": shot.get("pauseFrames", 0),
        "cues": cues,
        "events": events,
        "sourceSha256": EXPECTED_AUDIO_SHA256,
        "voiceSettings": {
            "anchors": anchors,
            "pauseFrames": shot.get("pauseFrames", 0),
            "calibration": shot.get("calibration"),
        },
    }, anim_events


def fmt_srt_time(seconds: float) -> str:
    ms = round(seconds * 1000)
    h, rem = divmod(ms, 3600000)
    m, rem = divmod(rem, 60000)
    s, ms = divmod(rem, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def write_srt(timeline: dict, srt_path: Path) -> None:
    fps = timeline["fps"]
    lines = []
    idx = 1
    for shot in timeline["shots"]:
        for cue in shot["cues"]:
            start = (shot["from"] + cue["from"]) / fps
            end = (shot["from"] + cue["to"]) / fps
            lines.append(f"{idx}\n{fmt_srt_time(start)} --> {fmt_srt_time(end)}\n{cue['text']}\n")
            idx += 1
    srt_path.parent.mkdir(parents=True, exist_ok=True)
    srt_path.write_text("\n".join(lines), encoding="utf-8")


def overlay_countdown_sfx(raw_wav: Path, out_wav: Path, timeline: dict) -> None:
    fps = int(timeline["fps"])
    with wave.open(str(raw_wav), "rb") as wf:
        assert (wf.getnchannels(), wf.getsampwidth(), wf.getframerate()) == (1, 2, SAMPLE_RATE)
        raw_bytes = wf.readframes(wf.getnframes())

    samples = array.array("h")
    samples.frombytes(raw_bytes)
    if sys.byteorder != "little":
        samples.byteswap()
    orig_samples = array.array("h", samples)
    samples_per_frame = SAMPLE_RATE // fps

    windows = []
    for shot in timeline["shots"]:
        pause_frames = int(shot.get("pauseFrames", 0))
        if pause_frames <= 0:
            continue
        g_start = int(shot["from"]) + int(shot["speechEnd"])
        ws = g_start * samples_per_frame
        we = (g_start + pause_frames) * samples_per_frame
        sfx_track = build_countdown_track(SAMPLE_RATE, fps, pause_frames)
        peak_abs = 0
        for idx, val in enumerate(sfx_track):
            pos = ws + idx
            mixed = max(-32767, min(32767, int(round(samples[pos] + val * 32767.0))))
            samples[pos] = mixed
            peak_abs = max(peak_abs, abs(mixed))
        peak_dbfs = 20.0 * math.log10(peak_abs / 32767.0)
        assert -20.0 <= peak_dbfs <= -10.0, f"倒计时音效峰值异常：{peak_dbfs:.2f} dBFS"
        windows.append((shot["id"], ws, we, peak_dbfs))

    in_window = [False] * len(samples)
    for _, ws, we, _ in windows:
        for i in range(ws, we):
            in_window[i] = True
    for i in range(len(samples)):
        if not in_window[i] and samples[i] != orig_samples[i]:
            raise AssertionError(f"倒计时窗口外样本 {i} 被修改")

    out_bytes = array.array("h", samples)
    if sys.byteorder != "little":
        out_bytes.byteswap()
    with wave.open(str(out_wav), "wb") as wf:
        wf.setparams((1, 2, SAMPLE_RATE, 0, "NONE", "not compressed"))
        wf.writeframes(out_bytes.tobytes())

    for sid, ws, we, peak in windows:
        print(f"第 {sid:02d} 镜木击倒计时：{ws / SAMPLE_RATE:.3f}s – {we / SAMPLE_RATE:.3f}s，峰值 {peak:.2f} dBFS（窗口外零改动）")


def main() -> None:
    voice_dir = HERE / "sample-voice"
    audio_path = voice_dir / "narration.wav"
    timings_path = voice_dir / "word-timings.jsonl"
    if sha256_file(audio_path) != EXPECTED_AUDIO_SHA256:
        raise ValueError("narration.wav SHA-256 与预期不符")
    if sha256_file(timings_path) != EXPECTED_TIMINGS_SHA256:
        raise ValueError("word-timings.jsonl SHA-256 与预期不符")

    items = [json.loads(line) for line in timings_path.read_text(encoding="utf-8").splitlines() if line.strip()]
    prev_end = 0.0
    for item in items:
        if not (0.0 <= prev_end <= item["start"] <= item["end"]):
            raise ValueError(f"时标倒序：{item}")
        prev_end = item["end"]

    fps, shots_with_text = load_story(HERE / "story.json", [8, 9, 10])
    grouped = split_items_by_shot(items, shots_with_text)

    pcm_all = decode_pcm_48k(audio_path)
    total_samples = len(pcm_all) // 2
    frame_samples = SAMPLE_RATE // fps

    cuts = [0]
    for i in range(len(grouped) - 1):
        mid = (grouped[i][2][-1]["end"] + grouped[i + 1][2][0]["start"]) / 2
        cuts.append(round(mid * SAMPLE_RATE))
    cuts.append(total_samples)

    build_dir = HERE / "sample-build"
    build_dir.mkdir(parents=True, exist_ok=True)
    voice_raw = build_dir / "voice-dry.wav"
    voice_out = build_dir / "voice.wav"

    timeline = {"fps": fps, "durationInFrames": 0, "shots": []}
    anim_map = {}
    with wave.open(str(voice_raw), "wb") as wav:
        wav.setparams((1, 2, SAMPLE_RATE, 0, "NONE", "not compressed"))
        for idx, (shot, narration, chunk) in enumerate(grouped):
            s_start, s_end = cuts[idx], cuts[idx + 1]
            pcm_slice = pcm_all[s_start * 2:s_end * 2]
            speech_frames = math.ceil((s_end - s_start) / frame_samples)
            if shot.get("pauseFrames", 0) > 0:
                speech_end = speech_frames
                length = speech_end + shot["pauseFrames"]
            else:
                length = speech_frames + TRAILING_TAIL_FRAMES
                speech_end = length
            padded = pcm_slice.ljust(length * frame_samples * 2, b"\0")
            wav.writeframes(padded)

            timing, anim_events = build_shot_timing(shot, narration, chunk, s_start / SAMPLE_RATE, length, speech_end, fps)
            anim_map[str(shot["id"])] = anim_events
            start_frame = timeline["durationInFrames"]
            timing["from"] = start_frame
            timing["to"] = start_frame + length
            timeline["durationInFrames"] = timing["to"]
            timeline["shots"].append(timing)

            print(
                f"第 {shot['id']:02d} 镜：{timing['from'] / fps:05.2f}s – {timing['to'] / fps:05.2f}s"
                f"（{length} 帧，speechEnd={speech_end}），动画锚点={anim_events}"
            )

    overlay_countdown_sfx(voice_raw, voice_out, timeline)
    timeline["audioSha256"] = sha256_file(voice_out)
    write_json(build_dir / "timing.json", timeline)
    write_json(build_dir / "animation-events.json", anim_map)
    write_json(build_dir / "lesson.json", {
        "design": "../story.json",
        "shotIds": [8, 9, 10],
        "audio": "voice.wav",
        "timing": {"file": "timing.json"},
    })
    srt_path = ROOT / "dist/样片/第17课/Knowly-第17课-模长反转与索引失配-带声样片.srt"
    write_srt(timeline, srt_path)
    print(f"样片总时长：{timeline['durationInFrames'] / fps:.2f}s（{timeline['durationInFrames']} 帧）")
    print(f"voice.wav sha256: {timeline['audioSha256']}")
    print(f"已写入字幕：{srt_path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
