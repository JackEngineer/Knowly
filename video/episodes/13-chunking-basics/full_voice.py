"""从新镜原声和通过样片建立整课音轨、时间线及独立字幕。"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from runpy import run_path
import subprocess
import tempfile

import av

from sample_audio import SAMPLE_RATE, decode

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
LESSON = ROOT / "lessons" / HERE.name
SAMPLES = ROOT / "dist" / "样片" / "第13课"
NEW_SHOTS = (1, 2, 3, 4, 12)
FPS = 30
FRAME_SAMPLES = SAMPLE_RATE // FPS
FRAME_BYTES = 2 * FRAME_SAMPLES
AAC_SAMPLES = 1024
AAC_ALIGNMENT_FRAMES = 16

source = run_path(str(HERE / "prepare-samples.py"))


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def srt_time(frame):
    ms = round(frame * 1000 / FPS)
    hours, ms = divmod(ms, 3_600_000)
    minutes, ms = divmod(ms, 60_000)
    seconds, ms = divmod(ms, 1000)
    return f"{hours:02d}:{minutes:02d}:{seconds:02d},{ms:03d}"


def subtitles(shots):
    blocks = []
    for shot in shots:
        for cue in shot["cues"]:
            start, end = (srt_time(shot["from"] + cue[key]) for key in ("from", "to"))
            blocks.append(f"{len(blocks) + 1}\n{start} --> {end}\n{cue['text']}")
    return "\n\n".join(blocks) + "\n"


def approved_sources(timing):
    verified = json.loads((HERE / "sample-verification.json").read_text())["samples"]
    clips = {}
    for kind in ("restoration", "practice"):
        original = verified[kind]
        sample = timing["samples"][kind]
        movie = SAMPLES / original["movie"]
        srt = movie.with_suffix(".srt")
        if digest(movie) != original["movieSha256"] or digest(srt) != original["srtSha256"]:
            raise ValueError(f"通过样片的 MP4 或 SRT 已更换：{kind}")
        if sample["frames"] != original["frames"] or srt.read_text() != subtitles(sample["shots"]):
            raise ValueError(f"通过样片的时轴已更换：{kind}")
        clips[kind] = {
            "kind": kind, "movie": movie.relative_to(ROOT).as_posix(), "srt": srt.relative_to(ROOT).as_posix(),
            "movieSha256": original["movieSha256"], "srtSha256": original["srtSha256"],
            "frames": sample["frames"], "holdFrames": original["holdFrames"],
            "questionShot": original["questionShot"], "keyFrames": original["keyFrames"],
        }
    return clips


def packet_audio(pcm, clips, output, stage):
    baseline = stage / "new-voice.m4a"
    subprocess.run([
        "ffmpeg", "-nostdin", "-v", "error", "-f", "s16le", "-ar", str(SAMPLE_RATE), "-ac", "1",
        "-i", "pipe:0", "-c:a", "aac", "-aac_pns", "0", "-b:a", "128k",
        "-movie_timescale", str(SAMPLE_RATE), str(baseline),
    ], input=pcm, check=True)
    packets, overlaps = {}, []
    with av.open(str(baseline)) as raw, av.open(str(output), "w", options={
        "movie_timescale": str(SAMPLE_RATE), "movflags": "+faststart",
    }) as out:
        stream = raw.streams.audio[0]
        target = out.add_stream_from_template(stream)
        for clip in clips:
            offset = clip["from"] * FRAME_SAMPLES
            if offset % AAC_SAMPLES:
                raise ValueError("通过样片起点必须位于 AAC 包边界")
            with av.open(str(ROOT / clip["movie"])) as original:
                old = original.streams.audio[0]
                if (old.time_base, old.codec_context.extradata) != (stream.time_base, stream.codec_context.extradata):
                    raise ValueError("通过样片 AAC 与整轨编码规格不一致")
                for packet in original.demux(old):
                    if packet.pts is None:
                        continue
                    time = offset + packet.pts
                    if time in packets:
                        if packet.pts != -AAC_SAMPLES:
                            raise ValueError("AAC 包重叠超出预热包范围")
                        overlaps.append(time)
                    packets[time] = bytes(packet)
        for packet in raw.demux(stream):
            if packet.pts is None:
                continue
            payload = packets.pop(packet.pts, None)
            if payload is not None:
                previous = packet
                packet = av.Packet(payload)
                packet.pts, packet.dts = previous.pts, previous.dts
                packet.time_base, packet.duration = previous.time_base, previous.duration
            packet.stream = target
            out.mux(packet)
    if packets:
        raise ValueError("有通过样片的 AAC 包无法接入整课")
    full = decode(output)
    for clip in clips:
        offset = clip["from"] * FRAME_SAMPLES
        count = clip["frames"] * FRAME_SAMPLES
        original = decode(ROOT / clip["movie"])[:count]
        if len(original) != count or full[offset:offset + count] != original:
            raise ValueError(f"{clip['kind']} 在整轨中的 16 位 PCM 与通过样片不同")
    return overlaps


def prepare(shot_inputs):
    raw_timing = json.loads((HERE / "sample-timing.json").read_text())
    if raw_timing["fps"] != FPS:
        raise ValueError("整课与通过样片的帧率不同")
    clips = approved_sources(raw_timing)
    prepared = {
        scene: source["prepare_shot"](scene, *shot_inputs[scene], None)
        for scene in NEW_SHOTS
    }
    prefix = sum(prepared[scene][0]["length"] for scene in NEW_SHOTS[:-1])
    aligned = (prefix + 2 + AAC_ALIGNMENT_FRAMES - 1) // AAC_ALIGNMENT_FRAMES * AAC_ALIGNMENT_FRAMES
    pcm = bytearray()
    shots = []
    for scene in NEW_SHOTS[:-1]:
        shot, sound = prepared[scene]
        position = len(pcm) // FRAME_BYTES
        if scene == 4:
            extra = aligned - prefix
            sound += bytes(extra * FRAME_BYTES)
            shot["length"] += extra
            shot["cues"][-1]["to"] += extra
        shots.append({**shot, "from": position, "gridFrom": position - aligned,
                      "title": shot_inputs[scene][0]["heading"]})
        pcm.extend(sound)
    for kind, clip in clips.items():
        clip["from"] = len(pcm) // FRAME_BYTES
        sample = raw_timing["samples"][kind]
        for shot in sample["shots"]:
            if "".join(cue["text"] for cue in shot["cues"]) != shot_inputs[shot["id"]][1]:
                raise ValueError("通过样片字幕与确认口播不符")
            shots.append({**shot, "from": clip["from"] + shot["from"], "gridFrom": shot["from"],
                          "title": shot_inputs[shot["id"]][0]["heading"]})
        pcm.extend(bytes(clip["frames"] * FRAME_BYTES))
    tail, sound = prepared[12]
    lead = 1 if (len(pcm) // 2) % AAC_SAMPLES else 0
    tail["length"] += lead + FPS
    tail["events"] = {name: frame + lead for name, frame in tail["events"].items()}
    for cue in tail["cues"]:
        cue["from"] += lead
        cue["to"] += lead
    tail["cues"][-1]["to"] += FPS
    shots.append({**tail, "from": len(pcm) // FRAME_BYTES, "gridFrom": clips["practice"]["frames"],
                  "title": shot_inputs[12][0]["heading"]})
    pcm.extend(bytes(lead * FRAME_BYTES) + sound + bytes(FPS * FRAME_BYTES))
    frames = len(pcm) // FRAME_BYTES
    if [shot["id"] for shot in shots] != list(range(1, 13)):
        raise ValueError("完整版必须恰好包含 12 镜")
    with tempfile.TemporaryDirectory(dir=HERE) as directory:
        stage = Path(directory)
        audio = stage / "lesson-liufei.m4a"
        overlaps = packet_audio(pcm, list(clips.values()), audio, stage)
        source["write_json"](stage / "full-timing.json", {
            "fps": FPS, "frames": frames, "audio": audio.name, "audioSha256": digest(audio),
            "practice": raw_timing["practice"], "shots": shots, "samples": list(clips.values()),
            "aacPrerollOverlapSamples": overlaps,
        })
        srt = stage / "中文字幕-完整审片.srt"
        srt.write_text(subtitles(shots), encoding="utf-8")
        srt.replace(LESSON / srt.name)
        audio.replace(HERE / audio.name)
        (stage / "full-timing.json").replace(HERE / "full-timing.json")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--record", action="store_true", help="只合成新增五镜中缺少的原声")
    args = parser.parse_args()
    shot_inputs = source["inputs"]()
    if args.record:
        source["record_missing"](shot_inputs, NEW_SHOTS)
    prepare(shot_inputs)
