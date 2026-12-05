"""把已审样片和新镜无损封装为第 13 课完整审片。"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
LESSON = ROOT / "lessons" / HERE.name
DEFAULT = ROOT / "dist" / "Knowly-第13课-Chunking原理-完整审片-v1.mp4"
FLASH_CHECK = ROOT / ".agents/skills/knowly-video-production/scripts/check-single-frame-glitches.mjs"
NEW_SHOTS = (1, 2, 3, 4, 12)


def ffmpeg(*args):
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", *map(str, args)], check=True)


def digest(file):
    return sha256(file.read_bytes()).hexdigest()


def chapter_file(path, shots, fps):
    lines = [";FFMETADATA1", "title=知识库实战学习 · 第 13 课《Chunking 原理》"]
    rate = 90_000 // fps
    for shot in shots:
        title = "".join("\\" + char if char in "\\=;#" else char for char in shot["title"])
        lines.extend(["[CHAPTER]", "TIMEBASE=1/90000", f"START={shot['from'] * rate}",
                      f"END={(shot['from'] + shot['length']) * rate}", f"title={title}"])
    path.write_text("\n".join(lines) + "\n")


def assemble(new_shots, output, report):
    timeline = json.loads((HERE / "full-timing.json").read_text())
    clips = {clip["from"]: clip for clip in timeline["samples"]}
    prefix_suffix = [
        (shot["from"], shot["length"], new_shots / f"{shot['id']:02d}.mp4")
        for shot in timeline["shots"] if shot["id"] in NEW_SHOTS
    ]
    prefix_suffix.extend((start, clip["frames"], ROOT / clip["movie"]) for start, clip in clips.items())
    audio = HERE / timeline["audio"]
    if digest(audio) != timeline["audioSha256"]:
        raise ValueError("整课母带 SHA-256 与时间线不符")
    for clip in clips.values():
        source = (ROOT / clip["movie"]).resolve()
        if output.resolve() == source or digest(source) != clip["movieSha256"]:
            raise ValueError("输出不能覆盖通过样片，样片也必须与审阅摘要一致")
    fps = timeline["fps"]
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent, prefix=".knowly13-full-") as directory:
        stage = Path(directory)
        cursor, entries = 0, []
        for index, (start, frames, source) in enumerate(sorted(prefix_suffix)):
            if start != cursor or frames <= 0:
                raise ValueError("拼接区间与全片时间线不连续")
            video = stage / f"part-{index}.mp4"
            ffmpeg("-i", source, "-map", "0:v:0", "-c:v", "copy", "-video_track_timescale", "90000", video)
            us = round((cursor + frames) * 1_000_000 / fps) - round(cursor * 1_000_000 / fps)
            entries.extend([f"file '{video.name}'", f"duration {us / 1_000_000:.6f}"])
            cursor += frames
        if cursor != timeline["frames"]:
            raise ValueError("拼接长度与全片总帧数不符")
        parts, chapters, movie = stage / "parts.txt", stage / "chapters.txt", stage / "full.mp4"
        parts.write_text("\n".join(entries) + "\n")
        chapter_file(chapters, timeline["shots"], fps)
        ffmpeg("-f", "concat", "-safe", "1", "-auto_convert", "0", "-i", parts,
               "-i", audio, "-f", "ffmetadata", "-i", chapters,
               "-map", "0:v:0", "-map", "1:a:0", "-map_metadata", "2", "-map_chapters", "2",
               "-c", "copy", "-video_track_timescale", "90000", "-movie_timescale", "48000",
               "-movflags", "+faststart", movie)
        result = subprocess.run([sys.executable, "-B", str(HERE / "verify-full.py"), str(movie),
                                 str(LESSON / "中文字幕-完整审片.srt"), "--root", str(ROOT)],
                                capture_output=True, text=True)
        if result.returncode:
            raise ValueError(result.stdout + result.stderr)
        subprocess.run(["node", str(FLASH_CHECK), str(movie)], check=True)
        verified = json.loads(result.stdout)
        verified.update({
            "movieSha256": digest(movie), "audioMasterSha256": timeline["audioSha256"],
            "aacPrerollOverlapSamples": timeline["aacPrerollOverlapSamples"], "singleFrameGlitches": [],
        })
        movie.replace(output)
        if report:
            report.write_text(json.dumps(verified, indent=2, ensure_ascii=False) + "\n")
        print(json.dumps(verified, indent=2, ensure_ascii=False))
        print(output)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("new_shots", type=Path, help="已渲染的新镜目录")
    parser.add_argument("output", type=Path, default=DEFAULT, nargs="?")
    parser.add_argument("--report", type=Path, help="保存成片复验记录")
    args = parser.parse_args()
    assemble(args.new_shots.resolve(), args.output.resolve(), args.report)
