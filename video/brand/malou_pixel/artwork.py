"""吗喽小李 · 4 倍整数像素画布。没有课号、栏目或正片时间轴。"""

from pathlib import Path
from functools import lru_cache
import random
import math
from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
ASSETS = (
    HERE / "assets" if (HERE / "assets").is_dir() else HERE.parent / "malou-b2/assets"
)
INK = "#100d25"
CREAM = "#fff4cf"
SUN = "#ffb558"
MINT = "#73ffce"
CORAL = "#ff7154"
NEAR = Image.Resampling.NEAREST
DURATIONS = {"intro": 144, "outro": 240, "sting": 48}
CUES = {
    "intro": [(30, 87, "大家好，我是吗喽小李。")],
    "outro": [
        (24, 115, "如果各位看官老爷们喜欢这个视频的话，"),
        (116, 173, "那就点个收藏关注赞吧。"),
        (178, 212, "小李不甚感激。"),
    ],
    "sting": [],
}


def scale(im, k):
    return im.resize((im.width * k, im.height * k), NEAR)


def step(t):
    t = min(1, max(0, t))
    return t * t * (3 - 2 * t)


def panel(d, x, y, w, h, c, r=2):
    d.polygon(
        [
            (x + r, y),
            (x + w - 1 - r, y),
            (x + w - 1, y + r),
            (x + w - 1, y + h - 1 - r),
            (x + w - 1 - r, y + h - 1),
            (x + r, y + h - 1),
            (x, y + h - 1 - r),
            (x, y + r),
        ],
        fill=c,
    )


def star(d, x, y, r, c):
    if r < 1:
        return
    d.line((x - r, y, x + r, y), fill=c)
    d.line((x, y - r - 1, x, y + r + 1), fill=c)
    if r > 2:
        d.rectangle((x - 1, y - 1, x + 1, y + 1), fill=CREAM)


@lru_cache(4)
def letters(i):
    """手绘 24 格字标。口、马、娄共用直角和阶梯转折。"""
    im = Image.new("L", (24, 24))
    d = ImageDraw.Draw(im)

    def block(x, y, w, h):
        d.rectangle((x, y, x + w - 1, y + h - 1), fill=255)

    def steps(x, y, dx, dy, n, w=3, h=2):
        for j in range(n):
            block(x + j * dx, y + j * dy, w, h)

    if i < 2:
        block(0, 4, 7, 3)
        block(0, 4, 2, 16)
        block(5, 4, 2, 14)
        block(0, 16, 7, 3)
    if i == 0:
        block(9, 1, 13, 3)
        block(18, 3, 3, 9)
        block(10, 6, 3, 7)
        block(10, 10, 14, 3)
        block(21, 11, 3, 10)
        block(20, 20, 3, 3)
        block(16, 21, 6, 3)
        block(8, 15, 11, 3)
    elif i == 1:
        block(14, 0, 3, 11)
        steps(9, 0, 1, 1, 2, 3, 2)
        steps(20, 0, -1, 1, 2, 3, 2)
        block(8, 5, 16, 2)
        steps(14, 6, -2, 1, 4, 3, 2)
        steps(16, 6, 2, 1, 4, 3, 2)
        block(13, 11, 3, 3)
        block(8, 13, 16, 2)
        steps(12, 14, -1, 1, 4, 3, 2)
        steps(19, 14, -1, 1, 5, 3, 2)
        steps(10, 17, 2, 1, 6, 4, 2)
        steps(17, 17, -2, 1, 5, 4, 2)
        block(8, 21, 4, 3)
    elif i == 2:
        block(10, 0, 4, 22)
        block(9, 21, 4, 3)
        block(6, 20, 4, 3)
        block(4, 6, 4, 4)
        steps(4, 9, -1, 2, 5, 4, 3)
        block(16, 6, 4, 3)
        steps(16, 8, 1, 2, 5, 4, 3)
    else:
        block(10, 0, 4, 10)
        block(1, 3, 22, 3)
        steps(8, 5, -2, 1, 5, 4, 2)
        steps(12, 5, 2, 1, 5, 4, 2)
        block(5, 12, 14, 2)
        steps(16, 13, -2, 1, 3, 3, 2)
        block(11, 16, 3, 7)
        block(1, 17, 22, 2)
        block(8, 21, 5, 3)
    return im


@lru_cache(8)
def tile(i):
    glyph = scale(letters(i), 2)
    pad = Image.new("L", (60, 64))
    pad.paste(glyph, (5, 5))
    border = pad.filter(ImageFilter.MaxFilter(7))
    im = Image.new("RGBA", pad.size)
    for off in range(7, -1, -1):
        im.paste(INK, (0, off, 60, 64 + off), border)
    for off, c in [(4, "#812c42"), (2, "#c65134"), (1, "#ff9545"), (0, "#fff0ad")]:
        if i in (1, 3) and off > 2:
            continue
        im.paste(c, (0, off, 60, 64 + off), pad)
    for y, h, c in [
        (0, 22, "#fffbe9"),
        (22, 11, "#fff1bc"),
        (33, 12, "#ffdc82"),
        (45, 11, "#ffbb55"),
    ]:
        im.paste(c, (0, y, 60, y + h), pad.crop((0, y, 60, y + h)))
    return im


@lru_cache(3)
def sheet(action):
    return Image.open(ASSETS / "avatar-loops" / f"{action}.png").convert("RGBA")


@lru_cache(48)
def sprite(action, index, side):
    src = sheet(action).crop((384 * index, 0, 384 * (index + 1), 384))
    # 透明序列在整数像素网格上走帧，保留眨眼、挥手和端茶动作。
    src = src.resize((side, side), Image.Resampling.BOX)
    src.putalpha(src.getchannel("A").point(lambda a: 255 if a > 120 else 0))
    return src


def action_at(kind, f):
    if kind == "sting":
        return "wave", [0, 0, 1, 2, 3, 2, 3, 1, 0][min(8, f // 5)]
    if kind == "outro" and 57 <= f < 100:
        return "tea", [0, 0, 1, 2, 3, 3, 2, 1, 0][(f - 57) // 5]
    if kind == "outro" and 108 <= f < 178:
        return "blink", 0
    if 24 <= f < 48:
        return "wave", [0, 1, 2, 3, 2, 3, 1, 0][(f - 24) // 3]
    if 180 <= f < 213:
        return "wave", [0, 1, 2, 3, 2, 3, 1, 0, 1, 2, 0][(f - 180) // 3]
    return "blink", [0, 1, 2, 3, 0][min(4, (f % 68) // 2)]


def watermark(f):
    """48 帧无缝循环。角标轮廓外保留透明边距。"""
    return _mark(f % 48).copy()


@lru_cache(48)
def _mark(f):
    im = Image.new("RGBA", (310, 84))
    d = ImageDraw.Draw(im)
    panel(d, 1, 1, 308, 82, INK, 10)
    panel(d, 4, 4, 302, 76, "#70928b", 8)
    panel(d, 6, 6, 298, 72, "#12162d", 6)
    panel(d, 8, 8, 68, 68, SUN, 5)
    panel(d, 10, 10, 64, 64, "#ffdf98", 4)
    index = (
        [0, 1, 2, 3, 2, 3, 1, 0][f // 3]
        if f < 24
        else [0, 0, 0, 1, 2, 3, 0, 0][(f - 24) // 3]
    )
    # 两套原画的头部比例不同，按眼睛的位置对齐交界帧。
    if f < 24:
        im.alpha_composite(sprite("wave", index, 72), (5, 6))
    else:
        im.alpha_composite(sprite("blink", index, 69), (5, 7))
    for j in range(4):
        m = scale(letters(j), 2)
        x = 88 + 51 * j
        im.paste(CREAM, (x, 17, x + 48, 65), m)
    d.rectangle((289, 57, 299, 64), fill=MINT if f % 24 < 16 else "#277365")
    return im


def name(im, x, y, f, kind):
    d = ImageDraw.Draw(im)
    for j in range(4):
        at = {"intro": 48 + 7 * j, "outro": -20, "sting": 4 + 6 * j}[kind]
        if f < at:
            continue
        age = f - at
        bob = [-7, -6, -3, 0, 2, 2, 1, 0][min(7, age)]
        im.alpha_composite(tile(j), (x + 54 * j, y + bob))
    trigger = {"intro": 85, "outro": 18, "sting": 30}[kind]
    beats = (1, 5, 9) if kind == "sting" else (5, 16, 27)
    for (dx, dy), delay in zip([(-2, 1), (214, 49), (162, -6)], beats):
        phase = (f - trigger - delay) % 84
        if f > trigger + delay and phase < 14:
            star(d, x + dx, y + dy, min(phase, 14 - phase, 5), CREAM)
    if kind != "outro":
        start, interval = (48, 7) if kind == "intro" else (4, 6)
        entered = max(0, min(4, (f - start) // interval + 1))
        px = x + 54 * entered + 6
        if f < trigger and f % 12 < 9 and (kind != "intro" or f >= 36):
            d.rectangle((px, y + 41, px + 12, y + 51), fill=MINT)


def logo(f):
    """透明底的两秒签名，可单独叠加。"""
    im = Image.new("RGBA", (328, 96))
    avatar = sprite("wave", [0, 1, 2, 3, 2, 3, 1, 0][min(7, f // 5)], 92)
    im.alpha_composite(avatar, (0, 4))
    name(im, 86, 16, f, "sting")
    return scale(im, 4)


@lru_cache(2)
def night(vertical):
    w, h = (270, 480) if vertical else (480, 270)
    horizon = 325 if vertical else 165
    sky = Image.new("RGBA", (w, h), INK)
    d = ImageDraw.Draw(sky)
    rng = random.Random(118)
    # 夕照在城市左侧。右侧保留暗部给字标。
    for y in range(horizon + 34):
        t = y / horizon
        c = (int(13 + 38 * t**2), int(14 + 20 * t), int(39 + 52 * t**1.4))
        d.line((0, y, w, y), fill=c)
    sx, sy = (64, 297) if vertical else (109, 146)
    for r, c in [
        (147, "#312659"),
        (128, "#403065"),
        (114, "#523676"),
        (101, "#6c417f"),
        (88, "#974e83"),
        (74, "#d2617a"),
        (62, "#f98571"),
        (47, "#ffaf6f"),
    ]:
        d.ellipse((sx - r, sy - int(r * 0.67), sx + r, sy + int(r * 0.67)), fill=c)
    for i in range(54):
        x = rng.randrange(-40, 200)
        y = sy - rng.randrange(-10, 62)
        if abs(x - sx) < 110:
            d.line(
                (x, y, x + rng.randrange(6, 39), y),
                fill=rng.choice(["#9a527e", "#bd5778", "#563569"]),
            )
    for i in range(w // 3):
        x = rng.randrange(w)
        y = rng.randrange(horizon)
        if x < sx + 118 and y > sy - 70:
            continue
        d.point((x, y), fill=rng.choice(["#655392", "#56619c", "#a595bd", "#ffe0bb"]))
    # 月牙、屋顶水箱、天线和远近两排灯火。
    mx, my = (212, 51) if vertical else (396, 43)
    d.ellipse((mx - 12, my - 12, mx + 12, my + 12), fill="#ffcc89")
    d.ellipse((mx - 7, my - 15, mx + 15, my + 6), fill="#181736")
    for z, col in enumerate(["#432c60", "#29204e", "#17152f"]):
        x = -12
        while x < w:
            bw = rng.randrange(8, 24) + z * 4
            top = horizon + rng.randrange(-38, 19) + z * 15
            if not vertical and x > 198:
                top += 19
            d.rectangle((x, top, x + bw, h), fill=col)
            if rng.random() < 0.76:
                d.rectangle((x + 2, top - 4, x + bw - 4, top), col)
                d.line((x + 6, top - 11, x + 6, top), col)
                if rng.random() < 0.3:
                    d.point((x + 6, top - 12), CORAL)
            for wx in range(x + 3, x + bw - 1, 5):
                for wy in range(top + 4, horizon + 50, 7):
                    if rng.random() < 0.28:
                        d.rectangle(
                            (wx, wy, wx + 1, wy + 2),
                            fill=rng.choice(
                                ["#ffb47a", "#da6570", "#8275af", "#6d83a7"]
                            ),
                        )
            x += bw + 1
    if not vertical:
        # 木框窗和墙上细小的暖光反射。
        for x in (7, 198):
            d.rectangle((x, 0, x + 5, 204), INK)
            d.line((x + 6, 0, x + 6, 202), fill="#6c3c58")
        for x in range(202):
            y = int(30 + 18 * math.sin(x / 202 * math.pi))
            d.point((x, y), INK)
            d.point((x, y + 4), INK)
        for x in [29, 55, 82, 110, 137, 163, 188]:
            y = int(30 + 18 * math.sin(x / 202 * math.pi))
            d.line((x, y, x, y + 4), INK)
            d.rectangle((x - 1, y + 4, x + 1, y + 6), fill=SUN)
    return sky


def city(f, vertical):
    im = night(vertical).copy()
    d = ImageDraw.Draw(im)
    for j, (x, y) in enumerate(
        [
            (32, 75),
            (82, 27),
            (166, 68),
            (239, 49),
            (297, 67),
            (360, 26),
            (450, 100),
            (210, 217),
        ]
    ):
        r = round(1.5 + 1.6 * math.sin((f + 11 * j) * 0.09))
        star(d, x, y, r, "#ffddaf" if j % 2 else "#70dacf")
    k = (f - 76) % 112
    if k < 24:
        x = (233 if vertical else 391) - k * 5
        y = 14 + k * 2
        d.line((x, y, x + 27, y - 11), fill="#6965a8")
        d.line((x, y, x + 10, y - 4), fill=MINT)
        star(d, x, y, 1, CREAM)
    return im


def table(im, y):
    d = ImageDraw.Draw(im)
    w, h = im.size
    for dy, height, c in [
        (0, 2, INK),
        (2, 19, "#af5252"),
        (3, 15, "#d97652"),
        (7, 2, "#e98b57"),
        (18, 2, "#ffbc71"),
        (21, 3, INK),
        (24, h, "#241531"),
        (24, 6, "#6d354a"),
        (26, 1, "#a04748"),
        (32, 1, INK),
    ]:
        d.rectangle((0, y + dy, w, y + dy + height - 1), fill=c)
    rng = random.Random(34)
    for i in range(60):
        x = rng.randrange(w)
        a = y + rng.randint(4, 16)
        d.line(
            (x, a, x + rng.randrange(3, 27), a), fill=rng.choice(["#f79559", "#b9604a"])
        )
    for x in range(17, w, 39):
        d.line((x, y + 34, x, y + 90), fill=INK)
        d.line((x + 1, y + 34, x + 1, y + 90), fill="#44213a")
    for i in range(4, h - y - 32):
        d.line(
            (0, y + 32 + i, w, y + 32 + i),
            fill=(max(13, 36 - i), max(10, 20 - i // 3), max(31, 49 - i // 2), 255),
        )


def foliage(im, x, y):
    d = ImageDraw.Draw(im)
    for x1, y1 in [(-17, -15), (19, -10), (-10, -27), (9, -30), (0, -19)]:
        d.polygon(
            [
                (x, y),
                (x + x1 // 2 - 5, y + y1 // 2),
                (x + x1, y + y1),
                (x + x1 // 2 + 5, y + y1 // 2),
            ],
            fill="#1d8c76",
            outline=INK,
        )
        d.line((x, y, x + x1 - 1, y + y1 + 3), fill="#70daa4")
    panel(d, x - 10, y - 1, 21, 16, INK)
    d.rectangle((x - 7, y + 1, x + 7, y + 12), fill="#9a493e")
    d.rectangle((x - 7, y + 2, x + 1, y + 12), fill="#ed8152")
    d.rectangle((x - 9, y, x + 9, y + 3), fill=SUN)


def terminal(d, f):
    # 带厚机壳、荧光屏和磁盘槽的家用电脑。
    panel(d, 13, 94, 83, 81, INK, 5)
    panel(d, 15, 96, 79, 77, "#80536a", 4)
    panel(d, 15, 96, 68, 75, "#df956b", 4)
    panel(d, 16, 96, 66, 73, "#fff0be", 4)
    panel(d, 17, 99, 64, 69, "#eec887", 3)
    panel(d, 21, 102, 56, 52, "#88585a", 3)
    panel(d, 22, 103, 54, 49, INK, 3)
    panel(d, 25, 106, 48, 43, "#0c393e", 3)
    for j in range(0, 44, 3):
        d.line((27, 106 + j, 70, 106 + j), fill="#153541")
    for i in range(6):
        d.line((85, 112 + i * 3, 92, 112 + i * 3), fill=INK)
    for i in range(6):
        d.line((24 + i * 3, 158, 24 + i * 3, 163), fill="#623647")
    d.rectangle((48, 158, 74, 162), INK)
    d.line((49, 159, 72, 159), "#583545")
    d.rectangle((70, 165, 74, 166), MINT if f % 32 < 26 else "#447e68")
    panel(d, 18, 172, 72, 13, INK)
    d.rectangle((21, 174, 87, 182), fill="#a26359")
    d.rectangle((21, 174, 77, 181), fill="#f6c17e")
    d.rectangle((58, 176, 73, 179), fill=INK)
    if f < 11:
        d.line((30, 127, 66, 127), MINT)
        return
    for j in range(4):
        start = 29 + (j % 3) * 3
        y = 111 + 4 * j
        length = round((13 + j % 3 * 5) * min(1, max(0, (f - 10 - j * 6) / 6)))
        if length:
            d.line(
                (start, y, start + length, y), fill=[MINT, SUN, "#82bdfc", "#de80b2"][j]
            )
            d.line((start + length + 3, y, start + length + 7, y), fill=CREAM)
    d.line([(31, 131), (37, 136), (31, 141)], fill=MINT, width=3)
    if f % 20 < 14:
        d.rectangle((42, 139, 51, 141), fill=MINT)


def workstation(f, kind):
    obj = Image.new("RGBA", (208, 224))
    d = ImageDraw.Draw(obj)
    panel(d, 121, 123, 72, 57, INK, 10)
    panel(d, 125, 125, 66, 54, "#5f283e", 10)
    panel(d, 127, 126, 59, 52, "#a74141", 8)
    for j in range(3):
        d.line((179 + j * 3, 139, 179 + j * 3, 175), fill="#72293e")
    d.ellipse((7, 179, 189, 196), fill="#77364a")
    action, index = action_at(kind, f)
    offset = round(math.sin(f * 0.15))
    obj.alpha_composite(sprite(action, index, 120), (76, 72 + offset))
    obj.paste((0, 0, 0, 0), (95, 178, 208, 224))
    terminal(d, f if kind == "intro" else f + 52)
    # 键帽逐行压下，两只手在敲字时交替触键。
    d.polygon([(78, 177), (146, 177), (160, 194), (70, 194)], fill=INK)
    for j in range(3):
        for i in range(12):
            x = 80 + 6 * i - j * 2
            y = 179 + j * 5
            on = (i + j * 4) == ((f // 2) % 14)
            d.rectangle(
                (x, y + on, x + 4, y + 2),
                fill=(MINT if on else "#e8b780" if i < 10 else CORAL),
            )
    if action != "tea":
        for j in range(2 if action == "blink" else 1):
            y = 173 + (3 if (f // 2) % 2 == j else 0)
            x = 97 + j * 24
            d.polygon(
                [
                    (x, y + 7),
                    (x + 3, y - 2),
                    (x + 17, y - 12),
                    (x + 31, y - 6),
                    (x + 22, y + 8),
                ],
                fill="#88302d",
                outline=INK,
            )
            panel(d, x - 2, y, 22, 11, INK, 3)
            panel(d, x, y + 1, 18, 8, "#ffba81", 2)
            for k in [4, 9, 14]:
                d.line((x + k, y + 6, x + k, y + 9), fill="#a34a38")
    if action != "tea":
        panel(d, 174, 169, 16, 20, INK)
        panel(d, 176, 171, 12, 16, "#f2ca9c", 1)
        d.rectangle((177, 174, 186, 185), fill="#c14b29")
        d.line((178, 177, 178, 183), fill="#ff925c")
        d.rectangle((177, 174, 185, 176), fill=SUN)
        d.rectangle((189, 173, 193, 182), outline=CREAM, width=2)
        for j in range(6):
            a = 181 + round(1.5 * math.sin(f * 0.2 + j * 0.8))
            d.line((a, 166 - j * 2, a, 165 - j * 2), fill="#f8cda7")
    return obj


# Fusion Pixel 12px 简体排出的三个按钮贴字，按整词保存黑白像素。
CAPTIONS = {
    "收藏": (
        "...#..#........#...#....",
        "#..#..#.....###########.",
        "#..#..#####....#...#....",
        "#..#.#...#..........#.#.",
        "#..##.#..#..#.#########.",
        "#..#..#..#..#.#.#.#.#...",
        "#..#..#.#...###.#####.#.",
        "#.##..#.#.....#.#..##.#.",
        "##.#...#....###.####.#..",
        "...#..#.#...#.#.#.#..#..",
        "...#.#...##.#.#.#####.#.",
    ),
    "关注": (
        "..#.....#...#.....#.....",
        "...#...#.....#.....#....",
        ".#########.....########.",
        ".....#......#......#....",
        ".....#.......#.....#....",
        ".....#.............#....",
        "###########.....######..",
        "....#.#......#.....#....",
        "...#...#.....#.....#....",
        "..#.....#...#......#....",
        "##.......##.#..########.",
    ),
    "赞": (
        "#.#...#.#...",
        "#####.#####.",
        "..#..#..#...",
        "#####.#####.",
        ".#.#...#.#..",
        "#..##.#..##.",
        ".#########..",
        ".#...#...#..",
        ".#...#...#..",
        "...##.##....",
        "###.....###.",
    ),
}


def commands(im, x, y, f):
    d = ImageDraw.Draw(im)
    for j, (label, at) in enumerate(zip(CAPTIONS, [136, 149, 158])):
        if f < 10 * j:
            continue
        a = x + 73 * j
        b = (
            y
            + round(12 * (1 - step((f - 10 * j) / 8)))
            + (2 if at <= f < at + 4 else 0)
        )
        active = f >= at
        panel(d, a, b, 69, 37, INK, 4)
        panel(d, a + 1, b + 1, 67, 33, MINT if active else "#6a779b", 3)
        panel(d, a + 2, b + 2, 65, 31, SUN if active else "#242349", 2)
        col = INK if active else CREAM
        rows = CAPTIONS[label]
        start = a + 34 - len(rows[0])
        for v, row in enumerate(rows):
            for u, c in enumerate(row):
                if c == "#":
                    d.rectangle(
                        (
                            start + u * 2,
                            b + 6 + 2 * v,
                            start + 1 + u * 2,
                            b + 7 + 2 * v,
                        ),
                        fill=col,
                    )
        if 0 <= f - at <= 9:
            star(d, a + 30, b - 3 - (f - at), 3, CREAM)
    if 108 <= f < 178:
        a = x + 31 + 73 * step((f - 137) / 9) + 73 * step((f - 150) / 7)
        b = y + 27 + 60 * (1 - step((f - 108) / 21)) + 52 * step((f - 163) / 14)
        a, b = round(a), round(b)
        d.polygon(
            [
                (a, b),
                (a, b + 21),
                (a + 5, b + 16),
                (a + 9, b + 23),
                (a + 13, b + 21),
                (a + 9, b + 14),
                (a + 17, b + 14),
            ],
            fill=CREAM,
            outline=INK,
        )


def scene(kind, f, vertical=False):
    if not 0 <= f < DURATIONS[kind]:
        raise ValueError(f"{kind} 超出范围的帧 {f}")
    im = city(f, vertical)
    w, h = im.size
    ox, oy = (27, 178) if vertical else (7, 2)
    table(im, oy + 178)
    im.alpha_composite(workstation(f, kind), (ox, oy))
    d = ImageDraw.Draw(im)
    if vertical:
        foliage(im, 245, oy + 173)
        foliage(im, 19, oy + 172)
    else:
        foliage(im, 458, 176)
        for z, color in enumerate(["#ca6055", "#4e818b", "#e4ac66"]):
            u = 216 + z * 3
            v = 183 - 8 * z
            d.rectangle((u, v, u + 34, v + 7), fill=INK)
            d.rectangle((u + 1, v + 1, u + 33, v + 6), fill=color)
            d.line((u + 4, v + 3, u + 28, v + 3), CREAM)
    x, y = (23, 105) if vertical else (218, 73)
    if kind == "outro":
        y -= 12
        commands(im, x + 2, y + 71, f)
    elif kind != "intro" or f >= 40:
        # 上下分开的编程符号为字标让位，回车后光标回落到下一行。
        trigger = 85 if kind == "intro" else 30
        cx = x + 108
        a = y + 76
        spread = round(75 * step((f - trigger) / 10))
        for sign in (-1, 1):
            u = cx + sign * 24
            d.line([(u, a - 6), (u + sign * 8, a), (u, a + 6)], fill=MINT, width=3)
            d.line(
                (
                    cx + sign * 42,
                    a,
                    cx + sign * (42 + spread - 6 if spread >= 6 else 42),
                    a,
                ),
                fill="#56948f",
            )
        for i in range(6):
            d.rectangle(
                (cx - 6 + i * 2, a + 6 - i * 3, cx - 3 + i * 2, a + 8 - i * 3),
                fill=MINT,
            )
        if f >= trigger:
            star(d, cx + 26 + spread, a, 2, SUN)
    name(im, x, y, f, kind)
    if kind == "intro":
        # 开机特写退回全景，再让打字光标占据右边。
        z = 1 - step((f - 13) / 34)
        if z > 0:
            region = (
                (0, round(42 * z), w - round(181 * z), h - round(60 * z))
                if not vertical
                else (
                    round(19 * z),
                    round(132 * z),
                    w - round(19 * z),
                    h - round(35 * z),
                )
            )
            im = im.crop(region).resize((w, h), NEAR)
        if f < 15:
            a = round((1 - step((f + 1) / 15)) * h / 2)
            d = ImageDraw.Draw(im)
            d.rectangle((0, 0, w, a), fill=INK)
            d.rectangle((0, h - a, w, h), fill=INK)
            if f < 7:
                d.line((0, a, w, a), fill=MINT)
    return scale(im.convert("RGB"), 4)
