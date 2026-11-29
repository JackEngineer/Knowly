import math
from functools import lru_cache
from pathlib import Path

from PIL import ImageDraw, ImageFont

INK = "#1A342E"
TEAL = "#17685C"
RED = "#B44527"
MUTED = "#51685E"
GRID = "#C8D3C4"
PAPER = "#FAF5E9"
SHEET = "#FFFCF5"
PALE = "#E2EBE6"
RUST = "#F5E3D7"

SYSTEM = Path("/System/Library/Fonts")
FONT = SYSTEM / "Hiragino Sans GB.ttc"
SONGTI = SYSTEM / "Supplemental/Songti.ttc"
GEORGIA = SYSTEM / "Supplemental/Georgia Bold.ttf"


@lru_cache(None)
def font(size, bold=False):
    return ImageFont.truetype(FONT, round(size), index=2 if bold else 0)


@lru_cache(None)
def serif_font(size):
    return ImageFont.truetype(SONGTI, round(size), index=1)


def txt(im, xy, s, size, color=INK, bold=False, anchor="lt"):
    ImageDraw.Draw(im).text(xy, str(s), font=font(size, bold), fill=color, anchor=anchor)


def serif(im, xy, s, size, color=INK, anchor="lt"):
    ImageDraw.Draw(im).text(xy, s, font=serif_font(size), fill=color, anchor=anchor)


def line(im, points, fill, width):
    ImageDraw.Draw(im).line(points, fill=fill, width=round(width), joint="curve")


def arrow(im, start, end, color, width=8, head=24):
    dx, dy = end[0] - start[0], end[1] - start[1]
    length = math.hypot(dx, dy)
    ux, uy = dx / length, dy / length
    bx, by = end[0] - head * ux, end[1] - head * uy
    line(im, [start, (bx + ux, by + uy)], color, width)
    ImageDraw.Draw(im).polygon(
        [end, (bx - uy * head * 0.48, by + ux * head * 0.48),
         (bx + uy * head * 0.48, by - ux * head * 0.48)],
        fill=color,
    )


def box(im, xy, fill=SHEET, outline=None, width=2, radius=18):
    ImageDraw.Draw(im).rounded_rectangle(xy, radius=radius, fill=fill, outline=outline, width=width)


def marked_text(im, x, y, text, match, size, color, tint, bold=False):
    before, word, after = text.partition(match)
    mark_x = x + font(size, bold).getlength(before)
    mark_width = font(size, True).getlength(word)
    box(im, (mark_x - 5, y - 5, mark_x + mark_width + 5, y + size + 9), tint, radius=8)
    txt(im, (x, y), before, size, bold=bold)
    txt(im, (mark_x, y), word, size, color, True)
    txt(im, (mark_x + mark_width, y), after, size, bold=bold)


def countdown(im, x, y, tone):
    ImageDraw.Draw(im).ellipse((x - 39, y - 39, x + 39, y + 39), outline=tone, width=3)
    txt(im, (x, y), "4", 38, tone, True, "mm")
