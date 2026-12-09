#!/usr/bin/env python3
"""构建第 22 课全 8 镜 48 kHz 音轨（1.25x 紧致节奏 + 第 4 镜 3 秒克制木击倒计时）、时间线、动画锚点与中文字幕 SRT。"""
from __future__ import annotations

import hashlib
import json
import math
from pathlib import Path
import struct
import subprocess
import sys
import wave

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE.parents[1] / "lesson"))
from prepare_voice import SAMPLE_RATE, letters, load_story, phrase_position, subtitle_cues, write_json

SPEED_FACTOR = 1.25
TRAILING_TAIL_FRAMES = 10
LEAD_IN_SEC = 0.14
TAIL_OUT_SEC = 0.24

BATCH_DEFS = [
    {"name": "part1", "dir": HERE / "full-voice/part1", "shot_ids": [1, 2, 3, 4], "allow_tail": False},
    {"name": "part2", "dir": HERE / "full-voice/part2", "shot_ids": [5, 6, 7], "allow_tail": True},
    {"name": "part3", "dir": HERE / "full-voice/part3", "shot_ids": [8], "allow_tail": False},
]


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def decode_pcm_48k_fast(audio_path: Path) -> bytes:
    return subprocess.check_output([
        "ffmpeg", "-nostdin", "-v", "error", "-xerror", "-i", str(audio_path),
        "-map", "0:a:0", "-af", f"atempo={SPEED_FACTOR}",
        "-ac", "1", "-ar", str(SAMPLE_RATE), "-f", "s16le", "pipe:1",
    ])


def find_batch_files(batch_dir: Path) -> tuple[Path, Path]:
    wavs = sorted(batch_dir.glob("*.wav"))
    jsonls = sorted(batch_dir.glob("*.jsonl"))
    if len(wavs) != 1 or len(jsonls) != 1:
        raise FileNotFoundError(f"{batch_dir} 需且仅需 1 个 wav 和 1 个 jsonl，实际：{wavs}, {jsonls}")
    return wavs[0], jsonls[0]


def make_woodblock_pause_pcm(pause_frames: int, fps: int) -> bytes:
    """生成克制的木击滴答声停顿音轨（每秒 1 击，短衰减低频木块音色，避开刺耳蜂鸣）。"""
    total_samples = pause_frames * (SAMPLE_RATE // fps)
    buf = [0] * total_samples
    seconds_count = max(1, pause_frames // fps)
    click_len = int(0.055 * SAMPLE_RATE)
    for sec in range(seconds_count):
        offset = int((sec + 0.18) * SAMPLE_RATE)
        freq = 390.0 if sec < seconds_count - 1 else 460.0
        for i in range(click_len):
            idx = offset + i
            if idx >= total_samples:
                break
            t = i / SAMPLE_RATE
            env = math.exp(-t * 68.0) * (1.0 - math.exp(-t * 900.0))
            sample = (
                0.72 * math.sin(2.0 * math.pi * freq * t)
                + 0.28 * math.sin(2.0 * math.pi * (freq * 1.52) * t)
            )
            buf[idx] = max(-32767, min(32767, int(sample * env * 6200)))
    return struct.pack(f"<{total_samples}h", *buf)


def split_items_by_shot(items, shots_with_text, allow_tail=False):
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
    if not allow_tail and cursor != len(items):
        raise ValueError(f"字级时标尾部存在多余字符：{''.join(i['char'] for i in items[cursor:])!r}")
    return grouped


def build_shot_timing(shot, narration, chunk, slice_start_sec, length, speech_end, pause_frames, fps, source_sha):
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
    if pause_frames > 0:
        events["countdownStart"] = speech_end
    cues = subtitle_cues(narration, starts, length, fps)

    return {
        "id": shot["id"],
        "length": length,
        "speechEnd": speech_end,
        "pauseFrames": pause_frames,
        "cues": cues,
        "events": events,
        "sourceSha256": source_sha,
    }, events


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


def main() -> None:
    build_dir = HERE / "full-build"
    build_dir.mkdir(parents=True, exist_ok=True)
    voice_out = build_dir / "voice-full.wav"

    fps, all_shots_with_text = load_story(HERE / "story.json", list(range(1, 9)))
    by_id = {shot["id"]: (shot, narration) for shot, narration in all_shots_with_text}
    frame_samples = SAMPLE_RATE // fps

    timeline = {"fps": fps, "durationInFrames": 0, "shots": []}
    anim_map = {}

    with wave.open(str(voice_out), "wb") as wav:
        wav.setparams((1, 2, SAMPLE_RATE, 0, "NONE", "not compressed"))
        for batch in BATCH_DEFS:
            audio_path, timings_path = find_batch_files(batch["dir"])
            wav_sha = sha256_file(audio_path)

            raw_lines = [l for l in timings_path.read_text(encoding="utf-8").splitlines() if l.strip()]
            assert not any("☃" in l for l in raw_lines), f"{batch['name']} 含 ☃ 异常占位符"
            raw_items = [json.loads(line) for line in raw_lines]
            items = [
                {
                    "char": it["char"],
                    "start": it["start"] / SPEED_FACTOR,
                    "end": it["end"] / SPEED_FACTOR,
                }
                for it in raw_items
            ]
            prev_end = 0.0
            for item in items:
                if not (0.0 <= prev_end <= item["start"] <= item["end"]):
                    raise ValueError(f"{batch['name']} 时标倒序：{item}")
                prev_end = item["end"]

            shots_with_text = [by_id[sid] for sid in batch["shot_ids"]]
            grouped = split_items_by_shot(items, shots_with_text, allow_tail=batch.get("allow_tail", False))
            pcm_all = decode_pcm_48k_fast(audio_path)
            total_samples = len(pcm_all) // 2

            for idx, (shot, narration, chunk) in enumerate(grouped):
                prev_limit = 0.0 if idx == 0 else (grouped[idx - 1][2][-1]["end"] + chunk[0]["start"]) / 2
                next_limit = (total_samples / SAMPLE_RATE) if idx == len(grouped) - 1 else (chunk[-1]["end"] + grouped[idx + 1][2][0]["start"]) / 2
                s_start_sec = max(prev_limit, chunk[0]["start"] - LEAD_IN_SEC)
                s_end_sec = min(next_limit, chunk[-1]["end"] + TAIL_OUT_SEC)
                s_start = round(s_start_sec * SAMPLE_RATE)
                s_end = round(s_end_sec * SAMPLE_RATE)
                pcm_slice = pcm_all[s_start * 2:s_end * 2]
                speech_frames = math.ceil((s_end - s_start) / frame_samples)
                pause_frames = int(shot.get("pauseFrames", 0))
                if pause_frames > 0:
                    speech_end = speech_frames + 4
                    length = speech_end + pause_frames
                    padded = pcm_slice.ljust(speech_end * frame_samples * 2, b"\0")
                    padded += make_woodblock_pause_pcm(pause_frames, fps)
                else:
                    length = speech_frames + TRAILING_TAIL_FRAMES
                    speech_end = length
                    padded = pcm_slice.ljust(length * frame_samples * 2, b"\0")
                wav.writeframes(padded)

                timing, anim_events = build_shot_timing(
                    shot, narration, chunk, s_start / SAMPLE_RATE, length, speech_end, pause_frames, fps, wav_sha,
                )
                anim_map[str(shot["id"])] = anim_events
                start_frame = timeline["durationInFrames"]
                timing["from"] = start_frame
                timing["to"] = start_frame + length
                timeline["durationInFrames"] = timing["to"]
                timeline["shots"].append(timing)

                print(
                    f"第 {shot['id']:02d} 镜：{timing['from'] / fps:06.2f}s – {timing['to'] / fps:06.2f}s"
                    f"（{length} 帧，停顿 {pause_frames} 帧）"
                )

    timeline["audioSha256"] = sha256_file(voice_out)
    # 在全片关键镜头重击点叠加克制机械/低频 SFX（窗口外旁白逐样本不变）
    sfx_defs = [
        (1, "addInstr", 0, 520, 320, 0.08, 3200),
        (1, "rankWin", 6, 180, 62, 0.24, 4800),
        (1, "collapse021", 4, 145, 42, 0.40, 5800),
        (2, "drop021", 4, 145, 42, 0.40, 5600),
        (3, "rank54", 4, 175, 58, 0.22, 4400),
        (4, "prependInstr", 0, 520, 320, 0.08, 3200),
        (5, "revealWin", 4, 190, 68, 0.22, 4600),
        (5, "docDrop", 4, 150, 46, 0.34, 5200),
    ]
    with wave.open(str(voice_out), "rb") as r:
        raw_audio = r.readframes(r.getnframes())
    samples = list(struct.unpack(f"<{len(raw_audio) // 2}h", raw_audio))
    shot_from = {s["id"]: s["from"] for s in timeline["shots"]}
    for sid, key, offset_f, f0, f1, dur, amp in sfx_defs:
        ev_map = anim_map.get(str(sid), {})
        if key not in ev_map:
            continue
        sec = (shot_from[sid] + ev_map[key] + offset_f) / fps
        start = int(sec * SAMPLE_RATE)
        count = int(dur * SAMPLE_RATE)
        for i in range(count):
            idx = start + i
            if idx >= len(samples):
                break
            t = i / SAMPLE_RATE
            freq = f0 + (f1 - f0) * (t / dur)
            env = math.exp(-t * (6.0 / dur)) * (1.0 - math.exp(-t * 600.0))
            val = int(math.sin(2.0 * math.pi * freq * t) * env * amp)
            samples[idx] = max(-32767, min(32767, samples[idx] + val))
    with wave.open(str(voice_out), "wb") as w:
        w.setparams((1, 2, SAMPLE_RATE, 0, "NONE", "not compressed"))
        w.writeframes(struct.pack(f"<{len(samples)}h", *samples))
    timeline["audioSha256"] = sha256_file(voice_out)
    write_json(build_dir / "timing.json", timeline)
    write_json(build_dir / "animation-events.json", anim_map)
    srt_path = ROOT / "lessons/22-query-embedding/中文字幕-完整审片.srt"
    write_srt(timeline, srt_path)
    total_cues = sum(len(s["cues"]) for s in timeline["shots"])
    print(f"全片总时长：{timeline['durationInFrames'] / fps:.2f}s（{timeline['durationInFrames']} 帧，{total_cues} 条字幕）")
    print(f"voice-full.wav sha256: {timeline['audioSha256']}")
    print(f"SRT sha256: {sha256_file(srt_path)}")


if __name__ == "__main__":
    main()
