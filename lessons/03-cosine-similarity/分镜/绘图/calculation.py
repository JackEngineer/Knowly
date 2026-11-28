"""第三课第 07、08、09、11 镜的坐标图与算式。"""

from math import atan2, cos, hypot, sin
from PIL import ImageDraw
from style import INK, TEAL, RED, MUTED, GRID, PAPER, txt, line, arrow


def mid(im, x, y, text, size, color=INK, bold=False):
    txt(im, (x, y), text, size, color, bold, anchor="mt")


def dot(im, x, y, radius, color):
    ImageDraw.Draw(im).ellipse(
        (x - radius, y - radius, x + radius, y + radius), fill=color
    )


def dashed(im, start, end, color, width=4, dash=13, gap=11):
    x, y = start
    dx, dy = end[0] - x, end[1] - y
    length = hypot(dx, dy)
    for i in range(0, int(length), dash + gap):
        a, b = i / length, min(1, (i + dash) / length)
        line(im, [(x + a * dx, y + a * dy), (x + b * dx, y + b * dy)], color, width)


def hollow_head(im, start, end, color):
    phi = atan2(end[1] - start[1], end[0] - start[0])
    x, y = end
    pts = [
        (x - 25 * cos(phi - 0.45), y - 25 * sin(phi - 0.45)),
        end,
        (x - 25 * cos(phi + 0.45), y - 25 * sin(phi + 0.45)),
    ]
    line(im, pts, color, 4)


def frame07(im):
    cols = [458, 770]
    for x, label in zip(cols, ["第 1 项", "第 2 项"]):
        mid(im, x, 418, label, 40, MUTED)
        line(im, [(x - 95, 493), (x + 95, 493)], GRID, 3)
    txt(im, (103, 540), "问题", 49, INK, True)
    txt(im, (103, 726), "资料 B", 49, INK, True)
    for x, a, b in zip(cols, ["3", "4"], ["3", "0"]):
        mid(im, x, 521, a, 80, RED, True)
        mid(im, x, 638, "×", 46, MUTED)
        mid(im, x, 710, b, 80, TEAL, True)
        line(im, [(x - 95, 835), (x + 95, 835)], TEAL, 4)
    mid(im, cols[0], 874, "3 × 3", 61, INK, True)
    mid(im, (cols[0] + cols[1]) // 2, 878, "+", 58, RED, True)
    mid(im, cols[1], 874, "4 × 0", 61, INK, True)
    txt(im, (103, 889), "点积", 49, RED, True)
    line(im, [(104, 1040), (977, 1040)], GRID, 3)
    mid(im, 540, 1100, "余弦相似度", 54, INK, True)
    mid(im, 540, 1223, "点积", 61, RED, True)
    line(im, [(233, 1321), (847, 1321)], INK, 5)
    mid(im, 540, 1362, "问题箭头长 × B 箭头长", 49, INK)


def frame08(im):
    ox, oy, unit = 365, 1110, 150
    q = ox + 3 * unit, oy - 4 * unit
    b = ox + 3 * unit, oy
    normq = ox + 0.6 * unit, oy - 0.8 * unit
    normb = ox + unit, oy
    for k in range(-1, 5):
        y = oy - unit * k
        line(im, [(ox - unit - 29, y), (902, y)], GRID, 2)
    for k in range(-1, 4):
        x = ox + unit * k
        line(im, [(x, oy + unit + 19), (x, oy - 4 * unit - 38)], GRID, 2)
    draw = ImageDraw.Draw(im)
    draw.ellipse((ox - unit, oy - unit, ox + unit, oy + unit), outline=TEAL, width=4)
    for end, tip, color in [(q, normq, RED), (b, normb, TEAL)]:
        dashed(im, tip, end, MUTED, 5)
        hollow_head(im, (ox, oy), end, MUTED)
        arrow(im, (ox, oy), tip, color, 9, 22)
    draw.arc((ox - 64, oy - 64, ox + 64, oy + 64), 307, 360, fill=INK, width=4)
    dot(im, ox, oy, 9, INK)
    txt(im, (ox - 103, oy + 20), "入口", 34, INK)
    txt(im, (q[0] - 115, q[1] - 69), "问题 · 5 米", 42, INK, True)
    txt(im, (b[0] - 60, b[1] + 20), "B · 3 米", 42, INK, True)
    line(im, [(normq[0] + 11, normq[1] - 3), (normq[0] + 93, normq[1] - 3)], RED, 3)
    txt(im, (normq[0] + 104, normq[1] - 19), "1 米", 40, RED, True)
    line(
        im,
        [
            (normb[0] + 2, normb[1] + 13),
            (normb[0] + 2, normb[1] + 45),
            (normb[0] + 40, normb[1] + 45),
        ],
        TEAL,
        3,
    )
    txt(im, (normb[0] + 48, normb[1] + 26), "1 米", 40, TEAL, True)
    mid(im, 540, 1330, "两支箭头的终点都落在圆上", 48, TEAL, True)
    mid(im, 540, 1425, "圆心是入口，半径是 1 米", 39, MUTED)


def frame09(im):
    ox, oy, u = 252, 772, 79
    q = (ox + 3 * u, oy - 4 * u)
    b = (ox + 3 * u, oy)
    dashed(im, b, q, GRID, 5, 12, 8)
    arrow(im, (ox, oy), q, RED, 9, 22)
    arrow(im, (ox, oy), b, TEAL, 9, 22)
    dot(im, ox, oy, 9, INK)
    txt(im, (ox - 67, oy + 22), "入口", 36, MUTED)
    txt(im, (q[0] + 28, q[1] - 22), "问题 (3, 4)", 45, RED, True)
    txt(im, (b[0] + 26, b[1] - 19), "B (3, 0)", 45, TEAL, True)
    txt(im, (ox + 23, oy - 187), "5 米", 42, RED, True)
    txt(im, (ox + 117, oy + 16), "3 米", 40, INK, True)
    line(im, [(104, 885), (976, 885)], GRID, 3)
    txt(im, (105, 957), "点积", 43, MUTED)
    txt(im, (405, 947), "3 × 3 + 4 × 0 = 9", 53, INK, True)
    txt(im, (105, 1075), "长度乘积", 43, MUTED)
    txt(im, (405, 1065), "5 × 3 = 15", 53, INK, True)
    line(im, [(104, 1185), (976, 1185)], GRID, 3)
    txt(im, (105, 1240), "B 的得分", 43, MUTED)
    txt(im, (397, 1220), "9 ÷ 15 = 0.6", 65, RED, True)
    mid(im, 540, 1410, "A（1）  >  B（0.6）", 56, TEAL, True)


def frame11(im):
    mid(im, 540, 412, "简体中文句向量模型", 53, INK, True)
    mid(im, 540, 502, "一个问题，分别和每段资料比较", 38, MUTED)
    cols = [349, 524, 678, 847]
    for x, name in zip(cols, ["第 1 项", "第 2 项", "…", "第 640 项"]):
        mid(im, x, 650, name, 32, MUTED)
    line(im, [(103, 716), (977, 716)], GRID, 3)
    txt(im, (104, 777), "问题", 43, INK, True)
    txt(im, (104, 978), "资料", 43, INK, True)
    for x, a, b in zip(cols, ["q1", "q2", "…", "q640"], ["d1", "d2", "…", "d640"]):
        mid(im, x, 761, a, 55, RED, True)
        if a != "…":
            mid(im, x, 875, "×", 44, MUTED)
        mid(im, x, 966, b, 55, TEAL, True)
    line(
        im,
        [
            (cols[0] - 55, 1090),
            (cols[0] - 55, 1123),
            (cols[-1] + 69, 1123),
            (cols[-1] + 69, 1090),
        ],
        TEAL,
        4,
    )
    mid(im, 540, 1212, "640 个乘积相加", 59, TEAL, True)
    line(im, [(196, 1319), (884, 1319)], INK, 5)
    mid(im, 540, 1361, "问题向量长度 × 资料向量长度", 40, INK)


def draw_frame(im, n):
    {7: frame07, 8: frame08, 9: frame09, 11: frame11}[n](im)
