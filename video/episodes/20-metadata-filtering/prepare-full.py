#!/usr/bin/env python3
"""构建第 20 课全 8 镜 48 kHz 音轨（1.25x 紧致节奏）、时间线、动画锚点与中文字幕 SRT。"""
from __future__ import annotations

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

SPEED_FACTOR = 1.25
TRAILING_TAIL_FRAMES = 10
LEAD_IN_SEC = 0.10
TAIL_OUT_SEC = 0.18

BATCH_DEFS = [
    {"name": "part1", "dir": HERE / "full-voice/part1", "shot_ids": [1, 2, 3, 4]},
    {"name": "part2", "dir": HERE / "full-voice/part2", "shot_ids": [5, 6, 7, 8]},
]

ANIMATION_ANCHORS = {
    1: {
        "hookSql": "给 pgvector 的向量搜索加了一句再普通不过的 WHERE 过滤",
        "valid120": "库里明明有一百二十条有效文档",
        "zeroHit": "LIMIT 十居然直接返回零条",
        "noFilter": "不加过滤呢",
        "allLegacy": "搜出来的十条全是已废弃的历史旧稿",
        "realBench": "这不是云评测",
        "benchEnv": "本地 PostgreSQL 17 加 pgvector 0.8.4",
        "benchScale": "两万条 1024 维向量上跑出来的实测结果",
    },
    2: {
        "defineMeta": "先把 Metadata 元数据用一句话说清楚",
        "archiveTag": "就是贴在每段知识向量旁边的档案标签",
        "tagList": "比如来源知识库、生效状态",
        "librarySpine": "你可以把它想象成图书馆书脊上的分类号",
        "semanticOnly": "向量只管找意思最像的",
        "realQuery": "在真实问句",
        "pollutedTop10": "纯 HNSW 召回的前十条全被历史归档废稿占满",
        "zeroValid": "有效现行文档零条",
        "kickedOut": "真正管用的五十六号",
    },
    3: {
        "whyZero": "那加上 WHERE 来源等于现行库",
        "postFilter": "根因在于 pgvector 默认走的是后过滤",
        "iterOff": "而且迭代扫描参数 hnsw.iterative_scan 默认关闭",
        "ignoreWhere": "HNSW 先不管你的 WHERE 条件",
        "grab40": "按默认 ef_search 等于四十",
        "sieveWhere": "然后再用元数据条件过筛",
        "emptyResult": "这四十个候选筛完一条不剩",
        "broad20": "就算把条件放宽到占全库百分之二十的四千条有效数据",
        "allUnder": "三十次查询依然三十次全部凑不齐十条",
        "recallCrash": "平均只返回二点三七条",
    },
    4: {
        "oneLineFix": "先看零改表、一行 SQL 就能生效的解法",
        "setRelaxed": "执行 SET hnsw.iterative_scan 等于 relaxed_order",
        "autoExpand": "如果第一轮四十个邻居筛不够十条",
        "untilFull": "直到凑满或者触达扫描上限",
        "broadFull": "还是刚才占全库百分之二十的宽松过滤",
        "recall99": "前十召回率从百分之二十三点七直接拉升到百分之九十九",
        "fast15x": "中位耗时只要零点三八四毫秒",
    },
    5: {
        "notSilver": "先别急着把它当万能银弹",
        "costRise": "过滤条件越严、命中的目标越少",
        "strict0p6": "我们继续把过滤收紧到全库百分之零点六",
        "canFill10": "开启迭代扫描虽然能凑满十条",
        "wanderBlocks": "搜索探针在两万个节点里反复绕路扩搜",
        "read24k": "硬生生多读了两万四千零四页",
        "slow19x": "耗时飙到十四点五三毫秒",
        "narrow0p15": "如果再叠加 JSONB 标签收紧到全库百分之零点一五",
        "explode43ms": "迭代扫描要硬读六万五千零四十五页",
        "boom43": "耗时直接炸到四十三点一六毫秒",
    },
    6: {
        "partialName": "第一种杀手锏叫 Partial Index",
        "bizSlice": "既然业务里九成查询都只查现行生效库",
        "partialSql": "建索引时直接把 WHERE source_group 等于 kb_offline",
        "writeCreateIdx": "status 等于 active 写进 CREATE INDEX 里",
        "miniGraph": "PostgreSQL 只为这一百二十条有效向量单独修一张迷你 HNSW 小图",
        "tinySize": "索引体积从五十二点一兆骤降到零点三二兆",
        "build18ms": "建图只要十八毫秒",
        "fast202x": "实测查询中位耗时降到零点零七二毫秒",
        "recall100": "前十召回率直接拉满百分之百",
    },
    7: {
        "manyFilters": "那如果过滤条件千变万化",
        "preFilterRoute": "这时候别硬走向量图",
        "splitSchema": "把高频固定字段拆成独立标量列建 B-Tree 索引",
        "ginIndex": "把灵活扩展标签放进 JSONB 建 jsonb_path_ops 的 GIN 索引",
        "narrow30": "还是那组只剩三十条的极窄 JSONB 过滤",
        "bitmap30": "PostgreSQL 先用 B-Tree 和 GIN 位图扫描瞬间框出三十条候选",
        "exact30": "再对这三十条直接算精确余弦距离",
        "blocks298": "总共只读两百九十八页",
        "fast608x": "耗时只要零点零七一毫秒",
        "always100": "而且召回率永远是百分之百",
    },
    8: {
        "verifyBack": "回到开场问句",
        "withFilter": "用 Partial HNSW 或开启迭代扫描加上现行库元数据过滤",
        "hitRow56": "系统稳稳把五十六号",
        "openOriginal": "核对原文",
        "readManual": "只有断网前已经下载的附件能离线打开",
        "blockLegacy": "彻底挡住历史废稿干扰",
        "tier1": "工程抄作业记住这三条分档口诀",
        "tier1Rule": "全局 HNSW 加 SET hnsw.iterative_scan",
        "relaxedCmd": "iterative_scan 等于 relaxed_order",
        "tier2": "高频固定租户或状态切面",
        "tier3": "极窄条件筛完只剩几百条以内",
        "tier3Cmd": "用标量 B-Tree 加 JSONB GIN 先筛再精确排序",
        "pinnedSql": "完整三套建索引、开启迭代扫描和压测 SQL 我已经放到置顶评论",
        "collectCta": "做 RAG 随时收藏抄作业",
        "debate": "你现在的元数据过滤是全塞一个 JSONB 字段",
        "orBtree": "还是把核心状态拆成独立列加了 B-Tree",
        "commentCta": "评论区聊聊你的表结构",
    },
}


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

    return {
        "id": shot["id"],
        "length": length,
        "speechEnd": speech_end,
        "pauseFrames": 0,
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
            grouped = split_items_by_shot(items, shots_with_text)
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
                length = speech_frames + TRAILING_TAIL_FRAMES
                speech_end = length
                padded = pcm_slice.ljust(length * frame_samples * 2, b"\0")
                wav.writeframes(padded)

                timing, anim_events = build_shot_timing(
                    shot, narration, chunk, s_start / SAMPLE_RATE, length, speech_end, fps, wav_sha,
                )
                anim_map[str(shot["id"])] = anim_events
                start_frame = timeline["durationInFrames"]
                timing["from"] = start_frame
                timing["to"] = start_frame + length
                timeline["durationInFrames"] = timing["to"]
                timeline["shots"].append(timing)

                print(
                    f"第 {shot['id']:02d} 镜：{timing['from'] / fps:06.2f}s – {timing['to'] / fps:06.2f}s"
                    f"（{length} 帧）"
                )

    timeline["audioSha256"] = sha256_file(voice_out)
    write_json(build_dir / "timing.json", timeline)
    write_json(build_dir / "animation-events.json", anim_map)
    srt_path = ROOT / "lessons/20-metadata-filtering/中文字幕-完整审片.srt"
    write_srt(timeline, srt_path)
    total_cues = sum(len(s["cues"]) for s in timeline["shots"])
    print(f"全片总时长：{timeline['durationInFrames'] / fps:.2f}s（{timeline['durationInFrames']} 帧，{total_cues} 条字幕）")
    print(f"voice-full.wav sha256: {timeline['audioSha256']}")
    print(f"SRT sha256: {sha256_file(srt_path)}")


if __name__ == "__main__":
    main()
