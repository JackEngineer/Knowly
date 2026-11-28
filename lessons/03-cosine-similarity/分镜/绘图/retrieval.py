from PIL import ImageDraw

from style import INK, TEAL, RED, MUTED, GRID, PAPER, txt, line


LEFT, RIGHT = 88, 992
PALE = "#E2EBE6"
RUST_WASH = "#F5E3D7"
SHEET = "#FFFBF0"


def text(im, x, y, value, size, color=INK, bold=False, anchor="lt"):
    txt(im, (x, y), value, size, color=color, bold=bold, anchor=anchor)


def rule(im, y, color=GRID, width=3):
    line(im, [(LEFT, y), (RIGHT, y)], color, width)


def band(im, y, label, question):
    d = ImageDraw.Draw(im)
    d.rectangle((LEFT, y, RIGHT, y + 185), fill=PALE)
    d.rectangle((LEFT, y, LEFT + 9, y + 185), fill=TEAL)
    text(im, LEFT + 32, y + 27, label, 37, TEAL, True)
    text(im, LEFT + 32, y + 88, question, 53, INK, True)


def source_rows(im):
    band(im, 396, "问题原句", "没网时还能查笔记吗？")
    text(im, LEFT, 652, "资料原文", 41, TEAL, True)
    rule(im, 718, TEAL, 5)

    rows = [
        ("A", ["离线时可以查看", "已下载的笔记。"]),
        ("B", ["离线时只能看到笔记标题，", "打开正文需要联网。"]),
        ("C", ["给笔记添加标签，", "可以按主题整理。"]),
    ]
    for i, (key, phrases) in enumerate(rows):
        y = 755 + 264 * i
        text(im, LEFT + 5, y + 5, key, 95, TEAL, True)
        line(im, [(226, y + 5), (226, y + 143)], GRID, 3)
        for j, phrase in enumerate(phrases):
            text(im, 267, y + j * 64, phrase, 49)
        rule(im, y + 208)


def first_result(im):
    band(im, 397, "问题原句", "没网时还能查笔记吗？")
    centers = (161, 306, 561, 852)
    for x, title in zip(centers, ["名次", "资料", "余弦相似度", "系统距离"]):
        text(im, x, 694, title, 40, TEAL, True, "mm")
    text(im, centers[2], 760, "从大到小", 36, MUTED, False, "mm")
    text(im, centers[3], 760, "从小到大", 36, MUTED, False, "mm")
    rule(im, 816, TEAL, 5)
    rows = [
        ("1", "A", "0.9233", "0.3917"),
        ("2", "C", "0.9057", "0.4343"),
        ("3", "B", "0.9032", "0.4400"),
    ]
    d = ImageDraw.Draw(im)
    for i, (rank, key, similarity, distance) in enumerate(rows):
        y = 929 + i * 202
        if i == 0:
            d.rectangle((LEFT, y - 72, RIGHT, y + 72), fill=RUST_WASH)
            d.rectangle((LEFT, y - 72, LEFT + 7, y + 72), fill=RED)
        text(im, centers[0], y, rank, 60, MUTED, False, "mm")
        text(im, centers[1], y - 22, key, 62, INK, True, "mm")
        text(
            im,
            centers[1],
            y + 40,
            {"A": "已下载", "B": "正文", "C": "标签"}[key],
            32,
            MUTED,
            False,
            "mm",
        )
        text(im, centers[2], y, similarity, 66, RED if i == 0 else INK, True, "mm")
        text(im, centers[3], y, distance, 53, MUTED, False, "mm")
        rule(im, y + 105)


def rerank(im):
    d = ImageDraw.Draw(im)
    for y, label, question, color in [
        (402, "原问题", "没网时还能查笔记吗？", MUTED),
        (545, "新问题", "断网后能读到笔记正文吗？", TEAL),
    ]:
        text(im, 92, y, label, 34, color, True)
        text(im, 92, y + 46, question, 50, INK, True)
    rule(im, 678, TEAL, 5)
    text(im, 92, 746, "原问题 · 相似度", 38, MUTED, True)
    text(im, RIGHT - 2, 746, "新问题 · 相似度", 38, TEAL, True, "rt")
    ranks_y = [956, 1150, 1344]
    left, right = 392, 688
    # Rows of equal height encode rank. The endpoint numbers give the actual scores.
    pairs = [
        ("A", 0, 0, "0.9233", "0.9530"),
        ("C", 1, 2, "0.9057", "0.9412"),
        ("B", 2, 1, "0.9032", "0.9495"),
    ]
    for i, y in enumerate(ranks_y):
        line(im, [(95, y + 69), (982, y + 69)], GRID, 2)
    for key, old, new, before, after in pairs:
        y1, y2 = ranks_y[old], ranks_y[new]
        color = RED if key == "B" else MUTED
        if key == "B":
            line(im, [(left, y1), (right, y2)], PAPER, 19)
        line(im, [(left, y1), (right, y2)], color, 8 if key == "B" else 4)
        for x, y in [(left, y1), (right, y2)]:
            d.ellipse((x - 8, y - 8, x + 8, y + 8), fill=color)
        for x, y, rank, number in [
            (95, y1, old + 1, before),
            (708, y2, new + 1, after),
        ]:
            text(im, x, y, str(rank), 38, MUTED, False, "lm")
            text(im, x + 54, y, key, 61, color if key == "B" else INK, True, "lm")
            text(
                im,
                x + 110,
                y,
                number,
                46,
                color if key == "B" else INK,
                key == "B",
                "lm",
            )


def documents(im):
    d = ImageDraw.Draw(im)
    band(im, 392, "要核对的问题", "断网后能读到笔记正文吗？")

    def page(top, bottom, tint, key, version, rank, lines, highlighted):
        d.rectangle((LEFT + 11, top + 13, RIGHT, bottom + 13), fill=GRID)
        d.rectangle((LEFT, top, RIGHT - 12, bottom), fill=SHEET, outline=GRID, width=3)
        d.rectangle((LEFT, top, LEFT + 10, bottom), fill=tint)
        text(im, 125, top + 32, key, 54, tint, True)
        text(im, 207, top + 40, version, 43, INK, True)
        text(im, 943, top + 40, f"检索第{rank}名", 38, MUTED, False, "rt")
        line(im, [(125, top + 105), (938, top + 105)], GRID, 2)
        for i, (phrase, x_start, cols) in enumerate(lines):
            y = top + 150 + i * 77
            if i == highlighted:
                d.rectangle(
                    (128 + x_start * 54, y + 52, 128 + (x_start + cols) * 54, y + 61),
                    fill=tint,
                )
            text(im, 128, y, phrase, 54, INK, i == highlighted)

    page(
        651,
        977,
        MUTED,
        "A",
        "旧版说明",
        "一",
        [("离线时可以查看", 0, 0), ("已下载的笔记。", 0, 6)],
        1,
    )
    page(
        1068,
        1434,
        RED,
        "B",
        "新版说明",
        "二",
        [("离线时只能看到笔记标题，", 0, 0), ("打开正文需要联网。", 0, 8)],
        1,
    )


def draw_frame(im, n):
    {10: source_rows, 12: first_result, 13: rerank, 14: documents}[n](im)
