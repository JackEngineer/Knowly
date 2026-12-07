"""逐镜提速第 14 课旁白，并保留已审音区的 AAC 包与连续解码结果。"""

from fractions import Fraction
from hashlib import sha256
from pathlib import Path
import subprocess

import av

FPS = 30
SAMPLE_RATE = 48000
FRAME_SAMPLES = SAMPLE_RATE // FPS
AAC_SAMPLES = 1024
PREROLL_PACKETS = 2


def _ffmpeg(*args, pcm=None):
    return subprocess.run([
        "ffmpeg", "-nostdin", "-v", "error", "-xerror", "-y", *map(str, args),
    ], input=pcm, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True).stdout


def _decode(path, sample_format):
    return _ffmpeg("-i", path, "-map", "0:a:0", "-ac", "1", "-ar", SAMPLE_RATE,
                   "-f", sample_format, "pipe:1")


def _audio_spec(path):
    with av.open(str(path)) as media:
        stream = media.streams.audio[0]
        context = stream.codec_context
        if (context.name, context.sample_rate, context.channels, stream.time_base) != (
            "aac", SAMPLE_RATE, 1, Fraction(1, SAMPLE_RATE),
        ):
            raise ValueError("原片必须为 48 kHz 单声道 AAC，音轨时基须为 1/48000")
        return context.extradata


def _validated_clips(clips):
    result = []
    cursor = 0
    seen = set()
    for item in clips:
        clip = dict(item)
        if any(type(clip.get(key)) is not int for key in ("id", "start", "end", "frames", "at")):
            raise ValueError("镜号、源起止帧、新时长和新起帧必须是整数")
        if type(clip.get("keep")) is not bool:
            raise ValueError("keep 必须是布尔值")
        if (clip["id"] in seen or clip["start"] < 0 or clip["end"] <= clip["start"]
                or clip["frames"] <= 0 or clip["at"] < cursor):
            raise ValueError("镜头须有正时长、唯一镜号，并按新起点排序且不重叠")
        if clip["keep"] and clip["frames"] != clip["end"] - clip["start"]:
            raise ValueError(f"第 {clip['id']} 镜保留原声时不能改变时长")
        if clip["keep"] and (clip["at"] - clip["start"]) % 16:
            raise ValueError(f"第 {clip['id']} 镜原声平移须为 16 帧的倍数")
        result.append(clip)
        cursor = clip["at"] + clip["frames"]
        seen.add(clip["id"])
    if not result:
        raise ValueError("音频 EDL 不能为空")
    return result


def _keep_runs(clips):
    runs = []
    for clip in clips:
        if not clip["keep"]:
            continue
        if (runs and runs[-1]["end"] == clip["start"]
                and runs[-1]["at"] + runs[-1]["end"] - runs[-1]["start"] == clip["at"]):
            runs[-1]["end"] = clip["end"]
            runs[-1]["ids"].append(clip["id"])
        else:
            runs.append({"ids": [clip["id"]], "start": clip["start"],
                         "end": clip["end"], "at": clip["at"]})
    return runs


def _paced_pcm(source_pcm, clips):
    total_samples = (clips[-1]["at"] + clips[-1]["frames"]) * FRAME_SAMPLES
    result = bytearray(total_samples * 4)
    report = []
    for clip in clips:
        start, end = (clip[key] * FRAME_SAMPLES for key in ("start", "end"))
        if end * 4 > len(source_pcm):
            raise ValueError(f"第 {clip['id']} 镜超出源音轨长度")
        target = clip["frames"] * FRAME_SAMPLES
        original = source_pcm[start * 4:end * 4]
        speed = (end - start) / target
        if speed == 1:
            paced = original
        else:
            # 尾部静音只供 atempo 冲洗窗口，最终仍按 EDL 的采样点截断。
            paced = _ffmpeg("-f", "f32le", "-ar", SAMPLE_RATE, "-ac", "1", "-i", "pipe:0",
                            "-af", f"atempo={speed:.14g}", "-f", "f32le", "pipe:1",
                            pcm=original + bytes(8192 * 4))
        produced = len(paced) // 4
        missing = max(0, target - produced)
        if missing:
            raise ValueError(f"第 {clip['id']} 镜 atempo 未产出足够采样点：缺 {missing}")
        paced = paced[:target * 4]
        offset = clip["at"] * FRAME_SAMPLES * 4
        result[offset:offset + len(paced)] = paced
        report.append({"id": clip["id"], "speed": speed, "sourceSamples": end - start,
                       "targetSamples": target, "filterOutputSamples": produced,
                       "insertedPaddingSamples": 0})
    return result, report


def _graft(source, baseline, destination, runs, total_samples):
    replacement = {}
    grafts = []
    with av.open(str(source)) as original:
        source_stream = original.streams.audio[0]
        packets = {packet.pts: bytes(packet) for packet in original.demux(source_stream)
                   if packet.pts is not None}
    for run in runs:
        start, end, at = (run[key] * FRAME_SAMPLES for key in ("start", "end", "at"))
        delta = at - start
        first = max(-AAC_SAMPLES, (start // AAC_SAMPLES - PREROLL_PACKETS) * AAC_SAMPLES)
        stop = ((end + AAC_SAMPLES - 1) // AAC_SAMPLES) * AAC_SAMPLES
        count = 0
        for pts in range(first, stop, AAC_SAMPLES):
            target = pts + delta
            if target < -AAC_SAMPLES or target >= total_samples:
                continue
            if pts not in packets:
                raise ValueError(f"原声 AAC 包缺失：{pts}")
            if target in replacement and replacement[target] != packets[pts]:
                raise ValueError("两个原声音区的前置解码包互相冲突")
            replacement[target] = packets[pts]
            count += 1
        grafts.append({**run, "packets": count, "sourceFirstPacket": first,
                       "sourceStopPacket": stop, "prerollSamples": start - first,
                       "trailingSamples": stop - end})
    with av.open(str(baseline)) as original, av.open(
        str(destination), "w", format="ipod",
        options={"movie_timescale": str(SAMPLE_RATE), "movflags": "+faststart"},
    ) as output:
        stream = original.streams.audio[0]
        target = output.add_stream_from_template(stream)
        for packet in original.demux(stream):
            if packet.pts is None or packet.pts >= total_samples:
                continue
            if packet.pts in replacement:
                old = packet
                packet = av.Packet(replacement.pop(old.pts))
                packet.pts, packet.dts = old.pts, old.dts
                packet.time_base = old.time_base
                packet.duration = old.duration
            packet.duration = min(packet.duration, total_samples - packet.pts)
            packet.stream = target
            output.mux(packet)
    if replacement:
        raise ValueError(f"有 {len(replacement)} 个原声包未写入成片")
    return grafts


def verify_audio(candidate, source, clips):
    """从头连续解码成片及原片，逐样本验证所有 keep 音区（16/32 位）。"""
    clips = _validated_clips(clips)
    runs = _keep_runs(clips)
    formats = {}
    expected_samples = (clips[-1]["at"] + clips[-1]["frames"]) * FRAME_SAMPLES
    all_equal = True
    for sample_format, width in (("s16le", 2), ("s32le", 4)):
        original = _decode(source, sample_format)
        candidate_pcm = _decode(candidate, sample_format)
        if len(candidate_pcm) < expected_samples * width:
            raise ValueError("成片连续解码的采样点数不足")
        comparisons = []
        for run in runs:
            size = (run["end"] - run["start"]) * FRAME_SAMPLES * width
            source_at, target_at = (run[key] * FRAME_SAMPLES * width for key in ("start", "at"))
            expected = original[source_at:source_at + size]
            actual = candidate_pcm[target_at:target_at + size]
            equal = len(expected) == size and expected == actual
            all_equal = all_equal and equal
            comparisons.append({**run, "samples": size // width, "equal": equal,
                                "sourcePcmSha256": sha256(expected).hexdigest(),
                                "candidatePcmSha256": sha256(actual).hexdigest()})
        formats[sample_format] = {"decodedSamples": len(candidate_pcm) // width,
                                  "expectedSamples": expected_samples,
                                  "aacTailSamples": len(candidate_pcm) // width - expected_samples,
                                  "runs": comparisons}
    return {"continuousDecode": True, "equal": all_equal, "formats": formats}


def build_audio(source, clips, workdir, destination):
    """按 30 fps EDL 构建 m4a；不联网、不执行配音，不改变保留音区的解码结果。"""
    source, workdir, destination = map(Path, (source, workdir, destination))
    if source.resolve() == destination.resolve():
        raise ValueError("成片音轨不能覆盖源文件")
    clips = _validated_clips(clips)
    specification = _audio_spec(source)
    workdir.mkdir(parents=True, exist_ok=True)
    baseline = workdir / "paced-baseline.m4a"
    if destination.resolve() == baseline.resolve() or source.resolve() == baseline.resolve():
        raise ValueError("源文件、工作音轨和目标文件须各自独立")
    pcm, shots = _paced_pcm(_decode(source, "f32le"), clips)
    _ffmpeg("-f", "f32le", "-ar", SAMPLE_RATE, "-ac", "1", "-i", "pipe:0",
            "-c:a", "aac", "-aac_pns", "0", "-b:a", "128k",
            "-movie_timescale", SAMPLE_RATE, "-movflags", "+faststart", baseline, pcm=pcm)
    if _audio_spec(baseline) != specification:
        raise ValueError("提速音轨与原片的 AAC 解码配置不一致，不能嫁接")
    total_samples = len(pcm) // 4
    grafts = _graft(source, baseline, destination, _keep_runs(clips), total_samples)
    verification = verify_audio(destination, source, clips)
    if not verification["equal"]:
        raise ValueError("保留原声音区的连续解码 PCM 不一致")
    return {"source": str(source), "destination": str(destination), "fps": FPS,
            "sampleRate": SAMPLE_RATE, "samples": total_samples,
            "frames": total_samples // FRAME_SAMPLES, "shots": shots,
            "aacGrafts": grafts, "verification": verification}
