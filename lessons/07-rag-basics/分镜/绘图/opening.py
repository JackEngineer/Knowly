"""开场、三段原文与下一课的视觉。"""
from PIL import Image, ImageDraw
from common import BOARD, INK, MUTED, GREEN, RUST, LINE, PAPER, SOFT, txt, box, wrap

SHEET = "#FFFCF4"


def arrow(d, x1, y, x2):
    d.line((x1, y, x2 - 10, y), fill=MUTED, width=4)
    d.polygon([(x2, y), (x2 - 16, y - 9), (x2 - 16, y + 9)], fill=MUTED)


def page(d, x, y, w, h, color, tab=False):
    box(d, (x + 6, y + 7, x + w + 6, y + h + 7), "#DFDDCB", radius=8)
    box(d, (x, y, x + w, y + h), SHEET, LINE, 8)
    if tab:
        box(d, (x + 22, y - 12, x + 78, y + 13), color, radius=4)
    for i, fraction in enumerate((.70, .80, .50)):
        yy = y + h * (.32 + .17 * i)
        d.line((x + 22, yy, x + w * fraction, yy), fill=color if i == 0 else LINE, width=5)


def draw_opening(im, n):
    d = ImageDraw.Draw(im)
    if n == 1:
        with Image.open(BOARD / "原文与回答.jpg") as src:
            art = src.resize((896, 597), Image.Resampling.LANCZOS)
        im.paste(art, (92, 535))
        d.line((94, 1170, 984, 1170), fill=LINE, width=2)
        txt(d, 97, 1200, "资料库里的原文", 35, MUTED)
        txt(d, 744, 1200, "模型的回答", 35, MUTED)
    elif n == 2:
        txt(d, 108, 531, "检索增强生成", 90, INK, True)
        d.line((110, 695, 966, 695), fill=LINE, width=2)
        page(d, 137, 847, 235, 245, GREEN, True)
        page(d, 678, 847, 235, 245, RUST)
        arrow(d, 424, 971, 631)
        txt(d, 458, 890, "参考", 41, GREEN, True)
        txt(d, 161, 1165, "外部资料", 43, INK, True)
        txt(d, 707, 1165, "模型回答", 43, INK, True)
    elif n == 3:
        steps = [
            ("检索", "用问题找回相关原文", "问题", "候选原文"),
            ("增强", "把选中的原文交给模型", "问题", "选中原文"),
            ("生成", "模型读着材料写回答", "本轮输入", "回答"),
        ]
        for i, (term, heading, left, right) in enumerate(steps):
            y = 502 + i * 283
            box(d, (101, y, 979, y + 228), SHEET, LINE)
            txt(d, 132, y + 36, term, 54, GREEN, True)
            txt(d, 315, y + 36, heading, 45, INK, True)
            txt(d, 317, y + 140, left, 34, MUTED)
            if i == 1:
                txt(d, 515, y + 138, "＋", 35, GREEN, True)
            else:
                arrow(d, 505, y + 158, 577)
            txt(d, 622, y + 140, right, 34, MUTED)
    elif n == 4:
        # 打开的书和答题纸分别占据画面两侧。
        d.polygon([(110, 686), (303, 654), (446, 690), (583, 653), (662, 677),
                   (662, 991), (455, 1026), (308, 995), (110, 1023)], fill=GREEN)
        for depth in (14, 7, 0):
            y = 675 + depth
            d.polygon([(113,y), (292,y-34), (445,y+7), (445,y+305),
                       (291,y+269), (113,y+304)], fill=SHEET, outline=LINE, width=3)
            d.polygon([(445,y+7), (550,y-34), (647,y-18), (647,y+281),
                       (543,y+271), (445,y+305)], fill=SHEET, outline=LINE, width=3)
        d.polygon([(489,655),(530,640),(530,748),(510,736),(489,756)],fill=GREEN)
        for y in (770, 804, 838, 872):
            d.line((147,y,281,y-23,402,y+4), fill=LINE, width=4)
        page(d, 736, 761, 197, 268, RUST)
        txt(d, 137, 1110, "翻到相关书页", 42, INK, True)
        txt(d, 700, 1110, "参照原文作答", 39, INK, True)
    elif n == 5:
        for x, y, label, phrase, fill in [
            (107, 565, "上一轮", "我用的是新版笔记应用。", SOFT),
            (177, 936, "这次的问题", "没网时能打开笔记正文吗？", SHEET),
        ]:
            txt(d, x, y, label, 37, MUTED, True)
            box(d, (x, y + 78, 975, y + 254), fill, LINE)
            txt(d, x + 29, y + 135, phrase, 49, INK, True)
    elif n == 6:
        txt(d, 108, 412, "新版用户问", 31, MUTED, True)
        txt(d, 309, 401, "没网时能打开笔记正文吗？", 42, INK, True)
        for i, (letter, title, body) in enumerate([
            ("A", "旧版说明", "离线时可以查看已下载的笔记。"),
            ("B", "新版说明", "离线时只能看到笔记标题，打开正文需要联网。"),
            ("C", "标签说明", "给笔记添加标签，可以按主题整理。"),
        ]):
            y = 495 + i * 283
            box(d, (106,y,973,y+248), SHEET, LINE)
            txt(d, 139, y+30, letter, 46, MUTED, True)
            txt(d, 230, y+32, title, 46, INK, True)
            lines = body.replace("，", "，\n") if letter == "B" else body
            wrap(d, 230, y+116, lines, 42, 695)
    elif n == 17:
        for i, label in enumerate(("文档", "网页", "扫描件")):
            x = 131 + i * 290
            page(d, x, 603, 225, 239, GREEN if i == 0 else MUTED, i == 0)
            if i == 1:
                d.line((x, 643, x+225, 643), fill=MUTED, width=3)
                for j in range(3):
                    d.ellipse((x+18+18*j,620,x+26+18*j,628),fill=MUTED)
            if i == 2:
                for dx, dy, sx, sy in [(12,12,1,1),(212,12,-1,1),(12,226,1,-1),(212,226,-1,-1)]:
                    px, py = x+dx, 603+dy
                    d.line((px+24*sx,py,px,py,px,py+24*sy),fill=RUST,width=4)
            txt(d, x+34, 901, label, 48, INK, True)
        d.line((108,1068,978,1068), fill=LINE, width=2)
        txt(d, 110, 1148, "第 08 课", 38, GREEN, True)
        txt(d, 110, 1238, "知识数据来源", 73, INK, True)
