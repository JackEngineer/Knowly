"""按镜头渲染新画面，直接拼入通过的 v2 视频流并封装完整原声。"""

import argparse
import json
import os
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

EPISODE = Path(__file__).resolve().parent
VIDEO = EPISODE.parents[1]
ASSETS = EPISODE / "assets"
DIST = VIDEO.parent / "dist"
SAMPLE = DIST / "Knowly-第06课-Token与上下文窗口-第09至10镜带声样片-v2.mp4"
CHROME = Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")


def run(*args, cwd=None):
    subprocess.run(args, cwd=cwd, check=True)


def stream(path):
    fields = "codec_name,width,height,pix_fmt,avg_frame_rate,time_base,extradata_hash,nb_frames"
    raw = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-select_streams",
            "v:0",
            "-show_streams",
            "-show_entries",
            "stream=" + fields,
            "-show_data_hash",
            "sha256",
            "-of",
            "json",
            path,
        ]
    )
    track = json.loads(raw)["streams"][0]
    return int(track["nb_frames"]), {key: track[key] for key in fields.split(",") if key != "nb_frames"}


def render(output, temp, options):
    timing = json.loads((ASSETS / "full-timing.json").read_text())
    shots, fps = timing["shots"], timing["fps"]
    approved_frames, expected = stream(SAMPLE)
    sample_frames = shots[8]["durationInFrames"] + shots[9]["durationInFrames"]
    if sample_frames != approved_frames:
        raise ValueError("第 09–10 镜与通过的 v2 长度不一致")
    work = []
    parts = []
    for shot in shots:
        n, start, length = shot["shot"], shot["from"], shot["durationInFrames"]
        if n == 10:
            continue
        if n == 9:
            parts.append((start, sample_frames, True))
        elif parts and not parts[-1][2] and parts[-1][1] + length <= 1500:
            origin, count, _ = parts[-1]
            parts[-1] = (origin, count + length, False)
        else:
            parts.append((start, length, False))
    defaults = ["--concurrency=7", "--log=warn"]
    if CHROME.exists():
        defaults.append("--browser-executable=" + str(CHROME))
    flags = [x for x in defaults if all(x.split("=")[0] != y.split("=")[0] for y in options)]
    for i, (start, length, approved) in enumerate(parts):
        part = temp / f"part-{i:02}.mp4"
        if approved:
            run(
                "ffmpeg",
                "-nostdin",
                "-v",
                "error",
                "-i",
                SAMPLE,
                "-map",
                "0:v:0",
                "-c",
                "copy",
                "-video_track_timescale",
                "90000",
                part,
            )
        else:
            print(f"渲染第 {i+1}/{len(parts)} 段，第 {start}–{start+length-1} 帧", flush=True)
            run(
                VIDEO / "node_modules/.bin/remotion",
                "render",
                "src/index.jsx",
                "TokenWindowLesson",
                part,
                f"--frames={start}-{start+length-1}",
                "--muted",
                "--crf=17",
                *flags,
                *options,
                cwd=VIDEO,
            )
        frames, specs = stream(part)
        if frames != length or specs != expected:
            raise ValueError(f"{part.name} 与通过版的视频规格不兼容：{frames} {specs}")
        work.extend([f"file '{part.name}'", f"duration {length/fps:.9f}"])
    playlist, metadata = temp / "pictures.txt", temp / "chapters.txt"
    playlist.write_text("\n".join(["ffconcat version 1.0", *work, ""]))
    chapters = [";FFMETADATA1"]
    for shot in shots:
        title = "核对原文依据" if shot["shot"] == 15 else shot["title"]
        chapters.extend(
            [
                "[CHAPTER]",
                f"TIMEBASE=1/{fps}",
                f"START={shot['from']}",
                f"END={shot['from']+shot['durationInFrames']}",
                f"title={shot['shot']:02} · {title}",
            ]
        )
    metadata.write_text("\n".join(chapters) + "\n")
    finished = temp / "review.mp4"
    run(
        "ffmpeg",
        "-nostdin",
        "-v",
        "error",
        "-f",
        "concat",
        "-safe",
        "0",
        "-auto_convert",
        "0",
        "-i",
        playlist,
        "-i",
        ASSETS / "lesson-liufei.m4a",
        "-f",
        "ffmetadata",
        "-i",
        metadata,
        "-map",
        "0:v:0",
        "-map",
        "1:a:0",
        "-map_metadata",
        "2",
        "-map_chapters",
        "2",
        "-c",
        "copy",
        "-video_track_timescale",
        "90000",
        "-movflags",
        "+faststart",
        finished,
    )
    if stream(finished)[0] != timing["durationInFrames"]:
        raise ValueError("完整审片的帧数与时间线不同")
    os.replace(finished, output)
    print(output, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    args, flags = parser.parse_known_args()
    dest = args.output.resolve()
    if dest == SAMPLE:
        parser.error("请使用独立文件名保存完整审片")
    with TemporaryDirectory(prefix=".lesson06-", dir=dest.parent) as stage:
        render(dest, Path(stage), flags)
