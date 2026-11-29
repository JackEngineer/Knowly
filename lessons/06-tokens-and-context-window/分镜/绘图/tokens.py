from pathlib import Path

from PIL import Image, ImageOps

from style import GRID, INK, MUTED, PALE, RED, RUST, SHEET, TEAL
from style import arrow, box, line, marked_text, serif, txt


SOURCE_ART = Path(__file__).resolve().parents[1] / "窗口与资料.jpg"


def title_card(im):
    with Image.open(SOURCE_ART) as art:
        photo = ImageOps.fit(art, (888, 592), method=Image.Resampling.LANCZOS)
    box(im, (96, 443, 993, 1048), "#D6CDB9", radius=7)
    im.paste(photo, (90, 430))
    line(im, [(90, 1095), (990, 1095)], GRID, 2)
    serif(im, (94, 1162), "找回的资料，", 92, INK)
    serif(im, (94, 1284), "能一次全发吗？", 92, TEAL)


def conversation(im):
    txt(im, (100, 446), "上一轮", 36, MUTED, True)
    box(im, (100, 522, 953, 755), PALE, GRID, radius=32)
    marked_text(im, 151, 608, "我用的是新版笔记应用。", "新版", 58, TEAL, "#C7DECD")
    line(im, [(152, 777), (152, 904)], GRID, 4)
    txt(im, (100, 925), "这一轮", 36, MUTED, True)
    box(im, (100, 1000, 953, 1300), SHEET, GRID, radius=32)
    serif(im, (153, 1061), "没网时能打开", 74)
    serif(im, (153, 1164), "笔记正文吗？", 74)
    line(im, [(151, 1263), (462, 1263)], RED, 6)


def retrieved(im):
    txt(im, (102, 426), "搜索找回的原文", 39, TEAL, True)
    for index, title in enumerate(("旧版说明", "新版说明", "标签说明")):
        x = 101 + index * 307
        y = 575
        box(im, (x + 9, y + 12, x + 261, y + 333), "#DED7C8", radius=10)
        box(im, (x, y, x + 253, y + 322), SHEET, GRID, radius=10)
        txt(im, (x + 26, y + 39), title, 47, INK, True)
        for row, fraction in enumerate((1, .75, .91, .67)):
            line(im, [(x + 26, y + 143 + 31*row), (x + 26 + 195*fraction, y + 143 + 31*row)], GRID, 4)
        line(im, [(x + 126, y + 336), (x + 126, 986)], TEAL, 3)
    line(im, [(227, 986), (841, 986)], TEAL, 3)
    arrow(im, (534, 987), (534, 1091), TEAL, 5, 20)
    box(im, (101, 1128, 967, 1391), PALE, GRID, radius=16)
    txt(im, (141, 1170), "这次交给模型", 34, TEAL, True)
    serif(im, (140, 1253), "问题 ＋ 选中的原文", 64)


def tokenizer(im):
    txt(im, (99, 460), "文字", 36, MUTED, True)
    serif(im, (530, 638), "知识库", 149, INK, "mm")
    arrow(im, (530, 765), (530, 864), TEAL, 5, 20)
    box(im, (272, 913, 790, 1061), TEAL, radius=14)
    txt(im, (531, 986), "分词器", 61, SHEET, True, "mm")
    arrow(im, (530, 1089), (530, 1195), TEAL, 5, 20)
    box(im, (130, 1228, 930, 1446), SHEET, GRID, radius=14)
    txt(im, (530, 1335), "Token 编号序列", 64, INK, True, "mm")


def tile(im, x, y, width, value, id_value, fill):
    box(im, (x, y, x + width, y + 141), fill, GRID, radius=12)
    txt(im, (x + width/2, y + 53), value, 46, INK, True, "mm")
    txt(im, (x + width/2, y + 109), str(id_value), 29, MUTED, anchor="mm")


def predict_count(im):
    serif(im, (540, 686), "知识库", 149, INK, "mm")
    line(im, [(101, 878), (979, 878)], GRID, 2)
    txt(im, (105, 1020), "Token 数", 55, INK, True)
    box(im, (711, 955, 978, 1155), SHEET, GRID)
    txt(im, (845, 1055), "?", 101, TEAL, True, "mm")
    txt(im, (975, 1410), "思考时间   2 秒", 38, MUTED, anchor="rt")


def compare(im):
    txt(im, (98, 451), "o200k_base", 42, TEAL, True)
    txt(im, (974, 452), "2 个 Token", 40, TEAL, True, "rt")
    tile(im, 100, 545, 528, "知识", 89447, PALE)
    tile(im, 645, 545, 328, "库", 22376, PALE)
    line(im, [(100, 792), (974, 792)], GRID, 2)
    txt(im, (98, 864), "cl100k_base", 42, INK, True)
    txt(im, (974, 865), "4 个 Token", 40, RED, True, "rt")
    for x, width, token, token_id, fill in (
        (100, 175, "知", 53283, SHEET), (290, 217, "E8 AF", 6744, RUST),
        (522, 180, "86", 228, RUST), (717, 256, "库", 46056, SHEET),
    ):
        tile(im, x, 962, width, token, token_id, fill)
    line(im, [(295, 1128), (295, 1156), (697, 1156), (697, 1128)], RED, 4)
    txt(im, (496, 1204), "“识”的三个 UTF-8 字节", 41, RED, True, "mt")
    txt(im, (101, 1388), "每格一个 Token，格内小字为编号。", 36, MUTED)


def punctuation(im):
    txt(im, (100, 469), "o200k_base", 40, TEAL, True)
    serif(im, (535, 660), "知识库。", 123, INK, "mm")
    line(im, [(100, 836), (975, 836)], GRID, 2)
    for x, w, token, token_id, fill in (
        (100, 403, "知识", 89447, PALE),
        (520, 208, "库", 22376, PALE),
        (745, 229, "。", 788, RUST),
    ):
        tile(im, x, 941, w, token, token_id, fill)
    serif(im, (535, 1288), "3 个 Token", 95, TEAL, "mm")


SCENES = (title_card, conversation, retrieved, tokenizer, compare, punctuation)


def draw(im, number):
    SCENES[number - 1](im)
