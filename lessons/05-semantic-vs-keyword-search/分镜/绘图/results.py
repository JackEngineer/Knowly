from style import GRID, INK, MUTED, PALE, PAPER, RED, RUST, SHEET, TEAL
from style import arrow, box, countdown, line, marked_text, serif, txt


def query(im, value, match=None):
    box(im, (96, 410, 982, 548), SHEET, GRID, radius=23)
    txt(im, (126, 431), "查询", 29, MUTED, True)
    if match is None:
        txt(im, (126, 482), value, 49, INK, True)
    else:
        marked_text(im, 126, 482, value, match, 49, RED, RUST, bold=True)


def panel(im, bounds, title, color, tint):
    x, y, right, _ = bounds
    box(im, bounds, SHEET, GRID, radius=24)
    box(im, (x + 14, y + 14, right - 14, y + 90), tint, radius=14)
    txt(im, (x + 36, y + 52), title, 37, color, True, "lm")


def rank_row(im, x, y, width, number, label, description, fill=SHEET, color=INK):
    box(im, (x, y, x + width, y + 70), fill, GRID, radius=12)
    txt(im, (x + 19, y + 35), number, 30, color, True, "lm")
    txt(im, (x + 76, y + 35), label, 34, color, True, "mm")
    txt(im, (x + 113, y + 35), description, 31, color, anchor="lm")


def first_result(im):
    query(im, "没网怎么办？")
    panel(im, (96, 588, 415, 1162), "关键词检索", RED, RUST)
    txt(im, (255, 844), "0", 112, RED, True, "mm")
    txt(im, (255, 933), "段匹配", 36, MUTED, anchor="mm")

    panel(im, (440, 588, 982, 1162), "向量检索", TEAL, PALE)
    ranking = [
        ("A", "已下载笔记", PALE, TEAL),
        ("C", "标签整理", SHEET, INK),
        ("D", "同步错误 4102", SHEET, MUTED),
        ("E", "同步错误 4120", SHEET, MUTED),
        ("B", "离线正文", RUST, RED),
    ]
    for number, (label, description, fill, color) in enumerate(ranking, 1):
        y = 694 + (number - 1) * 83 + (23 if number > 2 else 0)
        rank_row(im, 463, y, 493, number, label, description, fill, color)
    line(im, [(462, 857), (955, 857)], TEAL, 2)
    txt(im, (945, 850), "前两条", 27, TEAL, True, "rb")

    arrow(im, (709, 1166), (709, 1203), RED, width=4, head=13)
    box(im, (96, 1215, 982, 1516), SHEET, GRID, radius=24)
    txt(im, (126, 1245), "B · 新版说明", 32, RED, True)
    txt(im, (126, 1310), "离线时只能看到笔记标题，", 50)
    box(im, (120, 1382, 741, 1461), RUST, radius=10)
    txt(im, (126, 1394), "打开正文需要联网。", 50, RED, True)


def exact_word(im):
    query(im, "离线")
    panel(im, (96, 588, 526, 1177), "关键词检索", RED, RUST)
    txt(im, (130, 705), "命中 2 段", 45, RED, True)
    for y, label, source_lines in [
        (778, "A", ("离线时可以查看", "已下载的笔记。")),
        (936, "B", ("离线时只能看到", "笔记标题，打开正文", "需要联网。")),
    ]:
        box(im, (122, y, 500, y + 44 * len(source_lines) + 51), PAPER, GRID, radius=16)
        txt(im, (145, y + 23), label, 35, RED, True)
        marked_text(im, 197, y + 26, source_lines[0], "离线", 31, RED, RUST)
        for index, sentence in enumerate(source_lines[1:], 1):
            txt(im, (197, y + 26 + index * 44), sentence, 31)

    panel(im, (550, 588, 982, 1177), "向量检索", TEAL, PALE)
    ranking = [
        ("A", "已下载笔记"),
        ("E", "同步错误 4120"),
        ("C", "标签整理"),
        ("D", "同步错误 4102"),
        ("B", "离线正文"),
    ]
    for number, (label, description) in enumerate(ranking, 1):
        fill, color = (PALE, TEAL) if number == 1 else (SHEET, MUTED)
        if number == 5:
            fill, color = RUST, RED
        rank_row(im, 573, 698 + (number - 1) * 88, 386, number, label, description, fill, color)

    box(im, (96, 1222, 982, 1516), SHEET, GRID, radius=24)
    txt(im, (126, 1254), "加一条同义词规则", 38, RED, True)
    for bounds, word in [((129, 1343, 392, 1453), "没网"), ((687, 1343, 950, 1453), "离线")]:
        box(im, bounds, RUST, radius=17)
        txt(im, ((bounds[0] + bounds[2]) // 2, 1398), word, 49, RED, True, "mm")
    arrow(im, (421, 1400), (656, 1400), RED, width=4, head=15)
    txt(im, (538, 1357), "也查", 29, MUTED, anchor="mm")


def error_candidate(im, y, label, code, source):
    box(im, (96, y, 982, y + 230), SHEET, GRID, radius=22)
    box(im, (124, y + 28, 182, y + 85), PAPER, GRID, radius=10)
    txt(im, (153, y + 57), label, 35, MUTED, True, "mm")
    txt(im, (210, y + 34), f"同步错误 {code}", 50, INK, True)
    txt(im, (210, y + 130), source, 41, INK)


def guess_error(im):
    query(im, "4120")
    error_candidate(im, 605, "D", "4102", "表示连接超时，请稍后重试。")
    error_candidate(im, 866, "E", "4120", "表示登录失效，请重新登录。")

    panel(im, (96, 1155, 526, 1438), "关键词检索榜首", RED, RUST)
    panel(im, (552, 1155, 982, 1438), "向量检索榜首", TEAL, PALE)
    txt(im, (311, 1343), "？", 102, RED, True, "mm")
    txt(im, (767, 1343), "？", 102, TEAL, True, "mm")
    countdown(im, 539, 1500, MUTED)


def error_result(im):
    query(im, "4120")
    panel(im, (96, 588, 526, 1008), "关键词检索", RED, RUST)
    rank_row(im, 119, 716, 384, 1, "E", "4120", RUST, RED)
    txt(im, (149, 861), "仅命中 4120", 36, RED, True)

    panel(im, (552, 588, 982, 1008), "向量检索 · 前两条", TEAL, PALE)
    rank_row(im, 575, 716, 384, 1, "D", "4102", PALE, TEAL)
    rank_row(im, 575, 824, 384, 2, "E", "4120")

    for y, label, code, cause, action, tone, tint in [
        (1059, "D", "4102", "连接超时", "请稍后重试", MUTED, PAPER),
        (1281, "E", "4120", "登录失效", "请重新登录", RED, RUST),
    ]:
        box(im, (96, y, 982, y + 195), SHEET, GRID, radius=22)
        txt(im, (125, y + 33), f"{label}  ·  {code}", 41, tone, True)
        txt(im, (126, y + 116), cause, 45, INK)
        box(im, (508, y + 82, 951, y + 166), tint, radius=12)
        txt(im, (729, y + 124), action, 43, tone, True, "mm")


def measure(im):
    for y, kind, question, id_code, target in [
        (411, "口语问法 · 旧版笔记", "没网怎么办？", "A", "离线时可以查看已下载的笔记。"),
        (769, "精确编号 · 同步错误", "4120", "E", "同步错误 4120 表示登录失效，请重新登录。"),
    ]:
        box(im, (96, y, 982, y + 320), SHEET, GRID, radius=22)
        txt(im, (128, y + 24), kind, 33, MUTED, True)
        txt(im, (128, y + 86), question, 55, INK, True)
        line(im, [(128, y + 172), (948, y + 172)], GRID, 2)
        txt(im, (128, y + 198), f"目标原文  {id_code}", 32, TEAL, True)
        txt(im, (128, y + 255), target, 35, INK)

    box(im, (96, 1145, 982, 1508), PALE, GRID, radius=24)
    txt(im, (133, 1186), "页面只显示两条时", 45, TEAL, True)
    for y, number in [(1267, 1), (1364, 2)]:
        box(im, (132, y, 482, y + 71), SHEET, GRID, radius=13)
        txt(im, (154, y + 35), f"第 {number} 条", 35, INK, anchor="lm")
    arrow(im, (516, 1347), (599, 1347), TEAL, width=5, head=15)
    txt(im, (636, 1347), "目标在里面吗？", 43, TEAL, True, "lm")


def exercise(im):
    query(im, "没网还能看笔记吗？", "笔记")
    txt(im, (96, 601), "候选资料", 36, MUTED, True)
    for y, label, source_lines in [
        (662, "A", ("离线时可以查看已下载的笔记。",)),
        (817, "B", ("离线时只能看到笔记标题，", "打开正文需要联网。")),
        (1001, "C", ("给笔记添加标签，可以按主题整理。",)),
    ]:
        height = 155 if len(source_lines) == 2 else 127
        box(im, (96, y, 982, y + height), SHEET, GRID, radius=20)
        txt(im, (135, y + 44), label, 34, MUTED, True)
        for i, source in enumerate(source_lines):
            txt(im, (209, y + 42 + i * 52), source, 39, INK)
    box(im, (96, 1193, 982, 1499), RUST, GRID, radius=23)
    txt(im, (540, 1289), "关键词会找到 C 吗？", 53, RED, True, "mm")
    txt(im, (540, 1398), "哪个词会让它出现在结果里？", 39, INK, anchor="mm")


def next_lesson(im):
    for x, y in [(130, 517), (112, 543), (94, 569)]:
        box(im, (x, y, x + 309, y + 446), SHEET, GRID, width=3, radius=21)
    for y, width in [(642, 160), (713, 215), (784, 190), (855, 214), (926, 140)]:
        line(im, [(135, y), (135 + width, y)], GRID, 5)
    txt(im, (245, 1074), "找回的原文", 34, MUTED, True, "mm")

    arrow(im, (455, 789), (529, 789), TEAL, width=5, head=17)
    box(im, (551, 574, 982, 1015), PALE, TEAL, width=3, radius=25)
    txt(im, (766, 646), "大模型", 50, TEAL, True, "mm")
    box(im, (598, 711, 935, 952), SHEET, GRID, width=3, radius=19)
    txt(im, (766, 832), "？", 108, TEAL, True, "mm")

    line(im, [(96, 1171), (982, 1171)], GRID, 2)
    txt(im, (96, 1218), "第 06 课", 34, RED, True)
    serif(im, (96, 1319), "Token 与上下文窗口", 69)


DRAW = {
    8: first_result,
    9: exact_word,
    10: guess_error,
    11: error_result,
    12: measure,
    13: exercise,
    14: next_lesson,
}


def draw_frame(im, number):
    DRAW[number](im)
