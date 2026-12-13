"""暗房布光、纸张、字形、固定标记与字幕。坐标采用光学中心，单位为成片像素。"""

from functools import lru_cache
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

import timeline as t
from malou_pixel.artwork import watermark

stock = t.here / "optics"
W, H = 1920, 1080
chalk = "#f5f4ec"
white = "#ffffff"
orange = "#ff602f"
mint = "#8ee9d7"
slate = "#aebac4"
ink = "#13171a"
oxide = "#d43b14"
sea = "#006459"
paper = "#eee9da"


def ease(u):
    u = min(1, max(0, u))
    return u * u * (3 - 2 * u)


def step(f, at, length=14):
    return ease((f - at) / length)


def slide(f, at, length=16):
    return 1 - (1 - min(1, max(0, (f - at) / length))) ** 3


@lru_cache
def font(family):
    base = Path("/System/Library/Fonts")
    if family in ("bold", "book", "thin", "cond", "num", "regular"):
        return ImageFont.truetype(
            str(base / "HelveticaNeue.ttc"),
            64,
            index={"bold": 1, "thin": 7, "cond": 9, "book": 10, "num": 4, "regular": 0}[
                family
            ],
        )
    if family == "song":
        return ImageFont.truetype(str(base / "Supplemental/Songti.ttc"), 64, index=0)
    files = [
        base / "PingFang.ttc",
        *Path("/System/Library/AssetsV2").glob("*Font*/*/AssetData/PingFang.ttc"),
    ]
    for p in files:
        if p.exists():
            for i in range(32):
                try:
                    ft = ImageFont.truetype(str(p), 64, index=i)
                except OSError:
                    break
                if ft.getname() == (
                    "PingFang SC",
                    "Medium" if family == "plain" else "Semibold",
                ):
                    return ft
    raise RuntimeError("请启用苹方简体")


@lru_cache(220)
def glyph(s, size, color=chalk, face=None, limit=1800):
    s = str(s)
    ft = font(face or ("bold" if s.isascii() else "cn")).font_variant(size=size)
    if ft.getlength(s) > limit:
        ft = ft.font_variant(size=max(1, int(size * limit / ft.getlength(s))))
    x, y, r, b = ft.getbbox(s)
    im = Image.new("RGBA", (r - x + 6, b - y + 6))
    ImageDraw.Draw(im).text((3 - x, 3 - y), s, font=ft, fill=color)
    return im


def paste(im, src, x, y, align=0, opacity=1):
    if opacity <= 0:
        return
    a = round(x - (align + 1) * src.width / 2)
    b = round(y - src.height / 2)
    if a >= im.width or a + src.width <= 0 or b >= im.height or b + src.height <= 0:
        return
    if src.mode == "RGBA":
        mask = (
            src
            if opacity >= 1
            else src.getchannel("A").point(lambda c: int(c * opacity))
        )
        if im.mode == "RGBA" and opacity >= 1:
            im.alpha_composite(src, (a, b))
        else:
            im.paste(src, (a, b), mask)
    else:
        im.paste(src, (a, b))


def text(im, x, y, s, size, color=chalk, face=None, align=0, limit=1800, opacity=1):
    g = glyph(s, size, color, face, limit)
    paste(im, g, x, y, align, opacity)
    return g.width


def scale(src, z):
    if abs(z - 1) < 0.0001:
        return src
    dims = (max(1, round(z * src.width)), max(1, round(z * src.height)))
    return Image.fromarray(
        cv2.resize(np.asarray(src), dims, interpolation=cv2.INTER_LINEAR)
    )


def rotate(src, a):
    if not a:
        return src
    return src.rotate(a, expand=True, resample=Image.Resampling.BILINEAR)


@lru_cache(20)
def asset(name):
    return Image.open(stock / (name + ".png")).convert("RGBA")


@lru_cache(5)
def field_light(key):
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    x /= W
    y /= H

    def pool(cx, cy, w, h):
        return np.exp(-(((x - cx) / w) ** 2 + ((y - cy) / h) ** 2))

    def rgb(c):
        return np.array(c, dtype=np.float32)

    r = 1 - x if key == 1 else x
    top = np.exp(-(((r - 0.62 + y * 0.42) / 0.31) ** 2 + ((y - 0.13) / 0.66) ** 2))
    floor = pool(0.53, 0.79, 0.44, 0.103)
    arr = rgb((6, 8, 10)) + top[:, :, None] * rgb((23, 29, 34))
    arr += floor[:, :, None] * rgb((22, 25, 27))
    arr += pool(0.18, 0.62, 0.23, 0.26)[:, :, None] * rgb((23, 7, 1))
    arr += pool(0.88, 0.55, 0.21, 0.33)[:, :, None] * rgb((0, 11, 13))
    arr += np.random.default_rng(2451).normal(0, 1.85, (H, W, 1)).astype(np.float32)
    im = Image.fromarray(arr.clip(0, 255).astype("uint8"))
    return im


def field(key, f):
    im = field_light(key).copy()
    d = ImageDraw.Draw(im, "RGBA")
    for i in range(-25, 26):
        x = 960 + i * 230
        d.line((960 + (x - 960) * 0.19, 710, x, 1100), (205, 235, 255, 14), 1)
    for i in range(19):
        u = i + (f % 175) / 175
        yy = 702 + 1.5 * u + 0.056 * u**3
        d.line((0, yy, W, yy), (200, 228, 242, 12), 1)
    return im


@lru_cache(12)
def shade(w, h, amount):
    y, x = np.mgrid[-1 : 1 : complex(h), -1 : 1 : complex(w)]
    im = Image.new("RGBA", (w, h))
    im.putalpha(
        Image.fromarray((amount * np.exp(-(4 * x * x + 5 * y * y))).astype("uint8"))
    )
    return im


@lru_cache(10)
def grain(w, h, seed=1):
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    noise = np.random.default_rng(seed).normal(0, 4, (h, w))
    base = noise - 11 * (x / w) - 5 * y / h + 5 * np.cos(y / h * 3 + x / w * 5)
    return Image.fromarray(
        (base[:, :, None] + np.array([247, 244, 233])).clip(0, 255).astype("uint8")
    )


def sheet(w, h):
    return grain(w, h).copy()


def edge(im, x, y, src, angle=0, z=1):
    layer = rotate(scale(src, z), angle)
    shadow = Image.new("RGBA", layer.size)
    shadow.putalpha(layer.getchannel("A").point(lambda a: a * 0.6))
    paste(im, shadow, x + 7, y + 16)
    paste(im, layer, x, y)


@lru_cache(80)
def caption(s):
    g = glyph(s.rstrip("。，"), 58, white, "cn", 1650)
    im = Image.new("RGBA", (g.width + 48, 112))
    paste(im, g, im.width / 2, 58)
    shadow = Image.new("RGBA", im.size)
    shadow.putalpha(
        im.getchannel("A")
        .filter(ImageFilter.MaxFilter(7))
        .filter(ImageFilter.GaussianBlur(3))
    )
    paste(shadow, g, im.width / 2, 56)
    return shadow


@lru_cache(1)
def number():
    im = Image.new("RGBA", (201, 72))
    text(im, 36, 36, "第", 33)
    text(im, 100, 36, 24, 54, orange, "cond")
    text(im, 161, 36, "课", 33)
    return im


@lru_cache(48)
def tag(f):
    return watermark(f)


@lru_cache(1)
def matte():
    fade = Image.new("RGBA", (1920, 264))
    a = np.array([round(253 * ease(i / 142)) for i in range(264)], dtype="uint8")
    fade.putalpha(Image.fromarray(np.tile(a[:, None], (1, 1920))))
    return fade


def finish(im, f, sub):
    if not (t.cut <= f < t.cut + t.intro or f >= t.outro):
        paste(im, matte(), 960, 948)
    paste(im, tag(f % 48), 209, 70)
    paste(im, shade(514, 226, 219), 1766, 57)
    paste(im, number(), 1766.5, 70)
    if sub:
        paste(im, caption(sub), 960, 976)
    return im
