from common import BLUE, GREEN, INK, LINE, MUTED, RUST, SOFT, box, txt, wrap


SOURCES = {
    "A": ("旧版说明", "离线时可以查看已下载的笔记。", RUST),
    "B": ("新版说明", "离线时只能看到笔记标题，打开正文需要联网。", GREEN),
    "C": ("标签说明", "给笔记添加标签，可以按主题整理。", BLUE),
}
HISTORY = "我用的是新版笔记应用。"
QUESTION = "没网时能打开笔记正文吗？"
RULE = ("只根据本轮给出的资料回答用户的问题。\n"
        "用简短中文作答，有依据时在句末标出资料编号。\n"
        "资料不足以回答用户的问题时，只回复：\n"
        "根据本轮资料，无法确认。")
ANSWER_B = "不能。离线时只能看到笔记标题，\n打开正文需要联网。 [B]"
ANSWER_A = "没网时可以查看已下载的笔记。 [A]"
NO_ANSWER = "根据本轮资料，无法确认。"
WHITE = "#FFFDF7"


def tag(draw, x, y, letter, color):
    box(draw, (x, y, x + 65, y + 60), color, radius=9)
    txt(draw, x + 19, y + 9, letter, 37, WHITE, True)


def document(draw, x, y, width, height, letter, *, neutral=False, show_text=True):
    title, passage, color = SOURCES[letter]
    if neutral:
        color = INK
    box(draw, (x, y, x + width, y + height), WHITE, LINE, radius=19)
    tag(draw, x + 24, y + 24, letter, color)
    txt(draw, x + 110, y + 30, title, 36, color, True)
    if show_text:
        if letter == "B":
            passage = passage.replace("，", "，\n")
        wrap(draw, x + 26, y + 114, passage, 40, width - 52, INK, leading=13)


def arrow_down(draw, x, y1, y2, color=MUTED):
    draw.line((x, y1, x, y2 - 7), fill=color, width=4)
    draw.polygon([(x - 11, y2 - 16), (x + 11, y2 - 16), (x, y2)], fill=color)


def panel(draw, y, height, label, message, *, accent=MUTED, size=42):
    box(draw, (112, y, 968, y + height), WHITE, LINE, radius=20)
    txt(draw, 145, y + 24, label, 31, accent, True)
    wrap(draw, 145, y + 78, message, size, 790, INK, leading=11)


def search(draw):
    panel(draw, 550, 167, "搜索用的问句", QUESTION, size=43)
    txt(draw, 132, 778, "名次", 29, MUTED)
    txt(draw, 263, 778, "资料", 29, MUTED)
    txt(draw, 760, 778, "余弦相似度", 29, MUTED)
    box(draw, (112, 834, 968, 1092), SOFT, LINE, radius=18)
    for i, (letter, score) in enumerate(zip("ABC", ["0.9446", "0.9409", "0.9332"])):
        title, _, color = SOURCES[letter]
        y = (862, 985, 1200)[i]
        txt(draw, 142, y + 5, str(i + 1), 41, INK, True)
        tag(draw, 263, y, letter, color)
        txt(draw, 351, y + 9, title, 37, INK, True)
        txt(draw, 765, y + 6, score, 37, INK)
    draw.line((113, 1137, 710, 1137), fill=GREEN, width=3)
    txt(draw, 745, 1114, "取前两段", 38, GREEN, True)


def filter_sources(draw):
    panel(draw, 540, 170, "用户上一轮说", HISTORY)
    txt(draw, 115, 780, "按标题筛选", 33, MUTED, True)
    txt(draw, 347, 771, "只留“新版说明”", 45, INK, True)
    document(draw, 112, 890, 405, 150, "A", show_text=False)
    document(draw, 563, 890, 405, 150, "B", show_text=False)
    for x, label, color in [(306, "筛掉", MUTED), (753, "保留", GREEN)]:
        arrow_down(draw, x, 1041, 1099, color)
        txt(draw, x - 41, 1120, label, 41, color, True)
    box(draw, (112, 1240, 968, 1394), SOFT, LINE, radius=16)
    txt(draw, 145, 1270, "选中原文", 30, MUTED, True)
    wrap(draw, 145, 1321, SOURCES["B"][1], 36, 795, INK, leading=8)


def normal_input(draw):
    box(draw, (112, 516, 968, 1405), WHITE, LINE, radius=21)
    rows = [
        (552, "答题要求", RULE, 33),
        (804, "上一轮", HISTORY, 40),
        (979, "资料", "[B] 新版说明：" + SOURCES["B"][1], 40),
        (1228, "问题", QUESTION, 40),
    ]
    for i, (y, label, message, size) in enumerate(rows):
        if i:
            draw.line((144, y - 20, 937, y - 20), fill=LINE, width=2)
        txt(draw, 147, y, label, 31, GREEN if label == "资料" else MUTED, True)
        wrap(draw, 147, y + 49, message, size, 780, INK, leading=8)


def compare_answer(draw, letter):
    title, passage, color = SOURCES[letter]
    panel(draw, 545, 250, "模型回答", ANSWER_B if letter == "B" else ANSWER_A, size=44)
    arrow_down(draw, 540, 805, 863, color)
    box(draw, (112, 884, 968, 1178), WHITE, LINE, radius=20)
    tag(draw, 145, 916, letter, color)
    txt(draw, 230, 927, title, 37, color, True)
    if letter == "B":
        txt(draw, 145, 1019, "离线时只能看到笔记标题，", 43, INK)
        txt(draw, 145, 1085, "打开正文需要联网。", 45, GREEN, True)
        draw.line((145, 1150, 505, 1150), fill=GREEN, width=4)
        return
    wrap(draw, 145, 1027, passage, 43, 786, INK)
    txt(draw, 125, 1254, "用户用的是新版", 43, INK, True)
    txt(draw, 125, 1337, "引用 A 适用于旧版", 37, RUST, True)


def only_first(draw):
    txt(draw, 112, 535, "搜索只取第一段", 41, INK, True)
    document(draw, 112, 642, 856, 195, "A")
    arrow_down(draw, 540, 847, 907)
    box(draw, (179, 935, 901, 1054), SOFT, LINE, radius=14)
    txt(draw, 209, 972, "标题条件", 34, MUTED, True)
    txt(draw, 461, 963, "新版说明", 46, INK, True)
    arrow_down(draw, 540, 1065, 1128)
    panel(draw, 1155, 183, "实际送出的资料", "没有一段符合", size=47)


def empty_input(draw):
    box(draw, (112, 533, 968, 1062), WHITE, LINE, radius=20)
    for i, (label, text) in enumerate([
        ("答题要求（摘录）", "只根据本轮给出的资料回答用户的问题。"),
        ("上一轮", HISTORY),
        ("资料", "（无）"),
        ("问题", QUESTION),
    ]):
        y = 554 + i * 126
        if i:
            draw.line((144, y - 9, 936, y - 9), fill=LINE, width=2)
        txt(draw, 145, y, label, 29, MUTED, True)
        txt(draw, 145, y + 47, text, 38, INK, label == "资料")
    arrow_down(draw, 540, 1074, 1135)
    panel(draw, 1162, 180, "模型回答", NO_ANSWER, size=44)


def wrong_input(draw):
    txt(draw, 112, 545, "搜索返回的候选", 36, MUTED, True)
    document(draw, 112, 645, 405, 145, "A", show_text=False)
    document(draw, 563, 645, 405, 145, "B", show_text=False)
    arrow_down(draw, 316, 791, 923, RUST)
    txt(draw, 353, 845, "误送第一段", 36, RUST, True)
    box(draw, (112, 939, 968, 1380), WHITE, LINE, radius=20)
    txt(draw, 145, 974, "本轮输入中的版本和资料", 35, INK, True)
    draw.line((145, 1041, 935, 1041), fill=LINE, width=2)
    txt(draw, 145, 1080, "用户版本", 32, MUTED, True)
    txt(draw, 355, 1071, HISTORY, 38, INK)
    txt(draw, 145, 1188, "随附原文", 32, MUTED, True)
    tag(draw, 355, 1172, "A", RUST)
    txt(draw, 445, 1180, "旧版说明", 37, RUST, True)
    txt(draw, 150, 1288, SOURCES["A"][1], 39, INK)


def trace(draw):
    for i, (name, question) in enumerate([
        ("搜索候选", "新版说明 B 搜到了吗？"),
        ("模型输入", "发给模型的资料里有 B 吗？"),
        ("回答依据", "B 的原文能支持这句回答吗？"),
    ]):
        y = 555 + 291 * i
        box(draw, (177, y, 968, y + 197), WHITE, LINE, radius=18)
        box(draw, (112, y + 66, 201, y + 133), SOFT, LINE, radius=13)
        txt(draw, 142, y + 77, str(i + 1), 42, GREEN, True)
        txt(draw, 240, y + 30, name, 33, MUTED, True)
        txt(draw, 240, y + 97, question, 42, INK, True)
        if i < 2:
            arrow_down(draw, 360, y + 204, y + 270)


def quiz(draw):
    txt(draw, 112, 528, "搜索找到了 B，发给模型的也是 B。", 42, INK, True)
    document(draw, 112, 649, 856, 275, "B", neutral=True)
    panel(draw, 1001, 231, "假设回答", "没网也能打开正文。 [B]", size=46)
    draw.line((112, 1288, 968, 1288), fill=LINE, width=2)
    txt(draw, 114, 1320, "请从原文找出你的依据。", 42, INK, True)


def draw_evidence(draw, number):
    if number in (10, 14):
        compare_answer(draw, "B" if number == 10 else "A")
        return
    scenes = {
        7: search,
        8: filter_sources,
        9: normal_input,
        11: only_first,
        12: empty_input,
        13: wrong_input,
        15: trace,
        16: quiz,
    }
    scenes[number](draw)
