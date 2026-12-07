"""用 Seed Audio 1.5 生成的第 08–10 镜干声构建 48 kHz 样片音轨与时间线。"""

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

EXPECTED_AUDIO_SHA256 = "341898b0f250bd638e2e2f348a6b7df6434bb8febb67f66fb7c7d537f32a6f82"
EXPECTED_TIMINGS_SHA256 = "90ffa17cff139aaaba773ffe151427dfdc5dbe2e09cd4f33218fef3ff1b9315f"
MISALIGNED_PREFIX = "打开离线模式后，可以在没有网络时打开附件"
LEADING_FIX_TEXT = "现在往同一个库"
TRAILING_TAIL_FRAMES = 15
ANIMATION_ANCHORS = {
    8: {"add": "补一份", "guess": "先猜一下"},
    9: {"count": "现在是六条", "verifyStart": "原来那五条的编号", "unchanged": "一条都没重算", "added": "多出来的第六条"},
    10: {
        "rerank": "这回排第一的换成了",
        "scoreUp": "零点七一",
        "oldDrop": "刚才讲回收站的第四块",
        "quote1": "打开新命中的这段原文",
        "quote2": "紧接着下一句写了条件",
        "highlight1": "断网前已经下载",
        "highlight2": "未下载的附件",
        "conclusion": "所以回到开头的问题",
    },
}


def sha256_file(path):
    """计算文件 SHA-256 摘要。"""
    return hashlib.sha256(path.read_bytes()).hexdigest()


def span_chars(text, start, end):
    """将一段文本按字数均匀映射到指定时间区间。"""
    step = (end - start) / len(text)
    return [
        {"char": ch, "start": round(start + i * step, 4), "end": round(start + (i + 1) * step, 4)}
        for i, ch in enumerate(text)
    ]


def repair_timings(raw_items):
    """针对当前录音的两处服务端字幕对齐错位做绑定 SHA-256 的局部校正。"""
    prefix = "".join(item["char"] for item in raw_items[:len(MISALIGNED_PREFIX)])
    if prefix != MISALIGNED_PREFIX:
        raise ValueError(f"前置错位字符不符预期：{prefix!r}")
    items = [dict(item) for item in raw_items[len(MISALIGNED_PREFIX):]]

    leading = "".join(item["char"] for item in items[:len(LEADING_FIX_TEXT)])
    if leading != LEADING_FIX_TEXT:
        raise ValueError(f"第 08 镜开头文字不符预期：{leading!r}")
    items[:len(LEADING_FIX_TEXT)] = span_chars(LEADING_FIX_TEXT, 0.08, 1.32)

    snowmen = [idx for idx, item in enumerate(items) if item["char"] == "☃"]
    if len(snowmen) != 1:
        raise ValueError(f"预期恰好 1 处占位符 ☃，实际为 {len(snowmen)} 处")
    pos = snowmen[0]
    marker = items[pos]
    if not (math.isclose(marker["start"], 42.76, abs_tol=0.01) and math.isclose(marker["end"], 46.12, abs_tol=0.01)):
        raise ValueError(f"占位符时间区间不符预期：{marker}")

    # 依据 ffmpeg silencedetect 实测逗号停顿 44.10s–44.42s 拆分为两段均匀字符时间
    repaired_clause = (
        span_chars("打开离线模式后", 42.76, 44.10)
        + [{"char": "，", "start": 44.10, "end": 44.10}]
        + span_chars("可以在没有网络时打开附件", 44.42, 46.12)
    )
    items[pos:pos + 1] = repaired_clause
    return items


def decode_pcm_48k(audio_path):
    """用 ffmpeg 将原声解码为 48 kHz 单声道 16-bit PCM。"""
    return subprocess.check_output([
        "ffmpeg", "-nostdin", "-v", "error", "-xerror", "-i", str(audio_path),
        "-map", "0:a:0", "-ac", "1", "-ar", str(SAMPLE_RATE), "-f", "s16le", "pipe:1",
    ])


def split_items_by_shot(items, shots_with_text):
    """按确认稿非标点字符数将字级时标精确切分给对应镜头。"""
    grouped = []
    cursor = 0
    for idx, (shot, narration) in enumerate(shots_with_text):
        need = letters(narration)
        chunk = []
        collected = ""
        while cursor < len(items):
            item = items[cursor]
            chunk.append(item)
            collected += letters(item["char"])
            cursor += 1
            if len(collected) == len(need):
                # 吸收紧随其后的尾部标点（句末号与闭引号）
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


def build_shot_timing(shot, narration, chunk, slice_start_sec, length, speech_end, fps):
    """计算单镜局部时间线、字幕线索与卡片事件帧。"""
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
    if shot["id"] == 8:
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


def main():
    voice_dir = HERE / "sample-voice"
    audio_path = voice_dir / "narration.wav"
    timings_path = voice_dir / "word-timings.jsonl"
    if sha256_file(audio_path) != EXPECTED_AUDIO_SHA256:
        raise ValueError("narration.wav SHA-256 与预期不符")
    if sha256_file(timings_path) != EXPECTED_TIMINGS_SHA256:
        raise ValueError("word-timings.jsonl SHA-256 与预期不符")

    raw_items = [json.loads(line) for line in timings_path.read_text(encoding="utf-8").splitlines() if line.strip()]
    items = repair_timings(raw_items)

    prev_end = 0.0
    for item in items:
        if not (0.0 <= prev_end <= item["start"] <= item["end"]):
            raise ValueError(f"校正后时标倒序：{item}")
        prev_end = item["end"]

    fps, shots_with_text = load_story(HERE / "story.json", [8, 9, 10])
    grouped = split_items_by_shot(items, shots_with_text)

    pcm_all = decode_pcm_48k(audio_path)
    total_samples = len(pcm_all) // 2
    frame_samples = SAMPLE_RATE // fps

    # 相邻镜间取句末与下句首字之间的静音中点切分
    cut_8_9 = round(((grouped[0][2][-1]["end"] + grouped[1][2][0]["start"]) / 2) * SAMPLE_RATE)
    cut_9_10 = round(((grouped[1][2][-1]["end"] + grouped[2][2][0]["start"]) / 2) * SAMPLE_RATE)
    ranges = [
        (0, cut_8_9, grouped[0][0].get("pauseFrames", 0)),
        (cut_8_9, cut_9_10, TRAILING_TAIL_FRAMES),
        (cut_9_10, total_samples, TRAILING_TAIL_FRAMES),
    ]

    build_dir = HERE / "sample-build"
    build_dir.mkdir(parents=True, exist_ok=True)
    voice_out = build_dir / "voice.wav"

    timeline = {"fps": fps, "durationInFrames": 0, "shots": []}
    anim_map = {}
    with wave.open(str(voice_out), "wb") as wav:
        wav.setparams((1, 2, SAMPLE_RATE, 0, "NONE", "not compressed"))
        for (shot, narration, chunk), (s_start, s_end, tail_frames) in zip(grouped, ranges):
            pcm_slice = pcm_all[s_start * 2:s_end * 2]
            slice_samples = s_end - s_start
            speech_frames = math.ceil(slice_samples / frame_samples)
            if shot["id"] == 8:
                speech_end = speech_frames
                length = speech_end + tail_frames
            else:
                length = speech_frames + tail_frames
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
                f"（{length} 帧，speechEnd={speech_end}），事件={timing['events']}"
            )

    timeline["audioSha256"] = sha256_file(voice_out)
    write_json(build_dir / "timing.json", timeline)
    write_json(build_dir / "animation-events.json", anim_map)
    write_json(build_dir / "lesson.json", {
        "design": "../story.json",
        "shotIds": [8, 9, 10],
        "audio": "voice.wav",
        "timing": {"file": "timing.json"},
    })
    print(f"样片总时长：{timeline['durationInFrames'] / fps:.2f}s（{timeline['durationInFrames']} 帧）")
    print(f"voice.wav sha256: {timeline['audioSha256']}")


if __name__ == "__main__":
    main()
