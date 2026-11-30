"""第七课分镜使用的系列字体、颜色与文本排版。"""
import sys
from pathlib import Path

BOARD = Path(__file__).resolve().parents[1]
sys.path.append(str(BOARD.parents[1] / "05-semantic-vs-keyword-search/分镜/绘图"))
from style import GEORGIA, font, serif_font

INK, MUTED, PAPER = "#203C34", "#52695F", "#FAF5E9"
GREEN, RUST, BLUE = "#17685C", "#A54024", "#416875"
SOFT, LINE = "#EEF2E9", "#C9D3C4"


def txt(draw, x, y, string, size, color=INK, bold=False):
    draw.text((x, y), string, font=font(size, bold), fill=color, anchor="lt")


def box(draw, bounds, fill, outline=None, radius=20):
    draw.rounded_rectangle(bounds, radius=radius, fill=fill, outline=outline, width=2)


def wrap(draw, x, y, string, size, width, color=INK, bold=False, leading=12):
    face = font(size, bold)
    for paragraph in string.split("\n"):
        line = ""
        for char in paragraph:
            if line and face.getlength(line + char) > width:
                txt(draw, x, y, line, size, color, bold)
                line = ""
                y += size + leading
            line += char
        txt(draw, x, y, line, size, color, bold)
        y += size + leading
    return y
