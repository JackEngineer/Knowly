#!/usr/bin/env python3
"""构建第 18 课全 12 镜 48 kHz 音轨（含第 06、09 镜木击倒计时）、时间线、动画锚点与中文字幕 SRT。"""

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
LEAD_IN_SEC = 0.14
TAIL_OUT_SEC = 0.24

BATCH_DEFS = [
    {"name": "part1", "dir": HERE / "full-voice/part1", "shot_ids": [1, 2, 3, 4, 5, 6]},
    {"name": "part2", "dir": HERE / "full-voice/part2", "shot_ids": [7, 8, 9, 10, 11, 12]},
]

ANIMATION_ANCHORS = {
    1: {
        "six": "上一课只有六段说明书",
        "scan6": "逐条算完余弦距离",
        "rank100": "就能排出百分百精确的名次",
        "scale20k": "如果知识库涨到两万条",
        "scaleMore": "甚至几十万条",
        "scanAll": "每次提问都把所有向量从头到尾算一遍",
        "happen": "会发生什么",
        "why": "为什么向量数据库不总是遍历全部数据",
    },
    2: {
        "hello": "我是吗喽小李",
        "course": "第十八课",
        "topic": "把精确搜索和近似搜索放到真实数据库里同场对比",
        "dbBase": "真实数据库里同场对比",
    },
    3: {
        "intro": "先搞清楚这两个词分别是什么",
        "exact": "精确搜索，英文叫 Exact Search",
        "knn": "或者精确 KNN",
        "scanEach": "它把问题向量和库里每一条向量都算一遍距离",
        "sortTop": "再按分数排序",
        "pro": "它的好处是答案百分百准确",
        "noMiss": "不会漏掉任何一条真近邻",
        "cost": "代价是每多一条数据",
        "linear": "计算量就线性涨一分",
    },
    4: {
        "ann": "近似搜索，英文叫 ANN",
        "annZh": "也就是近似最近邻搜索",
        "buildNet": "它提前给向量建好索引",
        "hop": "查询时只沿着索引跳着检查一小部分候选",
        "skip": "跳过绝大部分明显不相关的向量",
        "speed": "它的好处是速度能快几十倍甚至几百倍",
        "miss": "代价是可能漏掉一小部分真正的近邻",
        "needMetric": "所以我们在用近似搜索时",
        "recall": "这就是 Recall@K",
        "recallZh": "中文叫前 K 召回率",
        "annTopK": "近似搜索返回的前 K 条里",
        "exactTopK": "命中了多少条精确搜索的真实前 K 名",
    },
    5: {
        "how": "怎么看真实差距",
        "pgEnv": "我们还是用本机的 PostgreSQL 17",
        "pgVer": "pgvector 0.8.4",
        "small": "先测真实表里那五十四条",
        "smallScan": "强制全表精确扫描",
        "smallMs": "五轮中位耗时只有零点零八毫秒",
        "smallFast": "肉眼根本感觉不到慢",
        "scaleNext": "接下来为了观察规模放大后的变化",
        "temp": "我们在会话级临时表里",
        "realSix": "把六段真实说明书向量放进两万条",
        "halfVec": "半精度向量中",
        "seedExtra": "其余一万九千九百九十四条是固定种子",
        "seedGen": "生成的扩展测试向量",
        "big20k": "在这两万条数据上",
        "bigScan": "全表精确扫描取前十名",
        "bigMs": "中位耗时涨到了二十七点六三毫秒",
        "times345": "是五十四条时的三百四十五倍",
    },
    6: {
        "build": "于是我们给这两万条向量建了",
        "hnswIdx": "同款的 HNSW 索引",
        "buildSec": "建索引花了六点五七秒",
        "ef": "关键旋钮叫 ef_search",
        "efRole": "它控制每次搜索在图里保留多少候选",
        "turn10": "我们先把它拧小到十",
        "run30": "再去跑同一批三十次查询",
        "guess": "先猜一下",
        "fast200": "速度确实快了两百多倍",
        "keep90": "但平均前十召回率还能保持在九成以上吗",
        "zeroHit": "会不会出现某次查询一条真近邻都没找着",
    },
    7: {
        "reveal": "揭晓实测结果",
        "ef10": "ef_search 设为十时",
        "ef10Ms": "中位耗时降到零点一一三毫秒",
        "ef10Fast": "比精确搜索快了两百四十四倍",
        "ef10Rec": "但平均前十召回率跌到了百分之七十三点七",
        "ef10Perf": "三十次查询里只有四次全中",
        "ef10Zero": "最差的一次召回率直接掉到零",
        "ef10Miss": "真实前十名一条都没命中",
        "ef20": "把 ef_search 调到二十",
        "ef20Ms": "耗时零点一四九毫秒",
        "ef20Rec": "平均召回率升到百分之八十九",
        "ef20Zero": "但依然有一次查询全漏",
        "ef40": "调到 pgvector 默认值四十",
        "ef40Ms": "耗时零点一七二毫秒",
        "ef40Fast": "依然快了一百六十倍",
        "ef40Rec": "平均召回率跳到百分之九十九点七",
        "ef40Perf": "三十次里二十九次全中",
        "ef100": "再调到一百",
        "ef100Ms": "耗时零点二八九毫秒",
        "ef100Perf": "三十次查询全部找齐",
        "ef100Rec": "召回率百分百",
    },
    8: {
        "summary": "到这里你看清了第一层取舍",
        "exactSide": "精确搜索用时间换百分百准确",
        "annSide": "近似搜索用索引空间",
        "annCost": "建索引时间和一点点漏召回风险",
        "annSpeed": "换几十到几百倍的速度",
        "knob": "而 ef_search 就是你手里的旋钮",
        "turnSmall": "往小拧更快但更容易漏",
        "turnLarge": "往大拧更准但更慢",
    },
    9: {
        "pit": "近似搜索还有一个比调参更隐蔽的坑",
        "postFilter": "叫带条件过滤时的后过滤陷阱",
        "tag": "我们在两万条向量里给每条数据贴了来源标签",
        "offline200": "包含六段真实说明书的离线分组一共只有两百条",
        "onePct": "刚好占全库百分之一",
        "archive": "另外一万九千八百条属于归档分组",
        "origQuery": "现在我们用开场原问句",
        "planeQ": "飞机上没网还能打开吗",
        "addFilter": "加上来源过滤",
        "exactFilter": "精确搜索稳稳返回了十条",
        "rank56": "第一名正是五十六号",
        "guess2": "先猜一下",
        "toHnsw": "如果把这句带过滤的查询交给 HNSW 索引",
        "ef40Off": "保持默认 ef_search 等于四十",
        "howMany": "最后能返回几条",
    },
    10: {
        "only1": "答案是只返回了一条",
        "have200": "明明表里有两百条符合条件的记录",
        "want10": "我们要前十名",
        "got56": "结果只拿回五十六号这一条",
        "miss9": "另外九条全漏了",
        "rec10": "召回率暴跌到百分之十",
        "reason": "原因很简单",
        "fetch40": "HNSW 先在两万条里捞出最接近的四十个候选",
        "applyFilter": "再拿来源条件去筛",
        "stop1": "筛完只剩一条符合",
        "queryEnd": "查询就直接结束了",
        "fix": "解决方法是在 pgvector 0.8 里",
        "strictOrder": "iterative_scan 设为 strict_order",
        "expand": "让索引在筛完不够十条时继续往外扩搜",
        "afterOn": "实测开启后",
        "restored10": "返回条数立刻恢复满十条",
        "sameOrder": "顺序和精确搜索完全一致",
        "fixMs": "耗时只有零点八六八毫秒",
    },
    11: {
        "back": "回到开场的问题",
        "orig": "核对精确排第一的五十六号",
        "origTitle": "离线附件说明》原文",
        "offlineMode": "打开离线模式后",
        "downloaded": "只有断网前已经下载的附件才能离线打开",
        "needNet": "未下载的附件要联网后再打开",
        "engChoice": "回到工程选择上",
        "threeRules": "记住三条规则",
        "r1": "第一，数据只有几千条以内",
        "r1Detail": "直接精确搜索又快又百分百准确",
        "r1NoNeed": "没必要急着上近似索引",
        "r2": "第二，数据上万后再用近似索引",
        "r2Bench": "并定期抽一批真实查询用精确搜索当标准答案",
        "r2Tune": "算出 Recall@K 调 ef_search",
        "r3": "第三，一旦加上高选择性的标签过滤",
        "r3Fix": "要么开启迭代扫描",
        "r3Pre": "要么先过滤缩小范围再精确计算",
        "r3Guard": "别让后过滤悄悄吞掉结果",
    },
    12: {
        "recap": "今天我们用实测看懂了精确搜索和近似搜索的边界",
        "recapKnob": "也见识了 HNSW 索引在速度和召回上的旋钮",
        "layers": "但 HNSW 里面这张多层小世界图到底长什么样",
        "layersLook": "到底长什么样",
        "whyHop": "为什么它能跳着找而不是逐条扫",
        "next": "下一课",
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
        for batch in BATCH_DEFS:
            audio_path = batch["dir"] / "narration.wav"
            timings_path = batch["dir"] / "word-timings.jsonl"
            gen_meta = json.loads((batch["dir"] / "generation.json").read_text(encoding="utf-8"))
            wav_sha = sha256_file(audio_path)
            timings_sha = sha256_file(timings_path)
            assert wav_sha == gen_meta["narration"]["sha256"], f"{batch['name']} narration.wav SHA-256 不符"
            assert timings_sha == gen_meta["subtitles"][0]["sha256"], f"{batch['name']} word-timings.jsonl SHA-256 不符"

            raw_lines = [l for l in timings_path.read_text(encoding="utf-8").splitlines() if l.strip()]
            assert not any("☃" in l for l in raw_lines), f"{batch['name']} 含 ☃ 异常占位符"
            items = [json.loads(line) for line in raw_lines]
            prev_end = 0.0
            for item in items:
                if not (0.0 <= prev_end <= item["start"] <= item["end"]):
                    raise ValueError(f"{batch['name']} 时标倒序：{item}")
                prev_end = item["end"]

            shots_with_text = [by_id[sid] for sid in batch["shot_ids"]]
            grouped = split_items_by_shot(items, shots_with_text)
            pcm_all = decode_pcm_48k(audio_path)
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
                if shot.get("pauseFrames", 0) > 0:
                    speech_end = speech_frames
                    length = speech_end + shot["pauseFrames"]
                else:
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
                    f"（{length} 帧，speechEnd={speech_end}）"
                )

    overlay_countdown_sfx(voice_dry, voice_sfx, timeline)
    timeline["audioSha256"] = sha256_file(voice_sfx)
    write_json(build_dir / "timing.json", timeline)
    write_json(build_dir / "animation-events.json", anim_map)
    srt_path = ROOT / "lessons/18-exact-vs-approximate-search/中文字幕-完整审片.srt"
    write_srt(timeline, srt_path)
    total_cues = sum(len(s["cues"]) for s in timeline["shots"])
    print(f"全片总时长：{timeline['durationInFrames'] / fps:.2f}s（{timeline['durationInFrames']} 帧，{total_cues} 条字幕）")
    print(f"voice-with-countdown.wav sha256: {timeline['audioSha256']}")
    print(f"SRT sha256: {sha256_file(srt_path)}")


if __name__ == "__main__":
    main()
