"""第三课的地图、夹角和余弦分镜。"""

from math import cos, hypot, pi, sin
from PIL import ImageDraw

from style import GRID, INK, MUTED, PAPER, RED, TEAL, arrow, line, txt

ORIGIN = (226, 1160)
STEP = 78


def xy(x, y):
    return ORIGIN[0] + x * STEP, ORIGIN[1] - y * STEP


def dash(im, start, end, fill, width=3, on=12, off=8):
    dx, dy = end[0] - start[0], end[1] - start[1]
    size = hypot(dx, dy)
    dist = 0
    while dist < size:
        stop = min(size, dist + on)
        a = (start[0] + dx * dist / size, start[1] + dy * dist / size)
        b = (start[0] + dx * stop / size, start[1] + dy * stop / size)
        line(im, [a, b], fill, width)
        dist += on + off


def separator(im, y):
    line(im, [(92, y), (986, y)], GRID, 3)


def shelf(im, x, y, h):
    # 极简平面书架，书脊沿走道开口，平面图仍以网格为主。
    d = ImageDraw.Draw(im)
    col = "#c6d4c9"
    d.rectangle((x, y, x + 31, y + h), fill="#e3e8dd", outline=col, width=2)
    for pos in range(y + 9, y + h - 4, 12):
        d.line((x + 5, pos, x + 28, pos), fill=col, width=2)


def map_base(im):
    txt(im, (95, 390), "图书馆平面图", 43, INK, True)
    txt(im, (983, 397), "每格 1 米", 34, MUTED, anchor="rt")
    separator(im, 454)
    for x in range(10):
        line(im, [xy(x, 0), xy(x, 8.55)], GRID, 2)
    for y in range(9):
        line(im, [xy(0, y), xy(9, y)], GRID, 2)
    shelf(im, 286, 578, 138)
    shelf(im, 333, 578, 138)
    shelf(im, 801, 848, 132)
    shelf(im, 848, 848, 132)
    arrow(im, ORIGIN, xy(9.25, 0), MUTED, width=3, head=13)
    arrow(im, ORIGIN, xy(0, 8.75), MUTED, width=3, head=13)
    txt(im, (148, 487), "前", 38, MUTED)
    txt(im, (931, 1184), "右", 38, MUTED)
    # 刻度只标本题使用的坐标；细网格保持等距。
    for a in (4, 8):
        x, y = xy(0, a)
        line(im, [(x - 8, y), (x, y)], MUTED, 3)
        txt(im, (x - 21, y), str(a), 36, MUTED, anchor="rm")
    for a in (3, 6):
        x, y = xy(a, 0)
        line(im, [(x, y), (x, y + 9)], MUTED, 3)
        txt(im, (x, y + 22), str(a), 36, MUTED, anchor="mt")


def common_arrows(im):
    # 先画资料的宽线，再画问题的窄线，同向时两条边与两个箭尖均可见。
    arrow(im, ORIGIN, xy(6, 8), TEAL, width=15, head=34)
    arrow(im, ORIGIN, xy(3, 0), TEAL, width=15, head=34)
    arrow(im, ORIGIN, xy(3, 4), RED, width=7, head=27)
    d = ImageDraw.Draw(im)
    x, y = ORIGIN
    d.ellipse((x - 10, y - 10, x + 10, y + 10), fill=PAPER, outline=INK, width=4)
    txt(im, (x - 10, y + 22), "入口", 34, INK, True, anchor="mt")


def dim(im, start, end, shift):
    ax, ay = start
    bx, by = end
    dx, dy = shift
    p, q = (ax + dx, ay + dy), (bx + dx, by + dy)
    dash(im, p, q, INK, 3)
    for x, y in (start, end):
        line(
            im, [(x + dx * 0.73, y + dy * 0.73), (x + dx * 1.16, y + dy * 1.16)], INK, 3
        )


def map_scene(im, n):
    map_base(im)
    if n == 3:
        for a, b in ((6, 8), (3, 4)):
            dash(im, xy(0, b), xy(a, b), MUTED, 2, 8, 8)
            dash(im, xy(a, b), xy(a, 0), MUTED, 2, 8, 8)
    common_arrows(im)
    txt(im, (722, 494), "A", 51, TEAL, True)
    txt(im, (456, 1089), "B", 51, TEAL, True)
    txt(im, (334, 847), "问题", 42, RED, True)
    if n == 3:
        separator(im, 1283)
        for x, name, pos, col in [
            (210, "问题", "(3, 4)", RED),
            (542, "资料 A", "(6, 8)", TEAL),
            (866, "资料 B", "(3, 0)", TEAL),
        ]:
            txt(im, (x, 1342), name, 38, col, True, "mt")
            txt(im, (x, 1414), pos, 65, INK, True, "mt")
    elif n == 4:
        dim(im, xy(3, 4), xy(6, 8), (-51, -38))
        dim(im, xy(3, 0), xy(3, 4), (70, 0))
        txt(im, (442, 672), "5 米", 43, INK, True, "mt")
        txt(im, (548, 970), "4 米", 43, INK, True)
        separator(im, 1283)
        txt(im, (540, 1342), "只看方向，你选哪支箭头？", 52, INK, True, "mt")
        for cx, name in ((353, "资料 A"), (727, "资料 B")):
            x, y = cx - 85, 1463
            ImageDraw.Draw(im).ellipse(
                (x - 10, y - 10, x + 10, y + 10), outline=TEAL, width=3
            )
            txt(im, (cx + 6, y), name, 41, TEAL, True, "mm")
    elif n == 5:
        # 问题与 B 的夹角严格由两条向量方向决定。
        x, y = ORIGIN
        radius = 101
        pts = [
            (
                x + radius * cos(-i * 53.13010235 * pi / 180 / 32),
                y + radius * sin(-i * 53.13010235 * pi / 180 / 32),
            )
            for i in range(33)
        ]
        line(im, pts, RED, 6)
        txt(im, (347, 1093), "夹角", 32, RED, True)
        separator(im, 1283)
        txt(im, (92, 1331), "问题", 40, RED, True)
        txt(im, (92, 1408), "(3, 4)", 57, INK, True)
        arrow(im, (305, 1436), (516, 1436), MUTED, width=4, head=14)
        txt(im, (410, 1365), "× 2", 42, RED, True, "mt")
        txt(im, (566, 1331), "资料 A", 40, TEAL, True)
        txt(im, (566, 1408), "(6, 8)", 57, INK, True)
        txt(im, (984, 1504), "同向 · 夹角 0°", 40, TEAL, True, "rt")


def angle_scene(im):
    for x, label, col in ((108, "问题", RED), (366, "资料", TEAL)):
        arrow(im, (x, 414), (x + 78, 414), col, width=7, head=19)
        txt(im, (x + 96, 414), label, 34, col, True, "lm")
    txt(im, (982, 414), "余弦相似度", 34, MUTED, False, "rm")
    separator(im, 469)
    for i, (label, degrees, score) in enumerate(
        [("同向", 0, "1"), ("直角", 90, "0"), ("反向", 180, "−1")]
    ):
        cy = 654 + 359 * i
        cx = 288
        target = (
            cx + 157 * cos(-degrees * pi / 180),
            cy + 157 * sin(-degrees * pi / 180),
        )
        arrow(im, (cx, cy), target, TEAL, width=14, head=31)
        arrow(im, (cx, cy), (cx + 112, cy), RED, width=7, head=23)
        if degrees == 90:
            line(im, [(cx, cy - 35), (cx + 35, cy - 35), (cx + 35, cy)], MUTED, 3)
        if degrees == 180:
            ImageDraw.Draw(im).arc(
                (cx - 50, cy - 50, cx + 50, cy + 50), 180, 360, fill=MUTED, width=3
            )
        ImageDraw.Draw(im).ellipse(
            (cx - 9, cy - 9, cx + 9, cy + 9), fill=PAPER, outline=INK, width=3
        )
        txt(im, (535, cy - 49), label, 53, INK, True)
        txt(im, (538, cy + 34), "夹角 " + str(degrees) + "°", 38, MUTED)
        if score == "−1":
            # 章节中文字体缺少 U+2212，使用等粗水平线与同字体的 1。
            line(im, [(828, cy + 3), (884, cy + 3)], TEAL, 9)
            txt(im, (963, cy), "1", 109, TEAL, True, "rm")
        else:
            txt(im, (963, cy), score, 109, TEAL, True, "rm")
        if i < 2:
            separator(im, cy + 160)


def draw_frame(im, n):
    if n in (3, 4, 5):
        map_scene(im, n)
    elif n == 6:
        angle_scene(im)
    else:
        raise ValueError("本模块负责第 03–06 镜")
