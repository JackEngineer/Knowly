import math
from functools import lru_cache
from PIL import ImageDraw, ImageFont

INK = "#1A342E"
TEAL = "#17685C"
RED = "#B44527"
MUTED = "#51685E"
GRID = "#C8D3C4"
PAPER = "#FAF5E9"
FONT = "/System/Library/Fonts/Hiragino Sans GB.ttc"


@lru_cache(None)
def font(size, bold=False):
    return ImageFont.truetype(FONT, round(size), index=2 if bold else 0)


def txt(im, xy, s, size, color=None, bold=False, anchor="lt"):
    return ImageDraw.Draw(im).text(
        xy, str(s), font=font(size, bold), fill=color or INK, anchor=anchor
    )


def line(im, points, fill, width):
    ImageDraw.Draw(im).line(points, fill=fill, width=round(width), joint="curve")


def arrow(im, start, end, color, width=8, head=24):
    dx, dy = end[0] - start[0], end[1] - start[1]
    length = math.hypot(dx, dy)
    if not length:
        return
    ux, uy = dx / length, dy / length
    bx, by = end[0] - head * ux, end[1] - head * uy
    line(im, [start, (bx + ux, by + uy)], color, width)
    ImageDraw.Draw(im).polygon(
        [
            end,
            (bx - uy * head * 0.48, by + ux * head * 0.48),
            (bx + uy * head * 0.48, by - ux * head * 0.48),
        ],
        fill=color,
    )
