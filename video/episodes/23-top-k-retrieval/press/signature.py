"""像素品牌片、机械翻牌、固定角标。所有位置按 1920 × 1080 计算。"""

import sys
from functools import lru_cache
from math import sin, cos, pi, exp
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageColor
from audio import root, here
from film import mask, P, G
from grid import field
from motion import smooth, spring

sys.path.insert(0, str(root / "video/brand"))
from malou_pixel.artwork import scene as pixel_scene, watermark as tag, panel, DURATIONS

lesson = int(here.parent.name.split("-")[0])
gold = "#ffbe67"
ink = "#0c1e23"


def paste(img, layer, x, y):
    img.paste(layer, (round(x), round(y)), layer)


def type_on(img, x, y, text, size, color=P, face=0, stroke=0):
    m = mask(str(text), size, face, stroke)
    box = (round(x - m.width / 2), round(y - m.height / 2))
    img.paste(color, box + (box[0] + m.width, box[1] + m.height), m)


@lru_cache(1)
def number():
    mark = Image.new("RGBA", (201, 72))
    d = ImageDraw.Draw(mark)
    panel(d, 1, 1, 199, 70, "#100d25", 8)
    panel(d, 4, 4, 193, 64, "#70928b", 6)
    panel(d, 6, 6, 189, 60, "#12162d", 4)
    type_on(mark, 41, 35, "第", 39)
    type_on(mark, 100, 36, str(lesson).zfill(2), 52, gold, 3, 0)
    type_on(mark, 159, 35, "课", 39)
    return mark


caption_y = 919
caption_height = 112


@lru_cache(64)
def caption(text):
    m = mask(text.rstrip("。，"), 63, 0, 0)
    im = Image.new("RGBA", (m.width + 88, caption_height))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle(
        (0, 0, im.width - 1, caption_height - 1),
        21,
        fill="#194955",
        outline="#3a7379",
        width=2,
    )
    im.paste(
        P,
        (
            44,
            (caption_height - m.height) // 2,
            44 + m.width,
            (caption_height - m.height) // 2 + m.height,
        ),
        m,
    )
    return im


def overlay(im, frame, line):
    paste(im, tag(frame), 54, 28)
    paste(im, number(), 1666, 34)
    if line:
        stripe = caption(line)
        paste(im, stripe, 960 - stripe.width / 2, caption_y)
    return im


def gradient(w, h, colors, grain=0):
    points = np.linspace(0, 1, len(colors))
    rgb = np.array([ImageColor.getrgb(c) for c in colors])
    col = np.stack([np.interp(np.linspace(0, 1, h), points, v) for v in rgb.T], axis=1)
    arr = np.broadcast_to(col[:, None, :], (h, w, 3))
    if grain:
        arr = arr + np.random.default_rng(23).normal(0, grain, (h, w, 1))
    return Image.fromarray(arr.clip(0, 255).astype("uint8"))


def enamel(img, rect, r, colors, grain=1.3):
    x, y, w, h = rect
    m = Image.new("L", (w, h))
    ImageDraw.Draw(m).rounded_rectangle((0, 0, w - 1, h - 1), r, fill=255)
    img.paste(gradient(w, h, colors, grain), (x, y), m)


@lru_cache(2)
def lightmap(center):
    y, x = np.ogrid[:540, :960]
    a = np.exp(-(((x - center * 0.5) / 230) ** 2) - ((y - 230) / 170) ** 2)
    b = np.exp(-(((x - 730) / 280) ** 2) - ((y - 345) / 180) ** 2)
    return cv2.resize(
        np.uint8(a[..., None] * [1, 39, 40] + b[..., None] * [26, 12, 4]), (1920, 1080)
    )


def studio(f, center=486):
    return Image.fromarray(cv2.add(field(f), lightmap(center)))


def brand_scene(f, closing=False):
    im = pixel_scene("outro" if closing else "intro", f)
    wipe = DURATIONS["intro"] - 20
    if not closing and f >= wipe:
        transition(im, (f - wipe) / 20)
    return im


def transition(im, t):
    d = ImageDraw.Draw(im)
    incoming = title_scene(0)
    for j in range(5):
        x = round(-2100 + 4160 * smooth((t + 0.04 - 0.018 * j) / 0.91))
        y = j * 220 - 9
        if x > 0:
            left, top, right, bottom = 0, max(y, 0), min(x, 1920), min(y + 220, 1080)
            im.paste(incoming.crop((left, top, right, bottom)), (left, top))
        d.rectangle(
            (x, y, x + 2070, y + 219),
            fill=["#275455", "#235559", "#193840", "#142e36", "#102832"][j],
        )
        for i in range(25, 2070, 48):
            d.ellipse((x + i - 6, y + 19, x + i + 6, y + 31), fill=gold if j % 2 else G)


@lru_cache(20)
def plate(ch):
    warm = ch == "K"
    green = ch in "检索"
    metal = (
        ("#ffe9ae", "#ffba59", "#e78937")
        if warm
        else (
            ("#b3f9df", "#70e5bd", "#49b199")
            if green
            else ("#41585c", "#253c41", "#12252c")
        )
    )
    layer = Image.new("RGB", (214, 324), "#03080a")
    enamel(layer, (0, 0, 214, 324), 14, ("#b6c7be", "#7f8d84", "#0b1419"))
    enamel(layer, (2, 3, 210, 317), 12, metal, 2)
    if ch.strip():
        glyph = mask(ch, 218 if green else 320, 0 if green else 1, 1 if green else 2)
        glyph = glyph.crop(glyph.getbbox()).resize(
            (174, 178) if green else (112, 28) if ch == "-" else (135, 231),
            Image.Resampling.LANCZOS,
        )
        x, y = (214 - glyph.width) // 2, (319 - glyph.height) // 2
        if ch == "-":
            y -= 24
        for dy, color in [
            (4, "#ffffff" if warm or green else "#06161b"),
            (0, ink if warm or green else P),
        ]:
            layer.paste(
                color, (x, y + dy, x + glyph.width, y + dy + glyph.height), glyph
            )
    d = ImageDraw.Draw(layer)
    d.rectangle(
        (0, 160, 213, 161),
        fill=metal[2] if green else "#172d31" if ch == "-" else "#03080a",
    )
    d.line((6, 162, 207, 162), fill=metal[0], width=1)
    for x in (0, 202):
        d.rounded_rectangle((x, 139, x + 11, 182), 4, "#071214")
        enamel(
            layer, (x + 1, 145, 10, 31), 3, ("#8f6539", "#ffeaac", "#bf773f", "#684021")
        )
    return layer


stops = [13, 16, 20, 24, 29, 35, 39]


def flip(ch, j, f):
    stop = stops[j]
    old = plate(" ")
    new = plate(ch)
    if f >= stop:
        return new
    if f <= stop - 12:
        return old
    angle = pi * smooth((f - stop + 12) / 12)
    h = round(162 * abs(cos(angle)))
    arr = np.vstack([np.asarray(new)[:162], np.asarray(old)[162:]])
    if h:
        upper = angle < pi / 2
        part = np.asarray(old)[:162] if upper else np.asarray(new)[162:]
        face = cv2.resize(part, (214, h), interpolation=cv2.INTER_AREA)
        y = 162 - h if upper else 162
        arr[y : y + h] = np.uint8(face * (0.98 - 0.46 * sin(angle)))
    return Image.fromarray(arr)


@lru_cache(1)
def console():
    im = Image.new("RGBA", (1710, 414))
    enamel(
        im,
        (0, 0, 1710, 414),
        54,
        ("#faeac8", "#a88b60", "#35291f", "#bf8d51", "#312318"),
    )
    enamel(im, (5, 6, 1700, 398), 50, ("#4f6e6b", "#0e252c", "#0b2026", "#234042"))
    enamel(im, (42, 24, 1626, 356), 27, ("#080e10", "#102022", "#60736f"))
    enamel(im, (45, 27, 1620, 348), 25, ("#040c0f", "#030808"))
    d = ImageDraw.Draw(im)
    for x in [24, 1684]:
        for y in [72, 335]:
            d.ellipse((x - 10, y - 10, x + 10, y + 10), fill=gold, outline=ink, width=2)
            d.line((x - 5, y + 4, x + 5, y - 4), fill="#553828", width=3)
    return im


@lru_cache(1)
def paper_label():
    label = Image.new("RGB", (920, 157), P)
    enamel(
        label, (0, 0, 920, 157), 0, ("#907d62", "#f8efd7", "#fff8e6", "#ece1c2"), 1.6
    )
    d = ImageDraw.Draw(label)
    for x in [30, 890]:
        for y in range(18, 157, 35):
            d.ellipse((x - 8, y - 8, x + 8, y + 8), fill="#061011")
    type_on(label, 460, 89, "按排名，最多取 K 条", 71, ink, 0, 0)
    return label


def title_scene(f):
    im = studio(f, 960)
    d = ImageDraw.Draw(im)
    y = 191 + round(26 * (1 - spring(f / 22)))
    for j, ch in enumerate("知识库实战学习"):
        type_on(im, 960 + 84 * (j - 3), y, ch, 60, P)
    for sign in [-1, 1]:
        x = 960 + sign * 340
        d.line(
            (x, y, x + sign * round(454 * smooth(f / 17)), y), fill="#927753", width=2
        )
        for k in range(3):
            a = x + sign * (k * 15)
            d.line((a - 4, y + 7, a + 4, y - 7), fill=gold, width=5)
    dy = round(62 * (1 - spring(f / 27)) + 6 * exp(-(((f - 40) / 1.6) ** 2)))
    h = round(157 * min(1, smooth((f - 35) / 20)))
    if h:
        im.paste(paper_label().crop((0, 157 - h, 920, 157)), (500, 685 + dy))
    case = console().copy()
    for j, ch in enumerate("TOP-K检索"):
        case.paste(flip(ch, j, f), (62 + 229 * j, 40))
        x = 169 + 229 * j
        ImageDraw.Draw(case).rounded_rectangle(
            (x - 29, 384, x + 29, 390),
            3,
            fill=(gold if ch == "K" else G) if f >= stops[j] else "#0c1a1d",
        )
    if 39 <= f <= 61:
        arr = np.array(case)
        y, x = np.ogrid[:414, :1710]
        v = (x + 0.46 * y - (f - 39) * 95) / 85
        arr[:, :, :3] = np.minimum(
            255, arr[:, :, :3] + (np.exp(-v * v) * 36)[:, :, None]
        )
        case = Image.fromarray(arr)
    paste(im, case, 105, 280 + dy)
    return im
