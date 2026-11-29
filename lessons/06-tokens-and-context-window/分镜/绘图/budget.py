"""第 07–12 镜。教学容量条统一使用 0 到 100 的刻度。"""

from PIL import ImageDraw, ImageFont

from style import GEORGIA, GRID, INK, MUTED, PALE, RED, RUST, SHEET, TEAL
from style import box, line, serif, txt


LEFT = 108
RIGHT = 972
DARK = "#173F36"
MINT = "#C7DED1"
GOLD = "#D8BD80"


def position(n):
    return round(LEFT + (RIGHT - LEFT) * n / 100)


def bar(im, y, segments, height=92):
    """各段用累计终点定位，保证不同镜头的刻度对齐。"""
    d = ImageDraw.Draw(im)
    start = 0
    for end, fill, label, color in segments:
        x0, x1 = position(start), position(end)
        d.rectangle((x0, y, x1, y + height), fill=fill)
        if label:
            txt(im, ((x0 + x1) / 2, y + height / 2), label, 41, color, True, "mm")
        start = end
    d.rectangle((LEFT, y, RIGHT, y + height), outline=INK, width=2)


def ticks(im, y, marks):
    line(im, [(LEFT, y), (RIGHT, y)], GRID, 2)
    for n in range(0, 101, 5):
        x = position(n)
        length = 16 if n in marks else 8
        line(im, [(x, y), (x, y + length)], MUTED, 2)
    for n in marks:
        x = position(n)
        anchor = "lt" if n == 0 else "rt" if n == 100 else "mt"
        txt(im, (x, y + 23), str(n), 30, MUTED, True, anchor)


def equation(im, y, expression, answer, note, tone=TEAL):
    box(im, (LEFT, y, RIGHT, y + 180), SHEET, GRID, radius=14)
    line(im, [(LEFT + 26, y + 30), (LEFT + 26, y + 150)], tone, 6)
    formula = ImageFont.truetype(GEORGIA, 63)
    ImageDraw.Draw(im).text((LEFT + 53, y + 33), expression, font=formula, fill=INK, anchor="lt")
    txt(im, (RIGHT - 37, y + 26), answer, 78, tone, True, "rt")
    txt(im, (LEFT + 55, y + 125), note, 35, MUTED)


def ribbon(im, y, label):
    txt(im, (LEFT, y), label, 36, MUTED, True)


def context(im):
    box(im, (LEFT, 414, RIGHT, 845), DARK, radius=22)
    txt(im, (150, 465), "GPT-4o", 47, "#E2EEE3", True)
    txt(im, (929, 476), "接口规格", 31, "#D2DDC8", anchor="rt")
    txt(im, (147, 561), "128,000", 145, SHEET, True)
    txt(im, (156, 752), "上下文窗口  ·  Token", 43, "#D1E2D4")
    ribbon(im, 925, "同一次作答，共用一个窗口")
    box(im, (LEFT, 1018, RIGHT, 1436), SHEET, GRID)
    for y, color, title, detail in (
        (1063, TEAL, "输入", "问题、聊天记录、参考资料"),
        (1265, RED, "生成", "模型为本次回答生成的 Token"),
    ):
        line(im, [(142, y + 2), (142, y + 95)], color, 9)
        serif(im, (177, y), title, 66, color)
        txt(im, (397, y + 28), detail, 35, INK)
    line(im, [(144, 1219), (937, 1219)], GRID, 2)


def planned(im):
    ribbon(im, 428, "教学窗口")
    txt(im, (LEFT, 510), "100", 147, INK, True)
    txt(im, (455, 609), "Token", 53, MUTED)
    txt(im, (LEFT, 806), "输入预算", 42, TEAL, True)
    txt(im, (RIGHT, 806), "生成预留", 42, RED, True, "rt")
    bar(im, 895, [(75, TEAL, "75", SHEET), (100, RUST, "25", RED)], 145)
    ticks(im, 1056, (0, 75, 100))
    equation(im, 1245, "100 − 25  =", "75", "可用于整份输入的 Token 数")


def base_input(im):
    box(im, (LEFT, 408, RIGHT, 818), SHEET, GRID, radius=14)
    txt(im, (146, 452), "本轮纯文本", 42, INK, True)
    line(im, [(144, 531), (931, 531)], GRID, 2)
    for y, text in (
        (574, "规则：只根据资料回答。资料不足就说无法确认。"),
        (650, "上一轮：我用的是新版笔记应用。"),
        (726, "问题：没网时能打开笔记正文吗？"),
    ):
        txt(im, (146, y), text, 34, INK)

    txt(im, (LEFT, 889), "教学窗口 100", 36, MUTED, True)
    bar(im, 968, [
        (37, TEAL, "37", SHEET),
        (75, MINT, "38", INK),
        (100, RUST, "25", RED),
    ])
    for a, b, label, color in (
        (0, 37, "基础输入", TEAL),
        (37, 75, "还可加资料", TEAL),
        (75, 100, "生成预留", RED),
    ):
        txt(im, ((position(a) + position(b)) / 2, 1098), label, 34, color, True, "mt")
    equation(im, 1245, "75 − 37  =", "38", "整份输入最多还能增加的 Token 数")


def all_documents(im):
    ribbon(im, 421, "三段资料全部带入")
    for i, name in enumerate(("旧版说明", "新版说明", "标签说明")):
        x = LEFT + i * 301
        box(im, (x + 5, 537, x + 267, 666), "#D7D5C6", radius=8)
        box(im, (x, 530, x + 262, 659), SHEET, GRID, radius=8)
        line(im, [(x + 20, 558), (x + 68, 558)], MUTED, 3)
        txt(im, (x + 23, 588), name, 42, INK, True)
    txt(im, (LEFT, 763), "整份输入", 40, TEAL, True)
    txt(im, (RIGHT, 763), "生成余量", 40, RED, True, "rt")
    bar(im, 848, [(82, TEAL, "82", SHEET), (100, RUST, "18", RED)], 128)
    x = position(75)
    for y in range(831, 978, 18):
        line(im, [(x, y), (x, y + 9)], GOLD, 4)
    line(im, [(x, 979), (x, 1008), (x - 50, 1008)], RED, 3)
    txt(im, (x - 60, 1008), "输入预算 75", 31, RED, True, "rm")
    equation(im, 1126, "100 − 82  =", "18", "三段放进去以后，留给生成的 Token 数", RED)
    txt(im, (143, 1401), "原想留 25，还差 7 个 Token", 44, RED, True)


def omit_history(im):
    ribbon(im, 420, "三段原文都在，省掉一行历史")
    box(im, (LEFT, 526, RIGHT, 674), RUST, radius=10)
    txt(im, (144, 570), "省略", 44, RED, True)
    txt(im, (283, 576), "上一轮：我用的是新版笔记应用。", 37, INK)
    txt(im, (LEFT, 776), "带上一轮", 39, INK, True)
    bar(im, 846, [(82, TEAL, "82", SHEET), (100, PALE, "", MUTED)], 105)
    txt(im, (LEFT, 1051), "省略上一轮", 39, INK, True)
    bar(im, 1121, [(71, TEAL, "71", SHEET), (100, PALE, "", MUTED)], 105)
    x = position(75)
    for y in range(831, 1246, 18):
        line(im, [(x, y), (x, y + 8)], RED, 4)
    txt(im, (x, 1273), "输入预算 75", 32, RED, True, "mt")
    txt(im, (LEFT, 1390), "71 ≤ 75", 62, TEAL, True)
    txt(im, (435, 1414), "符合这次的输入预算", 40, INK)


def missing_version(im):
    ribbon(im, 423, "聊天中说过")
    box(im, (LEFT, 501, RIGHT, 645), PALE, GRID, radius=22)
    txt(im, (151, 550), "我用的是新版笔记应用。", 49, TEAL, True)
    line(im, [(145, 706), (188, 706)], RED, 5)
    txt(im, (210, 687), "本次省略了这句话", 35, RED, True)

    d = ImageDraw.Draw(im)
    box(im, (LEFT, 799, RIGHT, 1328), SHEET, GRID, radius=15)
    txt(im, (145, 842), "本轮输入", 40, INK, True)
    line(im, [(146, 918), (934, 918)], GRID, 2)
    txt(im, (146, 960), "没网时能打开笔记正文吗？", 49, INK, True)
    for i, name in enumerate(("旧版说明", "新版说明", "标签说明")):
        x = 148 + i * 251
        box(im, (x, 1076, x + 229, 1158), PALE, radius=8)
        txt(im, (x + 114, 1119), name, 34, INK, anchor="mm")
    d.ellipse((150, 1208, 214, 1272), fill=RUST)
    txt(im, (182, 1241), "?", 41, RED, True, "mm")
    txt(im, (241, 1220), "用户用的是哪一版？", 40, RED, True)
    txt(im, (LEFT, 1414), "可分别说明两版，或先询问版本。", 44, INK, True)


def draw(im, number):
    scenes = (context, planned, base_input, all_documents, omit_history, missing_version)
    if not 7 <= number <= 12:
        raise ValueError(f"预算分镜编号超出范围：{number}")
    scenes[number - 7](im)
