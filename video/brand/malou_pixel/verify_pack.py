"""仅从品牌包读取文件核验，不导入绘图、声音或课程工程。"""

import argparse
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import subprocess
import wave

from PIL import Image


def require(condition, path, issue):
    if not condition:
        raise ValueError(f"{path.name} {issue}")


def clip(job):
    path, frames, size = job
    info = json.loads(
        subprocess.check_output(
            ["ffprobe", "-v", "error", "-show_streams", "-of", "json", path]
        )
    )["streams"]
    alpha = path.suffix == ".mov"
    audio = path.stem != "watermark"
    require(len(info) == 1 + audio, path, "流数量有误")
    v = next(x for x in info if x["codec_type"] == "video")
    require((v["width"], v["height"]) == size, path, "画幅有误")
    require(
        v["avg_frame_rate"] == "24/1"
        and int(v["nb_frames"]) == frames
        and abs(float(v["duration"]) - frames / 24) < 0.001,
        path,
        "帧率或时长有误",
    )
    if audio:
        a = next(x for x in info if x["codec_type"] == "audio")
        require(
            a["codec_name"] == ("pcm_s16le" if alpha else "aac")
            and a["sample_rate"] == "48000"
            and a["channels"] == 2
            and abs(float(a["duration"]) - frames / 24) < 0.025,
            path,
            "音轨有误",
        )
    cmd = [
        "ffmpeg",
        "-v",
        "error",
        "-xerror",
        "-err_detect",
        "explode",
        "-threads",
        "3",
        "-i",
        path,
    ]
    if alpha:
        require(
            v["codec_name"] == "prores"
            and "4444" in v["profile"]
            and v["pix_fmt"].startswith("yuva444"),
            path,
            "缺少 4444 透明通道",
        )
        args = ["-vf", "alphaextract,format=gray", "-f", "rawvideo", "-"]
        if audio:
            args += ["-map", "0:a", "-f", "null", "-"]
        plane = subprocess.check_output(cmd + args)
        require(
            len(plane) == frames * size[0] * size[1]
            and b"\x00" in plane
            and any(plane),
            path,
            "透明层无效",
        )
    else:
        require(
            v["codec_name"] == "h264" and v["pix_fmt"] == "yuv420p",
            path,
            "视频格式有误",
        )
        with path.open("rb") as fh:
            head = fh.read(1024 * 1024)
        require(0 < head.find(b"moov") < head.find(b"mdat"), path, "缺少 faststart")
        subprocess.run(cmd + ["-map", "0", "-f", "null", "-"], check=True)


def verify(root):
    jobs = []
    for kind, frames in (("intro", 144), ("outro", 240), ("sting", 48)):
        for ratio, size in (("16x9", (1920, 1080)), ("9x16", (1080, 1920))):
            jobs.append((root / f"{kind}-{ratio}.mp4", frames, size))
        for layer in ("fx",) if kind == "sting" else ("mix", "voice", "fx"):
            wav = root / "audio" / f"{kind}-{layer}.wav"
            with wave.open(str(wav), "rb") as track:
                n = frames * 2000
                require(
                    track.getparams()[:4] == (2, 2, 48000, n), wav, "音频格式或时长有误"
                )
                data = track.readframes(n)
                require(len(data) == 4 * n and any(data), wav, "音频截断或无声")
    for name, video in (("logo", "sting"), ("watermark", "watermark")):
        path = root / f"{name}.png"
        with Image.open(path) as im:
            require(
                im.format == "PNG"
                and im.mode == "RGBA"
                and not any(x % 2 for x in im.size),
                path,
                "透明图格式或尺寸有误",
            )
            lo, hi = im.getchannel("A").getextrema()
            require(lo == 0 and hi > 0, path, "透明区域或前景为空")
            jobs.append((root / f"{video}.mov", 48, im.size))
    with ThreadPoolExecutor(max_workers=3) as pool:
        list(pool.map(clip, jobs))
    print("通过 6 段横竖视频、2 段透明动画、2 张透明图和 7 条音轨")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    verify(parser.parse_args().output)
