"""关键词天平。横梁带动指针，吊盘跟随两端的轴心，字牌始终竖直。"""

from functools import lru_cache
from math import asin, cos, degrees, radians, sin
from pathlib import Path

import numpy as np
from PIL import Image, ImageColor, ImageDraw, ImageFilter, ImageFont

AXIS = (960, 406)
ARM = 532
DROP = 113
INK = "#0b171c"
BRASS = ("#fff1ac", "#dba554", "#84552b", "#542c17", "#ae7235")
TEAL = ("#517b79", "#204852", "#0c232d", "#1e4046")
IVORY = "#fff0c7"


@lru_cache
def _font(ascii_only):
    if ascii_only:
        return ImageFont.truetype("/System/Library/Fonts/Avenir Next.ttc", 64)
    files = [Path("/System/Library/Fonts/PingFang.ttc")]
    files.extend(
        Path("/System/Library/AssetsV2").glob("*Font*/*/AssetData/PingFang.ttc")
    )
    for path in files:
        if path.exists():
            for i in range(32):
                try:
                    f = ImageFont.truetype(str(path), 64, index=i)
                except OSError:
                    break
                if f.getname() == ("PingFang SC", "Semibold"):
                    return f
    raise RuntimeError("请在 macOS 字体册中启用苹方简体 Semibold。")


def _label(d, x, y, text, size, max_width, color=IVORY):
    if not text:
        return
    font = _font(text.isascii()).font_variant(size=size)
    if font.getlength(text) > max_width:
        font = font.font_variant(size=int(size * max_width / font.getlength(text)))
    l, t, r, b = font.getbbox(text)
    x, y = round(x - (l + r) / 2), round(y - (t + b) / 2)
    d.text((x, y + 4), text, font=font, fill="#081519")
    d.text((x, y), text, font=font, fill=color)


def _metal(im, box, stops, radius=0, contour=None, across=False):
    """把一条高光色带铺在圆角铭牌或异形铸件上。静态部件构造时调用。"""
    x, y, w, h = box
    colors = np.array([ImageColor.getrgb(c) for c in stops]).T
    u = np.linspace(0, len(stops) - 1, w if across else h)
    rgb = np.array(
        [np.interp(u, range(len(row)), row) for row in colors], dtype="uint8"
    ).T
    tile = Image.fromarray(rgb[None, :] if across else rgb[:, None]).resize((w, h))
    mask = Image.new("L", (w, h))
    d = ImageDraw.Draw(mask)
    if contour:
        d.polygon([(a - x, b - y) for a, b in contour], 255)
    else:
        d.rounded_rectangle((0, 0, w - 1, h - 1), radius, 255)
    im.paste(tile, (x, y), mask)


def _pin(d, x, y, r):
    for fraction, fill in [
        (1, INK),
        (0.86, "#f3c270"),
        (0.66, "#7a401c"),
        (0.5, "#ffda8e"),
    ]:
        v = round(r * fraction)
        d.ellipse((x - v, y - v, x + v, y + v), fill)
    if r > 20:
        for size, a, b, col in (
            (0.85, 200, 327, "#fff3b4"),
            (0.68, 217, 291, "#421d0d"),
            (0.49, 178, 298, "#fff5cb"),
            (0.5, 12, 147, "#b26b30"),
        ):
            v = round(r * size)
            d.arc((x - v, y - v, x + v, y + v), a, b, col, max(2, r // 14))
    v = round(r * 0.27)
    d.line((x - v, y + v, x + v, y - v), "#5c361f", max(2, r // 9))


@lru_cache(1)
def _stand():
    im = Image.new("RGBA", (530, 636))
    d = ImageDraw.Draw(im)
    # 铸铁底座与上窄下宽的立柱。
    d.ellipse((66, 590, 464, 632), "#00000092")
    _metal(
        im,
        (134, 151, 262, 410),
        ("#13252b", "#487277", "#0b2028", "#163d45", "#07141c"),
        contour=[
            (199, 151),
            (331, 151),
            (338, 413),
            (355, 480),
            (395, 560),
            (134, 560),
            (175, 480),
            (192, 413),
        ],
        across=True,
    )
    for side in (-1, 1):
        for offset, color, width in (
            (64, "#b88648", 4),
            (47, "#09222a", 11),
            (35, "#568789", 2),
        ):
            x = 265 + side * offset
            d.line(
                [
                    (x, 187),
                    (x + side * 8, 414),
                    (x + side * 20, 472),
                    (x + side * 55, 550),
                ],
                color,
                width,
            )
    _metal(im, (89, 523, 352, 52), BRASS, 17)
    _metal(im, (80, 534, 370, 60), TEAL, 18)
    _metal(im, (70, 567, 390, 51), BRASS, 15)
    _metal(im, (62, 575, 406, 49), TEAL, 12)
    _metal(im, (76, 598, 378, 8), BRASS, 3)
    # 刻盘背面固定，指针与横梁刚性连接。
    for r, color in [
        (155, "#754b23"),
        (151, "#ffd07d"),
        (145, "#aa6b30"),
        (139, INK),
        (135, "#203e46"),
        (129, "#eee0b6"),
    ]:
        d.pieslice((265 - r, 161 - r, 265 + r, 161 + r), 204, 336, color)
    for angle in range(-54, 55, 3):
        a = radians(angle)
        major = not angle % 12
        inside = 87 if major else 106
        d.line(
            [(265 + r * sin(a), 161 - r * cos(a)) for r in (inside, 123)],
            "#a2371b" if not angle else INK,
            5 if major else 2,
        )
    return im.filter(ImageFilter.GaussianBlur(0.6))


@lru_cache(12)
def _dial(text):
    im = Image.new("RGBA", (340, 125))
    _metal(im, (0, 0, 340, 125), BRASS, 25)
    _metal(im, (6, 6, 328, 112), TEAL, 19)
    d = ImageDraw.Draw(im)
    for x in (24, 316):
        _pin(d, x, 61, 10)
    im = im.filter(ImageFilter.GaussianBlur(0.55))
    _label(ImageDraw.Draw(im), 170, 61, text, 78, 234)
    return im


@lru_cache(1)
def _beam():
    im = Image.new("RGBA", (1120, 320))
    d = ImageDraw.Draw(im)
    d.polygon([(540, 161), (560, 31), (580, 161)], INK)
    d.polygon([(545, 156), (560, 38), (575, 156)], "#df4929")
    d.polygon([(560, 38), (575, 156), (560, 156)], "#982d21")
    # 两端的支点正好落在梁中心左右各 ARM 像素处。
    _metal(
        im,
        (28, 119, 1065, 83),
        BRASS,
        contour=[
            (28, 143),
            (560, 119),
            (1092, 143),
            (1092, 177),
            (560, 201),
            (28, 177),
        ],
    )
    _metal(
        im,
        (28, 127, 1065, 64),
        TEAL,
        contour=[
            (28, 149),
            (560, 127),
            (1092, 149),
            (1092, 168),
            (560, 190),
            (28, 168),
        ],
    )
    _metal(im, (42, 156, 1036, 7), BRASS)
    for side in (-1, 1):
        for x in (72, 395):
            _metal(im, (560 + side * x - 9, 126 + x // 22, 18, 68 - x // 11), BRASS, 6)
        _pin(d, 560 + side * ARM, 160, 27)
    _pin(d, 560, 160, 59)
    return im.filter(ImageFilter.GaussianBlur(0.6))


@lru_cache(2)
def _pan(right):
    # 顶部挂点 (294, 0)。盘沿和字牌的渐变与梁的角度无关。
    im = Image.new("RGBA", (588, 350))
    d = ImageDraw.Draw(im)
    for side in (-1, 1):
        end = 294 + side * 275
        d.line((294, 0, end, 298), "#703e20", 9)
        d.line((293, 0, end - 1, 298), "#edb468", 5)
        d.line((292, 0, end - 2, 298), "#ffe7ac", 1)
        _pin(d, end, 298, 12)
    _metal(
        im,
        (7, 298, 574, 44),
        BRASS,
        contour=[(7, 298), (580, 298), (555, 326), (502, 341), (86, 341), (32, 326)],
    )
    _metal(im, (1, 290, 586, 24), TEAL, 10)
    _metal(im, (0, 295, 588, 14), BRASS, 6)
    _metal(im, (69, 77, 450, 218), BRASS, 26)
    colors = (
        ("#51d3bc", "#167d73", "#10595a", "#0d474c")
        if right
        else ("#f28556", "#bc4632", "#943124", "#742723")
    )
    _metal(im, (75, 83, 438, 206), colors, 21)
    d.rounded_rectangle((83, 91, 504, 280), 15, outline="#ffefb293", width=2)
    for side in (-1, 1):
        d.line((294 + side * 101, 136, 294 + side * 173, 136), "#ffe3a1", 3)
        _pin(d, 294 + side * 182, 136, 7)
    shadow = Image.new("RGBA", im.size, "#010407")
    shadow.putalpha(
        im.getchannel("A").filter(ImageFilter.GaussianBlur(6)).point(lambda x: x * 0.62)
    )
    layer = Image.new("RGBA", im.size)
    layer.paste(shadow, (0, 7))
    return Image.alpha_composite(layer, im).filter(ImageFilter.GaussianBlur(0.55))


@lru_cache(32)
def _sign(right, title, score):
    im = _pan(right).copy()
    d = ImageDraw.Draw(im)
    _label(d, 294, 135, title, 58, 178)
    _label(d, 294, 220, score, 106, 390, "#fff9e7")
    return im


@lru_cache(4)
def _rotated_beam(angle):
    return _beam().rotate(-degrees(angle), resample=Image.Resampling.BILINEAR)


def draw_balance(im, tilt, left, right, *, dial="BM25"):
    """原地绘制在 1920×1080 画面上。-1 左低，0 持平，+1 右低。"""
    x, y = AXIS
    im.paste(_stand(), (x - 265, y - 161), _stand())
    if dial:
        im.paste(_dial(dial), (x - 170, y + 295), _dial(dial))
    dy = max(-1, min(1, tilt)) * DROP
    angle = asin(dy / ARM)
    dx = ARM * cos(angle)
    for side, contents in [(-1, left), (1, right)]:
        pan = _sign(side > 0, *contents)
        im.paste(pan, (round(x + side * dx) - 294, round(y + side * dy)), pan)
    bar = _rotated_beam(angle)
    im.paste(bar, (x - 560, y - 160), bar)
