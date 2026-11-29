from PIL import ImageDraw

from style import GRID, INK, MUTED, PALE, PAPER, RED, RUST, SHEET, TEAL
from style import arrow, box, font, line, serif, txt


HISTORY = "我用的是新版笔记应用。"
QUESTION = "没网时能打开笔记正文吗？"
SOURCES = (
    ("A", "旧版说明", ("离线时可以查看已下载的笔记。",)),
    ("B", "新版说明", ("离线时只能看到笔记标题，", "打开正文需要联网。")),
    ("C", "标签说明", ("给笔记添加标签，可以按主题整理。",)),
)


def dialog(im):
    box(im, (96, 398, 984, 603), PALE, GRID, radius=18)
    for y, name, body in [(429, "上一轮", HISTORY), (532, "本轮问题", QUESTION)]:
        txt(im, (122, y + 2), name, 30, TEAL, True)
        txt(im, (313, y), body, 43, INK, True)
    line(im, [(123, 502), (955, 502)], GRID, 2)


def choice_material(im):
    dialog(im)
    for index, (label, title, rows) in enumerate(SOURCES):
        y = 640 + index * 216
        box(im, (96, y, 984, y + 193), SHEET, GRID, radius=17)
        box(im, (122, y + 24, 187, y + 88), PAPER, GRID, radius=10)
        txt(im, (154, y + 56), label, 39, MUTED, True, "mm")
        txt(im, (215, y + 28), title, 34, MUTED, True)
        for row, body in enumerate(rows):
            txt(im, (215, y + 84 + row * 48), body, 41)


def pause_marker(im, right, y, seconds):
    ImageDraw.Draw(im).ellipse((right - 87, y, right, y + 87), outline=MUTED, width=4)
    txt(im, (right - 44, y + 44), str(seconds), 44, MUTED, True, "mm")


def select(im):
    choice_material(im)
    line(im, [(96, 1317), (984, 1317)], GRID, 2)
    txt(im, (112, 1362), "留哪一段？", 49, INK, True)
    txt(im, (112, 1430), "原文里的依据是哪几个字？", 36, MUTED)
    pause_marker(im, 974, 1371, 4)


def answer(im):
    txt(im, (99, 410), "用户版本", 31, MUTED, True)
    txt(im, (99, 464), HISTORY, 48, INK, True)
    box(im, (99, 561, 979, 862), SHEET, GRID, radius=15)
    box(im, (125, 591, 196, 652), TEAL, radius=9)
    txt(im, (160, 622), "B", 38, SHEET, True, "mm")
    txt(im, (221, 602), "新版说明", 39, TEAL, True)
    txt(im, (133, 690), SOURCES[1][2][0], 53)
    quote = SOURCES[1][2][1]
    box(im, (126, 756, 142 + int(font(53, True).getlength(quote)), 837), RUST, radius=7)
    txt(im, (133, 768), quote, 53, RED, True)
    arrow(im, (536, 876), (536, 925), TEAL, 5, 16)
    box(im, (99, 945, 979, 1193), PALE, GRID, radius=18)
    txt(im, (132, 976), "示例回答", 32, TEAL, True)
    txt(im, (132, 1042), "没网时只能看到标题。", 50, INK, True)
    txt(im, (132, 1113), "要打开正文，得联网。", 50, INK, True)
    line(im, [(99, 1260), (979, 1260)], GRID, 2)
    txt(im, (99, 1310), "整份输入", 40, TEAL, True)
    txt(im, (99, 1394), "规则、上一轮、新版说明、问题", 34, MUTED)
    txt(im, (966, 1347), "54 Token", 70, INK, True, "rm")


def transfer(im):
    txt(im, (101, 405), "可能改变答案的条件", 48, INK, True)
    for index, name in enumerate(("版本", "设备型号", "日期")):
        x = 101 + (280 * index)
        box(im, (x, 495, x + 249, 603), PALE if index == 0 else SHEET, GRID, radius=17)
        txt(im, (x + 124, 550), name, 41, TEAL if index == 0 else INK, True, "mm")
    box(im, (101, 694, 438, 933), SHEET, GRID, radius=19)
    txt(im, (129, 726), "当前条件", 30, MUTED, True)
    txt(im, (129, 810), "新版", 64, TEAL, True)
    arrow(im, (457, 813), (539, 813), TEAL, 5, 18)
    box(im, (558, 694, 979, 933), SHEET, GRID, radius=19)
    txt(im, (584, 726), "对应原文", 30, MUTED, True)
    txt(im, (584, 804), "打开正文", 45, INK, True)
    txt(im, (584, 861), "需要联网。", 45, INK, True)
    line(im, [(101, 1025), (979, 1025)], GRID, 2)
    txt(im, (101, 1070), "实际调用模型时", 40, INK, True)
    for y, label, value in [
        (1158, "输入", "消息格式、工具说明可能占用空间"),
        (1306, "最大输出", "模型单次最多能生成多少 Token"),
    ]:
        box(im, (101, y, 979, y + 124), SHEET, GRID, radius=16)
        txt(im, (128, y + 63), label, 36, TEAL, True, "lm")
        line(im, [(328, y + 26), (328, y + 100)], GRID, 2)
        txt(im, (356, y + 62), value, 35, INK, anchor="lm")


def exercise(im):
    txt(im, (102, 402), "教学窗口 100", 42, INK, True)
    txt(im, (974, 407), "给回答预留 30 Token", 37, TEAL, True, "rt")
    line(im, [(101, 484), (979, 484)], GRID, 2)
    for y, label, value in (
        (500, "共同规则", "只根据资料回答。资料不足就说无法确认。"),
        (558, "共同历史", HISTORY),
        (616, "共同问题", QUESTION),
    ):
        txt(im, (103, y), label, 29, MUTED, True)
        txt(im, (282, y - 3), value, 36, INK, True)
    for y, name, total, sources in [
        (672, "第一份输入", 65, (SOURCES[0], SOURCES[2])),
        (966, "第二份输入", 54, (SOURCES[1],)),
    ]:
        box(im, (96, y, 984, y + 269), SHEET, GRID, radius=17)
        txt(im, (125, y + 28), name, 41, INK, True)
        txt(im, (951, y + 29), f"合计 {total} Token", 38, INK, True, "rt")
        line(im, [(126, y + 97), (954, y + 97)], GRID, 2)
        for index, (_, label, rows) in enumerate(sources):
            top = y + 124 + 72 * index
            txt(im, (124, top), label, 31, MUTED, True)
            for line_number, row in enumerate(rows):
                txt(im, (299, top + line_number * 54), row, 37)
    txt(im, (111, 1315), "哪几份放得下？", 43, INK, True)
    txt(im, (111, 1391), "选哪份回答，依据是哪句话？", 43, INK, True)
    pause_marker(im, 974, 1332, 6)


def next_lesson(im):
    nodes = [
        (103, "找资料"),
        (415, "选原文"),
        (727, "根据原文回答"),
    ]
    for x, label in nodes:
        txt(im, (x + 126, 950), label, 35, INK, True, "mm")
    for offset in (25, 12, 0):
        box(im, (114 + offset, 624 - offset, 311 + offset, 860 - offset), SHEET, GRID, 3, 13)
    for y, width in ((688, 108), (728, 132), (768, 97), (808, 123)):
        line(im, [(141, y), (141 + width, y)], GRID, 5)
    arrow(im, (342, 740), (398, 740), TEAL, 4, 16)
    box(im, (433, 604, 639, 859), SHEET, GRID, 3, 13)
    for y, width in ((655, 127), (706, 154), (758, 97), (809, 127)):
        if y == 706:
            box(im, (452, y - 12, 617, y + 14), RUST, radius=4)
        line(im, [(460, y), (460 + width, y)], RED if y == 706 else GRID, 5)
    arrow(im, (654, 740), (711, 740), TEAL, 4, 16)
    box(im, (731, 640, 966, 827), PALE, TEAL, 3, 26)
    ImageDraw.Draw(im).polygon([(779, 825), (780, 857), (815, 825)], fill=PALE)
    line(im, [(778, 825), (779, 857), (815, 826)], TEAL, 3)
    for y, width in ((690, 139), (735, 155), (780, 110)):
        line(im, [(766, y), (766 + width, y)], TEAL, 4)
    line(im, [(101, 1116), (979, 1116)], GRID, 2)
    txt(im, (103, 1187), "第 07 课", 34, RED, True)
    serif(im, (101, 1272), "RAG 工作原理", 78)


DRAW = {
    13: choice_material,
    14: select,
    15: answer,
    16: transfer,
    17: exercise,
    18: next_lesson,
}


def draw(im, number):
    DRAW[number](im)
