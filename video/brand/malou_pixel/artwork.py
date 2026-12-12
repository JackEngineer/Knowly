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


WAVES = {"intro": ((24, 44),), "outro": ((24, 46), (180, 213))}
TEA = (57, 100)


def action_at(kind, f):
    if kind == "sting":
        return "wave", [0, 0, 1, 2, 3, 2, 3, 1, 0][min(8, f // 5)]
    if kind == "outro" and TEA[0] <= f < TEA[1]:
        return "tea", [0, 0, 1, 2, 3, 3, 2, 1, 0][(f - 57) // 5]
    if kind == "outro" and 108 <= f < 178:
        return "blink", 0
    for start, stop in WAVES[kind]:
        if start <= f < stop:
            poses = (
                (0, 1, 2, 3, 2, 3, 1, 0, 1, 2, 0)
                if start == 180
                else (0, 1, 2, 3, 2, 3, 1, 0)
            )
            return "wave", poses[(f - start) * len(poses) // (stop - start)]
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
        (2, 29, "#af5252"),
        (3, 25, "#d97652"),
        (7, 2, "#e98b57"),
        (28, 2, "#ffbc71"),
        (31, 3, INK),
        (34, h, "#241531"),
        (34, 6, "#6d354a"),
        (36, 1, "#a04748"),
        (42, 1, INK),
    ]:
        d.rectangle((0, y + dy, w, y + dy + height - 1), fill=c)
    rng = random.Random(34)
    for i in range(60):
        x = rng.randrange(w)
        a = y + rng.randint(4, 26)
        d.line(
            (x, a, x + rng.randrange(3, 27), a), fill=rng.choice(["#f79559", "#b9604a"])
        )
    for x in range(17, w, 39):
        d.line((x, y + 44, x, y + 90), fill=INK)
        d.line((x + 1, y + 44, x + 1, y + 90), fill="#44213a")
    for i in range(4, h - y - 42):
        d.line(
            (0, y + 42 + i, w, y + 42 + i),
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
    # 侧看 CRT。右端厚边框朝向人物，显像管的尾部在左侧收窄。
    def poly(c, *pts):
        d.polygon(pts, c)

    def edge(c, *pts, width=1):
        d.line(pts, c, width)

    # 电源线绕到底座后方，显示器仰角由底座支承。
    cord = [(19, 152), (9, 154), (5, 161), (5, 176), (11, 182), (24, 182)]
    edge(INK, *cord, width=4)
    edge("#825472", *cord)
    panel(d, 15, 176, 58, 11, INK, 3)
    panel(d, 17, 177, 53, 7, "#814557", 2)
    edge("#ee9c72", (18, 178), (64, 178), (68, 180), width=2)
    panel(d, 25, 164, 36, 14, INK, 2)
    d.rectangle((28, 164, 57, 176), fill="#ac6859")
    d.rectangle((33, 166, 51, 175), fill="#64394a")
    # 外壳轮廓、暖色顶光和底部反射。
    poly(
        INK,
        (11, 114),
        (17, 108),
        (48, 100),
        (54, 93),
        (69, 93),
        (77, 98),
        (80, 159),
        (77, 167),
        (71, 173),
        (54, 173),
        (48, 169),
        (15, 166),
        (11, 161),
    )
    poly(
        "#a9655c",
        (13, 115),
        (18, 110),
        (53, 102),
        (56, 96),
        (69, 96),
        (72, 170),
        (54, 170),
        (49, 166),
        (16, 164),
        (13, 160),
    )
    poly("#e9ab78", (16, 115), (54, 103), (55, 166), (16, 160))
    poly("#ffce8c", (15, 115), (20, 111), (55, 102), (55, 153), (16, 155))
    poly(
        "#fff0bd",
        (14, 115),
        (19, 110),
        (54, 101),
        (54, 104),
        (21, 113),
        (16, 118),
        (16, 151),
        (14, 151),
    )
    edge("#87414b", (23, 114), (23, 156), (25, 160))
    edge("#ffdb9c", (24, 115), (24, 155))
    for i in range(6):
        x = 28 + 4 * i
        y = 113 - (i // 2)
        edge("#fff0b2", (x + 1, y), (x + 1, y + 12), width=2)
        edge("#6d3843", (x, y), (x, y + 11), width=2)
    for i in range(4):
        d.rectangle((16, 127 + 4 * i, 20, 128 + 4 * i), fill="#793b46")
    # 深色方形贴纸，呼应右侧的程序员字标。
    panel(d, 29, 132, 19, 15, "#af6653", 2)
    panel(d, 29, 131, 19, 14, CREAM, 2)
    panel(d, 30, 132, 17, 12, "#402947", 1)
    edge("#ffc477", (35, 135), (32, 138), (35, 141), width=2)
    edge("#ffc477", (42, 135), (45, 138), (42, 141), width=2)
    edge(CREAM, (40, 134), (37, 142), width=2)
    for x in (29, 46):
        d.rectangle((x, 155, x + 1, 156), "#9e5450")
    # 正面只露弧形玻璃边缘的反光，看不到屏幕内容。
    poly(
        "#8a4e55",
        (51, 103),
        (55, 95),
        (67, 95),
        (73, 100),
        (76, 164),
        (70, 171),
        (55, 171),
        (51, 164),
    )
    poly(
        "#ffe5a4",
        (52, 102),
        (56, 96),
        (67, 96),
        (71, 99),
        (73, 163),
        (68, 169),
        (56, 169),
        (53, 165),
    )
    poly(
        "#fff7cc",
        (52, 101),
        (56, 95),
        (68, 95),
        (73, 99),
        (70, 102),
        (65, 99),
        (57, 99),
        (52, 106),
    )
    poly("#f3b677", (55, 106), (59, 101), (66, 101), (69, 166), (58, 166), (55, 162))
    edge("#a25a54", (64, 100), (66, 164), (68, 167))
    edge("#fff2c0", (65, 101), (67, 164))
    poly("#ffdc97", (69, 97), (75, 100), (78, 158), (75, 165), (71, 168))
    poly(INK, (70, 104), (75, 102), (79, 111), (80, 143), (77, 153), (72, 155))
    poly("#356174", (74, 107), (76, 105), (77, 115), (78, 143), (76, 151), (75, 152))
    light = "#9fffe3" if f >= 8 else "#3b6b73"
    edge(light, (76, 111), (77, 143), (76, 147), width=2)
    d.rectangle((72, 159, 74, 161), fill=light)
    d.rectangle((57, 158, 61, 160), fill="#8b4b4b")
    edge("#ffd69a", (57, 161), (61, 161))


def wrist_lift(kind, f):
    """在挥手和端茶前后各留四帧收腕和回键。"""
    for start, stop in WAVES.get(kind, ()) + ((TEA,) if kind == "outro" else ()):
        gap = min(abs(start - f), abs(f - stop + 1))
        if 0 < gap <= 4:
            return (0, 1, 0.65, 0.32, 0.1)[gap]
    return 0


# 对齐原声键帽落点，抬手时由远侧的手继续打字。
def keystroke(kind, f):
    beats = {
        "intro": (15, 19, 21, 25, 28, 32, 36, 40, 43, 46, 48, 55, 62, 69, 85),
        "sting": (4, 10, 16, 22, 30),
        "outro": (),
    }[kind]
    for j in reversed(range(len(beats))):
        beat = beats[j]
        age = f - beat
        if -1 <= age <= 2:
            near = (
                action_at(kind, beat)[0] == "blink"
                and not wrist_lift(kind, beat)
                and (j % 2 == 0 or beat == 85)
            )
            poses = (3, 4, 8, 1) if near else (2, 5, 6, 0)
            if j % 4 in (2, 3):
                poses = (8, 9, 7, 14) if near else (11, 10, 12, 13)
            return poses[age + 1], (7 if near else 2) if age == 0 else None
    return 0, None


@lru_cache(32)
def hands(index, near):
    """保留原 GIF 的手指、手腕和前臂。原场景的键盘、显示器和桌面由新机位绘制。"""
    import numpy as np

    with Image.open(HERE / "typing-avatar.gif") as gif:
        gif.seek(index)
        frame = gif.convert("RGB")
    # 原画 500 × 456。远臂从下颌下方伸出，近臂在胸前折向键盘。
    area = Image.new("L", frame.size)
    d = ImageDraw.Draw(area)
    if near:
        d.polygon(
            [
                (194, 322),
                (230, 281),
                (283, 287),
                (305, 297),
                (353, 297),
                (353, 341),
                (310, 341),
                (265, 331),
                (253, 348),
                (196, 336),
            ],
            255,
        )
    else:
        d.polygon(
            [
                (138, 273),
                (151, 245),
                (253, 245),
                (267, 238),
                (290, 238),
                (289, 283),
                (226, 284),
                (201, 298),
                (192, 315),
                (145, 309),
            ],
            255,
        )
    r, g, b = np.asarray(frame, dtype=int).transpose(2, 0, 1)
    warm = (r > g + 32) & (r > b + 22) & (g < 210) & (r > 65)
    # 机位改变后，剔除原桌沿在指缝和腕下的赭色反光。
    y, x = np.ogrid[:456, :500]
    warm &= ~((x < 150) & (y > 277) & (r < 215))
    warm &= ~((x >= 249) & (x < 308) & (y >= 319 + (x - 257) * 0.32) & (g < 121))
    mask = Image.fromarray((warm * np.asarray(area)).astype("uint8"))
    mask = mask.filter(ImageFilter.MedianFilter(3))
    # 手指之间的阴影和轮廓留在原位。
    rim = mask.filter(ImageFilter.MaxFilter(9))
    layer = Image.new("RGBA", frame.size)
    layer.paste("#251529", (0, 0, *frame.size), rim)
    layer.paste(frame, (0, 0), mask)
    result = layer.resize((188, 171), NEAR)
    if near:
        # 肘部延伸到前景，由同一块毛色收口。
        result.paste((0, 0, 0, 0), (132, 0, 188, 171))
    return result


def keyboard(d, key):
    # 近端低于远端，指腹正下方的键帽独立下沉。
    d.polygon(
        [(56, 167), (87, 156), (149, 176), (149, 182), (118, 196), (56, 174)], INK
    )
    d.polygon([(58, 168), (88, 158), (147, 177), (118, 192)], "#56405a")
    d.line([(58, 171), (117, 193), (147, 179)], "#96617a", 2)
    for row in range(4):
        for col in range(10):
            x = 87 + 6 * col - 6 * row
            y = 159 + round(2.1 * col + 2.6 * row)
            pressed = col == key and row == 2
            c = "#f88152" if (row, col) in ((0, 0), (2, 9)) else "#726785"
            d.polygon(
                [
                    (x - 5, y),
                    (x, y - 2),
                    (x + 5, y),
                    (x + 5, y + 2),
                    (x, y + 4),
                    (x - 5, y + 2),
                ],
                INK,
            )
            y += 2 if pressed else 0
            d.polygon(
                [(x - 4, y), (x, y - 1), (x + 4, y), (x, y + 2)], MINT if pressed else c
            )
            d.line((x - 3, y, x + 1, y + 1), fill=CREAM if pressed else "#afa1b0")
    d.line((125, 191, 129, 189), MINT, 2)


@lru_cache(1)
def glass():
    cup = sprite("tea", 0, 128).crop((56, 98, 80, 124))
    alpha = Image.new("L", cup.size)
    panel(ImageDraw.Draw(alpha), 0, 0, 24, 26, 255, 4)
    cup.putalpha(alpha)
    return cup


def far_arm(d):
    # 肩膀在下颌后方，肘尖略低于手腕。让前臂接入躯干的外轮廓。
    d.polygon(
        [
            (103, 155),
            (116, 155),
            (122, 156),
            (130, 151),
            (135, 150),
            (141, 151),
            (138, 159),
            (137, 173),
            (129, 174),
            (118, 171),
            (108, 166),
            (103, 165),
        ],
        "#2a1423",
    )
    d.polygon(
        [
            (105, 156),
            (118, 157),
            (124, 157),
            (131, 152),
            (136, 151),
            (139, 151),
            (136, 159),
            (135, 171),
            (129, 172),
            (118, 169),
            (107, 164),
        ],
        "#672a31",
    )
    d.polygon(
        [
            (108, 156),
            (122, 158),
            (131, 152),
            (137, 151),
            (133, 159),
            (129, 165),
            (122, 166),
            (107, 162),
        ],
        "#a6492d",
    )
    d.line([(108, 156), (121, 158), (126, 156)], "#c45a32", 2)
    d.line([(123, 166), (130, 165), (134, 159)], "#843529", 2)


CLICKS = (136, 149, 158)


def pointer_motion(f):
    across = step((f - 137) / 9) + step((f - 150) / 7)
    down = 60 * (1 - step((f - 108) / 21)) + 52 * step((f - 163) / 14)
    return across, down


def mouse_offset(f):
    across, down = pointer_motion(f)
    return round((across - 1) * 4), round(down / 18) - 3


def mouse(obj, kind, f):
    # 米白双键鼠标和深色鼠标垫。滚轮与键缝朝向显示器。
    d = ImageDraw.Draw(obj)
    d.polygon(
        [(130, 196), (149, 181), (181, 189), (183, 199), (169, 206), (141, 206)], INK
    )
    d.polygon(
        [(133, 196), (150, 183), (179, 191), (180, 198), (168, 204), (142, 204)],
        "#314051",
    )
    d.line([(143, 203), (168, 203), (180, 198)], "#538584")
    dx, dy = mouse_offset(f) if kind == "outro" else (0, 0)
    x = 142 + dx
    y = 185 + dy
    pressed = kind == "outro" and f in CLICKS
    # 桌面前缘留一段松弛的弧形线缆。
    cord = [
        (x + 3, y + 7),
        (x - 5, y + 7),
        (125, 201),
        (114, 202),
        (104, 201),
        (95, 197),
        (79, 188),
        (67, 183),
    ]
    d.line(cord, INK, 3)
    d.line(cord, "#845364")

    shell = Image.new("RGBA", (33, 21))
    pen = ImageDraw.Draw(shell)
    pen.polygon(
        [
            (0, 8),
            (4, 4),
            (10, 1),
            (21, 1),
            (28, 5),
            (31, 10),
            (31, 15),
            (26, 18),
            (17, 20),
            (8, 19),
            (0, 15),
        ],
        INK,
    )
    pen.polygon(
        [
            (2, 9),
            (6, 6),
            (23, 4),
            (29, 10),
            (29, 14),
            (25, 16),
            (16, 18),
            (9, 17),
            (2, 14),
        ],
        "#b57863",
    )
    pen.polygon(
        [
            (2, 8),
            (11, 3),
            (20, 3),
            (26, 6),
            (29, 11),
            (24, 14),
            (14, 16),
            (9, 15),
            (2, 12),
        ],
        "#eab781",
    )
    pen.polygon(
        [(2, 8), (11, 3), (21, 3), (25, 6), (26, 9), (16, 13), (8, 12), (2, 10)], CREAM
    )
    pen.line([(10, 4), (14, 11), (18, 15)], "#8d5149", 2)
    pen.line([(3, 9), (9, 8), (12, 8)], "#714049", 2)
    pen.rectangle((8, 6, 13, 8), fill=INK)
    pen.line((9, 7, 11, 7), MINT)
    pen.line(
        [(3, 10 + pressed), (9, 13 + pressed), (14, 13 + pressed)],
        SUN if pressed else "#fff0b7",
        2,
    )
    pen.line([(15, 16), (23, 15), (28, 12)], MINT if pressed else "#965552", 1)
    obj.alpha_composite(shell, (x, y))


def mouse_arm(obj, f):
    # 放下杯子直接握鼠标，点击结束后抬腕挥手。
    d = ImageDraw.Draw(obj)
    enter = step((f - 100) / 8)
    leave = step((f - 172) / 7)
    sx, sy = mouse_offset(f)
    dx = round(39 + sx + 12 * (1 - enter) + 6 * leave)
    dy = round((15 + sy) * enter - 7 * math.sin(math.pi * enter) - 31 * leave)
    top = 163 + dy
    wrist = 133 + dx
    d.polygon(
        [
            (wrist - 4, top),
            (166, 157),
            (173, 148),
            (183, 149),
            (192, 159),
            (194, 174),
            (188, 183),
            (wrist + 5, top + 16),
            (wrist - 4, top + 15),
        ],
        "#2f1929",
    )
    d.polygon(
        [
            (wrist - 2, top + 1),
            (167, 159),
            (174, 149),
            (183, 151),
            (190, 159),
            (192, 172),
            (187, 181),
            (wrist + 5, top + 14),
            (wrist - 2, top + 13),
        ],
        "#692731",
    )
    d.polygon(
        [
            (wrist - 3, top + 1),
            (167, 161),
            (174, 149),
            (181, 149),
            (185, 155),
            (183, 166),
            (wrist + 3, top + 10),
            (wrist - 3, top + 10),
        ],
        "#a5492c",
    )
    press = f in CLICKS
    finger = (
        hands(4 if press else 3, True).crop((70, 99, 116, 132)).resize((40, 29), NEAR)
    )
    obj.alpha_composite(finger, (96 + dx, 155 + dy + int(press)))


def workstation(f, kind):
    obj = Image.new("RGBA", (212, 224))
    d = ImageDraw.Draw(obj)
    panel(d, 130, 119, 72, 63, INK, 10)
    panel(d, 133, 121, 66, 59, "#5f283e", 9)
    panel(d, 135, 122, 60, 54, "#b25646", 8)
    for j in range(3):
        d.line((187 + j * 3, 139, 187 + j * 3, 178), fill="#72293e")
    d.ellipse((7, 179, 196, 193), fill="#77364a")
    action, index = action_at(kind, f)
    offset = round(math.sin(f * 0.15))
    x, y, size = {"blink": (94, 62, 122), "wave": (94, 59, 128), "tea": (87, 63, 128)}[
        action
    ]
    pose, key = keystroke(kind, f)
    actor = sprite(action, index, size)
    # 躯干在键盘后，远臂从肩后伸出，脸和杯子始终在它前面。
    d.polygon([(132, 160), (167, 145), (188, 177), (180, 181), (125, 181)], "#542434")
    body = actor.crop((0, 0, size, 180 - y - offset))
    if action == "blink":
        body.paste((0, 0, 0, 0), (92, 150 - y - offset, size, body.height))
    # 先画躯干和弯肘，再覆上头部与杯子。
    obj.alpha_composite(body, (x, y + offset))
    far_arm(d)
    terminal(d, f if kind == "intro" else f + 52)
    keyboard(d, key)
    # 手背高度随姿势变化，腕口始终接在前臂上。
    palm = hands(pose, False).crop((48, 92, 86, 120)).resize((34, 25), NEAR)
    obj.alpha_composite(palm, (79, 149))

    visible = actor.crop((0, 0, size, 151 - y - offset))
    obj.alpha_composite(visible, (x, y + offset))
    if action == "tea":
        # 按照杯子的轨迹处理遮挡，桌沿会挡住腹部，但不会切掉杯底。
        # 仅叠加托杯手和杯子，不把腹部画到键帽上。
        left = (143, 138, 120, 109)[index]
        bottom = (190, 179, 168, 168)[index]
        cup = actor.crop((left - x, 151 - y - offset, size, bottom - y - offset))
        if index == 0:
            cup.paste((0, 0, 0, 0), (49, 31, cup.width, cup.height))
            cup.paste((0, 0, 0, 0), (37, 36, cup.width, cup.height))
        elif index == 1:
            ImageDraw.Draw(cup).polygon([(0, 20), (0, 28), (6, 28)], fill=(0, 0, 0, 0))
        obj.alpha_composite(cup, (left, 151))
    mouse(obj, kind, f)
    if kind == "outro" and TEA[1] <= f < WAVES["outro"][-1][0]:
        mouse_arm(obj, f)
    elif action == "blink":
        # 打字时手肘落在桌沿。挥手时先收腕再抬起，回落必须在第一个字之前完成。
        lift = wrist_lift(kind, f)
        if lift:
            dx = round(38 * lift)
            dy = round(
                5 * lift
                if kind == "outro" and 52 <= f <= 104
                else 14 * math.sin(math.pi * lift / 2)
            )
            # 前臂顶边跟随腕部，另一端锁在肩下。
            wrist = 138 + dx
            d.polygon(
                [
                    (wrist, 161 - dy),
                    (171, 157),
                    (186, 151),
                    (192, 158),
                    (194, 173),
                    (189, 181),
                    (180, 183),
                    (wrist, 181 - dy),
                ],
                "#2e1828",
            )
            d.polygon(
                [
                    (wrist, 163 - dy),
                    (173, 161),
                    (182, 150),
                    (189, 156),
                    (192, 172),
                    (187, 179),
                    (181, 181),
                    (wrist, 179 - dy),
                ],
                "#652a33",
            )
            d.polygon(
                [
                    (wrist, 164 - dy),
                    (169, 162),
                    (173, 150),
                    (180, 148),
                    (187, 157),
                    (185, 170),
                    (181, 174),
                    (wrist, 173 - dy),
                ],
                "#a5472d",
            )
            hand = hands(2, True).crop((70, 99, 118, 132))
            obj.alpha_composite(hand, (96 + dx, 152 - dy))
        else:
            d.polygon(
                [
                    (143, 164),
                    (164, 164),
                    (177, 150),
                    (188, 155),
                    (194, 171),
                    (191, 179),
                    (185, 183),
                    (146, 183),
                ],
                "#26172b",
            )
            d.polygon(
                [
                    (144, 166),
                    (166, 165),
                    (177, 151),
                    (187, 155),
                    (192, 170),
                    (189, 178),
                    (184, 181),
                    (145, 181),
                ],
                "#652a33",
            )
            d.polygon(
                [
                    (145, 167),
                    (168, 165),
                    (170, 153),
                    (176, 148),
                    (183, 152),
                    (182, 163),
                    (178, 175),
                    (146, 174),
                ],
                "#a5472d",
            )
            obj.alpha_composite(hands(pose, True), (26, 53))
            d.polygon(
                [
                    (156, 165),
                    (165, 165),
                    (170, 160),
                    (173, 167),
                    (166, 173),
                    (156, 173),
                ],
                "#a5472d",
            )
            d.line([(149, 164), (164, 164), (168, 161)], "#482033", 2)
            d.line([(156, 180), (181, 180), (188, 175)], "#5b2630", 3)
    if action != "tea":
        # 沿同一条桌沿拿起、放下原画中的杯子。
        reach = step(min((f - 54) / 3, (102 - f) / 3)) if kind == "outro" else 0
        u = 179 - round(36 * reach)
        d.ellipse((u - 2, 186, u + 25, 192), fill="#713545")
        panel(d, u + 19, 169, 12, 16, INK, 2)
        panel(d, u + 20, 171, 9, 12, CREAM, 1)
        d.rectangle((u + 22, 173, u + 26, 180), fill="#592338")
        obj.alpha_composite(glass(), (u, 164))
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
    for j, (label, at) in enumerate(zip(CAPTIONS, CLICKS)):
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
        across, down = pointer_motion(f)
        a = x + 31 + 73 * across
        b = y + 27 + down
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
