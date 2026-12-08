"""用 Seed Audio 1.5 生成的第 09–12 镜干声构建 48 kHz 样片音轨、时间线与 SRT 字幕。"""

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

EXPECTED_AUDIO_SHA256 = "84b053af4f3fe14a15f53a7e051276d971e3950b7ba762b669516d5749e3694c"
EXPECTED_TIMINGS_SHA256 = "bc72bf42aef9ebcd547ec8bebe4b114668edce4e42e26a52c8942b76d158cbed"
TRAILING_TAIL_FRAMES = 15

ANIMATION_ANCHORS = {
    9: {"okInsert": "存入一千零二十四维", "errInsert": "往里插一条一千五百三十六维", "tradeoff": "像一道安检门"},
    10: {"indexes": "分别建条件索引", "insert6": "存进六条一千零二十四维", "insert1536": "再插一条一千五百三十六维"},
    11: {"query": "现在拿一条一千零二十四维", "guess": "会自动跳过"},
    12: {"filter": "WHERE dimension = 1024", "join": "连回", "highlight": "断网前已经下载"},
}


def sha256_file(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def decode_pcm_48k(audio_path):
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
    if shot["id"] == 11:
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


def fmt_srt_time(seconds):
    ms = round(seconds * 1000)
    h, rem = divmod(ms, 3600000)
    m, rem = divmod(rem, 60000)
    s, ms = divmod(rem, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def write_srt(timeline, srt_path):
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

    fps, shots_with_text = load_story(HERE / "story.json", [9, 10, 11, 12])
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
    voice_out = build_dir / "voice.wav"

    timeline = {"fps": fps, "durationInFrames": 0, "shots": []}
    anim_map = {}
    with wave.open(str(voice_out), "wb") as wav:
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

    timeline["audioSha256"] = sha256_file(voice_out)
    write_json(build_dir / "timing.json", timeline)
    write_json(build_dir / "animation-events.json", anim_map)
    write_json(build_dir / "lesson.json", {
        "design": "../story.json",
        "shotIds": [9, 10, 11, 12],
        "audio": "voice.wav",
        "timing": {"file": "timing.json"},
    })
    srt_path = ROOT / "dist/样片/第16课/Knowly-第16课-维度约束与混存反转-带声样片.srt"
    write_srt(timeline, srt_path)
    print(f"样片总时长：{timeline['durationInFrames'] / fps:.2f}s（{timeline['durationInFrames']} 帧）")
    print(f"voice.wav sha256: {timeline['audioSha256']}")
    print(f"已写入字幕：{srt_path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
