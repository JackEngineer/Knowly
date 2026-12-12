"""桌面终端、机械翻牌、固定角标。所有位置按 1920 × 1080 计算。"""

from functools import lru_cache
from math import sin, cos, pi, exp
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageColor
from audio import root, here
from film import mask, P, G, B
from grid import field
from motion import smooth, spring

assets = root / "video/brand/malou-b2/assets"
computer = root / ".knowly/atelier/final"
lesson = int(here.parent.name.split("-")[0])
gold = "#ffbe67"
ink = "#0c1e23"
sheet = Image.open(assets / "typing-avatar-frames.png")
typeface = str(assets / "fonts/ZCOOLKuaiLe-Regular.ttf")


def paste(img, layer, x, y):
    img.paste(layer, (round(x), round(y)), layer)


def type_on(img, x, y, text, size, color=P, face=0, stroke=0):
    m = mask(str(text), size, face, stroke)
    box = (round(x - m.width / 2), round(y - m.height / 2))
    img.paste(color, box + (box[0] + m.width, box[1] + m.height), m)


@lru_cache(16)
def tag(index):
    mark = Image.new("RGBA", (283, 84))
    d = ImageDraw.Draw(mark)
    d.rounded_rectangle(
        (1, 1, 280, 82), 41, fill=(5, 22, 27, 228), outline="#486866", width=2
    )
    d.ellipse((7, 7, 77, 77), fill=P, outline=gold, width=2)
    sprite = sheet.crop((index * 250, 0, index * 250 + 250, 228)).resize(
        (72, 66), Image.Resampling.LANCZOS
    )
    circle = Image.new("L", sprite.size)
    ImageDraw.Draw(circle).ellipse((3, 0, 68, 65), fill=255)
    mark.paste(sprite, (6, 9), circle)
    type_on(mark, 173, 41, "吗喽小李", 44)
    return mark


@lru_cache(1)
def number():
    mark = Image.new("RGBA", (201, 72))
    d = ImageDraw.Draw(mark)
    d.rounded_rectangle(
        (1, 1, 199, 70), 34, fill=(5, 22, 27, 228), outline="#486866", width=2
    )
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
    paste(im, tag(frame * 10 // 24 % 16), 54, 28)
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


@lru_cache(4)
def raised(ch):
    # 字形距离场形成铣削倒角。高光只走字面，不扫过字幕。
    font = ImageFont.truetype(typeface, 215)
    m = Image.new("L", (250, 272))
    ImageDraw.Draw(m).text(
        (125, 117), ch, font=font, anchor="mm", fill=255, stroke_width=3
    )
    m = m.crop(m.getbbox())
    m = m.resize((207, 194), Image.Resampling.LANCZOS)
    im = Image.new("RGBA", (243, 246))
    for i in range(19, 0, -1):
        im.paste(
            "#412412" if i > 16 else "#ac5b22" if i > 4 else "#ef9e47",
            (14 + i // 3, 14 + i, 221 + i // 3, 208 + i),
            m,
        )
    face = np.array(
        gradient(207, 194, ["#fffbe4", "#ffefbd", "#ffca78"], 1.7), np.float32
    )
    dist = cv2.distanceTransform(np.uint8(np.asarray(m) > 100), cv2.DIST_L2, 5)
    dx, dy = np.gradient(cv2.GaussianBlur(np.minimum(dist, 5), (5, 5), 1))
    face += (dx * 65 + dy * 38)[:, :, None]
    im.paste(Image.fromarray(np.uint8(face.clip(0, 255))), (14, 14), m)
    return im


@lru_cache(48)
def terminal(index):
    return Image.open(computer / f"crt{index:02d}.png").convert("RGBA")


def computer_scene(f, closing=False):
    im = studio(f)
    d = ImageDraw.Draw(im)
    # 镜头推近键盘，回到桌面全景。开机时键盘先行亮起。
    intro = 1 if closing else smooth(f / 35)
    t = 1 if closing else smooth((f - 24) / 34)
    x = 464 + 425 * (1 - t)
    for i in range(3):
        a = round(x)
        yy = 819 + i * 11
        d.ellipse(
            (a - 395, yy - 52, a + 395, yy + 52),
            fill="#071517" if i == 0 else None,
            outline=["#365456", "#183337", "#143135"][i],
            width=2,
        )
    phase = 32 + (max(0, f - 32) * 10 // 24) % 16
    crt = terminal(phase if closing or f >= 32 else f)
    side = round(890 + 248 * (1 - intro) + 13 * sin(f * 0.043))
    crt = crt.resize((side, side), Image.Resampling.LANCZOS)
    if not closing and f < 22:
        crt = crt.point(
            [round(a * (0.23 + 0.77 * smooth(f / 21))) for a in range(256)] * 3
            + list(range(256))
        )
    paste(im, crt, x - side / 2, 486 - side / 2)
    if closing or f >= 45:
        left = 855
        yy = 467 if not closing else 414
        # 源码提示符与署名共享基线，打字动作落在本人问候上。
        for j in range(3):
            a = left + 15 + j * 27
            d.ellipse((a, yy - 206, a + 14, yy - 192), fill=[gold, "#f7794b", G][j])
        d.line(
            (
                left + 108,
                yy - 199,
                round(left + 108 + 771 * (1 if closing else smooth((f - 45) / 9))),
                yy - 199,
            ),
            fill="#396364",
            width=2,
        )
        count = 0
        for j, ch in enumerate("吗喽小李"):
            age = f - 54 - j * 6
            if not closing and age < 0:
                continue
            count += 1
            q = 1 if closing else spring(age / 18)
            glyph = raised(ch)
            if not closing and 86 < f < 120:
                arr = np.array(glyph)
                gy, gx = np.ogrid[:246, :243]
                v = (gx + 222 * j + 0.39 * gy - (f - 89) * 36) / 48
                arr[:, :, :3] = np.minimum(
                    255, arr[:, :, :3] + (np.exp(-v * v) * 54)[:, :, None]
                )
                glyph = Image.fromarray(arr)
            paste(im, glyph, left + 222 * j, yy - 116 + round(85 * (1 - q)))
        if not closing:
            pos = left + 222 * count + 10
            if f < 87 or f % 24 < 12:
                d.rounded_rectangle((pos, yy - 82, pos + 14, yy + 97), 6, fill=G)
            # 对应键盘的回车键。键帽下沉后释放。
            press = smooth((f - 85) / 4) - smooth((f - 90) / 6)
            dist = round(13 * press)
            d.line((left + 15, yy + 221, left + 697, yy + 221), fill="#396364", width=2)
            d.rounded_rectangle(
                (left + 733, yy + 172, left + 878, yy + 274), 18, fill="#106455"
            )
            d.rounded_rectangle(
                (left + 733, yy + 166 + dist, left + 878, yy + 260 + dist), 18, fill=G
            )
            a, b = left + 805, yy + 216 + dist
            d.line(
                [(a + 30, b - 22), (a + 30, b + 4), (a - 25, b + 4)], fill=ink, width=10
            )
            d.polygon([(a - 9, b - 17), (a - 9, b + 25), (a - 39, b + 4)], fill=ink)
            if 95 <= f <= 120:
                r = round(left + 697 - (f - 95) / 25 * 680)
                d.line((r, yy + 221, r + 33, yy + 221), fill=G, width=6)
        else:
            actions(im, f)
    if not closing and f >= 124:
        transition(im, (f - 124) / 20)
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


def actions(im, f):
    d = ImageDraw.Draw(im)
    for i, (ch, at) in enumerate(zip(["收藏", "关注", "赞"], [136, 149, 158])):
        x = 870 + i * 301
        y = (
            611
            + round(72 * (1 - spring((f - 12 * i) / 22)))
            + round(9 * exp(-(((f - at + 1) / 2) ** 2)))
        )
        if f < 12 * i:
            continue
        d.rounded_rectangle(
            (x, y, x + 272, y + 104), 27, fill="#0e2c32", outline="#538983", width=3
        )
        if f >= at:
            d.rounded_rectangle((x, y, x + 272, y + 103), 27, fill=gold)
        c = ink if f >= at else P
        type_on(im, x + 158, y + 50, ch, 51, c)
        if i == 0:
            d.polygon(
                [
                    (
                        x + 53 + int(sin(j * pi / 5) * (26 if j % 2 == 0 else 12)),
                        y + 50 - int(cos(j * pi / 5) * (26 if j % 2 == 0 else 12)),
                    )
                    for j in range(10)
                ],
                fill=c,
            )
        elif i == 1:
            d.line((x + 31, y + 50, x + 75, y + 50), c, 9)
            d.line((x + 53, y + 28, x + 53, y + 72), c, 9)
        else:
            d.polygon(
                [
                    (
                        x + 65 + int(1.65 * 16 * sin(a) ** 3),
                        y
                        + 49
                        - int(
                            1.65
                            * (
                                13 * cos(a)
                                - 5 * cos(2 * a)
                                - 2 * cos(3 * a)
                                - cos(4 * a)
                            )
                        ),
                    )
                    for a in np.linspace(0, 2 * pi, 100)
                ],
                fill=c,
            )
    if 106 <= f < 179:
        x = (
            995
            + 560 * (1 - smooth((f - 106) / 26))
            + 301 * smooth((f - 137) / 9)
            + 301 * smooth((f - 150) / 7)
            + 570 * smooth((f - 161) / 17)
        )
        y = 684 + 490 * (1 - smooth((f - 106) / 26)) + 500 * smooth((f - 161) / 17)
        pts = [
            (x + a, y + b)
            for a, b in [
                (0, 0),
                (7, 71),
                (26, 55),
                (45, 87),
                (60, 78),
                (41, 47),
                (68, 42),
                (0, 0),
            ]
        ]
        d.polygon(pts, fill=P)
        d.line(pts, ink, 5)
    if f >= 178:
        width = round(420 * smooth((f - 178) / 16))
        d.line((1307 - width, 802, 1307 + width, 802), fill=G, width=4)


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
