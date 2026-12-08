#!/usr/bin/env python3
"""构建第 19 课全 8 镜 48 kHz 音轨（1.25x 紧致节奏）、时间线、动画锚点与中文字幕 SRT。"""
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
        "hookStart": "把 pgvector 的 HNSW",
        "doubleParam": "参数 m 和 ef_construction 直接翻倍",
        "buildSlow": "建索引慢了将近三倍",
        "querySlow": "查询耗时反而暴涨百分之六十二",
        "recallTiny": "结果召回率只多了百分之零点三",
        "realBench": "这不是云评测",
        "benchScale": "本地两万条 1024 维向量上跑出来的实测结果",
    },
    2: {
        "whyFast": "为什么 HNSW 默认配置就能比全表扫描快一百四十五倍",
        "oneSentence": "先用一句话说清它是什么",
        "hnswName": "HNSW 中文叫分层可导航小世界图",
        "transit": "高铁、地铁加步行的四层立体路网",
        "m16Example": "以默认 m 等于十六",
        "layer3": "最顶层第三层只留五个枢纽节点",
        "jumpRegion": "先跨城大跳锁定片区",
        "layer21": "往下第二层七十八个节点",
        "narrowDown": "逐层收紧范围",
        "layer0": "最后落到最底层两万个节点精细找邻居",
    },
    3: {
        "planIntro": "硬核证据直接看数据库执行计划",
        "pgEnv": "在本地 PostgreSQL 17 加 pgvector 0.8.4 上",
        "seqBlocks": "精确全表扫描每次要硬读十八万零五百七十六个数据页",
        "seqMs": "中位耗时二十六点一四毫秒",
        "hnswBlocks": "走 HNSW 索引只读一千零四十八个数据页",
        "cutIo": "直接砍掉百分之九十九点四的读页量",
        "hnswMs": "耗时降到零点一八毫秒",
    },
    4: {
        "howChoose": "那建索引时",
        "mRole": "m 控制每个节点最多连几条路",
        "efcRole": "ef_construction 控制建图时花多大功夫挑邻居",
        "fixedEf": "固定查询参数 ef_search 等于四十",
        "fourConfigs": "我们实测了四组真实配置",
    },
    5: {
        "thinIntro": "先看瘦图翻车组",
        "m4Speed": "m 设为四、ef_construction 设为十六",
        "m4FastQuery": "查询快到零点一零七毫秒",
        "deadEnd": "搜索一跳就卡死在局部死胡同",
        "m4Crash": "前十召回率直接崩到百分之十七",
        "m4Zero": "三十次查询零次全中",
        "m8StillBad": "加到 m 等于八、ef_construction 等于三十二",
        "m8Worst": "最差一次依然一条没中",
    },
    6: {
        "sweetIntro": "再看默认甜点组和盲目翻倍组",
        "m16Sweet": "官方默认 m 等于十六、ef_construction 等于六十四",
        "m16Query": "查询零点一八毫秒",
        "m16Recall": "前十召回率直接飙到百分之九十九点七",
        "m16Perf": "三十次里二十九次全中",
        "m32Build": "把参数翻倍到 m 等于三十二",
        "m32SlowBuild": "建图耗时暴涨到十七点八一秒",
        "m32Neighbors": "每跳要算的邻居变多",
        "m32Query": "查询反而慢到零点二九二毫秒",
        "m32Gain": "换来的召回率只从百分之九十九点七涨到百分之百",
        "m32Tiny": "仅多出零点三个百分点",
    },
    7: {
        "memPit": "比盲目拉满 m 更隐蔽的翻车坑",
        "sameM16": "同样建 m 等于十六的索引",
        "mem256": "把建图内存给够二百五十六兆",
        "mem16": "如果内存只有十六兆",
        "tuple6074": "插到第六千零七十四条向量时",
        "pgNotice": "PostgreSQL 直接弹出真实警告",
        "spillDisk": "开始频繁溢写",
        "slow547": "建索引时间瞬间飙到三十三点九七秒",
    },
    8: {
        "defaultMem": "用默认甜点配置加上足够建图内存",
        "verifyQuery": "回到开场实测问句",
        "questionText": "附件没提前下载",
        "hitTop3": "稳稳命中和精确搜索完全一致的前三名",
        "manualCheck": "核对五十六号",
        "offlineRule": "只有断网前已经下载的附件能离线打开",
        "onlineRule": "未下载的要联网后再打开",
        "rule1": "工程抄作业记住两条",
        "lockM16": "直接锁死默认 m 等于十六",
        "noWaste": "别为百分之零点三的召回多花三倍建图时间和六成查询延迟",
        "rule2": "建索引前先执行一条 SET maintenance_work_mem",
        "inRam": "让整张图留在内存里建完",
        "pinnedSql": "完整建表、调内存和压测 SQL 我已经放到置顶评论",
        "collectCta": "做 RAG 随时收藏抄作业",
        "askProd": "顺便问一句跑生产的大佬",
        "debate": "你线上 pgvector 的 HNSW 参数是直接用默认 m 等于十六",
        "orLarger": "还是专门调大过",
        "commentCta": "评论区报一下你的数据量和配置",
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
    srt_path = ROOT / "lessons/19-hnsw-index/中文字幕-完整审片.srt"
    write_srt(timeline, srt_path)
    total_cues = sum(len(s["cues"]) for s in timeline["shots"])
    print(f"全片总时长：{timeline['durationInFrames'] / fps:.2f}s（{timeline['durationInFrames']} 帧，{total_cues} 条字幕）")
    print(f"voice-full.wav sha256: {timeline['audioSha256']}")
    print(f"SRT sha256: {sha256_file(srt_path)}")


if __name__ == "__main__":
    main()
