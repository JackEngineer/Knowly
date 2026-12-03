"""用第十一课的真实材料比较完整重导、缓存重导与只改一镜。"""

import argparse
import hashlib
import json
import os
import re
import subprocess
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
EXAMPLES = HERE / "examples"
EPISODE = HERE.parent / "episodes/11-ocr-text-recognition"


def packets(file, stream):
    result = subprocess.check_output([
        "ffprobe", "-v", "error", "-select_streams", stream, "-show_packets",
        "-show_entries", "packet=pts,dts,duration,data_hash", "-show_data_hash", "sha256",
        "-of", "json", file,
    ])
    return json.loads(result)["packets"]


def output(folder, suffix):
    files = list(folder.rglob("*" + suffix))
    if len(files) != 1:
        raise ValueError(f"{folder} 应只有一个 {suffix} 文件")
    return files[0]


def verify(folder):
    base = output(folder / "baseline", ".mp4")
    digest = hashlib.sha256(base.read_bytes()).hexdigest()
    warm = output(folder / "warm1", ".mp4")
    if hashlib.sha256(warm.read_bytes()).hexdigest() != digest:
        raise ValueError("无改动重导与冷导出的 MP4 不同")
    captions = output(folder / "baseline", ".srt").read_bytes()
    if captions != output(folder / "warm1", ".srt").read_bytes():
        raise ValueError("无改动重导的字幕变化")
    video = packets(base, "v:0")
    audio = packets(base, "a:0")
    if audio != packets(EPISODE / "lesson-liufei.m4a", "a:0"):
        raise ValueError("成片与定稿音轨的 AAC 包或时间戳不同")
    sample = packets(output(folder / "sample", ".mp4"), "v:0")
    timeline = json.loads((EPISODE / "full-timing.json").read_text())
    shots = timeline["shots"]
    start, end = shots[3]["from"], shots[6]["to"]
    if len(video) != timeline["durationInFrames"] or len(sample) != end - start:
        raise ValueError("全片或样片的视频包数与时间线不符")
    step = video[0]["duration"]
    if (sorted(p["pts"] for p in video) != list(range(0, step * len(video), step))
            or any(p["duration"] != step for p in video)):
        raise ValueError("全片的帧显示时间不连续")
    shift = start * step
    for part, full in zip(sample, video[start:end]):
        if (part["data_hash"] != full["data_hash"] or part["duration"] != full["duration"]
                or any(part[key] + shift != full[key] for key in ("pts", "dts"))):
            raise ValueError("样片接入全片时的视频包或时间戳变化")
    edit = output(folder / "edited", ".mp4")
    changed = packets(edit, "v:0")
    cut = shots[0]["to"]
    if changed[:cut] == video[:cut] or changed[cut:] != video[cut:] or packets(edit, "a:0") != audio:
        raise ValueError("改动与预期的第一镜范围不符")
    return dict(frames=len(video), unchangedFramesAfterEdit=len(video) - cut, sampleFrames=len(sample),
                audioPackets=len(audio), subtitles=sum(x.isdigit() for x in captions.splitlines()), sha256=digest)


def edit_first_shot(folder):
    story = json.loads((EXAMPLES / "ocr-story.json").read_text())
    story["shots"][0]["cards"][0]["label"] = "用户的问题"
    def relative(name):
        return os.path.relpath((EXAMPLES / name).resolve(), folder)
    story["script"] = relative(story["script"])
    for shot in story["shots"]:
        for card in shot["cards"]:
            if "image" in card:
                card["image"] = relative(card["image"])
    (folder / "edited-story.json").write_text(json.dumps(story, ensure_ascii=False))
    config = json.loads((EXAMPLES / "ocr.json").read_text())
    config.update(design="edited-story.json", audio=relative(config["audio"]))
    config["timing"]["file"] = relative(config["timing"]["file"])
    file = folder / "edited.json"
    file.write_text(json.dumps(config, ensure_ascii=False))
    return file


def run(folder):
    folder.mkdir(parents=True, exist_ok=False)
    config = EXAMPLES / "ocr.json"
    cases = [
        ("baseline", "render", config, ["--fresh"], (12, 0)),
        ("warm1", "render", config, [], (0, 12)),
        ("edited", "render", edit_first_shot(folder), [], (1, 11)),
        ("sample", "sample", EXAMPLES / "ocr-sample.json", ["--shots", "4,5,6,7"], (0, 4)),
    ]
    cases.extend((f"warm{i}", "render", config, [], (0, 12)) for i in range(2, 6))
    elapsed = {}
    env = dict(os.environ, KNOWLY_RENDER_CACHE=str(folder / "cache"))
    for name, mode, file, flags, expected in cases:
        destination = folder / ("warm1" if name.startswith("warm") else name)
        began = time.monotonic()
        proc = subprocess.run(["node", HERE / "cli.mjs", mode, file, destination, *flags],
                              env=env, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        elapsed[name] = round(time.monotonic() - began, 3)
        (folder / f"{name}.log").write_text(proc.stdout)
        print(proc.stdout, end="", flush=True)
        proc.check_returncode()
        counts = re.search(r"完成：渲染 (\d+) 镜，缓存命中 (\d+) 镜", proc.stdout)
        if counts is None or tuple(map(int, counts.groups())) != expected:
            raise ValueError(f"{name} 的重导镜数和命中镜数与预期 {expected} 不符")
        if name.startswith("warm") and "复用已核验的成片" not in proc.stdout:
            raise ValueError(f"{name} 未命中已核验的整片")
    return elapsed


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path, help="全新基准目录；只核验时传先前的输出目录")
    parser.add_argument("--verify-only", action="store_true", help="回读已导出的声画、字幕和时间戳")
    args = parser.parse_args()
    folder = args.directory.resolve()
    timings = {} if args.verify_only else run(folder)
    report = {"verification": verify(folder)}
    if timings:
        report["seconds"] = timings
        (folder / "results.json").write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps(report, indent=2))
