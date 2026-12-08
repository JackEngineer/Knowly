#!/usr/bin/env python3
"""构建第 17 课全 12 镜 48 kHz 音轨（含第 06、08 镜木击倒计时）、时间线、动画锚点与中文字幕 SRT。"""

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

TRAILING_TAIL_FRAMES = 15

BATCHES = [
    {
        "name": "part1",
        "dir": HERE / "full-voice/part1",
        "shot_ids": [1, 2, 3, 4, 5, 6, 7],
        "wav_sha256": "707f1e4ea860e1d66bfa65427a4c900cbefce748fb437c1d083e3cb9e31cc10b",
        "timings_sha256": "43b9119f20e55ff8ef7c93495b0ab2c7e54c2eb03cd288e9fc4e90bda11ead0e",
    },
    {
        "name": "sample",
        "dir": HERE / "sample-voice",
        "shot_ids": [8, 9, 10],
        "wav_sha256": "a88335ca9cafb2c22ea9575cdd89d1c93b89313449d138e3f56c8760a85bbd15",
        "timings_sha256": "a0a4fb88ed52308db43e06bddcd4d2dfc0d41dc8df8bfd28f5a05a2ce7b6f83c",
    },
    {
        "name": "part2",
        "dir": HERE / "full-voice/part2",
        "shot_ids": [11, 12],
        "wav_sha256": "f58d2320595b544e183c1eb47f3656ba6aa5d945e9a544506aa5b213a87e565f",
        "timings_sha256": "68709ae142569fe41ae9c671b81d1f78a5d24b437d09ed100ca784d3c446cc02",
    },
]

ANIMATION_ANCHORS = {
    1: {"ops": "pgvector 还支持", "q1": "同一个问题", "q2": "如果只换查询符号"},
    2: {"course": "第十七课", "topic": "对比三种给片段排序的方法"},
    3: {"arrow": "从原点出发的箭头", "cosine": "第一种方法叫余弦距离", "angle": "夹角越小", "stretch": "沿原方向拉长"},
    4: {"dot": "第二种叫点积", "neg": "pgvector 的", "l2": "第三种叫 L2"},
    5: {"query": "我们问的还是", "ollama": "交给本机 Ollama", "norm1": "实测七个模长", "half": "上一课在库里读的是半精度向量"},
    6: {"cond": "对这六段文字", "three": "按夹角", "guess": "第一名会变吗"},
    7: {"same": "实测六条的顺序都一样", "why": "想象把所有箭头的长度都固定为一", "formula": "这时点积等于余弦相似度", "num56": "拿五十六号对照"},
    8: {"stretch": "把它的每个分量乘三", "keepRest": "问句和另外五段都保持原样", "baseScores": "原来五十四号的点积", "guess": "先猜一下"},
    9: {"dotWin": "是点积", "dotTriple": "变成约一点三三", "cosStay": "看余弦", "l2Drop": "再看欧氏距离", "summary": "只拉长同一根箭头"},
    10: {"hnsw": "分层可导航小世界图", "idxDef": "建了余弦索引", "defaultPlan": "在原来的设置下", "offMode": "尽量避开顺序扫描", "cosHit": "计划选了这条索引", "mismatch": "只把符号换成负内积", "costNote": "即使符号配对"},
    11: {"top56": "排第一的是五十六号", "orig": "我们核对原文", "highlight": "只有断网前已下载的附件", "dotCheck": "如果想改用点积", "idxCheck": "如果还想用 HNSW"},
    12: {"six": "这次只有六段文字", "scale": "知识库涨到几十万段", "next": "下一课"},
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


def build_shot_timing(shot, narration, chunk, slice_start_sec, length, speech_end, fps, source_sha):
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
        "sourceSha256": source_sha,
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
    build_dir = HERE / "full-build"
    build_dir.mkdir(parents=True, exist_ok=True)
    voice_dry = build_dir / "voice.wav"
    voice_sfx = build_dir / "voice-with-countdown.wav"

    fps, all_shots_with_text = load_story(HERE / "story.json", list(range(1, 13)))
    by_id = {shot["id"]: (shot, narration) for shot, narration in all_shots_with_text}
    frame_samples = SAMPLE_RATE // fps

    timeline = {"fps": fps, "durationInFrames": 0, "shots": []}
    anim_map = {}

    with wave.open(str(voice_dry), "wb") as wav:
        wav.setparams((1, 2, SAMPLE_RATE, 0, "NONE", "not compressed"))
        for batch in BATCHES:
            audio_path = batch["dir"] / "narration.wav"
            timings_path = batch["dir"] / "word-timings.jsonl"
            if sha256_file(audio_path) != batch["wav_sha256"]:
                raise ValueError(f"{batch['name']} narration.wav SHA-256 不符")
            if sha256_file(timings_path) != batch["timings_sha256"]:
                raise ValueError(f"{batch['name']} word-timings.jsonl SHA-256 不符")

            items = [json.loads(line) for line in timings_path.read_text(encoding="utf-8").splitlines() if line.strip()]
            prev_end = 0.0
            for item in items:
                if not (0.0 <= prev_end <= item["start"] <= item["end"]):
                    raise ValueError(f"{batch['name']} 时标倒序：{item}")
                prev_end = item["end"]

            shots_with_text = [by_id[sid] for sid in batch["shot_ids"]]
            grouped = split_items_by_shot(items, shots_with_text)
            pcm_all = decode_pcm_48k(audio_path)
            total_samples = len(pcm_all) // 2

            cuts = [0]
            for i in range(len(grouped) - 1):
                mid = (grouped[i][2][-1]["end"] + grouped[i + 1][2][0]["start"]) / 2
                cuts.append(round(mid * SAMPLE_RATE))
            cuts.append(total_samples)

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

                timing, anim_events = build_shot_timing(
                    shot, narration, chunk, s_start / SAMPLE_RATE, length, speech_end, fps, batch["wav_sha256"],
                )
                anim_map[str(shot["id"])] = anim_events
                start_frame = timeline["durationInFrames"]
                timing["from"] = start_frame
                timing["to"] = start_frame + length
                timeline["durationInFrames"] = timing["to"]
                timeline["shots"].append(timing)

                print(
                    f"第 {shot['id']:02d} 镜：{timing['from'] / fps:06.2f}s – {timing['to'] / fps:06.2f}s"
                    f"（{length} 帧，speechEnd={speech_end}）"
                )

    overlay_countdown_sfx(voice_dry, voice_sfx, timeline)
    timeline["audioSha256"] = sha256_file(voice_sfx)
    write_json(build_dir / "timing.json", timeline)
    write_json(build_dir / "animation-events.json", anim_map)
    srt_path = ROOT / "lessons/17-vector-distance-metrics/中文字幕-完整审片.srt"
    write_srt(timeline, srt_path)
    total_cues = sum(len(s["cues"]) for s in timeline["shots"])
    print(f"全片总时长：{timeline['durationInFrames'] / fps:.2f}s（{timeline['durationInFrames']} 帧，{total_cues} 条字幕）")
    print(f"voice-with-countdown.wav sha256: {timeline['audioSha256']}")
    print(f"SRT sha256: {sha256_file(srt_path)}")


if __name__ == "__main__":
    main()
