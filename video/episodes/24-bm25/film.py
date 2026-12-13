"""关键词天平。所有数字取自实验快照，所有运动以当前帧和录音定位点求值。"""

from bisect import bisect_right
from functools import lru_cache
import json
from math import pi, sin, cos, exp

import cv2
import numpy as np
from PIL import Image, ImageDraw
import timeline as t
from timeline import events, phrase
from stage import (
    field,
    label,
    header,
    paste,
    plate,
    finish,
    ease,
    pop,
    caption,
    cream,
    ink,
    paper,
    gold,
    jade,
    red,
    muted,
    line,
    _metal,
    _pin,
    BRASS,
    TEAL,
)
from balance import draw_balance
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


def tilt(f, at):
    # 阻尼回摆，两端都有行程余量。
    d = max(0, (f - at) / 24)
    return 0.86 * (1 - exp(-5 * d) * (cos(8 * d) + 0.625 * sin(8 * d)))


def scales(im, f, n):
    if n == 1:
        header(im, "关键词命中得多，就排得靠前？")
        angle = -0.76 + 1.76 * tilt(f, phrase(1) - 4)
        draw_balance(
            im, angle, ("54 号", "命中 4 次"), ("55 号", "命中 2 次"), dial="?"
        )
    elif n == 4:
        header(im, "每个词的分量一样吗？")
        draw_balance(
            im,
            0.28 * sin((f - events.weigh) / 9) * exp(-(f - events.weigh) / 40),
            ("查询词", "笔记"),
            ("查询词", "回收站"),
            dial="",
        )
    elif n == 43 or n == 47:
        original = n == 43
        at = events.winner if original else events.result
        rows = {r["id"]: r["score"] for r in bm["main" if original else "b_zero"]}
        header(
            im,
            (
                ("55 号排第一" if original else "54 号重回第一")
                if f >= at + 15
                else "两词总分"
            ),
            jade if original else red,
        )
        draw_balance(
            im,
            (1 if original else -1) * tilt(f, at),
            *((str(k) + " 号", f"{rows[k]:.3f}") for k in pair),
            dial="BM25" if original else "b = 0",
        )


def sumbars(im, f, n):
    # 公用零点与相同像素/分，保持两段的差额可比。
    d = ImageDraw.Draw(im)
    header(im, "「回收站」单项得分" if n < 41 else "「回收站」  +  「笔记」")
    if n in (38, 39):
        label(im, 960, 819, "k1 = 1.2      b = 0.75", 63, muted)
    low = phrase(39, 1)
    high = phrase(39, 3)
    for i, k in enumerate(pair):
        y = 366 + 264 * i
        cr = red if not i else jade
        label(im, 254, y, f"{k} 号", 72, cr)
        x = 429
        d.rounded_rectangle((x, y - 63, x + 1190, y + 63), 18, "#102329", line, 3)
        a = scores[k]["contributions"]["回收站"]
        b = scores[k]["contributions"]["笔记"]
        p = ease((f - (high if i else low)) / 14)
        q = ease((f - events.combine - 3 * i) / 15)
        w = round(660 * a * p)
        v = round(660 * b * q)
        if w > 2:
            d.rounded_rectangle((x, y - 61, x + w, y + 61), min(16, w // 2), cr)
        if p > 0.92:
            label(im, x + w / 2, y, f"{a:.2f}", 78, ink)
        if v > 2:
            d.rounded_rectangle(
                (x + w + 3, y - 61, x + w + v, y + 61), min(15, v // 2), gold
            )
        if q > 0.95:
            label(im, x + w + v / 2, y, f"{b:.2f}", 66, ink)
        if not p:
            label(im, x + 200, y, f"{len(docs[k])} 词", 58, muted)
        if q > 0.95:
            label(im, 1738, y, f"{a+b:.2f}", 72, cream, 184)
    if n == 40 and f >= phrase(40):
        label(im, 960, 824, "回收站     55 号领先约 0.28 分", 66, jade)
    if n == 42 and f >= phrase(42):
        label(im, 960, 824, "笔记     54 号领先约 0.07 分", 66, gold)


def search(im, f, n):
    # 让输入和匹配结果共用同一个检索框。
    d = ImageDraw.Draw(im)
    early = n < 5
    y = 453 if early else 376
    header(
        im,
        (
            "删除多久还能恢复？"
            if early
            else "再给回收站换个名字" if n == 56 else "只搜一个词"
        ),
    )
    _metal(im, (156, y - 126, 1608, 252), BRASS, 48)
    _metal(im, (163, y - 119, 1594, 236), TEAL, 42)
    _metal(im, (178, y - 104, 1564, 200), ("#051319", "#102832"), 34)
    d.ellipse((242, y - 54, 319, y + 23), outline=gold, width=13)
    d.line((308, y + 10, 352, y + 55), gold, 14)
    if n == 2:
        q = "删掉的笔记，在回收站能放多久？"
        count = int(len(q) * ease((f - events.ask) / 60))
        if count:
            from stage import glyph

            typed = glyph(q[:count], 78, cream, 1280)
            paste(im, typed, 428 + typed.width / 2, y)
        if count < len(q):
            x = 435 + (typed.width if count else 0)
            d.rectangle((x, y - 44, x + 7, y + 44), jade)
    elif n == 3:
        for s, x, at in [("笔记", 743, phrase(3)), ("回收站", 1265, phrase(3, 2))]:
            if f >= at:
                plate(
                    im,
                    x,
                    y + 45 * (1 - pop((f - at) / 10)),
                    s,
                    "brass" if x < 1000 else "jade",
                    400,
                    132,
                    80,
                )
        if f < phrase(3):
            d.rectangle((477, y - 46, 486, y + 46), jade)
    else:
        miss = n >= 49 and f < events.exact
        if n == 50:
            label(im, 684, y, "垃圾箱", 85, red)
            label(im, 1018, y, "≠", 98, cream)
            label(im, 1360, y, "回收站", 85, jade)
        else:
            s = "垃圾箱" if miss else "回收站"
            plate(im, 1035, y, s, "red" if miss else "jade", 503, 137, 88)
        if n == 48:
            label(im, 960, 711, "换个说法？", 92, gold)
        if n == 49 and f >= phrase(49):
            for j, s in enumerate(("ts_rank", "BM25")):
                x = 574 + j * 772
                label(im, x, 617, s, 66, muted)
                label(
                    im,
                    x,
                    758 + 40 * (1 - pop((f - phrase(49) - j * 3) / 13)),
                    "0 段",
                    105,
                    red,
                )
        if n == 50:
            label(im, 960, 702, "未扩展同义词", 88, gold)
        if n == 56:
            label(im, 960, 716, "你还会怎么搜？", 87, gold)
    if early:
        label(im, 960, 754, "知笺使用说明", 59, muted)


def title(im, f, n):
    d = ImageDraw.Draw(im)
    header(im, "知识库实战学习" if n < 7 else "每个查询词单独打分")
    a = f - events.title
    rise = ease((f - events.sum) / 16)
    if rise < 1:
        y = 463
        if y > -170:
            _metal(im, (361, y - 158, 1198, 326), TEAL, 39)
            for i, ch in enumerate("BM25"):
                p = pop((a - 4 * i) / 14)
                x = 541 + 279 * i
                d.rounded_rectangle((x - 129, y - 134, x + 129, y + 134), 25, "#061417")
                if p:
                    plate(
                        im,
                        x,
                        y + 300 * (1 - p),
                        ch,
                        "brass" if i < 2 else "jade",
                        250,
                        260,
                        218,
                    )
        if rise:
            # 教学字幕在最上层，字模在槽内合拢，不经过字幕带。
            band = im.crop((335, 275, 1585, 659))
            im.paste(field(f).crop((335, 275, 1585, 659)), (335, 275))
            h = max(1, round(band.height * (1 - rise)))
            im.paste(band.resize((band.width, h)), (335, round(467 - h / 2)))
    if n == 6:
        label(
            im,
            960,
            763 + 64 * (1 - pop((f - events.define) / 18)),
            "关键词排序",
            100,
            cream,
        )
    if n == 7 and rise >= 0.94:
        for j, (word, kind) in enumerate(
            [("笔记得分", "brass"), ("回收站得分", "jade")]
        ):
            x = 480 + j * 715
            plate(
                im,
                x,
                435 + 340 * (1 - pop((f - events.sum - 13 - 4 * j) / 15)),
                word,
                kind,
                490,
                170,
                94,
            )
        if f >= phrase(7):
            label(im, 840, 435, "+", 131, cream)
            label(im, 1573, 435, "=", 126, cream)
            label(im, 1750, 435, "总分", 68, gold)
        if f >= phrase(7, 2):
            label(im, 960, 755, "高分在前", 91, jade)


@lru_cache(48)
def page(k, active):
    im = Image.new("RGBA", (240, 346))
    _metal(im, (3, 8, 233, 331), paper if active else TEAL, 16)
    d = ImageDraw.Draw(im)
    d.polygon([(182, 8), (236, 62), (236, 8)], "#09161c")
    d.polygon([(182, 8), (182, 62), (236, 62)], "#bd955b" if active else "#335057")
    color = ink if active else muted
    label(im, 110, 105, str(k), 80, color)
    for i, w in enumerate([161, 131, 163, 100]):
        d.rounded_rectangle(
            (37, 174 + i * 28, 37 + w, 183 + i * 28),
            4,
            "#9b855f" if active else "#476069",
        )
    if active:
        d.ellipse((140, 221, 218, 299), "#107a67")
        d.line((158, 258, 176, 276, 203, 240), cream, 9)
    return im


def pages(im, f, n):
    probe = "笔记" if n == 20 else "回收站" if n == 21 else ""
    if n == 9:
        header(im, "55 号原文分词")
        p = ease((f - events.split) / 31)
        for j, word in enumerate(docs[55][:5]):
            x = 960 + ([-278, -124, -4, 156, 318][j]) * (1 - p) + (-520 + j * 260) * p
            if p < 0.92:
                label(im, x, 473, word, 73, cream)
            else:
                plate(
                    im,
                    x,
                    473,
                    word,
                    "jade" if j == 0 and f >= phrase(9) else "paper",
                    237,
                    146,
                    64,
                )
        if f >= phrase(9):
            label(im, 960, 730, "「回收站」算一个词", 77, jade)
        return
    msg = {
        8: "知笺  ·  6 段原文",
        10: "笔记  或  回收站",
        11: "5 段入围",
        19: "哪个词能缩小范围？",
        20: "搜「笔记」",
        21: "搜「回收站」",
        23: "一段原文算一篇文档",
    }
    header(im, msg[n])
    for j, k in enumerate(docs):
        x = 305 + j * 262
        active = False
        y = 496
        if n == 11:
            x += 131 * ease((f - events.chosen) / 20)
        if n in (8, 19, 23):
            y += 600 * (1 - pop((f - beats[n - 1] - j * 3) / 22))
        if n in (10, 11):
            active = k in scores and f >= phrase(10) + j * 4
            if k == 56:
                x += 600 * ease((f - events.chosen) / 20)
            elif k in pair:
                y -= 66 * ease((f - phrase(11)) / 14)
            else:
                y += 151 * ease((f - phrase(11)) / 14)
        if probe:
            active = probe in docs[k] and f >= beats[n - 1] + 2 * j
            if n == 21 and f < events.rare + j * 2:
                active = "笔记" in docs[k]
            if n == 21:
                y -= (
                    53
                    if k in pair
                    else 53 * (k != 56) * (1 - ease((f - events.rare - j * 2) / 12))
                )
            elif active:
                y -= 53 * ease((f - events.common - j * 2) / 12)
        paste(im, page(k, active), x, y)
    if probe and f >= phrase(n):
        label(im, 960, 788, f"{bm['df'][probe]} / 6", 102, gold if n == 20 else jade)
    elif n == 23:
        label(im, 960, 792, "同一段出现多次，也只算一段", 65, muted)
    elif n == 19:
        label(im, 960, 797, "笔记      /      回收站", 70, gold)
    elif n == 8:
        label(im, 960, 803, "使用说明   ·   离线附件说明", 62, muted)


def stamps(im, f, n):
    header(
        im,
        (
            "两段都写了「回收站」"
            if n == 25
            else "多出来的两次「笔记」" if n > 25 else "关键词出现了几次？"
        ),
    )
    for i, k in enumerate(pair):
        if n == 12 and i:
            continue
        y = 383 + i * 285
        label(
            im,
            255 - 480 * ease((f - events.isolate) / 17) if n == 27 else 255,
            y,
            f"{k} 号",
            76,
            red if not i else jade,
        )
        for j, word in enumerate(w for w in docs[k] if w in report["query"]):
            if n < 14:
                at = (
                    [phrase(12), phrase(12) + 9, phrase(12, 2), phrase(12) + 18][j]
                    if not i
                    else phrase(13) + 10 * j
                )
                x = 570 + j * 321
            else:
                at = events.both
                x = 570 if word == "回收站" else 891
                if not i and j in [1, 3]:
                    x = 1212 if j == 1 else 1533
                    at = events.extra + (0 if j == 1 else 8)
            if f < at:
                continue
            dy = 80 * (1 - pop((f - at) / 12))
            if n == 27:
                p = ease((f - events.isolate) / 22)
                if not i and j in (1, 3):
                    x -= 413 * p
                    dy += 127 * p
                else:
                    dy += 800 * p
                    if y + dy > 838:
                        continue
            plate(
                im,
                x,
                y + dy,
                word,
                "jade" if word == "回收站" else "brass",
                295,
                136,
                65,
            )


def ranks(im, f, n):
    if n == 18:
        header(im, "同一批原文，只比名次")
        for i, (s, order) in enumerate([("ts_rank", [54, 55]), ("BM25", [55, 54])]):
            y = 390 + 255 * i
            label(im, 388, y, s, 88)
            for j, k in enumerate(order):
                plate(
                    im,
                    944 + j * 539,
                    y + 50 * (1 - pop((f - events.compare - j * 4) / 16)),
                    f"第 {j+1} 名    {k} 号",
                    "red" if k == 54 else "jade",
                    490,
                    155,
                    63,
                )
        return
    pg = f < phrase(16)
    header(im, "PostgreSQL   ·   ts_rank" if pg else "BM25")
    sheet = report["postgres"]["main"] if pg else bm["main"]
    data = {r["id"]: r["score"] for r in sheet}
    p = ease((f - events.bmWon) / 26)
    for i, k in enumerate(pair):
        spread = ease(min(p, 1 - p) / 0.18)
        x = 960 + (-1 if i else 1) * 468 * spread
        travel = ease((p - 0.18) / 0.64)
        y = 343 + 222 * (travel if not i else 1 - travel)
        entry = ease((f - events.pg - i * 5) / 19)
        x += 1900 * (1 - entry)
        if 0 < p < 1:
            size = round(970 - 185 * spread)
        else:
            size = 970
        score = f"{data[k]:.5f}" if pg else f"{data[k]:.3f}" if n >= 17 else "？"
        plate(im, x, y, f"{k} 号      {score}", "jade" if i else "red", size, 158, 85)
    if n == 15 and f >= phrase(15):
        label(im, 960, 796, "打开回收站，选中误删的笔记，再点「恢复」。", 67, cream)
    if n == 17 and f >= phrase(17):
        label(im, 960, 796, "回收站只保留删除未满 30 天的笔记。", 70, cream)
    if n in (14, 16):
        label(im, 960, 789, "前两名", 59, muted)


def weights(im, f, n):
    if n == 22 and f < phrase(22):
        header(im, "哪个词更少见？")
    else:
        header(im, "逆文档频率    IDF")
    for j, s in enumerate(report["query"]):
        x = 550 + j * 820
        plate(im, x, 373, s, "brass" if not j else "jade", 480, 146, 87)
        label(im, x, 572, f"{bm['df'][s]} 段含这个词", 69, cream)
        if f >= phrase(22):
            y = 760 + 40 * (
                1 - pop((f - (events.weight if n == 24 else phrase(22)) - 4 * j) / 17)
            )
            label(im, x, y, f"{bm['idf'][s]:.3f}", 118, gold if not j else jade)
    label(im, 960, 760, "<" if f >= phrase(22) else "", 110, muted)


def repeating(im, f, n):
    d = ImageDraw.Draw(im)
    header(im, "假设  ·  段长固定为 37 词", gold)
    label(
        im,
        960,
        309,
        "「笔记」的得分" if n < 33 else "词频饱和",
        78,
        jade if n == 33 else cream,
    )
    widths = bm["tf_at_avgdl"]
    d.rounded_rectangle((256, 441, 1664, 598), 24, "#102730", line, 4)
    for i in range(41):
        x = 259 + i * 35
        d.line((x, 613, x, 629 + 16 * (i % 5 == 0)), muted, 3)
    for j, (s, c) in enumerate(zip(widths, [gold, jade, red])):
        at = beats[28 + j]
        if f < at:
            continue
        x = 260 + round(3500 * (widths[j - 1] if j else 0))
        delta = s - (widths[j - 1] if j else 0)
        p = ease((f - at) / 20)
        w = round(delta * 3500 * p)
        if w > 4:
            d.rounded_rectangle((x + 2, 445, x + w - 2, 594), min(16, (w - 3) // 2), c)
        if p > 0.9:
            label(im, x + w / 2, 519, f"+{delta:.2f}", 74, ink, w - 20)
        y = 766
        tx = 476 + j * 484
        label(im, tx, 714, f"第 {j+1} 次后", 52, muted)
        if f >= phrase(29 + j):
            label(im, tx, 821, f"{s:.2f}", 90, c)
    if n == 28 and f >= phrase(28):
        label(im, 960, 771, "全库平均    222 ÷ 6 = 37", 74, muted)
    if n >= 32:
        x = (
            260
            + round(3500 * widths[0])
            + round(
                (widths[2] - widths[0]) * 3500 * ease((f - events.diminishing) / 54)
            )
        )
        d.polygon([(x - 16, 389), (x + 16, 389), (x, 427)], cream)


def lengths(im, f, n):
    d = ImageDraw.Draw(im)
    header(
        im,
        (
            "原文节选"
            if n == 34
            else "每一格，代表一个词" if n < 37 else "同一个词，各出现一次"
        ),
    )
    for i, k in enumerate(pair):
        y = 361 + i * 310
        at = beats[34 + i]
        words = docs[k]
        label(im, 245, y, str(k) + " 号", 73, red if not i else jade)
        if n == 34:
            excerpt = (
                "打开回收站，选中误删的笔记，再点「恢复」。",
                "回收站只保留删除未满 30 天的笔记。",
            )[i]
            plate(
                im,
                1083 + 1750 * (1 - ease((f - events.spread - 8 * i) / 21)),
                y,
                excerpt,
                "paper",
                1375,
                161,
                58,
            )
            continue
        count = round(ease((f - at) / 25) * len(words))
        for j in range(count):
            x = 381 + j * 37
            hit = words[j] == "回收站" and n >= 37
            d.rounded_rectangle(
                (x, y - 49, x + 30, y + 49),
                7,
                gold if hit else (red if not i else jade),
            )
            if hit:
                d.line((x + 15, y + 54, x + 15, y + 85), gold, 4)
                label(im, x + 15, y + 129, "回收站", 57, gold)
        if count == len(words):
            label(im, 1718, y, f"{count} 词", 59, cream, 200)


def control(im, f, n):
    if n == 46:
        remaining = events.result - f
        header(im, "关闭长度修正，谁排第一？")
        draw_balance(im, 0, ("54 号", "？"), ("55 号", "？"), dial="b = 0")
        if remaining <= 60:
            num = (remaining + 19) // 20
            d = ImageDraw.Draw(im)
            d.ellipse((868, 444, 1052, 628), "#102329", line, 6)
            d.arc((868, 444, 1052, 628), -90, -90 + remaining * 6, gold, 9)
            label(im, 960, 536, str(num), 105, cream)
        return
    header(im, "长度修正")
    d = ImageDraw.Draw(im)
    cx, cy = 622, 582
    for r, c in [
        (227, ink),
        (221, gold),
        (213, "#724e2c"),
        (201, "#396066"),
        (185, "#152d35"),
    ]:
        d.ellipse((cx - r, cy - r, cx + r, cy + r), c)
    for j in range(21):
        theta = pi * (0.78 + 1.44 * j / 20)

        def xy(r):
            return (cx + round(r * cos(theta)), cy + round(r * sin(theta)))

        d.line(
            (*xy(237), *xy(267 if j % 5 == 0 else 253)),
            gold if j % 5 == 0 else muted,
            8 if j % 5 == 0 else 4,
        )
        if j % 5 == 0:
            label(im, *xy(313), ("%g" % (j / 20)), 48, cream)
    b = 0.75 * (1 - ease((f - phrase(45) - 5) / 30))
    theta = pi * (0.78 + 1.44 * b)
    d.line(
        (cx, cy, cx + round(165 * cos(theta)), cy + round(165 * sin(theta))), gold, 22
    )
    _pin(d, cx, cy, 64)
    plate(im, 1372, 504, "b = 0" if not b else f"b = {b:.2f}", "teal", 593, 218, 99)
    label(im, 1372, 712, "不看段长" if not b else "平均段长 37 词", 62, jade)


def advice(im, f, n):
    found = n == 52
    header(im, "入围了，名次靠后" if found else "没有命中")
    contributions = next(
        row["contributions"] for row in bm["b_zero"] if row["id"] == 55
    )
    words = (
        [(word, f"{contributions[word]:.2f}") for word in report["query"]]
        if found
        else (("查询词", "垃圾箱"), ("原文", "回收站"))
    )
    if found:
        label(im, 960, 293, "b = 0 时，55 号排第二", 60, muted)
    for i, (s, detail) in enumerate(words):
        x = 533 + i * 854
        at = phrase(52, 2) if found else phrase(51, i + 1)
        plate(im, x, 493, s, "brass" if not i else "jade", 544, 163, 83)
        if f >= at:
            label(im, x, 718 + 77 * (1 - pop((f - at) / 14)), detail, 96, cream)
    if f >= phrase(n, 2):
        label(im, 960, 718, "+" if found else "≠", 86, gold)


@lru_cache(1)
def manual():
    im = Image.new("RGBA", (1632, 614))
    _metal(im, (4, 14, 1624, 597), ("#76583d", "#ecd19c", "#93683c"), 20)
    _metal(im, (4, 0, 1624, 593), paper, 20)
    d = ImageDraw.Draw(im)
    for j in range(8):
        d.ellipse((30, 32 + 68 * j, 50, 52 + 68 * j), ink)
    d.line((89, 0, 89, 591), "#d56b50", 3)
    d.line((125, 143, 1550, 143), "#bc9c6d", 3)
    label(im, 824, 84, "第四章    找回误删的笔记", 71, ink)
    label(im, 824, 233, "打开回收站，选中误删的笔记，再点「恢复」。", 61, ink)
    label(im, 824, 492, "到期后系统会自动清除。", 67, ink)
    return im


def evidence(im, f, n):
    header(im, "《知笺使用说明》")
    if n < 55:
        page = manual().copy()
        d = ImageDraw.Draw(page)
        p = ease((f - events.excerpt - 31) / 21)
        if p:
            d.rounded_rectangle((765, 309, 765 + round(p * 342), 408), 9, "#ffbd53")
        label(page, 824, 358, "回收站只保留删除未满 30 天的笔记。", 78, ink, 1444)
        paste(im, page, 960, 573 + 780 * (1 - ease((f - events.source) / 20)))
    else:
        label(im, 960, 371, "未满 30 天", 125, gold)
        d = ImageDraw.Draw(im)
        d.line((257, 611, 1355, 611), jade, 18)
        d.line((1355, 611, 1687, 611), red, 18)
        d.line((1355, 511, 1355, 702), cream, 6)
        for x in range(257, 1340, 61):
            d.line((x, 609, x, 644), jade, 4)
        p = ease((f - events.expiry) / 32)
        x = 314 + round(p * 1041)
        d.polygon([(x - 27, 515), (x + 27, 515), (x, 579)], gold)
        label(im, 609, 763, "仍在期限内", 66, jade)
        if f >= phrase(55):
            label(im, 1371, 763, "满 30 天，已到期", 69, red)


def body(f):
    n = bisect_right(beats, f)
    im = field(f)
    if n in (1, 4, 43, 47):
        scales(im, f, n)
    elif n in (2, 3, 48, 49, 50, 56):
        search(im, f, n)
    elif n <= 7:
        title(im, f, n)
    elif n <= 11 or n in (19, 20, 21, 23):
        pages(im, f, n)
    elif n <= 13 or 25 <= n <= 27:
        stamps(im, f, n)
    elif n <= 18:
        ranks(im, f, n)
    elif n <= 24:
        weights(im, f, n)
    elif n <= 33:
        repeating(im, f, n)
    elif n <= 37:
        lengths(im, f, n)
    elif n <= 42:
        sumbars(im, f, n)
    elif n <= 46:
        control(im, f, n)
    elif n <= 52:
        advice(im, f, n)
    elif n <= 55:
        evidence(im, f, n)
    else:
        header(im, "改一次 b，再比一次名次")
        for i, term in enumerate(("b = 0.75", "b = 0")):
            plate(
                im,
                554 + i * 807,
                473 + 500 * (1 - pop((f - events.tryCode - i * 5) / 19)),
                term,
                "teal" if not i else "brass",
                637,
                217,
                100,
            )
        label(im, 960, 781, "复算代码在置顶评论", 75, jade)
    # 从材料向证据推近，读到数字时锁住机位。角标和字幕后合成。
    moves = {
        4: (1.04, 1.0),
        5: (0.89, 1),
        8: (0.91, 1),
        9: (1.05, 1.13),
        15: (1.0, 1.045),
        17: (1, 1.04),
        22: (0.92, 1.04),
        27: (1, 1.15),
        37: (1, 1.042),
        44: (0.86, 1),
        47: (1, 1.05),
        53: (0.9, 1),
        56: (0.96, 1.07),
    }
    if n in moves:
        z0, z1 = moves[n]
        u = ease((f - beats[n - 1]) / min(44, (beats[n] - beats[n - 1]) * 0.6))
        z = z0 + (z1 - z0) * u
        if abs(z - 1) > 0.0005:
            matrix = cv2.getRotationMatrix2D((960, 495), 0, z)
            im = Image.fromarray(
                cv2.warpAffine(
                    np.asarray(im), matrix, im.size, borderMode=cv2.BORDER_REFLECT_101
                )
            )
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
