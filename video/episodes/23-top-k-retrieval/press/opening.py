"""只替换片名之前的四句，拼接点取自原片关键帧。"""

import math
from PIL import Image, ImageDraw
from film import mask, lines, events
from motion import base, B, P, R, G, D, M, smooth, ease, spring, fps


def label(im, x, y, s, n, c=B, a=0, w=0):
    m = mask(str(s), n, a, w)
    x, y = round(x - m.width / 2), round(y - m.height / 2)
    im.paste(c, (x, y, x + m.width, y + m.height), m)


def place(im, obj, x, y, angle=0, scale=1):
    if scale != 1:
        obj = obj.resize(
            (round(obj.width * scale), round(obj.height * scale)),
            Image.Resampling.BICUBIC,
        )
    if angle:
        obj = obj.rotate(angle, expand=True, resample=Image.Resampling.BICUBIC)
    im.paste(obj, (round(x - obj.width / 2), round(y - obj.height / 2)), obj)


def key(im, x, y, press=0, scale=1):
    obj = Image.new("RGBA", (816, 396))
    d = ImageDraw.Draw(obj)
    for offset, c in [
        (84, "#050c0f"),
        (59, "#227458"),
        (43, "#389b79"),
        (round(44 * press), G),
    ]:
        d.rounded_rectangle((20, offset + 9, 796, offset + 303), 66, c)
    y0 = 155 + round(44 * press)
    d.arc((143, y0 - 66, 275, y0 + 66), 181, 493, fill=B, width=16)
    d.polygon([(124, y0 - 22), (158, y0 + 12), (185, y0 - 29)], fill=B)
    label(obj, 495, y0, "恢复", 142, B, 0, 5)
    place(im, obj, x, y, scale=scale)


def tear(im, f):
    d = ImageDraw.Draw(im)
    p = smooth((f - 16) / 38)
    u = max(0, (f - 42) / 44)
    key(im, 960, 506, scale=0.87 + 0.13 * spring(u))
    # 非规则切口由同一条折线生成，拼合时上下边对齐。
    edge = [(x, 218 + (x // 16 % 2) * 13) for x in range(0, 1921, 16)]
    for bottom in [False, True]:
        k = 1 if bottom else -1
        pts = [
            (x, (950 - y if bottom else y) + k * int(94 * smooth(u))) for x, y in edge
        ]
        d.polygon(
            pts + [(1920, 940 if bottom else 38), (0, 940 if bottom else 38)], fill=P
        )
        for x in range(32, 1920, 58):
            y = 885 if bottom else 90
            d.ellipse((x - 10, y - 10, x + 10, y + 10), fill=B)
    panel = Image.new("RGBA", (1920, 528))
    a = ImageDraw.Draw(panel)
    a.polygon(
        [(x, y - 218) for x, y in edge] + [(x, 732 - y) for x, y in reversed(edge)],
        fill=P,
    )
    label(panel, 841, 256, "30", 467, B, 1)
    label(panel, 1192, 324, "个字", 112, R, 0, 4)
    for x in range(0, 1920, 44):
        a.rectangle((x, 37, x + 23, 42), fill=D)
    lift = round(p * 126)
    # 撕下的纸先绕右端转动，再加速落出画面。
    place(im, panel, 960 + 210 * u, 475 + lift + 1050 * u * u, 8 * p + 24 * u)
    if 0 < p < 1:
        x = 1920 * p
        d.line((0, 219, x, 219), fill=R, width=8)
        for j in range(16):
            dx = (j * 47 + f * 21) % 196
            y = 226 + dx * dx / 220 + math.sin(j * 17) * 36
            d.line((x - dx, y, x - dx + 9, y + 6), fill=P, width=5)
    if f > 66:
        label(im, 960, 775, "还找得到吗？", 54, P, 0, 1)


def calendar(im, f):
    d = ImageDraw.Draw(im)
    p = smooth(f / 73)
    cx = 1195 - round(75 * p)
    card = Image.new("RGBA", (470, 539))
    a = ImageDraw.Draw(card)
    a.rounded_rectangle((1, 1, 468, 536), 24, P)
    label(card, 235, 96, "我的笔记", 68, B, 0, 2)
    for j in range(5):
        a.rectangle((58, 187 + 54 * j, 391 - (j % 3) * 43, 198 + 54 * j), fill=M)
    if f >= 16:
        a.rounded_rectangle((33, 197, 437, 352), 13, fill=P, outline=R, width=10)
        label(card, 235, 274, "已删除", 90, R, 0, 4)
    place(im, card, 403 - 26 * p, 488 + 150 * (1 - ease(f / 14)), 9 - 6 * p, 0.86)
    label(im, 389, 825, "假设情境", 48, M)
    for y, c in [(32, "#060e11"), (20, D), (10, M), (0, P)]:
        d.rounded_rectangle((cx - 422, 124 + y, cx + 422, 823 + y), 28, c)
    d.rounded_rectangle((cx - 422, 124, cx + 422, 285), 26, R)
    d.rectangle((cx - 422, 205, cx + 422, 285), fill=R)
    label(im, cx, 218, "删除后", 64, P, 0, 2)
    for x in range(cx - 306, cx + 307, 102):
        d.rounded_rectangle((x - 13, 75, x + 13, 168), 13, B, outline=M, width=5)
    # 绕横轴翻页，前半周露出旧页正面，后半周露出纸背。
    days = [0, 1, 7, 14, 21, 29, 30]
    value = max(0, min(6, (f - 18) / 9))
    n = int(value)
    phase = smooth((value - n) * 1.35)

    def page(day):
        tile = Image.new("RGB", (824, 518), P)
        label(tile, 365, 251, day, 418, B, 1)
        label(tile, 663, 356, "天", 88, R, 0, 3)
        return tile

    im.paste(page(days[min(6, n + 1)]), (cx - 412, 286))
    if n < 6:
        h = round(518 * math.cos(phase * math.pi))
        if h > 0:
            im.paste(page(days[n]).resize((824, h)), (cx - 412, 286))
            d.line((cx - 410, 286 + h, cx + 410, 286 + h), fill=M, width=4)
        elif h < 0:
            d.rectangle((cx - 410, 286 + int(h * 0.11), cx + 410, 286), fill="#d3ceba")
    if f >= 73:
        d.line(
            (cx - 243, 761, cx - 243 + 488 * ease((f - 73) / 9), 761), fill=R, width=11
        )


def click(im, f):
    d = ImageDraw.Draw(im)
    label(im, 960, 139, "假设  ·  删除刚满 30 天", 59, P)
    p = smooth(f / 31)
    x = 1705 - 564 * p
    y = 812 - 327 * p - 119 * math.sin(math.pi * p)
    q = smooth((f - 30) / 4) - smooth((f - 35) / 7)
    if f >= 33:
        for j in (0, 1):
            r = round(1060 * ease((f - 33 - j * 5) / 46))
            if r > 0:
                d.ellipse(
                    (1141 - r, 485 - r, 1141 + r, 485 + r),
                    outline=D if j else G,
                    width=4,
                )
    key(im, 960, 510, q, 1.29 - 0.24 * p)
    cur = [
        (0, 0),
        (38, 183),
        (81, 140),
        (136, 222),
        (177, 193),
        (119, 113),
        (185, 100),
        (0, 0),
    ]
    pts = [(x + a, y + b + q * 39) for a, b in cur]
    d.polygon(pts, fill=P)
    d.line(pts, fill=B, width=10, joint="curve")
    if f >= 38:
        label(
            im, 960, 797 + 120 * (1 - spring((f - 38) / 18)), "还有用吗？", 82, R, 0, 3
        )


def reader(im, f):
    d = ImageDraw.Draw(im)
    label(im, 960, 122, "模型能读到哪儿？", 76, P, 0, 2)
    y = 291 + round(760 * (1 - ease((f - 4) / 37)))
    for j in range(2):
        top = y + 337 * j
        d.rectangle((303, top, 1617, top + 293), fill=P if not j else D)
        label(im, 481, top + 146, 54 + j, 165, B if not j else M, 1)
        for k in range(4):
            d.rounded_rectangle(
                (672, top + 57 + 54 * k, 1505 - ((k * 127) % 300), top + 74 + 54 * k),
                7,
                fill=B if not j else M,
            )
        for x in (330, 1590):
            for k in range(7):
                d.ellipse((x - 8, top + 21 + 40 * k, x + 8, top + 37 + 40 * k), fill=B)
    for x, k in [(258, 1), (1662, -1)]:
        d.line(
            [(x + 97 * k, 252), (x, 252), (x, 605), (x + 97 * k, 605)], fill=G, width=13
        )
    if f > 32:
        x = 312 + 1296 * smooth((f - 32) / 47)
        d.line((x, 268, x, 600), fill=G, width=10)
        for k in range(4):
            d.line(
                (
                    672,
                    357 + 54 * k,
                    max(672, min(x, 1505 - ((k * 127) % 300))),
                    357 + 54 * k,
                ),
                fill="#319574",
                width=17,
            )
    d.line((232, 605, 1688, 605), fill=R, width=7)
    for x in (232, 1688):
        d.ellipse((x - 15, 590, x + 15, 620), fill=R)


def frame(f):
    im = base.copy()
    for j, (a, fn) in enumerate(
        zip(
            [events.beat1, events.beat2, events.beat3, events.beat4],
            [tear, calendar, click, reader],
        )
    ):
        if f < [events.beat2, events.beat3, events.beat4, events.beat5][j]:
            fn(im, f - a)
            break
    s = lines[j].rstrip("。，")
    w = mask(s, 50, 0, 1).width
    ImageDraw.Draw(im).rectangle((930 - w / 2, 938, 990 + w / 2, 1038), fill="#060a0b")
    label(im, 960, 985, s, 50, P, 0, 1)
    return im
