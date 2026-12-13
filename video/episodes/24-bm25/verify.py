"""核对压制文件的每帧角标与字幕、关键帧内容和每句声轨。"""

from hashlib import sha256
import json
import subprocess as sp
import sys

import cv2
import numpy as np
from PIL import Image

import timeline as t
from film import frame
from stage import caption, number, tag


def audio(target):
    probe = json.loads(
        sp.check_output(
            ["ffprobe", "-v", "error", "-show_streams", "-of", "json", target]
        )
    )
    v, a = probe["streams"]
    assert (
        v["codec_name"],
        v["pix_fmt"],
        v["width"],
        v["height"],
        v["r_frame_rate"],
    ) == ("h264", "yuv420p", 1920, 1080, "24/1")
    assert int(v["nb_frames"]) == t.total
    assert (a["codec_name"], a["channels"], a["sample_rate"]) == ("aac", 2, "48000")
    assert abs(float(a["duration"]) - t.total / t.fps) < 1 / t.fps
    sp.run(
        ["ffmpeg", "-v", "error", "-xerror", "-i", target, "-f", "null", "-"],
        check=True,
    )
    raw = sp.check_output(
        ["ffmpeg", "-v", "error", "-xerror", "-i", target, "-vn", "-f", "s16le", "-"]
    )
    sound = np.frombuffer(raw, "<i2").reshape(-1, 2)
    dry = t.read_voice()
    assert abs(len(sound) - len(dry)) <= 1024
    mixed = t.mix()
    corr = []
    for f, (left, right) in zip(t.start, t.source_clips, strict=True):
        section = slice(f * t.step, f * t.step + right - left)
        corr.append(np.corrcoef(dry[section], sound[section, 0])[0, 1])
    assert min(corr) > 0.94, (np.argmin(corr) + 1, min(corr))
    print("正文干声", len(corr), "句，最低相关系数", round(min(corr), 5))
    for kind, f in [("intro", t.cut), ("outro", t.outro)]:
        ref = np.frombuffer(t.pcm(kind), "<i2").reshape(-1, 2)
        window = slice(f * t.step, f * t.step + len(ref))
        assert np.array_equal(mixed[window], ref)
        c = np.corrcoef(sound[window, 0], ref[:, 0])[0, 1]
        print(kind, round(c, 5))
        assert c > 0.98
    print("声画时长", v["duration"], a["duration"])


def bgr(im):
    return cv2.cvtColor(np.asarray(im.convert("RGB")), cv2.COLOR_RGB2BGR)


def picture(target):
    assert t.srt.read_text() == t.subtitles()
    marks = {a + round(0.7 * (b - a)) for a, b, _ in t.cues}
    for at, offsets in [
        (t.cut, [-1, 0, 26, 42, 54, 89, 114, 143, 144, 171]),
        (t.events.bmWon, [0, 6, 13, 19, 26]),
        (t.events.result, [-60, -40, -20, -1, 0, 10, 22]),
        (t.outro, [-1, 0, 24, 103, 120, 136, 149, 158, 202, 222, 239]),
    ]:
        marks.update(at + p for p in offsets)

    # 文字和课号都直接叠印在运动画面上。仅对字芯做读屏比对，
    # 边缘阴影和透明处留给整帧检查，避免使用错误的纯色底。
    def ink(layer, x, y, erode=1):
        alpha = np.asarray(layer.getchannel("A"))
        opaque = (alpha >= 253).astype(np.uint8)
        opaque = cv2.erode(opaque, np.ones((erode, erode), np.uint8))
        assert opaque.sum() > 350
        return np.s_[y : y + layer.height, x : x + layer.width], bgr(layer), opaque

    check = {}
    for a, b, text in t.cues:
        layer = caption(text)
        expected = ink(
            layer, round(960 - layer.width / 2), round(976 - layer.height / 2), 3
        )
        for f in range(a, b):
            check[f] = expected
    left = [ink(tag(i), 54, 28) for i in range(48)]
    right = ink(number(), 1666, 34, 3)
    stream = cv2.VideoCapture(str(target))
    worst = np.zeros(3)
    index = 0
    sheet = Image.new("RGB", (1600, 180 * ((len(marks) + 4) // 5)))
    for f in range(t.total):
        ok, img = stream.read()
        assert ok, f
        crops = [left[f % 48], right]
        if f in check:
            crops.append(check[f])
        else:
            roi = np.s_[942:1010, 848:1072]
            crops.append((roi, bgr(frame(f))[roi], None))
        for j, (roi, expected, mask) in enumerate(crops):
            diff = cv2.absdiff(img[roi], expected)
            delta = np.mean(cv2.mean(diff, mask=mask)[:3])
            assert delta < 12, (f, j, delta)
            worst[j] = max(worst[j], delta)
        if f in marks:
            err = cv2.absdiff(img, bgr(frame(f))).mean()
            assert err < 6, (f, err)
            tile = Image.fromarray(cv2.cvtColor(img, cv2.COLOR_BGR2RGB)).resize(
                (320, 180)
            )
            sheet.paste(tile, (index % 5 * 320, index // 5 * 180))
            index += 1
    assert not stream.read()[0]
    stream.release()
    sheet.save(t.out / "审片对照.jpg", quality=92)
    print(
        "帧数",
        t.total,
        "字幕",
        len(t.cues),
        "关键帧",
        index,
        "角标和字幕最大区域均差",
        worst.round(2),
    )


if __name__ == "__main__":
    cv2.setNumThreads(1)
    target = t.out / t.master.name if "--rendered" in sys.argv else t.master
    audio(target)
    picture(target)
    print(target, sha256(target.read_bytes()).hexdigest())
