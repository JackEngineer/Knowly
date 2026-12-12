"""按 24 fps 合成课程和像素品牌片头片尾，逐段按帧数裁定采样数。"""

import subprocess as sp
import sys
import cv2
import numpy as np
from PIL import Image
from audio import stamp, root, lines, out, fps, liufei
from film import starts, end, render
from motion import Rig, sound
from opening import frame
from grid import field
from signature import overlay, brand_scene, title_scene, type_on
from signature_audio import signature_mix
from bisect import bisect_right

from malou_pixel.artwork import CUES, DURATIONS
from malou_pixel.sound import pcm as brand_pcm

picture = root / "dist/Knowly-第23课-TopK检索-像素品牌版-v3.mp4"
target = (
    picture.with_name("Knowly-第23课-TopK检索-刘飞2.0-含个人介绍.mp4")
    if liufei
    else picture
)
cut = starts[4]
intro, outro = DURATIONS["intro"], DURATIONS["outro"]
rig = Rig()


def draw(f, n):
    if cut <= f < starts[5]:
        return title_scene(f - cut)
    raw = frame(f) if f < cut else render(f, rig)
    # 保留裁纸刀、进纸方向的动作空间。角标和字幕单独排版，不跟随镜头。
    scaled = cv2.resize(np.asarray(raw), (1760, 990), interpolation=cv2.INTER_LANCZOS4)[
        :818
    ]
    background = field(n)
    mask = cv2.inRange(scaled, (16, 24, 27), (16, 24, 27))
    cv2.copyTo(scaled, cv2.bitwise_not(mask), background[89:907, 80:1840])
    im = Image.fromarray(background)
    if starts[10] <= f < starts[21]:
        type_on(im, 960, 150, "知笺使用说明  ·  第四章  找回误删的笔记", 54)
    return im


def timeline():
    cues = []
    for i, (s, e, line) in enumerate(
        zip(starts, starts[1:] + [end], lines, strict=True)
    ):
        if i == 4:
            cues.extend((cut + a, cut + b, text) for a, b, text in CUES["intro"])
        delay = 0 if i < 4 else intro
        cues.append((s + delay, e + delay - 2, line))
    for a, b, line in CUES["outro"]:
        cues.append((end + intro + a, end + intro + b, line))
    assert all(
        a < b <= c
        for (a, b, _), c in zip(cues, [q[0] for q in cues[1:]] + [end + intro + outro])
    )
    return cues


cues = timeline()
cue_starts = [a for a, b, line in cues]


def captions():
    (out / "署名版.srt").write_text(
        "\n".join(
            f"{i}\n{stamp(a)} --> {stamp(b)}\n{line}\n"
            for i, (a, b, line) in enumerate(cues, 1)
        )
    )


def audio():
    sound()

    def pcm(path, count):
        data = sp.check_output(
            [
                "ffmpeg",
                "-v",
                "error",
                "-i",
                path,
                "-vn",
                "-ar",
                "48000",
                "-ac",
                "2",
                "-f",
                "s16le",
                "-",
            ]
        )
        assert len(data) >= count * 8000
        return data[: count * 8000]

    body = pcm(out / "mix2.wav", end)
    speaker = "liufei" if liufei else "tingting"
    pcm_bytes = (
        body[: cut * 8000]
        + brand_pcm("intro", speaker=speaker)
        + body[cut * 8000 :]
        + brand_pcm("outro", speaker=speaker)
    )

    (out / "master.pcm").write_bytes(signature_mix(pcm_bytes, cut, cut + intro))


def final_frame(n):
    if cut <= n < cut + intro:
        im = brand_scene(n - cut)
    elif n >= end + intro:
        im = brand_scene(n - end - intro, closing=True)
    else:
        im = draw(n if n < cut else n - intro, n)
    j = bisect_right(cue_starts, n) - 1
    caption = cues[j][2] if j >= 0 and n < cues[j][1] else ""
    return np.asarray(overlay(im, n, caption))


def frames():
    for n in range(end + intro + outro):
        if n % 480 == 0:
            print(n, flush=True)
        yield final_frame(n)


def preview():
    samples = [a + int(0.72 * (b - a)) for a, b, _ in cues] + [
        cut + 104,
        cut + intro + 64,
    ]
    sheet = Image.new("RGB", (1280, 180 * ((len(samples) + 3) // 4)))
    for i, n in enumerate(samples):
        im = Image.fromarray(final_frame(n))
        sheet.paste(im.resize((320, 180)), (320 * (i % 4), 180 * (i // 4)))
    sheet.save(out / "preview.jpg", quality=92)
    for name, n in [("intro", cut + 100), ("outro", end + intro + 210)]:
        Image.fromarray(final_frame(n)).resize((800, 450)).save(out / (name + ".jpg"))


def dub_picture():
    """限定为逐帧审片过的 v3，剪辑表改变时走完整渲染。"""
    from hashlib import sha256

    if (
        not liufei
        or sha256(picture.read_bytes()).hexdigest()
        != "3327a806d787fe737598e0fe86de8cdbab1198ed230f081ba6573a4aa24c26bf"
    ):
        raise ValueError("仅支持在原始 v3 画面上替换刘飞配音")
    if sha256((out / "署名版.srt").read_bytes()).hexdigest() != (
        "7c0bc89619c81a4ab4a0bd52e4beb7b5840255e81bf8ab1e5a503134ce7b004e"
    ):
        raise ValueError("时间轴或字幕已变更，需要重绘画面")
    audio()
    sp.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-i",
            picture,
            "-f",
            "s16le",
            "-ar",
            "48000",
            "-ac",
            "2",
            "-i",
            out / "master.pcm",
            "-map",
            "0:v:0",
            "-map",
            "1:a:0",
            "-c:v",
            "copy",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-movflags",
            "+faststart",
            target,
        ],
        check=True,
    )


if __name__ == "__main__":
    captions()
    if "--preview" in sys.argv:
        preview()
    elif "--reuse-v3" in sys.argv:
        dub_picture()
    else:
        audio()
        target.parent.mkdir(exist_ok=True)
        cmd = [
            "ffmpeg",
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
            "-i",
            out / "master.pcm",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "15",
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
        with sp.Popen(cmd, stdin=sp.PIPE) as proc:
            for im in frames():
                proc.stdin.write(im.tobytes())
            proc.stdin.close()
            assert proc.wait() == 0
