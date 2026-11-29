import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageOps

from style import GRID, INK, MUTED, PALE, RED, RUST, SHEET, TEAL, arrow, box, line, serif, txt


def opening(im):
    txt(im, (91, 422), "新版用户的问题", 35, TEAL, True)
    serif(im, (88, 490), "断网后能读到笔记正文吗？", 69)
    asset = Path(__file__).resolve().parents[1] / "笔记与说明书.jpg"
    with Image.open(asset) as original:
        illustration = ImageOps.fit(original, (900, 600), Image.Resampling.LANCZOS)
    im.paste(illustration, (90, 628))
    line(im, [(90, 1320), (990, 1320)], GRID, 2)
    txt(im, (92, 1356), "同一个问题，同一批资料", 39, MUTED)
    serif(im, (89, 1433), "换个模型，谁排第一？", 66)


def directions(im):
    txt(im, (90, 420), "问题和资料", 41, TEAL, True)
    arrow(im, (345, 445), (402, 445), MUTED, 4, 15)
    txt(im, (432, 420), "模型算坐标", 41, INK, True)
    arrow(im, (663, 445), (720, 445), MUTED, 4, 15)
    txt(im, (752, 420), "画出箭头", 41, INK, True)

    box(im, (90, 543, 990, 1475), SHEET, GRID)
    for x in range(148, 955, 75):
        line(im, [(x, 603), (x, 1388)], GRID, 2)
    for y in range(617, 1389, 75):
        line(im, [(148, y), (932, y)], GRID, 2)
    origin, query, source = (272, 1292), (481, 734), (799, 994)
    line(im, [(146, origin[1]), (932, origin[1])], MUTED, 3)
    line(im, [(origin[0], 603), (origin[0], 1388)], MUTED, 3)
    arrow(im, origin, query, RED, 12, 36)
    arrow(im, origin, source, TEAL, 12, 36)
    draw = ImageDraw.Draw(im)
    draw.arc((origin[0] - 150, origin[1] - 150, origin[0] + 150, origin[1] + 150),
             start=291, end=330, fill=INK, width=4)
    draw.ellipse((origin[0] - 10, origin[1] - 10, origin[0] + 10, origin[1] + 10),
                 fill=INK)
    txt(im, (query[0], query[1] - 59), "问题", 47, RED, True, "mt")
    txt(im, (source[0], source[1] - 63), "资料", 47, TEAL, True, "mt")
    txt(im, (origin[0] + 29, origin[1] + 30), "共同起点", 35, MUTED)
    txt(im, (961, 1434), "方向示意", 30, MUTED, anchor="rt")


def documents(im):
    entries = [
        ("A", "旧版说明", ["离线时可以查看已下载的笔记。"]),
        ("B", "新版说明", ["离线时只能看到笔记标题，", "打开正文需要联网。"]),
        ("C", "标签整理", ["给笔记添加标签，可以按主题整理。"]),
    ]
    for i, (letter, caption, lines) in enumerate(entries):
        y = 424 + i * 320
        txt(im, (94, y), letter, 57, TEAL, True)
        txt(im, (160, y + 12), caption, 39, INK, True)
        box(im, (93, y + 77, 987, y + 256), SHEET, GRID, radius=13)
        for index, text in enumerate(lines):
            txt(im, (122, y + (119 if len(lines) == 2 else 142) + index * 60), text, 48)
    txt(im, (92, 1460), "上方为资料标签，纸页内为输入原文。", 35, MUTED)


def model_comparison(im):
    box(im, (90, 431, 990, 633), SHEET, GRID)
    txt(im, (540, 471), "同一个问句和三段原文", 49, INK, True, "mt")
    txt(im, (540, 558), "问句     ·     A     ·     B     ·     C", 40, MUTED, True, "mt")
    line(im, [(540, 634), (540, 700)], MUTED, 4)
    line(im, [(304, 700), (776, 700)], MUTED, 4)
    for cx, color, tint, model, name in [
        (304, TEAL, PALE, "Mac 模型", "简体中文句向量"),
        (776, RED, RUST, "BGE 模型", "智源中文模型"),
    ]:
        arrow(im, (cx, 700), (cx, 770), color, 4, 17)
        box(im, (cx - 214, 775, cx + 214, 1366), SHEET, color)
        box(im, (cx - 195, 796, cx + 195, 974), tint, radius=11)
        txt(im, (cx, 823), model, 55, color, True, "mt")
        txt(im, (cx, 901), name, 36, MUTED, anchor="mt")
        txt(im, (cx, 1025), "问句与资料的向量", 39, INK, True, "mt")
        arrow(im, (cx, 1095), (cx, 1158), color, 4, 18)
        txt(im, (cx, 1204), "算余弦相似度", 41, color, True, "mt")
        txt(im, (cx, 1282), "分数从高到低排", 36, INK, anchor="mt")
    txt(im, (540, 1453), "每套模型在自己的向量里打分。", 40, MUTED, anchor="mt")


def two_maps(im):
    topic_colors = {"问题": INK, "A": "#536979", "B": "#9B5B22"}
    for left, model, color, tint, coordinates in [
        (90, "Mac 模型", TEAL, PALE,
         [("问题", (202, 239)), ("A", (126, 181)), ("B", (332, 430))]),
        (558, "BGE 模型", RED, RUST,
         [("问题", (158, 212)), ("B", (258, 281)), ("A", (336, 446))]),
    ]:
        top = 498
        box(im, (left, top, left + 432, 1326), SHEET, GRID)
        box(im, (left + 16, top + 16, left + 416, top + 106), tint, radius=10)
        txt(im, (left + 216, top + 41), model, 45, color, True, "mt")

        chart_top = 665
        for dx in range(36, 403, 51):
            line(im, [(left + dx, chart_top), (left + dx, chart_top + 550)], GRID, 2)
        for dy in range(0, 550, 55):
            line(im, [(left + 35, chart_top + dy), (left + 398, chart_top + dy)], GRID, 2)
        origin = (left + 67, chart_top + 507)
        nearer_label = coordinates[1][0]
        query_angle, nearer_angle = (
            math.degrees(math.atan2(chart_top + dy - origin[1], left + dx - origin[0]))
            for _, (dx, dy) in coordinates[:2]
        )
        ox, oy = origin
        ImageDraw.Draw(im).arc(
            (ox - 130, oy - 130, ox + 130, oy + 130),
            start=min(query_angle, nearer_angle), end=max(query_angle, nearer_angle),
            fill=color, width=6,
        )
        for label, (dx, dy) in coordinates:
            x, y = left + dx, chart_top + dy
            arrow(im, origin, (x, y), topic_colors[label], 9, 28)
            txt(im, (x, y - 25), label, 37, topic_colors[label], True, "mb")
        ImageDraw.Draw(im).ellipse(
            (origin[0] - 8, origin[1] - 8, origin[0] + 8, origin[1] + 8), fill=INK
        )
        txt(im, (left + 216, 1250), f"问题和 {nearer_label} 的夹角更小",
            33, color, True, "mt")
    txt(im, (540, 1434), "二维方向示意，位置和角度为教学示例。", 36, MUTED, anchor="mt")


def draw_frame(im, n):
    {1: opening, 2: directions, 3: documents, 4: model_comparison, 10: two_maps}[n](im)
