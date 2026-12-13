"""关键词天平。所有数字取自实验快照，所有运动以当前帧和录音定位点求值。"""

from bisect import bisect_right
from functools import lru_cache
import json
from math import pi, sin, cos

import cv2
import numpy as np
from PIL import Image, ImageDraw
import timeline as t
from timeline import events, phrase
from stage import (
    field,
    text,
    paste,
    finish,
    step,
    slide,
    chalk,
    white,
    orange,
    mint,
    slate,
    ink,
    oxide,
    sea,
    stock,
    asset,
    scale,
    rotate,
    sheet,
    edge,
    shade,
)
from balance import balance, swing
from malou_pixel.artwork import scene

beats = [
    events.hook,
    events.ask,
    events.query,
    events.weigh,
    events.title,
    events.define,
    events.sum,
    events.six,
    events.split,
    events.either,
    events.chosen,
    events.longHits,
    events.shortHits,
    events.pg,
    events.pgWon,
    events.replace,
    events.bmWon,
    events.compare,
    events.narrow,
    events.common,
    events.rare,
    events.idf,
    events.doc,
    events.weight,
    events.both,
    events.extra,
    events.isolate,
    events.assume,
    events.once,
    events.twice,
    events.thrice,
    events.diminishing,
    events.saturate,
    events.spread,
    events.firstLength,
    events.secondLength,
    events.focus,
    events.inspect,
    events.revenue,
    events.margin,
    events.combine,
    events.deficit,
    events.winner,
    events.parameter,
    events.dial,
    events.predict,
    events.result,
    events.paraphrase,
    events.empty,
    events.exact,
    events.diagnose,
    events.debug,
    events.source,
    events.excerpt,
    events.expiry,
    events.synonyms,
    events.tryCode,
]
report = json.loads((t.lesson / "实验/实验回读.json").read_text())
bm = report["bm25"]
docs = {
    int(row[0]): row[1:]
    for row in (
        s.split() for s in (t.lesson / "实验/分词.txt").read_text().splitlines()
    )
}
pair = [54, 55]
scores = {r["id"]: r for r in bm["main"]}
times = [a for a, b, c in t.cues]


tones = [orange, mint]
colors = [oxide, sea]
note, binword = report["query"]


def line(im, x, y, u, v, c=chalk, w=2):
    ImageDraw.Draw(im).line((round(x), round(y), round(u), round(v)), c, w)


def plus(im, x, y, r, c=chalk, w=4):
    line(im, x - r, y, x + r, y, c, w)
    line(im, x, y - r, x, y + r, c, w)


def parts(doc, f):
    values = scores[doc]["contributions"]
    a = step(f, phrase(39, 1 if doc == 54 else 3) - 5, 14)
    b = step(f, events.combine + 4 * (doc - 54), 21)
    return values[binword] * a, values[note] * b


def twin(im, f, n):
    if n == 1:
        a = swing(f, phrase(1, 1))
        z = 0.828 + 0.014 * (1 - slide(f, 0, 30)) + 0.008 * step(f, 62, 35)
        x = 960
        y = 650
    elif n == 4:
        a = swing(f, phrase(4, 1) - 1) * 0.91
        z = 0.842 + 0.022 * (1 - slide(f, events.weigh, 25))
        x, y = 960, 651
    else:
        a = 0.147 if n == 43 else -0.5 * (swing(f, events.result) + 0.147)
        z = 0.824 + 0.014 * step(f, events.result, 93)
        x, y = 960, 651
    for i, (u, v) in enumerate(balance(im, x, y, z, a)):
        color = tones[i]
        if n == 1:
            text(im, u - 30, v - 438 * z, [4, 2][i], 192, color, "cond")
            text(im, u + 68, v - 399 * z, "次", 54, chalk)
        elif n == 4:
            text(im, u, v - 395 * z, [note, binword][i], 91, color)
        else:
            s = bm["main" if n == 43 else "b_zero"]
            score = next(v["score"] for v in s if v["id"] == pair[i])
            text(im, u, v - 458 * z, format(score, ".3f"), 134, color, "num")
            text(im, u, v - 354 * z, str(pair[i]) + " 号", 45, chalk)
    if n == 1:
        w = step(f, phrase(1, 1), 12)
        text(im, 960, 292, "?", 195, chalk, "cond", opacity=w)
    elif n == 47:
        text(im, 960, 223, "b = 0", 69)
        text(im, 960, 353, "54 号领先", 87, orange, opacity=step(f, events.result, 13))
    elif n == 43:
        text(im, 960, 282, "55 号领先", 85, mint, opacity=slide(f, phrase(43, 1), 13))


@lru_cache(4)
def rulebar(hue):
    # 发丝纹面，明暗交界线与主光源方向一致
    y, x = np.mgrid[0:96, 0:1152]
    array = np.array([int(hue[i : i + 2], 16) for i in (1, 3, 5)])
    brightness = (
        0.80
        + 0.16 * np.cos(y / 92 * 2.8)
        + 0.09 * np.sin(x / 111 + y / 300)
        + 0.11 * np.exp(-(((x - 260) / 120) ** 2))
    )
    v = brightness[:, :, None] * array
    v += np.random.default_rng(9).normal(0, 3, (96, 1, 1))
    v[:3] += 47
    v[-8:] *= 0.53
    return Image.fromarray(v.clip(0, 255).astype("uint8"))


def scores_scene(im, f, n):
    extra = step(f, events.combine, 20)
    margin = n in (40, 42)
    highlighted = n == 40 and f >= phrase(40, 1) or n == 42 and f >= phrase(42, 1)
    title = binword if n < 41 else "回收站  +  笔记"
    text(im, 158, 228, title, 86, chalk, align=-1)
    if margin:
        term = binword if n == 40 else note
        diff = abs(
            scores[54]["contributions"][term] - scores[55]["contributions"][term]
        )
        author = 55 if n == 40 else 54
        opacity = slide(f, phrase(n, 1) - 2, 9)
        text(
            im, 1480, 234, str(author) + " 号多得", 48, slate, align=1, opacity=opacity
        )
        text(
            im,
            1780,
            222,
            "+%.2f" % diff,
            120,
            tones[author - 54],
            "num",
            1,
            opacity=opacity,
        )
    elif n < 41:
        text(
            im,
            1772,
            226,
            "单词得分",
            50,
            slate,
            align=1,
            opacity=slide(f, events.inspect + 15, 18),
        )
    else:
        text(im, 1772, 226, "总分", 52, slate, align=1)
    x0 = 350
    unit = 644
    for j in range(91):
        if j > 91 * slide(f, events.inspect, 49):
            continue
        x = x0 + unit * j / 50
        line(im, x, 371, x, 371 - (24 if j % 10 == 0 else 11), "#7e8b8f", 2)
        if j % 20 == 0:
            text(im, x, 318, "%g" % (j / 50), 31, slate, "book")
    for i, doc in enumerate(pair):
        a, b = parts(doc, f)
        y = 465 + i * 256
        inkcolor = tones[i]
        text(
            im,
            211,
            y + 3,
            doc,
            113,
            inkcolor,
            "cond",
            opacity=slide(f, events.inspect + 7 * i, 15),
        )
        line(
            im,
            x0,
            y + 47,
            x0 + 1.80 * unit * slide(f, events.inspect + 7 * i, 40),
            y + 47,
            "#50565c",
        )
        for val, prev, c in [(a, 0, inkcolor), (b, a, "#ffcf72")]:
            if val > 0:
                l = x0 + round(prev * unit)
                width = round(val * unit)
                if width > 1:
                    im.paste(rulebar(c).crop((0, 0, width, 96)), (l, y - 48))
        if a > 0:
            text(im, 1768, y, "%.2f" % (a + b), 124, white, "num", 1)
            if extra > 0:
                text(
                    im,
                    x0 + unit * a - 8,
                    y + 96,
                    "%.2f" % a,
                    49,
                    inkcolor,
                    "bold",
                    1,
                    opacity=extra,
                )
                text(
                    im,
                    x0 + unit * a + 24,
                    y + 96,
                    "+ %.2f" % scores[doc]["contributions"][note],
                    49,
                    "#ffcf72",
                    "bold",
                    -1,
                    opacity=extra,
                )
        else:
            text(
                im,
                1768,
                y,
                "?",
                118,
                slate,
                "num",
                1,
                opacity=slide(f, events.inspect + 22 + i * 9, 12),
            )
    if n == 40:
        a, b = [x0 + unit * parts(doc, f)[0] for doc in pair]
        d = step(f, events.margin, 18)
        for x in [a, b]:
            for k in range(round(10 * d)):
                line(im, x, 526 + 15 * k, x, 534 + 15 * k, slate, 2)
        line(im, a, 596, a + (b - a) * d, 596, mint, 4)
    if highlighted and n == 42:
        for i, doc in enumerate(pair):
            x = x0 + unit * parts(doc, f)[0]
            line(
                im,
                x,
                596 + i * 256,
                x + unit * parts(doc, f)[1],
                596 + i * 256,
                "#ffcf72",
                3,
            )


def dial(im, f, n):
    moved = step(f, phrase(45, 1) + 3, 34) if n != 57 else step(f, phrase(57, 1), 25)
    b = bm["b"] * (1 - moved)
    zoom = (
        1 - step(f, events.parameter, 66)
        if n != 57
        else 0.2 * (1 - slide(f, events.tryCode, 18))
    )
    radius = 363 + 380 * zoom
    x, y = 1320 + 160 * zoom, 526 + 80 * zoom
    paste(im, shade(1320, 961, 255), x + 35, y + 57)

    def at(angle, r):
        return x + r * sin(angle), y - r * cos(angle)

    theta = (b - 0.5) * pi * 1.42
    for j in range(101):
        a = (j / 100 - 0.5) * pi * 1.42
        major = j % 25 == 0
        c = orange if j <= round(b * 100) else "#829198"
        line(
            im,
            *at(a, radius + 9),
            *at(a, radius + (46 if major else 26 if j % 5 == 0 else 17)),
            c,
            5 if major else 2,
        )
        if major:
            u, v = at(a, radius + 86)
            if 47 < v < 847 and 810 < u < 1855:
                text(
                    im,
                    u,
                    v,
                    "%g" % (j / 100),
                    43,
                    chalk,
                    "num",
                    opacity=step(v, 47, 36),
                )
    knob = asset("knob")
    paste(im, scale(knob, radius * 2.18 / knob.width), x, y)
    p, q = at(theta, radius * 0.47), at(theta, radius * 0.774)
    line(im, *p, *q, "#0e1416", 22)
    line(im, *p, *q, orange, 14)
    text(im, x, y, "b", 127, chalk, "bold")
    u = 129 - 55 * zoom
    text(im, u, 279, "长度修正", 70, chalk, align=-1)
    line(im, u + 5, 366, u + 510, 366, "#667076", 2)
    text(im, u - 7, 552, ("%.2f" % b if b else "0"), 291, orange, "num", -1)
    if n == 57:
        text(im, u, 791, "代码见置顶评论", 53, slate, align=-1)
    else:
        text(
            im,
            u,
            788,
            "k₁   =   1.2",
            54,
            slate,
            "plain",
            -1,
            opacity=step(f, events.dial, 15),
        )


def guess(im, f):
    start = events.result - 60
    p = (f - start) / 20
    for j in range(60):
        a = j / 30 * pi
        c = orange if j <= round(max(0, p) * 20) else "#5b676b"
        r = 319 - 30 * slide(f, events.predict, 16)
        line(
            im,
            960 + r * sin(a),
            506 - r * cos(a),
            960 + (r + 16 + (25 if j % 5 == 0 else 0)) * sin(a),
            506 - (r + 16 + (25 if j % 5 == 0 else 0)) * cos(a),
            c,
            7 if j % 5 == 0 else 3,
        )
    value = "?" if f < start else str(3 - int(p))
    size = 362 if p < 0 else 333 + round((1 - slide(p % 1, 0, 0.59)) * 87)
    text(im, 960, 502, value, size, chalk, "cond")
    for i, doc in enumerate(pair):
        x = 377 + i * 1166
        text(im, x, 479, doc, 210, tones[i], "cond")
        text(im, x, 634, "号", 49, slate)


def body(f):
    n = bisect_right(beats, f)
    im = field(int(n in (2, 3, 8, 9, 12, 14, 15, 22, 33, 44, 45, 53, 57)), f)
    if n in (1, 4, 43, 47):
        twin(im, f, n)
    elif 38 <= n <= 42:
        scores_scene(im, f, n)
    elif n in (44, 45, 57):
        dial(im, f, n)
    elif n == 46:
        guess(im, f)
    else:
        editorial(im, f, n)
    # 短语间共用同一条镜头轨道，焦点取读者正在追踪的字、刻度或书页。
    for first, last, zoom, cx, cy in [
        (2, 2, 0.053, 769, 443),
        (7, 7, 0.063, 951, 462),
        (9, 9, 0.056, 577, 440),
        (12, 12, 0.061, 1368, 435),
        (13, 13, 0.061, 1368, 585),
        (14, 15, 0.041, 1237, 380),
        (16, 17, 0.046, 1169, 418),
        (18, 18, 0.081, 960, 476),
        (22, 24, 0.043, 1150, 440),
        (25, 27, 0.049, 1079, 505),
        (28, 28, 0.037, 767, 448),
        (29, 33, 0.047, 1032, 479),
        (37, 37, 0.062, 868, 596),
        (48, 49, 0.074, 795, 455),
        (50, 51, 0.058, 1232, 602),
        (52, 52, 0.064, 983, 473),
        (53, 53, 0.041, 553, 432),
        (54, 54, 0.095, 566, 636),
        (56, 56, 0.048, 768, 505),
    ]:
        if first <= n <= last:
            progress = step(f, beats[first - 1], beats[last] - beats[first - 1])
            m = cv2.getRotationMatrix2D((cx, cy), 0, 1 + zoom * progress)
            im = Image.fromarray(cv2.warpAffine(np.asarray(im), m, im.size))
            break
    return im


def frame(f):
    if t.cut <= f < t.cut + t.intro:
        im = scene("intro", f - t.cut)
    elif f >= t.outro:
        im = scene("outro", f - t.outro)
    else:
        im = body(f)
    i = bisect_right(times, f) - 1
    sub = t.cues[i][2] if i >= 0 and f < t.cues[i][1] else ""
    return finish(im, f, sub)


@lru_cache(1)
def volume():
    # 把油墨按书壳的真实角点投影；保留布纹与原来受光。
    cover = asset("book").copy()
    pts = json.loads((stock / "book.json").read_text())["cover"]
    plate = Image.new("RGBA", (820, 1220))
    text(plate, 67, 179, "知笺", 185, ink, "song", -1)
    text(plate, 75, 361, "使用说明", 79, ink, "song", -1)
    line(plate, 78, 466, 745, 466, ink, 5)
    # 翻开的书页形标志，每页绕同一条书脊展开
    d = ImageDraw.Draw(plate)
    for i in range(16):
        a = i * 0.154 - 0.31
        u, v = 433 + 275 * sin(a), 1003 - 275 * cos(a)
        d.polygon(
            [(376, 1039), (u - 112, v - 131), (u + 9, v - 112), (460, 998)], fill=oxide
        )
        line(plate, 403, 1028, u + 9, v - 112, "#f7e7cf", 4)
    line(plate, 78, 1090, 745, 1090, ink, 4)
    text(plate, 78, 1140, "第四章", 34, ink, "cn", -1)
    text(plate, 748, 1140, "找回误删的笔记", 34, ink, "cn", 1)
    matrix = cv2.getPerspectiveTransform(
        np.float32([(0, 0), (820, 0), (820, 1220), (0, 1220)]), np.float32(pts)
    )
    stamp = cv2.warpPerspective(np.asarray(plate), matrix, cover.size)
    rgba = np.array(cover)
    mask = stamp[:, :, 3:4].astype("float32") / 255
    rgba[:, :, :3] = (rgba[:, :, :3] * (1 - mask * (1 - stamp[:, :, :3] / 255))).astype(
        "uint8"
    )
    return Image.fromarray(rgba)


def show_book(im, x, y, height):
    paste(im, shade(855, 320, 222), x - 92, y + 0.37 * height)
    paste(im, scale(volume(), height / volume().height), x, y)


def question(im, f, n):
    p = slide(f, events.ask, 25)
    q = slide(f, events.query, 23)
    x = 1350 + 290 * (1 - p) + 1100 * q
    show_book(im, x, 526 + 43 * (1 - p), 826 + 60 * (1 - p) + 12 * q)
    if n == 2:
        for j, (s, c, when) in enumerate(
            [
                ("删掉的笔记", chalk, events.ask),
                ("在回收站", chalk, phrase(2, 1)),
                ("能放多久？", orange, phrase(2, 2)),
            ]
        ):
            alpha = slide(f, when, 12)
            text(
                im,
                142 + 50 * (1 - alpha),
                298 + j * 197,
                s,
                148 if j != 1 else 124,
                c,
                align=-1,
                opacity=alpha,
            )
        return
    for i, (s, when) in enumerate([(note, phrase(3, 1)), (binword, phrase(3, 2))]):
        u = [575, 1306][i] - 212 * (1 - q)
        reveal = slide(f, when, 14)
        text(
            im,
            u,
            479 + 42 * (1 - reveal),
            s,
            191,
            chalk if not reveal else tones[i],
            opacity=0.4 + 0.6 * reveal,
        )
        line(im, u - 171 * reveal, 648, u + 171 * reveal, 648, tones[i], 10)
    line(im, 943, 356, 878, 652, slate, 3)


@lru_cache(4)
def typeblock():
    letters = [asset("glyph-" + c) for c in "BM25"]
    return letters, sum(l.width for l in letters) + 66


def logo(im, f, n):
    letters, width = typeblock()
    travel = slide(f, events.title, 35)
    defn = slide(f, events.define, 21)
    z = (1575 - 194 * defn + 1350 * (1 - travel)) / width
    x = 960 - width * z / 2 + 350 * (1 - travel)
    for i, obj in enumerate(letters):
        u = slide(f, events.title + i * 5, 19)
        v = x + obj.width * z / 2
        y = 495 - 90 * defn + (-1) ** i * 335 * (1 - u)
        paste(im, shade(611, 121, 231), v, y + 0.515 * z * obj.height)
        paste(im, scale(obj, z), v, y)
        x += z * (obj.width + 22)
    if defn:
        text(
            im,
            960,
            730 + 35 * (1 - defn),
            "关键词检索的打分算法",
            70,
            chalk,
            opacity=defn,
        )
        for x in (349, 1571):
            line(im, x - 90 * defn, 730, x + 90 * defn, 730, orange, 4)


def formula(im, f):
    b = step(f, phrase(7, 1) - 3, 12)
    c = step(f, phrase(7, 2) - 2, 14)
    for i, s in enumerate([note, binword]):
        x = 475 + 912 * i + (-1) ** i * 119 * b
        text(im, x, 459 - 66 * c, s, 155, tones[i])
        text(im, x, 614 - 66 * c, "得分", 60, slate)
    plus(im, 877, 471 - 66 * c, 48 * b, chalk, 13)
    text(im, 940, 769, "合计分高的排在前面", 70, chalk, opacity=c)


@lru_cache(36)
def folio(doc, hot):
    # 同册的六段原文按编号制成错落的书页，露出书眉与命中词。
    w, h = 394, 537
    page = sheet(w, h)
    color = oxide if doc != 55 else sea
    line(page, 29, 39, 365, 39, ink, 3)
    text(page, 26, 131, doc, 172, color if hot else ink, "cond", -1)
    line(page, 30, 221, 364, 221, ink, 2)
    words = docs[doc]
    s = (
        hot
        if hot and hot in words
        else next((w for w in words if w in report["query"]), words[0])
    )
    start = words.index(s)
    if not hot:
        s = ["创建", "整理", "搜索", "找回", "回收站", "离线"][doc - 51]
        start = words.index(s)
    text(page, 26, 294, s, 68, color if hot else ink, "song", -1)
    data = "".join(words[start + 1 :])[:27]
    for i in range(3):
        if data[9 * i : 9 * i + 9]:
            text(page, 30, 378 + i * 46, data[9 * i : 9 * i + 9], 31, ink, "song", -1)
    return page.convert("RGBA")


def index(im, f, n):
    cold = n in (8, 19)
    word = note if n == 20 else binword if n >= 21 else ""
    onset = {
        8: events.six,
        10: phrase(10, 1),
        11: phrase(10, 1),
        19: events.narrow,
        20: phrase(20, 1),
        21: phrase(21, 1),
    }.get(n, events.rare)
    if n < 19:
        label = "知笺使用说明" if n == 8 else "笔记   /   回收站"
        count = 6 if n == 8 or f < onset else 5
        suffix = "段原文" if n == 8 or f < onset else "段入围"
    else:
        label = word or "哪个词更少见？"
        count = bm["df"][word] if word else 6
        suffix = "段命中" if word else "段原文"
    text(im, 157, 216, label, 92, chalk, align=-1)
    text(
        im,
        1558,
        217,
        count,
        155,
        orange if count == 5 else mint if count == 2 else chalk,
        "cond",
        1,
    )
    text(im, 1593, 239, suffix, 49, slate, align=-1)
    for j, doc in enumerate(docs):
        let = step(f, onset + j * 2, 13)
        enter = (
            slide(f, events.six + j * 3, 18)
            if n == 8
            else slide(f, events.narrow + j * 3, 17) if n == 19 else 1
        )
        inrange = any(w in docs[doc] for w in ([word] if word else report["query"]))
        live = not cold and inrange
        chosen = step(f, phrase(11, 1), 22) if n == 11 else 0
        x = 304 + j * 252 + 140 * (1 - enter)
        y = 627 + 740 * (1 - enter) + (j - 2.5) ** 2 * 6
        if n == 21 and doc in pair:
            x -= 237 * let
        if n == 21 and doc == 56:
            continue
        if n == 21 and not inrange and note in docs[doc]:
            y += 710 * let
        elif not inrange and not cold:
            y += 770 * let
        elif live:
            y -= 35 * let
        if chosen:
            x += (-235 if doc in pair else 0) * chosen
            y += (-12 if doc in pair else 811) * chosen
        hot = (
            (word if word else (note if doc != 55 else binword))
            if live and let > 0.08
            else ""
        )
        src = folio(doc, hot)
        if live and let > 0 and doc in pair and n == 11:
            src = src.copy()
            line(src, 28, 39, 366, 39, colors[doc - 54], 12)
        if y < 982:
            tilt = (2.5 - j) * 2.3
            if y > 718:
                paste(im, rotate(src, tilt), x, y, opacity=1 - step(y, 718, 254))
            else:
                edge(im, x, y, src, tilt)


def split(im, f):
    p = slide(f, events.split, 18)
    q = slide(f, phrase(9, 1), 17)
    text(im, 153, 236, "55 号原文", 71, mint, align=-1)
    tiles = docs[55][:5]
    widths = [(len(s) * 124 + 46) for s in tiles]
    gap = 26 * p
    x = 960 - (sum(widths) + gap * 4) / 2
    for j, (s, width) in enumerate(zip(tiles, widths)):
        piece = sheet(width, 251).convert("RGBA")
        if j == 0:
            line(piece, 23, 220, 23 + (width - 46) * q, 220, oxide, 9)
        text(piece, width / 2, 124, s, 123, oxide if j == 0 and q else ink, "song")
        edge(im, x + width / 2, 525 - (q * 52 if j == 0 else 0), piece, 0)
        x += width + gap
    if q:
        text(
            im,
            960 - (sum(widths) + gap * 4) / 2 + widths[0] / 2,
            718,
            "一个词",
            63,
            chalk,
            opacity=q,
        )


def hit(im, f, n):
    doc = 54 if n == 12 else 55
    col = tones[doc - 54]
    words = [w for w in docs[doc] if w in report["query"]]
    p = slide(f, beats[n - 1], 20)
    text(im, 349, 475 + 47 * (1 - p), doc, 407, col, "cond")
    text(im, 340, 718, "号原文", 59, chalk)
    timespan = phrase(n, 1)
    for j, w in enumerate(words):
        when = (
            (timespan + 9 * j if w == note else phrase(12, 2))
            if n == 12
            else timespan + 9 * j
        )
        a = slide(f, when, 11)
        y = 505 + (j - (len(words) - 1) / 2) * 161
        x = 755
        line(im, x, y + 76, 1753, y + 76, "#4c5357")
        text(
            im,
            x,
            y,
            "第 %d 词"
            % (1 + [k for k, s in enumerate(docs[doc]) if s in report["query"]][j]),
            42,
            slate,
            align=-1,
            opacity=a,
        )
        text(im, x + 537, y + 25 * (1 - a), w, 94, chalk, opacity=a)
        if a:
            plus(im, 1708, y, 16 * a, col, 5)


def race(im, f, n):
    b = slide(f, events.bmWon, 24)
    pg = report["postgres"]["main"]
    rank = [r["id"] for r in pg]
    if n == 18:
        for i, label in enumerate(["全文检索", "BM25"]):
            x = 506 + i * 908
            text(im, x, 256, label, 92, slate)
            doc = [rank[0], bm["main"][0]["id"]][i]
            text(im, x, 548, doc, 410, tones[doc - 54], "cond")
            text(im, x, 778, "第 1 名", 57, white, opacity=slide(f, phrase(18, 1), 12))
        line(im, 960, 217, 960, 826, "#58636b")
        return
    restore = n == 15 and f >= phrase(15, 1)
    expiry = n == 17 and f >= phrase(17, 1)
    swap = n == 16 and f >= phrase(16, 1)
    algo = "BM25" if n == 17 or swap else "全文检索"
    text(im, 144, 221, algo, 103, chalk, align=-1)
    if n in (14, 16):
        for j, doc in enumerate(rank):
            x = 775 + 214 * j
            u = slide(f, beats[n - 1] + 3 * j, 13)
            text(
                im,
                x,
                225 + 30 * (1 - u),
                doc,
                81,
                tones[j] if j < 2 else slate,
                "cond",
                opacity=u * (1 - step(f, phrase(16, 1) - 11, 10)),
            )
    line(im, 154, 312, 1766, 312, "#727575")
    for i, doc in enumerate(pair):
        u = i + (1 - 2 * i) * b
        y = 461 + 245 * u
        reveal = slide(f, events.pg + i * 7, 22)
        x = 200 + 112 * (1 - reveal) + (388 * sin(pi * b) if not i else 0)
        text(im, x, y, doc, 226, tones[i], "cond", -1, opacity=reveal)
        if not swap:
            val = "%.3f" % scores[doc]["score"] if n == 17 else "%.5f" % pg[i]["score"]
            text(
                im,
                1758,
                y,
                val,
                113,
                white if u < 0.5 else slate,
                "num",
                1,
                opacity=1 - sin(pi * b) if n == 17 else reveal,
            )
        if (i == 0 and restore) or (i == 1 and expiry):
            q = slide(f, phrase(n, 1), 14)
            s = "选中误删的笔记" if restore else "只保留删除未满 30 天的笔记"
            text(im, 503, y - 42, s, 60, chalk, "song", -1, 760, q)
            text(
                im,
                503,
                y + 47,
                "再点「恢复」" if restore else "到期后系统会自动清除",
                54,
                tones[i],
                align=-1,
                opacity=q,
            )
    if n in (15, 17) and not (restore or expiry):
        text(im, 965, 464, "排第一", 85, chalk, opacity=step(f, beats[n - 1] + 10, 10))


def editorial(im, f, n):
    if n in (2, 3):
        question(im, f, n)
    elif n in (5, 6):
        logo(im, f, n)
    elif n == 7:
        formula(im, f)
    elif n in (8, 10, 11, 19, 20, 21):
        index(im, f, n)
    elif n == 9:
        split(im, f)
    elif n in (12, 13):
        hit(im, f, n)
    elif 14 <= n <= 18:
        race(im, f, n)
    elif 22 <= n <= 24:
        rarity(im, f, n)
    elif 25 <= n <= 27:
        duplicates(im, f, n)
    elif 28 <= n <= 33:
        frequency(im, f, n)
    elif 34 <= n <= 37:
        lengths(im, f, n)
    elif 48 <= n <= 52 or n == 56:
        miss(im, f, n)
    elif 53 <= n <= 55:
        reading(im, f, n)
    else:
        raise ValueError(n)


def rarity(im, f, n):
    q = slide(f, phrase(22, 1), 14)
    count = slide(f, events.doc, 22)
    p = slide(f, events.weight, 24)
    text(im, 147, 222, "IDF", 122, orange, "cond", -1, opacity=q)
    text(im, 373, 231, "逆文档频率", 70, chalk, align=-1, opacity=q)
    if n == 23:
        text(im, 1751, 224, "一段算一篇", 58, slate, align=1, opacity=count)
    if n == 24:
        text(im, 1751, 224, "权重", 58, slate, align=1, opacity=p)
    for i, s in enumerate([note, binword]):
        y = 456 + 256 * i
        text(im, 153, y, s, 104, tones[i], align=-1)
        for j, doc in enumerate(docs):
            a = slide(f, events.idf + 3 * j, 14)
            x = 669 + j * 123 - 94 * p
            match = s in docs[doc]
            h = 120 if match else 42
            c = tones[i] if match else "#586367"
            d = ImageDraw.Draw(im)
            yy = y + 60 - h * a
            d.rectangle((x - 42, yy, x + 41, y + 60), c)
            if a > 0:
                d.polygon(
                    [
                        (x + 41, yy),
                        (x + 51, yy - 10),
                        (x + 51, y + 50),
                        (x + 41, y + 60),
                    ],
                    fill=colors[i] if match else "#31383b",
                )
                d.polygon(
                    [(x - 42, yy), (x + 41, yy), (x + 51, yy - 10), (x - 32, yy - 10)],
                    fill=chalk if match else "#767e81",
                )
            if n == 23 and match:
                text(
                    im,
                    x,
                    y,
                    doc,
                    45,
                    ink,
                    "bold",
                    opacity=step(f, events.doc + j * 4, 9),
                )
        if n >= 24:
            r = slide(f, events.weight + 17 * i, 21)
            text(im, 1774, y, "%.3f" % bm["idf"][s], 145, tones[i], "num", 1, opacity=r)
            if i and f >= phrase(24, 1):
                line(
                    im,
                    1464,
                    y + 89,
                    1464 + 311 * step(f, phrase(24, 1), 12),
                    y + 89,
                    mint,
                    6,
                )
        else:
            text(im, 1747, y, str(bm["df"][s]) + " / 6", 121, chalk, "num", 1)


@lru_cache(12)
def slip(s, c):
    page = sheet(104 + len(s) * 89, 160)
    text(page, page.width / 2, 80, s, 85, c, "song")
    return page.convert("RGBA")


def duplicates(im, f, n):
    focus = slide(f, events.isolate, 27)
    for i, doc in enumerate(pair):
        y = 379 + i * 299
        text(im, 237, y, doc, 154, tones[i], "cond", opacity=1 - focus)
        for j, w in enumerate([binword] + [note] * scores[doc]["tf"][note]):
            out = j <= 1
            q = slide(
                f, events.both + i * 5 if out else events.extra + 10 * (j - 2), 15
            )
            if not q:
                continue
            x = [603, 974, 1292, 1610][j]
            if out:
                x -= 975 * focus
                opacity = 1 - focus
            else:
                x += (743 + 441 * (j - 2) - x) * focus
                y = 379 + 112 * focus
                opacity = 1
            tile = slip(w, colors[i] if not out else ink)
            zoom = 0.75 + 0.25 * q + (0.38 * focus if not out else 0)
            paste(im, scale(tile, zoom), x, y - 73 * (1 - q), opacity=opacity * q)
    if focus:
        text(im, 960, 733, "多写的两次", 65, slate, opacity=focus)


def frequency(im, f, n):
    fixes = "假设这段有 %d 个词" % bm["avgdl"]
    if n == 28:
        q = slide(f, events.assume, 23)
        text(im, 145, 270, "假设这段有", 78, slate, align=-1)
        text(im, 145, 564, int(bm["avgdl"]), 415, orange, "cond", -1, opacity=q)
        text(im, 663, 666, "个词", 87, chalk)
        p = slide(f, phrase(28, 1), 17)
        text(im, 1751, 431, "全库平均", 70, chalk, align=1, opacity=p)
        text(
            im,
            1762,
            578,
            f'{sum(map(len,docs.values()))}  ÷  {len(docs)}  =  {int(bm["avgdl"])}',
            101,
            chalk,
            "bold",
            1,
            opacity=p,
        )
        for i in range(37):
            x = 167 + 44 * i
            line(
                im,
                x,
                838,
                x,
                838 - (65 if i % 5 == 0 else 38) * slide(f, events.assume + i, 15),
                orange if i < round(p * 37) else slate,
                7,
            )
        return
    text(im, 134, 209, fixes, 55, slate, align=-1)
    text(im, 133, 386, "笔记", 117, chalk, align=-1)
    total = 0
    tallies = bm["tf_at_avgdl"]
    for i, (value, earlier) in enumerate(zip(tallies, [0, *tallies[:-1]])):
        a = slide(f, beats[28 + i], 15)
        q = step(f, phrase(29 + i, 1) - 3, 15)
        x = 811 + 361 * i
        if not a:
            continue
        pad = 284
        base = 697
        gap = value - earlier
        h = round(gap * 1485 * q)
        total += gap * q
        text(im, x, 793, f"第 {i+1} 次", 56, chalk, opacity=a)
        if h:
            # 每根柱从同一平面升起，正面高度只表示本次增加的分值。
            d = ImageDraw.Draw(im)
            x0 = x - pad // 2
            y0 = base - h
            d.polygon(
                [
                    (x0, y0),
                    (x0 + pad, y0),
                    (x0 + pad + 34, y0 - 25),
                    (x0 + 34, y0 - 25),
                ],
                fill="#ff9966",
            )
            d.polygon(
                [
                    (x0 + pad, y0),
                    (x0 + pad + 34, y0 - 25),
                    (x0 + pad + 34, base - 25),
                    (x0 + pad, base),
                ],
                fill="#8c3015",
            )
            im.paste(rulebar(orange).crop((0, 0, pad, 96)).resize((pad, h)), (x0, y0))
            text(im, x, y0 - 96, "+%.2f" % gap, 91, white, "num", opacity=q)
    text(im, 130, 593, "%.2f" % total, 202, orange, "num", -1)
    text(im, 144, 760, "合计得分", 56, slate, align=-1)
    if n >= 32:
        p = step(f, phrase(32, 1), 30)
        if p:
            line(im, 1032, 318, 1032 + 562 * p, 318 + 167 * p, slate, 3)
        if n == 33:
            text(
                im,
                1733,
                205,
                "词频饱和",
                94,
                orange,
                align=1,
                opacity=slide(f, events.saturate, 16),
            )


def lengths(im, f, n):
    focus = step(f, events.focus, 28)
    text(im, 144, 208, "原文长度", 80, chalk, align=-1)
    if n == 37:
        text(im, 1750, 211, "各有一次回收站", 58, chalk, align=1, opacity=focus)
    else:
        text(
            im,
            1752,
            208,
            "每格一个词",
            49,
            slate,
            align=1,
            opacity=slide(f, phrase(34, 1), 15),
        )
    for i, doc in enumerate(pair):
        words = docs[doc]
        width = 34
        slot = words.index(binword)
        enter = slide(f, events.spread + i * 10, 37)
        read = slide(f, phrase(35 + i, 1), 18)
        y = 412 + i * 279
        text(im, 192, y, doc, 132, tones[i], "cond")
        for j in range(round(len(words) * enter)):
            x = 318 + j * width
            scale_y = read if n != 37 else (1 - focus)
            if j == slot and n == 37:
                scale_y = 1
            h = 63 + 64 * scale_y
            c = tones[i] if scale_y > 0.3 else "#657078"
            d = ImageDraw.Draw(im)
            d.rectangle((x, y - h * 0.5, x + width - 6, y + h * 0.5), c)
            line(im, x, y - h * 0.5, x + width - 6, y - h * 0.5, chalk, 3)
            if n == 37 and j == slot:
                line(im, x + 14, y + 67, x + 14, y + 114, tones[i], 4)
                align = -1 if slot == 0 else 0
                text(
                    im,
                    x - 5 if slot == 0 else x + 14,
                    y + 149,
                    binword,
                    53,
                    tones[i],
                    align=align,
                    opacity=focus,
                )
        text(im, 1672, y, len(words), 138, chalk, "num", 1, opacity=read)
        text(im, 1691, y + 20, "词", 52, slate, align=-1, opacity=read)


def miss(im, f, n):
    s = report["miss_query"][0]
    if n in (48, 49, 56):
        if n == 56:
            p = slide(f, events.synonyms, 23)
            text(im, 148, 371, binword, 146, chalk, align=-1)
            text(im, 148, 620, "还可以怎么说？", 97, mint, align=-1, opacity=p)
            show_book(im, 1394 + 64 * (1 - p), 512, 796)
            return
        r = step(f, phrase(48, 1), 25)
        q = slide(f, phrase(49, 1), 19)
        x = 954 - q * 432
        text(im, x, 258, "查询词", 62, slate)
        text(im, x, 491 - 172 * r, binword, 180, chalk, opacity=1 - r)
        text(im, x, 491 + 154 * (1 - r), s, 180, orange, opacity=r)
        line(im, x - 298, 647, x + 298, 647, orange, 6)
        if q:
            text(im, 1333, 435, 0, 396, chalk, "cond", opacity=q)
            text(im, 1532, 531, "段", 88, slate, opacity=q)
            text(im, 1361, 741, "全文检索  /  BM25", 56, slate, opacity=q)
    elif n in (50, 51):
        p = slide(f, events.exact, 19)
        strip = sheet(917, 523)
        text(strip, 63, 78, "知笺使用说明", 43, ink, "song", -1)
        line(strip, 66, 138, 842, 138, ink)
        text(strip, 59, 265, binword, 119, oxide, "song", -1)
        text(strip, 463, 267, "只保留删除", 67, ink, "song", -1)
        text(strip, 66, 410, "未满 30 天的笔记。", 70, ink, "song", -1)
        if n == 51:
            line(strip, 69, 345, 69 + 354 * step(f, phrase(51, 2), 17), 345, oxide, 8)
        edge(im, 1320 + 140 * (1 - p), 505, strip.convert("RGBA"), -4 * p)
        text(im, 434, 287, "查询词", 63, slate)
        text(im, 434, 490, s, 159, orange)
        if n == 50:
            text(
                im,
                434,
                722,
                "未扩展同义词",
                59,
                chalk,
                opacity=slide(f, phrase(50, 1), 18),
            )
        else:
            for j in (-1, 1):
                a = step(f, phrase(51, 1), 12)
                u = 434 + j * 258
                line(im, u, 393, u, 393 + 202 * a, orange, 6)
            text(
                im, 434, 722, "先查分词", 61, chalk, opacity=slide(f, phrase(51, 1), 12)
            )
    else:
        values = bm["b_zero"][1]
        text(im, 144, 231, "b = 0", 94, white, "num", -1)
        text(im, 144, 501, 55, 383, mint, "cond", -1)
        text(
            im,
            155,
            754,
            "号排第二",
            73,
            chalk,
            align=-1,
            opacity=step(f, phrase(52, 1), 12),
        )
        for i, w in enumerate([note, binword]):
            p = slide(f, phrase(52, 2) + i * 7, 15)
            y = 418 + i * 221
            text(im, 873, y, w, 82, slate, align=-1, opacity=p)
            text(
                im,
                1744,
                y,
                format(values["contributions"][w], ".2f"),
                139,
                chalk,
                "num",
                1,
                opacity=p,
            )
            line(im, 878, y + 98, 878 + 865 * p, y + 98, "#808b91", 2)


def reading(im, f, n):
    if n == 53:
        p = slide(f, events.source, 23)
        q = slide(f, phrase(53, 1), 25)
        show_book(im, 508 - 111 * (1 - p), 518, 844)
        text(im, 999, 326, "知笺使用说明", 92, chalk, "song", -1, opacity=p)
        line(im, 1008, 433, 1008 + 731 * q, 433, orange, 5)
        text(im, 996, 566, "第四章", 113, orange, "song", -1, opacity=q)
        text(im, 1008, 734, "找回误删的笔记", 65, chalk, "song", -1, opacity=q)
        return
    if n == 54:
        p = slide(f, events.excerpt, 16)
        page = sheet(1642, 634)
        text(page, 102, 92, "第四章    找回误删的笔记", 51, ink, "song", -1)
        line(page, 103, 163, 1542, 163, ink)
        text(page, 98, 291, "回收站只保留删除", 104, ink, "song", -1)
        u = text(page, 98, 454, "未满 30 天", 124, oxide, "song", -1)
        text(page, 103 + u, 461, "的笔记。", 104, ink, "song", -1)
        line(
            page,
            108,
            549,
            108 + (u - 18) * slide(f, events.excerpt + 28, 26),
            549,
            oxide,
            10,
        )
        # 章号印在页外侧，压低墨色，留出正文阅读区。
        text(page, 1515, 364, "04", 391, "#d9d4c9", "cond", 1)
        edge(im, 960, 515 + 186 * (1 - p), page.convert("RGBA"), 1.7 * (1 - p))
    else:
        q = step(f, events.expiry, 27)
        r = slide(f, phrase(55, 1), 18)
        text(im, 152, 234, "删除后", 77, slate, align=-1)
        text(im, 141, 541, "29", 400, chalk, "cond", -1, opacity=1 - q)
        text(im, 141, 541 + 65 * (1 - q), "30", 400, orange, "cond", -1, opacity=q)
        text(im, 574, 638, "天", 104, white, align=-1)
        for i in range(33):
            x = 165 + 49 * i
            h = 118 if i == 30 else 53 if i % 5 == 0 else 23
            line(
                im,
                x,
                845,
                x,
                845 - h,
                orange if i == 30 else slate,
                9 if i == 30 else 4,
            )
        x = 165 + (29 + q) * 49
        ImageDraw.Draw(im).polygon(
            [(x, 718), (x - 18, 685), (x + 18, 685)], fill=orange
        )
        text(im, 1695, 443, "已到期", 162, orange, align=1, opacity=r)
        text(im, 1695, 614, "系统会自动清除", 67, chalk, align=1, opacity=r)
