"""整合 part1（第 01–08 镜）、已审样片（第 09–12 镜无损 PCM 复用）与 part2（第 13–14 镜），构建第 16 课全片音轨、时间线与 SRT 字幕。"""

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

ANIMATION_ANCHORS = {
    1: {"q1": "团队已经在用", "q2": "把上千个小数存进表里", "q3": "要是以后换了维数不同的模型"},
    2: {"course": "第十六课", "topic": "看看它的 pgvector 扩展"},
    3: {"pg": "PostgreSQL 是常用的关系型数据库", "pgv": "pgvector 是装在它里面的向量扩展插件", "same": "同一张表里", "start": "起步阶段"},
    4: {"env": "PostgreSQL 17.11", "table": "存向量的", "rows": "编号五十一到五十六", "cols": "每一行同时存着"},
    5: {"text": "一万两千七百多个字节", "vec": "四千一百字节"},
    6: {"half": "半精度向量", "bytes": "两千零五十二字节", "ratio": "只有纯文本的六分之一"},
    7: {"setup": "空间砍掉一半", "guess": "排名会变吗"},
    8: {"compare": "算出原始单精度向量", "rank1": "排第一的还是", "rank2": "排第二的还是", "diff": "零点零零零零一九"},
    13: {"a1": "已有 PostgreSQL", "a2": "别用普通文本存向量", "a3": "固定单模型就写死维度"},
    14: {"op": "箭头符号", "next": "下一课"},
}


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def decode_pcm_48k(audio_path: Path) -> bytes:
    return subprocess.check_output([
        "ffmpeg", "-nostdin", "-v", "error", "-xerror", "-i", str(audio_path),
        "-map", "0:a:0", "-ac", "1", "-ar", str(SAMPLE_RATE), "-f", "s16le", "pipe:1",
    ])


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


def build_shot_timing(shot, narration, chunk, slice_start_sec, length, speech_end, fps, src_sha):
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
        "sourceSha256": src_sha,
        "voiceSettings": {
            "anchors": anchors,
            "pauseFrames": shot.get("pauseFrames", 0),
            "calibration": shot.get("calibration"),
        },
    }, anim_events


def process_part(part_dir: Path, shots_with_text, fps: int):
    audio_path = part_dir / "narration.wav"
    timings_path = part_dir / "word-timings.jsonl"
    src_sha = sha256_file(audio_path)
    items = [json.loads(line) for line in timings_path.read_text(encoding="utf-8").splitlines() if line.strip()]
    prev_end = 0.0
    for item in items:
        if not (0.0 <= prev_end <= item["start"] <= item["end"]):
            raise ValueError(f"{part_dir.name} 时标倒序：{item}")
        prev_end = item["end"]

    grouped = split_items_by_shot(items, shots_with_text)
    pcm_all = decode_pcm_48k(audio_path)
    total_samples = len(pcm_all) // 2
    frame_samples = SAMPLE_RATE // fps

    cuts = [0]
    for i in range(len(grouped) - 1):
        mid = (grouped[i][2][-1]["end"] + grouped[i + 1][2][0]["start"]) / 2
        cuts.append(round(mid * SAMPLE_RATE))
    cuts.append(total_samples)

    out = []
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
        timing, anim_events = build_shot_timing(shot, narration, chunk, s_start / SAMPLE_RATE, length, speech_end, fps, src_sha)
        out.append((timing, anim_events, padded))
    return out


def fmt_srt_time(seconds: float) -> str:
    ms = round(seconds * 1000)
    h, rem = divmod(ms, 3600000)
    m, rem = divmod(rem, 60000)
    s, ms = divmod(rem, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def write_srt(timeline, srt_path: Path):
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


def main():
    fps, all_shots = load_story(HERE / "story.json")
    part1_shots = [(s, n) for s, n in all_shots if 1 <= s["id"] <= 8]
    part2_shots = [(s, n) for s, n in all_shots if 13 <= s["id"] <= 14]

    p1_out = process_part(HERE / "full-voice/part1", part1_shots, fps)
    p2_out = process_part(HERE / "full-voice/part2", part2_shots, fps)

    # 无损复用已审通过的第 09–12 镜样片音轨、时间线和动画事件
    sample_timing = json.loads((HERE / "sample-build/timing.json").read_text(encoding="utf-8"))
    sample_anim = json.loads((HERE / "sample-build/animation-events.json").read_text(encoding="utf-8"))
    with wave.open(str(HERE / "sample-build/voice.wav"), "rb") as wf:
        assert wf.getnchannels() == 1 and wf.getsampwidth() == 2 and wf.getframerate() == SAMPLE_RATE
        sample_pcm = wf.readframes(wf.getnframes())

    frame_bytes = (SAMPLE_RATE // fps) * 2
    sample_out = []
    for shot_t in sample_timing["shots"]:
        st = dict(shot_t)
        pcm_slice = sample_pcm[st["from"] * frame_bytes:st["to"] * frame_bytes]
        assert len(pcm_slice) == st["length"] * frame_bytes
        sample_out.append((st, sample_anim[str(st["id"])], pcm_slice))

    build_dir = HERE / "full-build"
    build_dir.mkdir(parents=True, exist_ok=True)
    voice_out = build_dir / "voice.wav"

    timeline = {"fps": fps, "durationInFrames": 0, "shots": []}
    anim_map = {}
    with wave.open(str(voice_out), "wb") as wav:
        wav.setparams((1, 2, SAMPLE_RATE, 0, "NONE", "not compressed"))
        for timing, anim_events, pcm_slice in p1_out + sample_out + p2_out:
            wav.writeframes(pcm_slice)
            start_frame = timeline["durationInFrames"]
            timing["from"] = start_frame
            timing["to"] = start_frame + timing["length"]
            timeline["durationInFrames"] = timing["to"]
            timeline["shots"].append(timing)
            anim_map[str(timing["id"])] = anim_events
            print(
                f"第 {timing['id']:02d} 镜：{timing['from'] / fps:06.2f}s – {timing['to'] / fps:06.2f}s"
                f"（{timing['length']} 帧，speechEnd={timing['speechEnd']}，pause={timing['pauseFrames']}）"
            )

    timeline["audioSha256"] = sha256_file(voice_out)
    write_json(build_dir / "timing.json", timeline)
    write_json(build_dir / "animation-events.json", anim_map)
    write_json(build_dir / "lesson.json", {
        "design": "../story.json",
        "audio": "voice-with-countdown.wav",
        "timing": {"file": "timing.json"},
    })
    srt_path = ROOT / "lessons/16-postgresql-pgvector/中文字幕-完整审片.srt"
    write_srt(timeline, srt_path)
    total_cues = sum(len(s["cues"]) for s in timeline["shots"])
    print(f"全片总时长：{timeline['durationInFrames'] / fps:.2f}s（{timeline['durationInFrames']} 帧，{total_cues} 条字幕）")
    print(f"voice.wav sha256: {timeline['audioSha256']}")


if __name__ == "__main__":
    main()
