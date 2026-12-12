"""按 24 fps 合成课程和原声 B2 片头片尾，逐段按帧数裁定采样数。"""

import subprocess as sp
import sys
import cv2
import numpy as np
from PIL import Image
from audio import stamp, root, lines, out, fps
from film import starts, end, render
from motion import Rig, sound
from opening import frame
from grid import composite

brand = root / "video/brand/malou-b2"
target = root / "dist/Knowly-第23课-TopK检索-黑色网格-B2-弱动版.mp4"
cut = starts[4]
intro, outro = 144, 240
rig = Rig()


def draw(f):
    return composite(frame(f) if f < cut else render(f, rig), f)


def branded(name, count):
    cap = cv2.VideoCapture(str(brand / (name + ".mp4")))
    assert (
        cap.get(cv2.CAP_PROP_FPS) == fps and cap.get(cv2.CAP_PROP_FRAME_COUNT) == count
    )
    for _ in range(count):
        ok, im = cap.read()
        assert ok and im.shape == (1080, 1920, 3)
        yield cv2.cvtColor(im, cv2.COLOR_BGR2RGB)
    cap.release()


def captions():
    cues = []
    for i, (s, e, line) in enumerate(
        zip(starts, starts[1:] + [end], lines, strict=True)
    ):
        if i == 4:
            cues.append((cut + 30, cut + 87, "大家好，我是吗喽小李。"))
        delay = 0 if i < 4 else intro
        cues.append((s + delay, e + delay - 2, line))
    for a, b, line in [
        (24, 115, "如果各位看官老爷们喜欢这个视频的话，"),
        (116, 173, "那就点个收藏关注赞吧。"),
        (178, 212, "小李不甚感激。"),
    ]:
        cues.append((end + intro + a, end + intro + b, line))
    assert all(
        a < b <= c
        for (a, b, _), c in zip(cues, [q[0] for q in cues[1:]] + [end + intro + outro])
    )
    (out / "网格版.srt").write_text(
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
    (out / "master.pcm").write_bytes(
        body[: cut * 8000]
        + pcm(brand / "intro.mp4", intro)
        + body[cut * 8000 :]
        + pcm(brand / "outro.mp4", outro)
    )


def frames():
    for f in range(end):
        if f == cut:
            yield from branded("intro", intro)
        yield draw(f)
        if f % 480 == 0:
            print(f, flush=True)
    yield from branded("outro", outro)


def preview():
    samples = [a + int(0.72 * (b - a)) for a, b in zip(starts, starts[1:] + [end])]
    samples += [58, 959, 967, 978, 1362, 1384]
    sheet = Image.new("RGB", (1280, 2340))
    for i, f in enumerate(samples):
        im = Image.fromarray(draw(f))
        sheet.paste(im.resize((320, 180)), (320 * (i % 4), 180 * (i // 4)))
    sheet.save(out / "preview.jpg", quality=92)
    for name, f in [("intro", 100), ("outro", 210)]:
        cap = cv2.VideoCapture(str(brand / (name + ".mp4")))
        cap.set(cv2.CAP_PROP_POS_FRAMES, f)
        Image.fromarray(cv2.cvtColor(cap.read()[1], cv2.COLOR_BGR2RGB)).resize(
            (800, 450)
        ).save(out / (name + ".jpg"))
        cap.release()


if __name__ == "__main__":
    captions()
    if "--preview" in sys.argv:
        preview()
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
        with sp.Popen(cmd, stdin=sp.PIPE) as proc:
            for im in frames():
                proc.stdin.write(im.tobytes())
            proc.stdin.close()
            assert proc.wait() == 0
