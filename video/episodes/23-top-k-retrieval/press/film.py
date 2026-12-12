from audio import out, fps, json
from proof import absent, order, offline, sizes, hits, data
from PIL import Image, ImageDraw, ImageFont
from functools import lru_cache
import math, bisect
from types import SimpleNamespace

events = SimpleNamespace(**json.loads((out / "animation-events.json").read_text())["1"])
starts = [
    events.beat1,
    events.beat2,
    events.beat3,
    events.beat4,
    events.beat5,
    events.beat6,
    events.beat7,
    events.beat8,
    events.beat9,
    events.beat10,
    events.beat11,
    events.beat12,
    events.beat13,
    events.beat14,
    events.beat15,
    events.beat16,
    events.beat17,
    events.beat18,
    events.beat19,
    events.beat20,
    events.beat21,
    events.beat22,
    events.beat23,
    events.beat24,
    events.beat25,
    events.beat26,
    events.beat27,
    events.beat28,
    events.beat29,
    events.beat30,
    events.beat31,
    events.beat32,
    events.beat33,
    events.beat34,
    events.beat35,
    events.beat36,
    events.beat37,
    events.beat38,
    events.beat39,
    events.beat40,
    events.beat41,
    events.beat42,
    events.beat43,
    events.beat44,
    events.beat45,
    events.beat46,
]
end = json.loads((out / "timing.json").read_text())["shots"][0]["length"]
B = "#10181b"
P = "#f8f1d9"
R = "#ff5536"
G = "#66e3ba"
D = "#354449"
M = "#95a5a1"
base = Image.new("RGB", (1920, 1080), B)


@lru_cache(120)
def font(n, a):
    return ImageFont.truetype(
        "/System/Library/Fonts/"
        + [
            "STHeiti Medium.ttc",
            "Supplemental/DIN Condensed Bold.ttf",
            "Supplemental/Songti.ttc",
        ][a],
        n,
    )


@lru_cache(400)
def mask(s, n, a, w):
    f = font(n, a)
    l, t, r, b = f.getbbox(s, stroke_width=w)
    m = Image.new("L", (r - l, b - t))
    ImageDraw.Draw(m).text((-l, -t), s, font=f, fill=255, stroke_width=w)
    return m


def ease(v):
    return 1 - (1 - min(1, max(0, v))) ** 3


def render(frame, rig=None):
    im = base.copy()
    d = ImageDraw.Draw(im)
    i = bisect.bisect_right(starts, frame)
    t = (frame - starts[i - 1]) / fps
    p = (frame - starts[i - 1]) / ((starts + [end])[i] - starts[i - 1])
    q = ease(t * 1.6)
    drift = math.sin(frame / 34) * 9

    cue = i
    if i >= 45:
        i -= 3
    if rig:
        rig.begin(42 if 42 <= cue <= 44 else i, t, p, im, d)
        drift = 0

    def box(x, y, w, h, c):
        d.rectangle((x, y, x + w, y + h), fill=c)

    def txt(x, y, s, n, c=P, a=0, w=0):
        if rig:
            x, y, n = rig.type_motion(x, y, n, s)
        m = mask(str(s), n, a, w)
        x = int(x - m.width / 2)
        y = int(y - m.height / 2)
        if rig:
            m = rig.printing(m, y)
        im.paste(c, (x, y, x + m.width, y + m.height), m)

    def paper(x, y, w, h, c=P):
        box(x + 13, y + 20, w, h, "#080e10")
        box(x, y, w, h, c)
        for j in range(22, h, 40):
            for xx in [x + 22, x + w - 22]:
                d.ellipse((xx - 7, y + j - 7, xx + 7, y + j + 7), fill=B)

    def blade(x, y, h):
        if rig:
            x = rig.guide(x, y, h)
        box(x - 3, y, 6, h, R)
        d.polygon([(x - 29, y - 34), (x + 29, y - 34), (x, y + 6)], fill=R)
        d.polygon([(x - 29, y + h + 34), (x + 29, y + h + 34), (x, y + h - 6)], fill=R)

    def title(s):
        txt(960, 144 + 30 * (1 - q), s, 67, P, 0, 2)

    names = ["恢复步骤", "保留期限", "移动笔记", "置顶笔记", "创建笔记", "离线附件"]
    if 42 <= cue <= 44:
        title(
            [
                "模拟漏收   /   抽走 #55",
                "K = 6     /     实际返回 5 条",
                "先查导入，再查过滤条件",
            ][cue - 42]
        )
        for j, number in enumerate(order):
            if j == 1 and cue > 42:
                continue
            x = 133 + 280 * j
            y = 310
            if j == 1:
                y -= 815 * ease((p - 0.32) * 1.6)
            if j > 1 and cue > 42:
                x -= 280 * (ease(p * 2.2) if cue == 43 else 1)
            paper(x, y, 230, 392, G if j == 1 else P)
            txt(x + 115, y + 148, str(number), 136, B, 1)
            txt(
                x + 115,
                y + 298,
                ["恢复", "期限", "移动", "置顶", "创建", "附件"][j],
                54,
                B,
            )
        if cue > 42:
            if cue == 44 or p > 0.48:
                for top in range(315, 700, 32):
                    for x in (1540, 1755):
                        box(x, top, 4, 16, M)
                txt(1648, 506, "空", 65, R)
            blade(150 + 1640 * (ease(p * 1.2) if cue == 43 else 1), 300, 420)
            txt(
                960,
                826,
                "找不到期限" if cue == 43 else "置顶评论   /   复算代码",
                56,
                G,
            )
    elif i <= 4 or i >= 42:
        last = i >= 42
        title(
            {
                1: "被剪掉的",
                2: "假设  ·  笔记已删除",
                3: "点「恢复」还有用吗？",
                4: "模型能读到哪儿？",
                42: "候选里没有这句话",
                43: "知识库实战学习    /    第 23 课",
            }[i]
        )
        y = 275 + drift + int(150 * (1 - q))
        if rig:
            y = 275
        paper(-45, y, 2010, 450)
        for x in range(0, 1920, 36):
            box(x + (rig.feed if rig else 0), y + 18, 15, 6, B)
            box(x + (rig.feed if rig else 0), y + 424, 15, 6, B)
        if last:
            box(692, y + 45, 536, 360, B)
        if rig and i == 42:
            dy = int(940 * min(1, p * 1.8) ** 2)
            box(692, y + 45 + dy, 536, 360, P)
            txt(960, y + 230 + dy, "30", 450, B, 1)
        else:
            numeral = (
                str(round(30 * ease(p * 1.32)))
                if rig and i == 2
                else "30" if i != 3 else "?"
            )
            txt(960, y + 230, numeral, 450, D if last else B, 1)
        (
            txt(
                1350,
                y + 318,
                "个字" if i == 1 or last else "天" if i != 3 else "",
                82 if i != 3 else 1,
                R,
                0,
                2,
            )
            if i != 3
            else None
        )
        blade((1500 if i == 1 else 390) + q * (1360 if last else 220), y - 15, 480)
        txt(
            960,
            846,
            (
                "TOP-K"
                if last
                else [
                    "",
                    "KNOWLY     /     23",
                    "刚好到期？",
                    "假设情境",
                    "只看检索交来的片段",
                ][i]
            ),
            60,
            G,
            1 if last or i == 1 else 0,
        )
    elif i <= 10:
        if i == 5:
            txt(960, 240, "知识库实战学习     /     23", 56, G)
            txt(960, 540, "TOP-K", 490, P, 1)
            blade(1180, 310 + 150 * (1 - q), 445)
            txt(960, 850, "检  索", 82, R)
        else:
            title(
                {
                    6: "按相似度排名",
                    7: "K 决定取几条",
                    8: "知笺知识库   /   第 22 课实测排名",
                    9: "笔记误删几天还能恢复？",
                    10: "六段正文   /   余弦相似度",
                }[i]
            )
            k = round(1 + 4 * p) if i == 7 else 6
            for j, r in enumerate(data["results"]["recovery_instructed"]["ranking"]):
                x = 128 + j * 280
                y = (
                    317
                    + drift
                    + int(
                        (1 - ease((t - j * 0.12) * 1.5))
                        * (
                            [220, -160, 170, -100, 270, 80][j]
                            if i == 6
                            else 620 if i == 8 else 45
                        )
                    )
                )
                if rig:
                    y = rig.ticket(j)
                paper(x, y, 246, 438, P if j < k else D)
                txt(x + 123, y + 84, f"0{j+1}", 115, B if j < k else "#c8d9d4", 1)
                txt(
                    x + 123,
                    y + 225,
                    "#" + str(r["id"]),
                    69,
                    B if j < k else "#c8d9d4",
                    1,
                )
                txt(
                    x + 123,
                    y + 347,
                    f"{r['similarity']:.3f}",
                    63,
                    "#c5361e" if j < k else "#c8d9d4",
                    1,
                )
            if i == 7:
                blade(112 + k * 280, 310, 460)
                txt(960, 865, f"K = {k}", 80, R, 1)
    elif i <= 21:
        y = 184 + drift
        split = (
            0
            if i == 11
            else (
                580 * q * q
                if i == 12
                else 580 if i < 17 else 580 * (1 - q) if i == 17 else 0
            )
        )
        paper(210, y, 1500, 315)
        txt(366, y + 132, "54", 158, B, 1)
        txt(366, y + 255, "节选", 40, B)
        txt(1050, y + 104, "打开回收站，选中误删的笔记，", 62, B, 2)
        if i >= 14:
            box(847, y + 192, 406 * (q if i == 14 else 1), 71, G)
        txt(1050, y + 221, "再点「恢复」。", 65, B, 2)
        if rig:
            split = 0
        yy = y + 332 + split
        if yy < 1080:
            paper(210, yy, 1500, 334, G if i >= 18 else D)
            txt(366, yy + 160, "55", 158, B if i >= 18 else "#c8d9d4", 1)
            if i < 20:
                txt(
                    1050,
                    yy + 165,
                    "30 个字符" if i == 19 else "•  •  •  •  •  •",
                    75,
                    B if i >= 18 else "#c8d9d4",
                )
            else:
                txt(1050, yy + 100, "回收站只保留删除未满 30 天的笔记。", 60, B, 2)
                if i == 21:
                    txt(1050, yy + 224, "到期后系统会自动清除。", 63, B, 2)
        if rig:
            rig.tail()
        cut = y + 323 + (345 * (q if i == 18 else 1) if i >= 18 else 0)
        for x in range(190, 1730, 35):
            box(x, cut, 20, 4, R)
        txt(
            1815,
            cut,
            "K=2" if i >= 18 else "K=1",
            64,
            "#982e1d",
            1,
        )
        if rig:
            rig.scissors(cut)
        if i == 12 and not rig:
            box(170, cut - 10, 1580 * (1 - q), 22, R)
        if 13 <= i <= 16:
            txt(
                960,
                705 + 90 * (1 - q),
                [
                    "恢复步骤",
                    "怎么做？   点「恢复」",
                    "能留几天？    ____",
                    "期限未写明",
                ][i - 13],
                99,
                G if i < 15 else R,
                0,
                3,
            )
    elif i <= 24:
        title("回收站只保留删除未满 30 天的笔记")
        txt(
            960,
            386,
            "未满" if i == 22 else "差一分钟" if i == 23 else "到期自动清除",
            182,
            G if i < 24 else R,
            0,
            6,
        )
        box(0, 670, 1400, 9, G)
        box(1400, 670, 520, 9, D)
        for x in range(0, 1920, 40):
            box(x, 690, 3, 33 if x % 200 == 0 else 15, M)
        d.ellipse((1379, 650, 1421, 692), fill=B, outline=G, width=7)
        blade(
            450 + 750 * q if i == 22 else 1200 + 160 * q if i == 23 else 1360 + 40 * q,
            560,
            66,
        )
        txt(1400, 805, "满 30 天", 62, P)
    elif i <= 30:
        title(
            [
                "六段全拿？",
                "去首尾空白   /   含正文标点与换行",
                "K = 2",
                "再加四段",
                "K = 6",
                "多读了多少？",
            ][i - 25]
        )
        n = [6, 6, 2, 2 + min(4, int(p * 5)), 6, 6][i - 25]
        total = sum(sizes[:n])
        txt(
            855,
            405 + (1 - q) * 92,
            (
                f"+{sum(sizes[2:])}"
                if i == 30
                else "?" if i == 26 else str(n) if i in (25, 28) else str(total)
            ),
            300,
            R if i == 30 else P,
            1,
        )
        txt(1265, 464, "段" if i in (25, 28) else "字符", 72, M)
        x = 144
        for j, l in enumerate(sizes):
            w = l * 3.68
            c = D if j >= n else G if j < 2 else R if i == 30 else P
            if rig:
                if i == 25 and t < 0.23 * j:
                    x += w
                    continue
                drift = rig.segment(j)
            box(x, 602 + drift, w - 6, 146, c)
            txt(x + w / 2, 675 + drift, l, 68, B if j < n else "#c8d9d4", 1)
            if j < n:
                txt(x + w / 2, 804 + drift, names[j] if j != 1 else "期限", 38, P)
            x += w
        if rig:
            drift = 0
        blade(144 + total * 3.68 - 3, 596 + drift, 166)
    elif i <= 34:
        if i == 31:
            txt(960, 510, "K = 2 ?", 417, P, 1)
            blade(480 + 1080 * q, 223, 550)
        else:
            title("附件没提前下载，飞机上没网还能打开吗？")
            y = 281 + drift + (1 - q) * (550 if i == 32 else 68)
            if rig:
                y = 281 + rig.attachment()
            paper(216, y, 1488, 516)
            txt(460, y + 234, "56", 252, B, 1)
            txt(460, y + 416, "第 1 名", 48, B)
            txt(1130, y + 85, "离线查看附件", 62, B, 0, 2)
            txt(1130, y + 196, "打开离线模式后，可以在没有网络时打开附件。", 45, B, 2)
            if i >= 33:
                txt(1130, y + 291, "这只适用于断网前已经下载的附件。", 51, B, 2)
            if i == 34:
                box(722, y + 356, 816 * q, 78, G)
                txt(1130, y + 396, "未下载的附件要联网后再打开。", 54, B, 2)
    elif i <= 41:
        k = {
            35: 0,
            36: 0,
            37: 1,
            38: 2,
            39: 2,
            40: 1 + int(p * 6),
            41: 6 - round(4 * q),
        }[i]
        title(
            {
                35: "答案里必须有什么？",
                36: "两道题，两条必需证据",
                37: "K = 1",
                38: "K = 2",
                39: "证据齐了，回答还要另测",
                40: "用自己的问题逐档试",
                41: "证据够用，给回答留空间",
            }[i]
        )
        if rig and i == 41:
            k = 6 - min(4, int(p * 5))
        for j, row in enumerate([order, offline]):
            y = 274 + 248 * j + drift
            txt(
                285,
                y + 92,
                (["恢复期限", "下载条件"] if i > 35 else ["恢复", "离线"])[j],
                58,
                P,
            )
            for h, v in enumerate(row):
                x = 510 + 211 * h
                if rig:
                    if i == 35 and t < 0.28 * h + 0.45 * j:
                        continue
                    y = rig.slot(j, h)
                yes = v == [55, 56][j] and i >= 36
                box(x, y, 191, 186, (G if yes else P) if h < k else D)
                txt(x + 95, y + 94, v, 104, B if h < k else G if yes else "#c8d9d4", 1)
                if yes:
                    box(x, y + 178, 191, 8, G)
        blade(500 + 211 * k, 265 + drift, 447)
        txt(
            960,
            852,
            (
                f"K = {k}      /      {hits(k)} 道找齐，共 2 道"
                if k
                else "绿色标出必需证据" if i == 36 else "知笺    /    两次检索"
            ),
            52,
            G,
        )
    if rig and not 42 <= cue <= 44:
        im = rig.camera()
    return im
