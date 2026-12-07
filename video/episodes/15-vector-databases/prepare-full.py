"""拼装第 15 课全 13 镜 48 kHz 音轨、时间线、动画事件与独立中文字幕（无损复用第 08–10 镜样片音轨）。"""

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

# 各镜动画细粒度事件词组（第 08–10 镜沿用已审定 sample-build/animation-events.json）
FULL_ANIMATION_ANCHORS = {
    1: {"question": "飞机上没网", "chunks": "切成了五块", "dilemma": "既不知道该翻哪一块"},
    2: {"course": "第十五课", "topic": "为什么需要向量数据库"},
    3: {"scale": "攒了几百份说明书", "recompute": "重新算一遍向量", "normaldb": "存进平时查名单"},
    4: {"definition": "把资料的向量长期存下来", "ingest": "资料入库时", "query": "以后有人提问"},
    5: {"upload": "上传上一课的", "chunks": "能数出五块", "vectors": "一千零二十四个数"},
    6: {"mode": "纯向量搜索", "settings": "关掉关键词匹配", "query": "输入的问题是"},
    7: {"top1": "排第一的是说明书的第四块", "others": "另外两条是第三块和第二块", "reason": "没设分数门槛"},
    11: {"keep": "不重新上传旧说明书", "newquery": "删掉的笔记最多在回收站留多久", "guess": "你猜这次排第一的"},
    12: {"hit": "排第一的是", "compare": "第四块写的是怎么恢复", "reuse": "直接找回了另一段原文"},
    13: {"reuse": "留给后面许多不同的问题反复用", "incremental": "补进新资料不用重算旧的", "next": "下一课"},
}


def sha256_file(path):
    """计算文件 SHA-256 摘要。"""
    return hashlib.sha256(path.read_bytes()).hexdigest()


def decode_pcm_48k(audio_path):
    """用 ffmpeg 将干声解码为 48 kHz 单声道 16-bit PCM。"""
    return subprocess.check_output([
        "ffmpeg", "-nostdin", "-v", "error", "-xerror", "-i", str(audio_path),
        "-map", "0:a:0", "-ac", "1", "-ar", str(SAMPLE_RATE), "-f", "s16le", "pipe:1",
    ])


def read_wav_pcm(wav_path):
    """读取 48 kHz 单声道 16-bit WAV 的原始 PCM 数据。"""
    with wave.open(str(wav_path), "rb") as w:
        if (w.getnchannels(), w.getsampwidth(), w.getframerate()) != (1, 2, SAMPLE_RATE):
            raise ValueError(f"{wav_path} 格式不符合 48 kHz 单声道 16-bit")
        return w.readframes(w.getnframes())


def split_items_by_shot(items, shots_with_text):
    """按确认稿非标点字符数将字级时标精确切分给对应镜头。"""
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
                raise ValueError(f"第 {shot['id']:02d} 镜字符边界无法对齐")
        if collected != need:
            raise ValueError(f"第 {shot['id']:02d} 镜正文与原稿不符：{collected!r} != {need!r}")
        grouped.append((shot, narration, chunk))
    if cursor != len(items):
        raise ValueError(f"字级时标尾部存在多余字符：{''.join(i['char'] for i in items[cursor:])!r}")
    return grouped


def build_shot_from_chunk(shot, narration, chunk, pcm_all, s_start, s_end, total_samples, tail_frames, source_sha, fps):
    """从干声 PCM 切片与字级时标生成单镜 PCM 与时间线记录。"""
    slice_start_sec = s_start / SAMPLE_RATE
    pcm_slice = pcm_all[s_start * 2:s_end * 2]
    frame_samples = SAMPLE_RATE // fps
    speech_frames = math.ceil((s_end - s_start) / frame_samples)
    if shot.get("pauseFrames", 0) > 0:
        speech_end = speech_frames
        length = speech_end + shot["pauseFrames"]
    else:
        length = speech_frames + tail_frames
        speech_end = length
    padded = pcm_slice.ljust(length * frame_samples * 2, b"\0")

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
            starts[len(heard)] = start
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
        frame = events[at] if isinstance(at, str) and at in events else at
        if not (previous < frame < length):
            raise ValueError(f"第 {shot['id']:02d} 镜卡片 {card['label']} 起音异常：{frame}")
        previous = frame

    cues = subtitle_cues(narration, starts, length, fps)
    anim = {
        name: math.ceil(starts[phrase_position(name, phrase, narration, starts)] * fps)
        for name, phrase in FULL_ANIMATION_ANCHORS.get(shot["id"], {}).items()
    }
    if shot.get("pauseFrames", 0) > 0:
        anim["countdownStart"] = speech_end

    timing = {
        "id": shot["id"],
        "length": length,
        "speechEnd": speech_end,
        "pauseFrames": shot.get("pauseFrames", 0),
        "cues": cues,
        "events": events,
        "sourceSha256": source_sha,
        "voiceSettings": {
            "anchors": anchors,
            "pauseFrames": shot.get("pauseFrames", 0),
            "calibration": shot.get("calibration"),
        },
    }
    return padded, timing, anim


def process_part(part_dir, shots_with_text, fps):
    """处理分批补录的音频与字级字幕，返回各镜 (pcm, timing, anim_events)。"""
    audio_path = part_dir / "narration.wav"
    timings_path = part_dir / "word-timings.jsonl"
    source_sha = sha256_file(audio_path)
    items = [json.loads(line) for line in timings_path.read_text(encoding="utf-8").splitlines() if line.strip()]
    prev_end = 0.0
    for item in items:
        if not (0.0 <= prev_end <= item["start"] <= item["end"]):
            raise ValueError(f"{timings_path} 时标倒序：{item}")
        prev_end = item["end"]

    grouped = split_items_by_shot(items, shots_with_text)
    pcm_all = decode_pcm_48k(audio_path)
    total_samples = len(pcm_all) // 2

    cuts = [0]
    for i in range(len(grouped) - 1):
        left_end = grouped[i][2][-1]["end"]
        right_start = grouped[i + 1][2][0]["start"]
        cuts.append(round(((left_end + right_start) / 2) * SAMPLE_RATE))
    cuts.append(total_samples)

    results = []
    for i, (shot, narration, chunk) in enumerate(grouped):
        results.append(build_shot_from_chunk(
            shot, narration, chunk, pcm_all, cuts[i], cuts[i + 1], total_samples,
            TRAILING_TAIL_FRAMES, source_sha, fps,
        ))
    return results


def srt_time(frame, fps):
    """将帧序号格式化为 SRT 时间戳。"""
    ms = round(frame * 1000 / fps)
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def main():
    fps, all_shots = load_story(HERE / "story.json")
    part1_results = process_part(HERE / "full-voice/part1", all_shots[:7], fps)
    part2_results = process_part(HERE / "full-voice/part2", all_shots[10:], fps)

    # 第 08–10 镜直接无损复用已审定 sample-build 的 PCM、时间线与动画事件
    sample_dir = HERE / "sample-build"
    sample_pcm = read_wav_pcm(sample_dir / "voice.wav")
    sample_timing = json.loads((sample_dir / "timing.json").read_text(encoding="utf-8"))
    sample_anim = json.loads((sample_dir / "animation-events.json").read_text(encoding="utf-8"))
    frame_bytes = SAMPLE_RATE // fps * 2

    sample_results = []
    for timed in sample_timing["shots"]:
        chunk_pcm = sample_pcm[timed["from"] * frame_bytes:timed["to"] * frame_bytes]
        if len(chunk_pcm) != timed["length"] * frame_bytes:
            raise ValueError(f"第 {timed['id']:02d} 镜样片 PCM 长度异常")
        sample_results.append((chunk_pcm, dict(timed), sample_anim[str(timed["id"])]))

    all_results = part1_results + sample_results + part2_results
    if len(all_results) != len(all_shots):
        raise ValueError("全片镜头数不匹配")

    build_dir = HERE / "full-build"
    build_dir.mkdir(parents=True, exist_ok=True)
    voice_out = build_dir / "voice.wav"

    timeline = {"fps": fps, "durationInFrames": 0, "shots": []}
    anim_map = {}
    srt_lines = []
    cue_seq = 0

    with wave.open(str(voice_out), "wb") as wav:
        wav.setparams((1, 2, SAMPLE_RATE, 0, "NONE", "not compressed"))
        for (shot, narration), (pcm, timed, anim) in zip(all_shots, all_results):
            if timed["id"] != shot["id"]:
                raise ValueError(f"镜号错位：{timed['id']} != {shot['id']}")
            if "".join(c["text"] for c in timed["cues"]) != narration:
                raise ValueError(f"第 {shot['id']:02d} 镜字幕未完整保留确认口播")
            wav.writeframes(pcm)
            start_frame = timeline["durationInFrames"]
            timed["from"] = start_frame
            timed["to"] = start_frame + timed["length"]
            timeline["durationInFrames"] = timed["to"]
            timeline["shots"].append(timed)
            anim_map[str(shot["id"])] = anim

            for cue in timed["cues"]:
                cue_seq += 1
                t0 = srt_time(start_frame + cue["from"], fps)
                t1 = srt_time(start_frame + cue["to"], fps)
                srt_lines.append(f"{cue_seq}\n{t0} --> {t1}\n{cue['text']}\n")

            print(
                f"第 {shot['id']:02d} 镜：{timed['from'] / fps:06.2f}s – {timed['to'] / fps:06.2f}s"
                f"（{timed['length']} 帧，from={timed['from']}）"
            )

    timeline["audioSha256"] = sha256_file(voice_out)
    write_json(build_dir / "timing.json", timeline)
    write_json(build_dir / "animation-events.json", anim_map)
    write_json(build_dir / "lesson.json", {
        "design": "../story.json",
        "audio": "voice.wav",
        "timing": {"file": "timing.json"},
    })

    srt_path = ROOT / "lessons/15-vector-databases/中文字幕-完整审片.srt"
    srt_path.write_text("\n".join(srt_lines), encoding="utf-8")
    print(f"全片总时长：{timeline['durationInFrames'] / fps:.2f}s（{timeline['durationInFrames']} 帧），共 {cue_seq} 条字幕")
    print(f"已写入 SRT：{srt_path}")


if __name__ == "__main__":
    main()
