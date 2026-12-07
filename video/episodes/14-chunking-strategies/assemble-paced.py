"""用同一张剪辑表封装画面和原声，回读完整 MP4 核对两条轨道。"""

from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys

from paced_audio import build_audio
from paced_video import build_video


def track_hash(file, stream, codec):
    return subprocess.check_output([
        "ffmpeg", "-nostdin", "-v", "error", "-xerror", "-i", str(file), "-map", stream,
        "-c", codec, "-f", "hash", "-hash", "sha256", "-",
    ], text=True).strip().removeprefix("SHA256=")


def assemble(source, hook, work):
    edit = json.loads((work / "edit.json").read_text())
    replacements = {int(key): file for key, file in edit["replacements"].items()}
    picture, voice, movie = [work / name for name in ("picture.mp4", "voice.m4a", "full.mp4")]
    video = build_video(source, hook, edit["clips"], work, picture, replacements=replacements)
    audio = build_audio(source, edit["clips"], work, voice)
    subprocess.run([
        "ffmpeg", "-nostdin", "-v", "error", "-y", "-i", str(picture), "-i", str(voice),
        "-f", "ffmetadata", "-i", str(work / "chapters.txt"), "-map", "0:v:0", "-map", "1:a:0",
        "-map_metadata", "2", "-map_chapters", "2", "-c", "copy", "-video_track_timescale", "90000",
        "-movie_timescale", "48000", "-movflags", "+faststart", str(movie),
    ], check=True)
    hashes = {}
    for field, reference, stream, codec in (
        ("videoPayloadSha256", picture, "0:v:0", "copy"), ("audiblePcmSha256", voice, "0:a:0", "pcm_s32le"),
    ):
        hashes[field] = track_hash(movie, stream, codec)
        if hashes[field] != track_hash(reference, stream, codec):
            raise ValueError(f"封装改变了原有轨道：{stream}")
    verify = audio["verification"]["formats"]
    report = {
        **hashes, "audioMasterSha256": sha256(voice.read_bytes()).hexdigest(),
        "sampleRate": audio["sampleRate"], "audibleSamples": audio["samples"],
        "keepPcm": {fmt: [{"shots": r["ids"], "at": r["at"], "samples": r["samples"],
                            "sha256": r["sourcePcmSha256"], "identical": r["equal"]}
                           for r in data["runs"]] for fmt, data in verify.items()},
        "videoPacketClockSha256": video["videoPacketSha256"],
        "picture": [{"shots": part["shots"], "at": part["at"], "frames": part["frames"],
                     "mode": part["mode"], "packetsAndClocksSha256": part["relativePacketSha256"]}
                    for part in video["parts"]],
    }
    (work / "splice.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n")


if __name__ == "__main__":
    assemble(*map(Path, sys.argv[1:]))
