from PIL import ImageDraw

from style import GOLD, GRID, INK, MUTED, PALE, RED, RUST, SHEET, TEAL
from style import arrow, box, line, serif, txt


def dimension_mismatch(im):
    slots = (90, 243, 396, 549, 702, 855)
    apple_positions = ("1", "2", "…", "512", "…", "640")
    for y, description, color, tint, count, positions in (
        (434, "旧资料向量 · Mac", TEAL, PALE, "640 项", apple_positions),
        (751, "新问句向量 · BGE", RED, RUST, "512 项", apple_positions[:4]),
    ):
        txt(im, (90, y), description, 44, color, True)
        txt(im, (985, y + 19), count, 54, color, True, "rm")
        for x, position in zip(slots, positions):
            box(im, (x, y + 83, x + 130, y + 193), tint, color)
            txt(im, (x + 65, y + 138), position, 47, color, True, "mm")
    line(im, [(90, 693), (326, 693)], GRID, 2)
    line(im, [(754, 693), (990, 693)], GRID, 2)
    txt(im, (540, 693), "两组向量无法逐项比较", 34, RED, True, "mm")
    for x in slots[4:]:
        for offset in (0, 40, 80, 120):
            line(im, [(x + offset, 834), (x + offset + 10, 834)], GOLD, 3)
            line(im, [(x + offset, 944), (x + offset + 10, 944)], GOLD, 3)
        for side in (x, x + 130):
            for top in (844, 874, 904, 934):
                line(im, [(side, top), (side, top + 9)], GOLD, 3)
    txt(im, (844, 991), "没有对应项", 38, RED, True, "mt")
    txt(im, (90, 991), "方格标的是第几项", 32, MUTED)

    line(im, [(90, 1096), (990, 1096)], GRID, 3)
    txt(im, (91, 1174), "就算个数一样", 44, MUTED, True)
    serif(im, (86, 1270), "也要确认是同一套坐标", 67)
    line(im, [(92, 1395), (404, 1395)], GOLD, 5)


def rebuild_vectors(im):
    centers = (303, 777)
    for x, title, note in (
        (90, "资料原文", "逐段算向量"),
        (564, "以后来的问题", "提问时再算"),
    ):
        box(im, (x, 430, x + 426, 654), SHEET, GRID, 3)
        txt(im, (x + 29, 467), title, 45, INK, True)
        txt(im, (x + 29, 541), note, 35, MUTED)
    for i, letter in enumerate(("A", "B", "C")):
        x = 302 + 61 * i
        box(im, (x, 580, x + 49, 629), PALE, GRID, radius=6)
        txt(im, (x + 24, 605), letter, 30, TEAL, True, "mm")

    box(im, (90, 754, 990, 956), RUST, RED, 3)
    for x in centers:
        arrow(im, (x, 662), (x, 747), RED, 5, 18)
        arrow(im, (x, 967), (x, 1049), RED, 5, 18)
    txt(im, (540, 810), "同一个新模型", 32, RED, True, "mt")
    txt(im, (540, 858), "BGE", 72, RED, True, "mt")

    for x, title in ((90, "新资料向量"), (564, "新问题向量")):
        box(im, (x, 1056, x + 426, 1229), SHEET, GRID, 3)
        txt(im, (x + 213, 1090), title, 44, INK, True, "mt")
        txt(im, (x + 213, 1164), "每组 512 项", 35, RED, True, "mt")
    for x in centers:
        line(im, [(x, 1230), (x, 1281), (540, 1281)], RED, 4)
    arrow(im, (540, 1281), (540, 1333), RED, 5, 17)
    box(im, (253, 1340, 827, 1462), INK)
    txt(im, (540, 1401), "用新向量搜资料", 48, SHEET, True, "mm")


def evaluate_models(im):
    box(im, (90, 424, 990, 699), SHEET, GRID, 3)
    txt(im, (117, 459), "要测试的问题", 34, TEAL, True)
    txt(im, (117, 513), "断网后能读到笔记正文吗？", 51, INK, True)
    line(im, [(116, 588), (963, 588)], GRID, 2)
    box(im, (116, 612, 177, 670), RUST, GOLD, radius=8)
    txt(im, (147, 640), "B", 36, RED, True, "mm")
    txt(im, (200, 621), "先标要找的原文", 34, MUTED)
    txt(im, (519, 620), "打开正文需要联网", 38, INK, True)

    txt(im, (93, 779), "查看各自的前两条", 39, INK, True)
    txt(im, (987, 790), "计数示例", 31, MUTED, anchor="rt")
    for x, model, color, documents in (
        (90, "Mac", TEAL, ("A", "B")),
        (564, "BGE", RED, ("B", "A")),
    ):
        box(im, (x, 846, x + 426, 1240), SHEET, GRID, 3)
        txt(im, (x + 29, 879), model, 43, color, True)
        line(im, [(x + 25, 950), (x + 401, 950)], color, 3)
        for i, letter in enumerate(documents):
            y = 965 + 122 * i
            if letter == "B":
                box(im, (x + 21, y, x + 405, y + 100), RUST, GOLD)
                txt(im, (x + 380, y + 52), "命中", 34, RED, True, "rm")
            txt(im, (x + 48, y + 52), i + 1, 38, MUTED, anchor="lm")
            txt(im, (x + 134, y + 52), letter, 54, INK, True, "lm")

    line(im, [(90, 1310), (990, 1310)], GRID, 3)
    txt(im, (93, 1360), "每道题都这样查", 38, MUTED, True)
    serif(im, (88, 1425), "分别数有多少道题命中", 56)


def review_question(im):
    for x, model, positions in (
        (90, "模型一", (True, False)),
        (564, "模型二", (False, True)),
    ):
        box(im, (x, 441, x + 426, 966), SHEET, GRID, 3)
        txt(im, (x + 29, 486), model, 45, INK, True)
        line(im, [(x + 25, 573), (x + 401, 573)], GRID, 3)
        for i, is_target in enumerate(positions):
            y = 622 + i * 143
            if is_target:
                box(im, (x + 24, y - 8, x + 402, y + 98), PALE, TEAL)
            txt(im, (x + 47, y + 45), i + 1, 47, TEAL if is_target else MUTED, True, "lm")
            txt(
                im, (x + 121, y + 45), "目标原文" if is_target else "另一段资料",
                41, TEAL if is_target else MUTED, is_target, "lm",
            )
    txt(im, (540, 1043), "如果用户只会点开第一条", 42, MUTED, True, "mt")
    serif(im, (540, 1128), "你会按前几条比较？", 67, anchor="mt")
    for x, label in ((90, "前 1 条"), (564, "前 2 条")):
        box(im, (x, 1320, x + 426, 1454), SHEET, GRID, 3)
        ImageDraw.Draw(im).ellipse((x + 66, 1370, x + 98, 1402), outline=TEAL, width=4)
        txt(im, (x + 130, 1387), label, 46, INK, True, "lm")


def next_lesson(im):
    for x, y, label, word, color, tint in (
        (90, 456, "问题里写", "没网", TEAL, PALE),
        (596, 642, "原文里写", "离线", RED, RUST),
    ):
        box(im, (x + 5, y + 8, x + 394, y + 289), GRID, radius=22)
        box(im, (x, y, x + 389, y + 281), SHEET, color, 3, 22)
        txt(im, (x + 32, y + 29), label, 35, color, True)
        box(im, (x + 30, y + 103, x + 359, y + 243), tint, radius=9)
        serif(im, (x + 195, y + 124), word, 98, color, "mt")
    line(im, [(487, 705), (511, 705)], GOLD, 3)
    line(im, [(566, 705), (590, 705)], GOLD, 3)
    txt(im, (539, 706), "?", 56, RED, True, "mm")
    line(im, [(90, 1030), (990, 1030)], GRID, 3)
    txt(im, (92, 1112), "第 05 课", 42, RED, True)
    serif(im, (85, 1202), "语义检索", 88)
    serif(im, (86, 1325), "与关键词检索", 88)
    line(im, [(91, 1472), (306, 1472)], TEAL, 5)


def draw_frame(im, n):
    scenes = {
        12: dimension_mismatch,
        13: rebuild_vectors,
        14: evaluate_models,
        15: review_question,
        16: next_lesson,
    }
    scenes[n](im)
