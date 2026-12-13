"""预览、审片与成片共用 frame()，缓存放在 .knowly/24，不覆盖已收录的成片。"""

from pathlib import Path
import subprocess
import sys

import cv2
from PIL import Image

import timeline as t
from film import frame, beats


def sheet(frames, path, w=480, cols=4):
    h = w * 9 // 16
    target = Image.new("RGB", (cols * w, h * ((len(frames) + cols - 1) // cols)))
    for j, n in enumerate(frames):
        im = frame(n).resize((w, h), Image.Resampling.LANCZOS)
        target.paste(im, ((j % cols) * w, (j // cols) * h))
    target.save(path, quality=94)


def preview():
    for group in range(3):
        rows = t.cues[group * 21 : (group + 1) * 21]
        sheet(
            [a + int(0.78 * (b - a)) for a, b, _ in rows],
            t.out / f"sheet{group}.jpg",
            480,
            3,
        )
    sheet(
        [
            beats[i - 1] + j
            for i, js in [
                (1, [40, 46, 56]),
                (17, [1, 6, 12, 18, 24, 31]),
                (37, [6, 22, 47]),
                (45, [55, 68, 85]),
                (47, [-48, -24, -1, 10, 20, 38]),
            ]
            for j in js
        ],
        t.out / "transit.jpg",
        480,
        3,
    )


def movie(start, stop, name):
    target = t.out / name
    base = [
        "ffmpeg",
        "-nostdin",
        "-v",
        "error",
        "-y",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgb24",
        "-s",
        "1920x1080",
        "-r",
        "24",
        "-i",
        "-",
        "-f",
        "s16le",
        "-ar",
        "48000",
        "-ac",
        "2",
        "-ss",
        str(start / 24),
        "-t",
        str((stop - start) / 24),
        "-i",
        t.out / "master.pcm",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "16",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-movflags",
        "+faststart",
        target,
    ]
    with subprocess.Popen(base, stdin=subprocess.PIPE) as proc:
        for j in range(start, stop):
            im = frame(j)
            assert im.size == (1920, 1080) and im.mode == "RGB"
            proc.stdin.write(im.tobytes())
            if (j - start) % 480 == 0:
                print(j, stop, flush=True)
        proc.stdin.close()
        if proc.wait() != 0:
            raise RuntimeError("视频编码失败")


if __name__ == "__main__":
    cv2.setNumThreads(1)
    if "--preview" in sys.argv:
        preview()
    elif "--sample" in sys.argv:
        movie(beats[37], beats[47], "sample.mp4")
    else:
        movie(0, t.total, t.master.name)
