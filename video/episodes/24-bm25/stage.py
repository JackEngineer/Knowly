"""固定角标与字幕。纸页、字模与铜质活字均为独立的可移动图层。"""

from functools import lru_cache
import math

import cv2
import numpy as np
from PIL import Image, ImageDraw

from balance import _font, _metal, _pin, BRASS, TEAL
import timeline as t
from malou_pixel.artwork import watermark, panel

W, H = 1920, 1080
cream, ink = "#fff3d7", "#102329"
gold, jade, red = "#ffc06d", "#66edc7", "#ff8767"
muted, line = "#9fbfc0", "#32575d"
paper = ("#fff6dc", "#f6eacc", "#efdaa9")
copper = ("#ffc297", "#e17653", "#b63d28", "#863820")
green = ("#9df9d5", "#35b29e", "#107970", "#075155")


def ease(u):
    p = min(1, max(0, u))
    return p * p * (3 - 2 * p)


def pop(u):
    u = min(1, max(0, u))
    return 1 - math.cos(5 * u) * (1 - u) ** 3


@lru_cache(1)
def ground():
    y, x = np.ogrid[:540, :960]
    a = np.exp(-(((x - 265) / 265) ** 2) - ((y - 271) / 172) ** 2)
    b = np.exp(-(((x - 702) / 265) ** 2) - ((y - 245) / 147) ** 2)
    base = np.uint8([3, 8, 14] + a[..., None] * [15, 9, 4] + b[..., None] * [0, 21, 20])
    for x in range(0, 960, 60):
        cv2.line(base, (x, 0), (x, 539), (13, 24, 28), 1, cv2.LINE_AA)
    for y in range(12, 540, 60):
        cv2.line(base, (0, y), (959, y), (13, 24, 28), 1, cv2.LINE_AA)
    for j in range(-12, 13):
        cv2.line(
            base,
            (480 + j * 42, 324),
            (480 + j * 138, 540),
            (13, 36, 43),
            1,
            cv2.LINE_AA,
        )
    return base


def field(f):
    a = ground().copy()
    for j in range(9):
        u = (j + f / 300) % 9 / 9
        y = round((324 + 216 * u**2) * 256)
        light = math.sin(math.pi * u)
        cv2.line(
            a,
            (0, y),
            (959 * 256, y),
            (12, 17 + round(20 * light), 21 + round(22 * light)),
            1,
            cv2.LINE_AA,
            shift=8,
        )
    return Image.fromarray(cv2.resize(a, (W, H)))


def paste(im, layer, x, y):
    im.paste(layer, (round(x - layer.width / 2), round(y - layer.height / 2)), layer)


@lru_cache(512)
def glyph(s, size, color, maxw):
    font = _font(s.isascii()).font_variant(size=size)
    if font.getlength(s) > maxw:
        size = math.floor(size * maxw / font.getlength(s))
        font = font.font_variant(size=size)
    x, y, r, b = font.getbbox(s)
    im = Image.new("RGBA", (r - x + 4, b - y + 4))
    ImageDraw.Draw(im).text((2 - x, 2 - y), s, font=font, fill=color)
    return im


def label(im, x, y, s, size=66, color=cream, maxw=1680):
    if s:
        paste(im, glyph(str(s), size, color, maxw), x, y)


def header(im, s, clr=cream):
    label(im, 960, 174, s, 74, clr, 1510)


@lru_cache(80)
def tile(s, w, h, kind="brass", font=68):
    im = Image.new("RGBA", (w, h + 10))
    r = min(h // 6, 22)
    _metal(im, (0, 0, w, h + 10), ("#1d1611", "#80512f", "#392014"), r)
    _metal(im, (0, 0, w, h), BRASS, r)
    colors = {
        "brass": ("#fff1b4", "#ffcb79", "#d99143"),
        "teal": TEAL,
        "red": copper,
        "jade": green,
        "paper": paper,
    }[kind]
    _metal(im, (4, 4, w - 8, h - 9), colors, max(1, r - 4))
    if w >= 190:
        for x in (18, w - 18):
            _pin(ImageDraw.Draw(im), x, h // 2, 7)
    label(
        im,
        w / 2,
        h / 2 - 2,
        s,
        font,
        ink if kind in ("brass", "paper") else cream,
        w - (58 if w >= 190 else 22),
    )
    return im


def plate(im, x, y, s, kind="brass", w=360, h=130, size=74):
    paste(im, tile(s, w, h, kind, size), x, y)


@lru_cache(64)
def caption(s):
    text = glyph(s.rstrip("。，"), 64, cream, 1640)
    stripe = Image.new("RGBA", (text.width + 92, 112))
    d = ImageDraw.Draw(stripe)
    d.rounded_rectangle(
        (1, 1, stripe.width - 2, 110), 21, fill="#143f4b", outline="#3d7279", width=2
    )
    paste(stripe, text, stripe.width / 2, 56)
    return stripe


@lru_cache(1)
def number():
    badge = Image.new("RGBA", (201, 72))
    d = ImageDraw.Draw(badge)
    for margin, color in [(1, "#100d25"), (4, "#70928b"), (6, "#12162d")]:
        panel(d, margin, margin, 201 - 2 * margin, 72 - 2 * margin, color, 9 - margin)
    label(badge, 41, 35, "第", 39)
    label(badge, 100, 36, "24", 52, gold)
    label(badge, 160, 35, "课", 39)
    return badge


@lru_cache(48)
def tag(f):
    return watermark(f)


def finish(im, f, sub):
    badge = tag(f % 48)
    im.paste(badge, (54, 28), badge)
    im.paste(number(), (1666, 34), number())
    if sub:
        paste(im, caption(sub), 960, 976)
    return im
