from PIL import ImageDraw

from style import GOLD, GRID, INK, MUTED, PALE, PAPER, RED, RUST, SHEET, TEAL
from style import box, font, line, txt


FIRST_QUESTION = "没网时还能查笔记吗？"
SECOND_QUESTION = "断网后能读到笔记正文吗？"
PASSAGE_TITLES = {"A": "已下载", "B": "笔记正文", "C": "标签整理"}
MODEL_COLUMNS = ((151, 490, "Mac 模型", TEAL, PALE), (607, 946, "BGE 模型", RED, RUST))
ROW_CENTERS = (922, 1093, 1294)


def question_band(im, label, question):
    box(im, (91, 420, 989, 590), fill=SHEET, outline=GRID, radius=12)
    line(im, [(96, 447), (96, 562)], TEAL, 8)
    txt(im, (126, 449), label, 30, MUTED, True)
    txt(im, (125, 506), question, 58, INK, True)


def candidates(im):
    txt(im, (92, 669), "候选资料", 32, MUTED, True, "lm")
    for x, (key, label) in zip((269, 515, 761), PASSAGE_TITLES.items()):
        box(im, (x, 626, x + 224, 711), fill=SHEET, outline=GRID, radius=12)
        txt(im, (x + 20, 668), key, 36, TEAL, True, "lm")
        txt(im, (x + 68, 668), label, 34, INK, False, "lm")


def rankings(im, left, right, *, follow_b=False, cutoff=False):
    for (x1, x2, model, color, tint), order in zip(MODEL_COLUMNS, (left, right)):
        box(im, (x1, 752, x2, 830), fill=tint, radius=12)
        txt(im, ((x1 + x2) / 2, 791), model, 37, color, True, "mm")

        for number, (y, key) in enumerate(zip(ROW_CENTERS, order), 1):
            tracked = follow_b and key == "B"
            fill = "#FBEDD4" if tracked else SHEET
            box(im, (x1, y - 67, x2, y + 67), fill=fill, outline=GOLD if tracked else GRID)
            if key is None:
                box(im, (x1 + 106, y - 6, x2 - 106, y + 6), fill=GRID, radius=6)
            elif key == "？":
                txt(im, ((x1 + x2) / 2, y), key, 71, INK, True, "mm")
            else:
                txt(im, (x1 + 33, y), key, 65, color if number == 1 else INK, True, "lm")
                txt(im, (x1 + 108, y), PASSAGE_TITLES[key], 41, INK, tracked, "lm")

    for number, y in enumerate(ROW_CENTERS, 1):
        txt(im, (109, y), str(number), 36, MUTED, True, "mm")

    if cutoff:
        for x in range(92, 850, 26):
            line(im, [(x, 1194), (x + 14, 1194)], MUTED, 3)
        txt(im, (960, 1194), "前两条", 29, MUTED, True, "rm")

    if follow_b:
        x1, x2 = MODEL_COLUMNS[0][1], MODEL_COLUMNS[1][0]
        y1, y2 = ROW_CENTERS[left.index("B")], ROW_CENTERS[right.index("B")]
        points = [(x1, y1), (x2, y2)]
        line(im, points, PAPER, 13)
        line(im, points, GOLD, 5)
        for x, y in points:
            ImageDraw.Draw(im).ellipse((x - 7, y - 7, x + 7, y + 7), fill=GOLD)


def first_tops(im):
    question_band(im, "第一轮提问", FIRST_QUESTION)
    candidates(im)
    rankings(im, ("A", None, None), ("A", None, None))


def first_ranks(im):
    question_band(im, "第一轮提问", FIRST_QUESTION)
    candidates(im)
    rankings(im, ("A", "C", "B"), ("A", "B", "C"), follow_b=True, cutoff=True)
    txt(im, (540, 1470), "页面只显示前两条", 45, INK, True, "mm")


def make_prediction(im):
    question_band(im, "第二轮提问", SECOND_QUESTION)
    candidates(im)
    rankings(im, ("？", None, None), ("？", None, None))
    txt(im, (540, 1470), "两边还会都把 A 排第一吗？", 48, INK, True, "mm")


def second_ranks(im):
    question_band(im, "第二轮提问", SECOND_QUESTION)
    candidates(im)
    rankings(im, ("A", "B", "C"), ("B", "A", "C"), follow_b=True)


def read_document(im):
    question_band(im, "回到问句", SECOND_QUESTION)
    txt(im, (92, 687), "文档来源", 34, MUTED, True, "lm")
    box(im, (280, 641, 596, 730), fill=PALE, radius=12)
    box(im, (615, 641, 989, 730), fill=RUST, radius=12)
    txt(im, (438, 685), "A · 旧版说明", 41, TEAL, True, "mm")
    txt(im, (802, 685), "B · 新版说明", 41, RED, True, "mm")
    line(im, [(802, 730), (802, 822)], GOLD, 4)

    box(im, (91, 822, 989, 1348), fill=SHEET, outline=GRID, radius=14)
    txt(im, (132, 877), "交给模型的原文", 34, MUTED, True)
    line(im, [(132, 947), (946, 947)], GRID, 2)
    txt(im, (131, 1017), "离线时只能看到笔记标题，", 60, INK)
    clause = "打开正文需要联网"
    underline = font(65, True).getlength(clause)
    box(im, (124, 1126, 143 + underline, 1212), fill="#FBEDD4", radius=10)
    txt(im, (131, 1142), f"{clause}。", 65, INK, True)
    line(im, [(131, 1219), (131 + underline, 1219)], RED, 5)
    txt(im, (540, 1467), "回答前，先核对适用版本", 44, INK, True, "mm")


def scores(im):
    question_band(im, "第二轮提问", SECOND_QUESTION)
    box(im, (91, 643, 989, 789), fill="#FBEDD4", outline=GOLD, radius=14)
    txt(im, (126, 716), "资料 B", 41, INK, True, "lm")
    line(im, [(304, 672), (304, 760)], GOLD, 2)
    txt(im, (341, 716), "打开正文需要联网", 45, INK, True, "lm")

    for x, (_, _, model, color, tint), score, rank in (
        (91, MODEL_COLUMNS[0], "0.9495", 2),
        (555, MODEL_COLUMNS[1], "0.6826", 1),
    ):
        center = x + 217
        box(im, (x, 856, x + 434, 1392), fill=SHEET, outline=GRID)
        box(im, (x + 16, 872, x + 418, 953), fill=tint, radius=12)
        txt(im, (center, 913), model, 40, color, True, "mm")
        txt(im, (center, 1043), "余弦相似度", 32, MUTED, anchor="mm")
        txt(im, (center, 1140), score, 86, color, True, "mm")
        line(im, [(x + 42, 1221), (x + 392, 1221)], GRID, 2)
        txt(im, (center, 1307), f"第 {rank} 名", 58, INK, True, "mm")

    txt(im, (540, 1481), "名次来自各自的榜单", 42, INK, True, "mm")


def draw_frame(im, n):
    frames = {
        5: first_tops,
        6: first_ranks,
        7: make_prediction,
        8: second_ranks,
        9: read_document,
        11: scores,
    }
    frames[n](im)
