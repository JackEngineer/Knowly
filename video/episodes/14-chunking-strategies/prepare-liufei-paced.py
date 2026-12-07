"""只从新 Seed Audio 1.5 刘飞整课干声重建 23 镜；不联网、不变速、不读取旧录音。"""

import argparse
from hashlib import sha256
import importlib.util
import json
import math
from pathlib import Path
import subprocess
import tempfile

import numpy as np

from voice_timing import FPS, FRAME_BYTES, FRAME_SAMPLES, HERE, SAMPLE_RATE, digest, encode_aac, story
from prepare_voice import letters, phrase_position, read_json, subtitle_cues, word_starts, write_json

MODEL = "doubao-seed-audio-1-5-261128"
SPEAKER = "zh_male_liufei_uranus_bigtts"
SOURCE = HERE / "seed15-liufei"
AUDIO = "liufei-paced-voice.m4a"
TIMING = "liufei-paced-timing.json"
ROOT = HERE.parents[2]
LESSON = ROOT / "lessons/14-chunking-strategies"
READBACK = LESSON / "实验/知笺平台回读.json"
MANUAL = LESSON.parent / "13-chunking-basics/实验/原件/知笺使用说明.txt"
HOLDS = {1: 12, 2: 15, 3: 12, 4: 12, 5: 24, 6: 15, 7: 24, 8: 75, 9: 48,
         10: 90, 11: 135, 12: 10, 13: 10, 14: 12, 15: 12, 16: 10, 17: 159,
         18: 24, 19: 10, 20: 15, 21: 30, 22: 12, 23: 20}
OPENING = {"remember": "二十五天的笔记", "evidence": "说明书上", "restore": "怎么恢复",
           "limit": "能保留多久", "under": "不到一百个字符",
           "question": "为什么按一百字符切", "split": "分开了"}
SILENCE_PEAK_DB = -48
MIN_ANSWER = 5.27
MIN_DEADLINE = 6.67


def module(filename):
    # 仅共享已有画面事件的原文词组；不会执行脚本入口或读取旧版媒体。
    spec = importlib.util.spec_from_file_location(filename.replace("-", "_"), HERE / filename)
    result = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(result)
    return result


def decode(path):
    result = subprocess.check_output(["ffmpeg", "-nostdin", "-v", "error", "-xerror", "-i", str(path),
                                      "-map", "0:a:0", "-ac", "1", "-ar", str(SAMPLE_RATE),
                                      "-f", "s16le", "pipe:1"])
    if not result or len(result) % 2:
        raise ValueError("新干声没有有效 PCM")
    return result


def reading_material():
    def chapter(text):
        return text.split("第三章 搜索笔记\n\n", 1)[1].split("\n\n第四章", 1)[0]
    variants = [v for v in read_json(READBACK)["variants"]
                if v["config"]["chunk_size"] == 512 and v["config"]["chunk_overlap"] == 0]
    if len(variants) != 1 or len(variants[0]["chunks"]) != 1:
        raise ValueError("练习需要 512 字符整篇真实回读")
    reading = chapter(variants[0]["chunks"][0]["text"])
    if reading != chapter(MANUAL.read_text(encoding="utf-8")) or "只查当前文件夹" not in reading:
        raise ValueError("练习原文与说明书或平台回读不符")
    return reading


def source_inputs(directory, designs):
    audio, metadata, timings = (directory / name for name in ("narration.wav", "generation.json", "word-timings.jsonl"))
    generation = read_json(metadata)
    if (generation.get("model"), generation.get("speaker_requested")) != (MODEL, SPEAKER):
        raise ValueError("只接受 Seed Audio 1.5 请求绑定刘飞 2.0 的本轮新干声")
    if not generation.get("request_id") or generation["narration"]["sha256"] != digest(audio):
        raise ValueError("新干声请求回执或 SHA-256 不符")
    records = generation.get("subtitles", [])
    if not any(r.get("file") == timings.name and r.get("sha256") == digest(timings) for r in records):
        raise ValueError("新时标 SHA-256 与生成回执不符")
    words = [json.loads(line) for line in timings.read_text(encoding="utf-8").splitlines() if line.strip()]
    pcm = decode(audio)
    duration = len(pcm) / (2 * SAMPLE_RATE)
    previous = 0
    for word in words:
        start, end = word["start"], word["end"]
        if (not isinstance(word.get("char"), str) or not math.isfinite(start) or not math.isfinite(end)
                or not 0 <= previous <= start <= end <= duration + 1 / SAMPLE_RATE
                or letters(word["char"]) and start == end):
            raise ValueError("新时标有空正文、非有限值、重叠、倒序或越界")
        previous = end
    text = "".join(letters(word["char"]) for word in words)
    expected = "".join(letters(designs[i][1]) for i in range(1, 24))
    if text != expected:
        raise ValueError("新声时标正文与确认稿不一致，需先查明错读；不能借旧录音替换")
    lookup = [i for i, word in enumerate(words) for _ in letters(word["char"])]
    paragraphs, cursor = [], 0
    for scene in range(1, 24):
        count = len(letters(designs[scene][1]))
        first, last = lookup[cursor], lookup[cursor + count - 1]
        group = words[first:last + 1]
        paragraphs.append(group)
        cursor += count
    return generation, pcm, paragraphs


def quiet_cuts(pcm, paragraphs):
    """仅删除镜间真实低电平空白；提前起音及尾字全部保留。"""
    samples = np.frombuffer(pcm, dtype="<i2")
    threshold = 32768 * 10 ** (SILENCE_PEAK_DB / 20)
    block = SAMPLE_RATE // 200  # 5 ms；每块用峰值，避免 RMS 隐藏短促辅音。
    cuts = []
    for left, right in zip(paragraphs, paragraphs[1:]):
        last, first = left[-1]["end"], right[0]["start"]
        begin, stop = math.ceil(last * SAMPLE_RATE), math.floor(first * SAMPLE_RATE)
        runs, run = [], None
        for at in range(begin, stop - block + 1, block):
            quiet = np.max(np.abs(samples[at:at + block].astype(np.int32))) <= threshold
            if quiet and run is None:
                run = at
            if not quiet and run is not None:
                runs.append((run, at))
                run = None
        if run is not None:
            runs.append((run, stop))
        if not runs:
            raise ValueError("镜间找不到经波形确认的静音，拒绝按字时标盲切")
        quiet_start, quiet_end = max(runs, key=lambda r: r[1] - r[0])
        # 字时标两侧各保留保护区；真实起音早于字时标时，静音边界优先。
        trim_start = max(begin + int(.12 * SAMPLE_RATE), quiet_start + int(.08 * SAMPLE_RATE))
        trim_end = min(stop - int(.08 * SAMPLE_RATE), quiet_end - int(.08 * SAMPLE_RATE))
        if trim_end < trim_start:
            trim_start = trim_end = (quiet_start + quiet_end) // 2
        removed = samples[trim_start:trim_end].astype(np.int32)
        peak = int(np.max(np.abs(removed))) if len(removed) else 0
        if peak > threshold:
            raise ValueError("拟删除区间仍有声音，拒绝吞掉起音或尾字")
        cuts.append({"startSample": trim_start, "endSample": trim_end,
                     "removedSamples": trim_end - trim_start, "peakDbfs": 20 * math.log10(max(peak / 32768, 1e-9))})
    return cuts


def assemble(designs, directory):
    generation, original, paragraphs = source_inputs(directory, designs)
    cuts = quiet_cuts(original, paragraphs)
    full, sample = module("prepare-full.py"), module("prepare-sample.py")
    track, shots, sources = bytearray(), [], []
    cursor = 0
    for scene, group in enumerate(paragraphs, 1):
        start = cuts[scene - 2]["endSample"] if scene > 1 else 0
        stop = cuts[scene - 1]["startSample"] if scene < 23 else len(original) // 2
        clip = original[start * 2:stop * 2]
        offset = start / SAMPLE_RATE
        narration = designs[scene][1]
        meta = {"words": [{"word": word["char"], "startTime": word["start"] - offset,
                            "endTime": word["end"] - offset} for word in group]}
        starts = word_starts(meta, narration, len(clip) / (2 * SAMPLE_RATE))
        anchors = dict(sample.ANCHORS[scene] if 4 <= scene <= 11 else full.ANCHORS[scene])
        if scene == 1:
            anchors = OPENING
        if scene == 15:
            anchors["deadline"] = "三十天"
        positions = {key: phrase_position(key, phrase, narration, starts) for key, phrase in anchors.items()}
        events = {key: math.ceil(starts[position] * FPS) for key, position in positions.items()}
        speech_end = math.ceil(len(clip) / FRAME_BYTES)
        word_end = group[-1]["end"] - offset
        length = speech_end + HOLDS[scene]
        if scene == 15:
            length = max(length, events["deadline"] + math.ceil(MIN_DEADLINE * FPS))
        if scene == 17:
            length = max(length, math.ceil((word_end + MIN_ANSWER) * FPS))
        breaks = {positions[key] for key in full.CAPTION_BREAKS.get(scene, ())}
        cues = subtitle_cues(narration, starts, length, FPS, breaks)
        if scene == 5:
            cues = sample.join_size_cues(cues)
        shot = {"id": scene, "from": cursor, "length": length, "title": designs[scene][0]["heading"],
                "speechEnd": speech_end, "pauseFrames": length - speech_end,
                "wordEndSeconds": word_end, "events": events, "cues": cues,
                "sourceStartSample": start, "sourceEndSample": stop,
                "sourceStartSeconds": offset, "sourceEndSeconds": stop / SAMPLE_RATE,
                "sourceSha256": generation["narration"]["sha256"]}
        if scene == 3:
            shot["showSourceOnEntry"] = True
        if scene == 15:
            shot["deadlineReadSeconds"] = (length - events["deadline"]) / FPS
        if scene == 17:
            shot.update({"reading": reading_material(), "answerPauseSeconds": length / FPS - word_end})
        padded = clip.ljust(length * FRAME_BYTES, b"\0")
        sources.append({"scene": scene, "file": "seed15-liufei/narration.wav", "model": MODEL,
                        "speaker": SPEAKER, "sha256": generation["narration"]["sha256"],
                        "requestId": generation["request_id"], "startSample": start, "endSample": stop,
                        "decodedPcmSha256": sha256(clip).hexdigest(), "speed": 1})
        track.extend(padded)
        shots.append(shot)
        cursor += length
    for shot in shots:
        shot["gridFrom"] = shot["from"] - shots[3]["from"]
    if cursor / FPS >= 290.87:
        raise ValueError(f"原速编排超过前版时长：{cursor / FPS:.3f} 秒")
    timeline = {"fps": FPS, "frames": cursor, "model": MODEL, "speaker": SPEAKER,
                "audio": AUDIO, "shots": shots, "sources": sources,
                "generation": {"requestId": generation["request_id"], "sha256": digest(directory / "generation.json"),
                               "narrationSha256": generation["narration"]["sha256"],
                               "timingSha256": digest(directory / "word-timings.jsonl")},
                "audioAssembly": {"sampleRate": SAMPLE_RATE, "channels": 1, "samples": cursor * FRAME_SAMPLES,
                                  "pcmSha256": sha256(track).hexdigest(), "encodePasses": 1,
                                  "sourceSpeed": 1, "mixedTracks": 0, "silencePeakThresholdDbfs": SILENCE_PEAK_DB,
                                  "removedSilence": cuts,
                                  "removedSilenceSeconds": sum(c["removedSamples"] for c in cuts) / SAMPLE_RATE},
                "readingSource": {"readbackSha256": digest(READBACK), "manualSha256": digest(MANUAL)}}
    return timeline, track


def prepare(directory, out):
    timeline, pcm = assemble(story(), directory)
    out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out, prefix=".liufei-new-source-") as temporary:
        stage = Path(temporary)
        audio = stage / AUDIO
        encode_aac(pcm, audio)
        specs = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-show_streams", "-of", "json", str(audio)]))["streams"]
        expected = timeline["frames"] * FRAME_SAMPLES
        if (len(specs) != 1 or specs[0]["codec_name"] != "aac" or specs[0]["sample_rate"] != str(SAMPLE_RATE)
                or specs[0]["channels"] != 1 or specs[0]["duration_ts"] != expected):
            raise ValueError("编码后声轨格式或时长不符")
        decoded = decode(audio)
        if not expected <= len(decoded) // 2 < expected + 1024:
            raise ValueError("编码后的连续解码采样点不足或尾部填充异常")
        timeline["audioSha256"] = digest(audio)
        timeline["audioAssembly"].update({"decodedPcmSha256": sha256(decoded).hexdigest(), "decodedSamples": len(decoded) // 2})
        timing = stage / TIMING
        write_json(timing, timeline)
        audio.replace(out / AUDIO)
        timing.replace(out / TIMING)
    print(f"已编排新 Seed Audio 1.5 刘飞干声：23 镜、{timeline['frames']} 帧、{timeline['frames'] / FPS:.3f} 秒")
    return timeline


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=SOURCE)
    parser.add_argument("--out", type=Path, default=HERE)
    args = parser.parse_args()
    prepare(args.source, args.out)
