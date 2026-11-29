import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageOps

from style import GRID, INK, MUTED, PALE, RED, RUST, SHEET, TEAL
from style import arrow, box, countdown, font, line, marked_text, serif, txt


ILLUSTRATION = Path(__file__).resolve().parents[1] / "问句与帮助文档.jpg"
QUERY = "没网怎么办？"
PASSAGES = {
    "A": ("离线时可以查看已下载的笔记。",),
    "B": ("离线时只能看到笔记标题，", "打开正文需要联网。"),
    "C": ("给笔记添加标签，可以按主题整理。",),
    "D": ("同步错误 4102 表示连接超时，", "请稍后重试。"),
    "E": ("同步错误 4120 表示登录失效，", "请重新登录。"),
}


def illustration(im, top, height):
    box(im, (104, top + 8, 984, top + height + 22), "#E5DCCD", radius=11)
    box(im, (93, top, 984, top + height + 14), SHEET, GRID, radius=11)
    with Image.open(ILLUSTRATION) as source:
        cropped = ImageOps.fit(source, (863, height - 14), Image.Resampling.LANCZOS)
    im.paste(cropped, (107, top + 14))


def title_card(im):
    illustration(im, 425, 653)
    line(im, [(95, 1153), (984, 1153)], GRID, 2)
    serif(im, (96, 1233), "换个说法，", 86)
    serif(im, (96, 1341), "还能搜到吗？", 86, TEAL)


def different_words(im):
    box(im, (93, 411, 984, 629), SHEET, GRID, radius=14)
    line(im, [(100, 444), (100, 590)], RED, 7)
    txt(im, (127, 447), "搜索框", 32, MUTED, True)
    marked_text(im, 130, 518, QUERY, "没网", 63, RED, RUST)

    illustration(im, 673, 492)

    box(im, (93, 1221, 984, 1484), SHEET, GRID, radius=14)
    line(im, [(100, 1258), (100, 1448)], TEAL, 7)
    txt(im, (127, 1264), "帮助文档", 32, MUTED, True)
    marked_text(im, 130, 1352, PASSAGES["A"][0], "离线", 52, TEAL, PALE)


def notebook_passages(im):
    for index, (key, label, highlighted_line, match) in enumerate((
        ("A", "旧版说明", 0, "已下载"),
        ("B", "新版说明", 1, "打开正文需要联网"),
        ("C", "标签整理", 0, "添加标签"),
    )):
        top = 417 + index * 329
        txt(im, (96, top), key, 52, TEAL, True)
        txt(im, (167, top + 11), label, 38, INK, True)
        box(im, (93, top + 71, 984, top + 274), SHEET, GRID, radius=13)
        lines = PASSAGES[key]
        start = top + (114 if len(lines) == 2 else 144)
        for row, sentence in enumerate(lines):
            y = start + row * 64
            if row == highlighted_line:
                marked_text(im, 132, y, sentence, match, 47, TEAL, PALE)
            else:
                txt(im, (132, y), sentence, 47)
    txt(im, (96, 1433), "D、E  同步报错说明", 34, MUTED, True)


def scoring_example(im):
    txt(im, (96, 417), "计分示例", 34, MUTED, True)
    box(im, (93, 478, 984, 763), SHEET, GRID, radius=14)
    txt(im, (126, 512), "搜索「导出文件」", 49, INK, True)
    for x, term in ((126, "导出"), (299, "文件")):
        box(im, (x, 617, x + 146, 708), RUST, radius=12)
        txt(im, (x + 73, 663), term, 42, RED, True, "mm")
    txt(im, (478, 664), "拆出两个查询词", 34, MUTED, anchor="lm")

    box(im, (93, 807, 984, 1096), SHEET, GRID, radius=14)
    marked_text(im, 127, 862, "选择目录后导出文件。", "导出文件", 53, RED, RUST)
    dot_x = 127 + font(53).getlength("选择目录后") + font(53, True).getlength("导出")
    line(im, [(dot_x, 850), (dot_x, 929)], SHEET, 4)
    line(im, [(127, 951), (950, 951)], GRID, 2)
    txt(im, (127, 985), "命中两个查询词", 37, MUTED)
    txt(im, (949, 983), "2 分", 49, RED, True, "rt")

    box(im, (93, 1134, 984, 1423), SHEET, GRID, radius=14)
    txt(im, (127, 1189), "选择保存目录。", 53)
    line(im, [(127, 1278), (950, 1278)], GRID, 2)
    txt(im, (127, 1312), "命中零词，在结果里省略这段", 37, MUTED)
    txt(im, (949, 1310), "0 分", 49, MUTED, True, "rt")


def keyword_no_match(im):
    box(im, (93, 414, 984, 718), SHEET, GRID, radius=14)
    txt(im, (125, 447), QUERY, 58, INK, True)
    for x, width, term in ((125, 115, "没"), (261, 115, "网"), (397, 198, "怎么办")):
        focus = term == "网"
        box(im, (x, 572, x + width, 664), RUST if focus else SHEET,
            RED if focus else GRID, radius=13)
        txt(im, (x + width / 2, 619), term, 43, RED if focus else INK, focus, "mm")
    txt(im, (634, 619), "问句分词", 36, MUTED, anchor="lm")

    txt(im, (95, 762), "B  新版说明", 39, INK, True)
    box(im, (93, 827, 984, 1081), SHEET, GRID, radius=14)
    txt(im, (125, 874), PASSAGES["B"][0], 50)
    marked_text(im, 125, 963, PASSAGES["B"][1], "联网", 50, RED, RUST)

    txt(im, (158, 1152), "网", 55, RED, True, "lm")
    txt(im, (259, 1154), "≠", 52, MUTED, anchor="lm")
    txt(im, (356, 1152), "联网", 55, RED, True, "lm")
    line(im, [(356, 1190), (465, 1190)], RED, 4)
    txt(im, (518, 1156), "「联网」是一个词", 37, MUTED, anchor="lm")

    box(im, (93, 1269, 984, 1478), RUST, RED, radius=15)
    txt(im, (128, 1318), "关键词检索", 35, RED, True)
    txt(im, (128, 1384), "无匹配结果", 54, INK, True)


def vector_directions(im):
    for x, width, label, fill in (
        (93, 249, "问句和原文", SHEET),
        (411, 258, "同一个模型", PALE),
        (738, 246, "各自的向量", SHEET),
    ):
        box(im, (x, 427, x + width, 553), fill, TEAL if fill == PALE else GRID, radius=14)
        txt(im, (x + width / 2, 493), label, 38, TEAL if fill == PALE else INK, True, "mm")
    arrow(im, (351, 492), (399, 492), TEAL, 5, 17)
    arrow(im, (678, 492), (726, 492), TEAL, 5, 17)

    box(im, (93, 611, 984, 1345), SHEET, GRID, radius=15)
    for x in range(142, 951, 72):
        line(im, [(x, 660), (x, 1287)], GRID, 1)
    for y in range(663, 1290, 72):
        line(im, [(142, y), (940, y)], GRID, 1)

    origin = (239, 1250)
    query = (447, 754)
    passage = (687, 900)
    line(im, [(142, 1250), (940, 1250)], MUTED, 3)
    line(im, [(239, 660), (239, 1287)], MUTED, 3)
    arrow(im, origin, query, INK, 10, 31)
    arrow(im, origin, passage, TEAL, 12, 34)
    ox, oy = origin
    angles = [math.degrees(math.atan2(y - oy, x - ox)) for x, y in (query, passage)]
    draw = ImageDraw.Draw(im)
    draw.arc((ox - 182, oy - 182, ox + 182, oy + 182),
             start=min(angles), end=max(angles), fill=TEAL, width=5)
    draw.ellipse((ox - 8, oy - 8, ox + 8, oy + 8), fill=INK)
    txt(im, (455, 705), "问句向量", 39, INK, True, "mb")
    txt(im, (712, 870), "资料向量", 39, TEAL, True)
    txt(im, (451, 1109), "比较方向", 37, TEAL, True)
    txt(im, (941, 1272), "方向为原理示意", 31, MUTED, anchor="rt")

    txt(im, (538, 1441), "方向越接近，余弦相似度越高", 47, TEAL, True, "mm")


def predict_first_result(im):
    box(im, (93, 415, 984, 552), SHEET, GRID, radius=14)
    txt(im, (128, 487), QUERY, 54, INK, True, "lm")
    txt(im, (95, 582), "候选原文", 34, MUTED, True)

    for index, (key, sentences) in enumerate(PASSAGES.items()):
        y = 640 + index * 139
        box(im, (93, y, 984, y + 124), SHEET, GRID, radius=12)
        txt(im, (132, y + 64), key, 41, INK, True, "mm")
        line(im, [(176, y + 22), (176, y + 103)], GRID, 2)
        for row, sentence in enumerate(sentences):
            text_y = y + (64 if len(sentences) == 1 else 39 + 49 * row)
            txt(im, (211, text_y), sentence, 40, INK, anchor="lm")

    box(im, (93, 1370, 984, 1517), PALE, TEAL, radius=14)
    txt(im, (128, 1444), "语义检索 · 第 1 名", 40, TEAL, True, "lm")
    txt(im, (635, 1448), "？", 73, TEAL, True, "mm")
    countdown(im, 919, 1445, TEAL)


def draw_frame(im, number):
    frames = {
        1: title_card,
        2: different_words,
        3: notebook_passages,
        4: scoring_example,
        5: keyword_no_match,
        6: vector_directions,
        7: predict_first_result,
    }
    frames[number](im)
