"""渲染第七课新镜头，将通过的 11–14 镜视频流和全课原声直接封装为带章节的 MP4。"""

import argparse
import hashlib
import json
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

EPISODE = Path(__file__).resolve().parent
VIDEO = EPISODE.parents[1]
ASSETS = EPISODE / "assets"
SAMPLE = VIDEO.parent / "dist/Knowly-第07课-RAG工作原理-第11至14镜带声样片.mp4"
SAMPLE_SHA = "201a83a4727fd5292eef2b867d2dd8f065c4a6c09355e836b9c0d0e25533a70c"
CHROME = Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
CHAPTERS = {
    1: "RAG 工作原理",
    8: "按版本挑原文",
    10: "核对回答的引用",
    11: "第一次对照 · 改变搜索范围",
    12: "第一次对照 · 查看模型输入",
    13: "第二次对照 · 准备材料",
    14: "第二次对照 · 核对引用",
}


def video_profile(path):
    fields = "codec_name,width,height,pix_fmt,avg_frame_rate,time_base,extradata_hash,nb_frames"
    info = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-select_streams",
            "v:0",
            "-show_entries",
            "stream=" + fields,
            "-show_data_hash",
            "sha256",
            "-of",
            "json",
            path,
        ]
    )
    stream = json.loads(info)["streams"][0]
    count = int(stream.pop("nb_frames"))
    return count, {key: stream[key] for key in fields.split(",") if key != "nb_frames"}


def verify_sample(finished, start, length, fps):
    def packets(path, selector):
        raw = subprocess.check_output(
            [
                "ffprobe",
                "-v",
                "error",
                "-select_streams",
                selector,
                "-show_packets",
                "-show_entries",
                "packet=pts,dts,data_hash",
                "-show_data_hash",
                "sha256",
                "-of",
                "json",
                path,
            ]
        )
        return {p["pts"]: (p["dts"], p["data_hash"]) for p in json.loads(raw)["packets"]}

    for selector, clock in (("v:0", 90000), ("a:0", 48000)):
        delta = start * clock // fps
        actual = packets(finished, selector)
        expected = packets(SAMPLE, selector)
        for pts, (dts, digest) in expected.items():
            if actual.get(pts + delta) != (dts + delta, digest):
                raise ValueError(f"通过样片的 {selector} 包发生改变或偏移，原 PTS 为 {pts}")
        print(f"已核对样片 {selector} 的 {len(expected)} 个包及精确时间偏移", flush=True)

    # 已审 AAC 含感知噪声替代，整轨的前置音频也会影响解码器噪声状态。
    # 从文件头开始解码，再按采样点裁剪，检验实际播放的波形。
    def pcm_digest(path, offset):
        first = offset * 48000 // fps
        end = (offset + length) * 48000 // fps
        return subprocess.check_output(
            [
                "ffmpeg",
                "-v",
                "error",
                "-i",
                path,
                "-map",
                "0:a:0",
                "-af",
                f"atrim=start_sample={first}:end_sample={end}",
                "-c:a",
                "pcm_s32le",
                "-f",
                "hash",
                "-hash",
                "sha256",
                "-",
            ]
        )

    if pcm_digest(finished, start) != pcm_digest(SAMPLE, 0):
        raise ValueError("已审样片的解码旁白与全片对应区间不同")


def render(output):
    if output == SAMPLE:
        raise ValueError("完整审片和已通过样片需要使用各自的文件名")
    if hashlib.sha256(SAMPLE.read_bytes()).hexdigest() != SAMPLE_SHA:
        raise ValueError("11–14 镜文件与通过版校验值不符")
    timing = json.loads((ASSETS / "full-timing.json").read_text())
    sample = next(s for s in timing["segments"] if s["kind"] == "sample")
    start, length = sample["from"], sample["durationInFrames"]
    total, fps = timing["durationInFrames"], timing["fps"]
    expected_frames, expected_profile = video_profile(SAMPLE)
    if expected_frames != length:
        raise ValueError("样片在全片时间线内的长度不符")
    ranges = [(0, start), (start, length), (start + length, total - start - length)]
    output.parent.mkdir(parents=True, exist_ok=True)
    ffmpeg = ["ffmpeg", "-nostdin", "-v", "error"]
    with TemporaryDirectory(prefix=".rag-review-", dir=output.parent) as folder:
        stage = Path(folder)
        playlist = ["ffconcat version 1.0"]
        for i, (first, frames) in enumerate(ranges):
            part = stage / f"part-{i}.mp4"
            if first == start:
                subprocess.run([*ffmpeg, "-i", SAMPLE, "-map", "0:v:0", "-c", "copy", part], check=True)
            else:
                print(f"渲染新镜头，第 {first}–{first + frames - 1} 帧", flush=True)
                command = [
                    VIDEO / "node_modules/.bin/remotion",
                    "render",
                    "src/index.jsx",
                    "RagLesson",
                    part,
                    f"--frames={first}-{first + frames - 1}",
                    "--muted",
                    "--crf=17",
                    "--concurrency=7",
                    "--log=warn",
                ]
                if CHROME.is_file():
                    command.append("--browser-executable=" + str(CHROME))
                subprocess.run(command, cwd=VIDEO, check=True)
            if video_profile(part) != (frames, expected_profile):
                raise ValueError(f"{part.name} 的帧数或 H.264 规格与样片不符")
            playlist.extend([f"file '{part.name}'", f"duration {frames / fps:.9f}"])
        listing = stage / "pictures.ffconcat"
        listing.write_text("\n".join(playlist) + "\n")
        metadata = [";FFMETADATA1"]
        for shot in timing["shots"]:
            n, first = shot["shot"], shot["from"]
            metadata.extend(
                [
                    "[CHAPTER]",
                    f"TIMEBASE=1/{fps}",
                    f"START={first}",
                    f"END={first + shot['durationInFrames']}",
                    f"title={n:02} · {CHAPTERS.get(n, shot['title'])}",
                ]
            )
        chapters = stage / "chapters.txt"
        chapters.write_text("\n".join(metadata) + "\n")
        finished = stage / "review.mp4"
        subprocess.run(
            [
                *ffmpeg,
                "-f",
                "concat",
                "-safe",
                "0",
                "-auto_convert",
                "0",
                "-i",
                listing,
                "-i",
                ASSETS / "lesson-liufei.m4a",
                "-f",
                "ffmetadata",
                "-i",
                chapters,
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
                "-movie_timescale",
                "48000",
                "-movflags",
                "+faststart",
                finished,
            ],
            check=True,
        )
        if video_profile(finished) != (total, expected_profile):
            raise ValueError("完整审片视频规格或总帧数与工程不符")
        verify_sample(finished, start, length, fps)
        finished.replace(output)
        print(output, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    render(parser.parse_args().output.resolve())
