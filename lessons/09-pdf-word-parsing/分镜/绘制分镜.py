"""按分镜表绘制第 09 课静帧。"""

import argparse
import hashlib
import json
import re
import subprocess
import sys
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps

HERE = Path(__file__).resolve().parent
LESSONS = HERE.parents[1]
REFERENCE = LESSONS.parent / "dist/Knowly-第08课-知识数据来源-完整审片-v2.mp4"
GRID = LESSONS / "08-knowledge-data-sources/分镜/素材/网格底图.png"
sys.dont_write_bytecode = True
sys.path.insert(0, str(LESSONS / "05-semantic-vs-keyword-search/分镜/绘图"))
from style import GEORGIA, arrow, box, font, serif_font

INK, MUTED, PAPER = "#203C34", "#52695F", "#F7F3E7"
GREEN, RUST, LINE = "#17685C", "#A54024", "#C9D3C4"
SOFT, SHEET, WARM = "#E7EFE4", "#FFFDFA", "#F3E4D6"
SECTIONS = ("文档解析 · PDF / Word", "文档解析", "资料来由", "PDF 取字", "PDF 实测", "PDF 分格",
            "Word 猜题", "Word 实测", "Word 读取范围", "按行列读回", "保留出处", "核对版式",
            "新材料 · 动手练习", "练习答案")


def read_scenes():
    document = (HERE / "分镜表.md").read_text()
    parts = re.split(r"^## \[第 (\d{2}) 镜　(.+?)\]\(<\1\.png>\)\s*$", document, flags=re.M)
    scenes = []
    for number, title, block in zip(parts[1::3], parts[2::3], parts[3::3]):
        blocks = re.split(r"^\*\*(口播|视线落点|画面节拍|关键帧字幕)\*\*\s*$", block, flags=re.M)
        scene = {key: value.split("\n## ", 1)[0].strip() for key, value in zip(blocks[1::2], blocks[2::2])}
        scene.update(number=number, title=title)
        assert scene["关键帧字幕"] in scene["口播"], number
        scenes.append(scene)
    assert [s["number"] for s in scenes] == [f"{n:02d}" for n in range(1, len(SECTIONS) + 1)]
    narration = (HERE.parent / "口播稿.txt").read_text().strip().split("\n\n")
    assert [s["口播"] for s in scenes] == narration, "分镜口播与确认稿不一致"
    return scenes


def load_experiment(name):
    lab = HERE.parent / "实验"
    result = json.loads((lab / f"{name}实测.json").read_text())
    assert hashlib.sha256((lab / result["file"]).read_bytes()).hexdigest() == result["sha256"]
    return result


class Frame:
    def __init__(self, background, scene):
        self.im = background.copy()
        self.d = ImageDraw.Draw(self.im)
        self.number = scene["number"]
        box(self.im, (52, 52, 1030, 1596), "#121713", radius=14)
        box(self.im, (46, 45, 1024, 1588), PAPER, "#DFDCCA", radius=14)
        self.d.text((90, 87), "Knowly", font=ImageFont.truetype(GEORGIA, 55), fill=INK, anchor="lt")
        self.line((322, 117), (572, 117), LINE, 2)
        self.text(980, 103, "知识库实战学习  /  第 09 课", 29, MUTED, True, "rt")
        self.text(92, 183, SECTIONS[int(self.number) - 1], 34, GREEN, True)
        title_face = serif_font(72)
        while title_face.getlength(scene["title"]) > 890:
            title_face = serif_font(title_face.size - 1)
        self.text(88, 244, scene["title"], title_face.size, face=title_face)
        self.line((93, 352), (225, 352), RUST, 6)
        caption = scene["关键帧字幕"]
        if font(43).getlength(caption) > 890:
            split = min((i for i, c in enumerate(caption) if c in "，。"),
                        key=lambda i: abs(i - len(caption) / 2), default=len(caption) // 2 - 1)
            caption = caption[:split + 1] + "\n" + caption[split + 1:]
        for index, line in enumerate(caption.splitlines()):
            y = 1720 + (index - (len(caption.splitlines()) - 1) / 2) * 65
            self.text(540, y, line, 43, "#FFF9EB", anchor="mm")
        self.line((90, 1844), (989, 1844), "#536457", 2)
        self.text(981, 1864, f"{self.number} / {len(SECTIONS)}", 27, "#D1DCCB", anchor="rt")

    def text(self, x, y, value, size=42, color=INK, bold=False, anchor="lt", max_width=900, face=None):
        face = face or font(size, bold)
        bounds = self.d.textbbox((x, y), value, font=face, anchor=anchor)
        assert bounds[0] >= 75 and bounds[2] <= 1005 and bounds[2] - bounds[0] <= max_width, (
            self.number, value, bounds)
        assert bounds[1] >= 42 and (bounds[3] <= 1555 or 1620 <= bounds[1] <= bounds[3] <= 1910), (
            self.number, value, bounds)
        self.d.text((x, y), value, font=face, fill=color, anchor=anchor)

    def line(self, start, end, color=LINE, width=2):
        self.d.line((start, end), fill=color, width=width)

    def arrow(self, start, end, color=GREEN):
        arrow(self.im, start, end, color, width=4, head=19)

    def card(self, y, height, title, right="", fill=SHEET):
        box(self.im, (108, y, 972, y + height), fill, LINE, radius=16)
        self.text(142, y + 27, title, 34, GREEN, True)
        if right:
            self.text(940, y + 31, right, 28, MUTED, anchor="rt")

    def document(self, image, y, height, label, file_type="", mark=None):
        self.card(y, height, label, file_type)
        fitted = ImageOps.contain(image, (812, height - 91), Image.Resampling.LANCZOS)
        left, top = (1080 - fitted.width) // 2, y + 70
        self.im.paste(fitted, (left, top))
        if mark:
            x1, y1, x2, y2 = mark
            scale = fitted.width / image.width
            outline = (left + x1 * scale, top + y1 * scale,
                       left + x2 * scale, top + y2 * scale)
            self.d.rounded_rectangle(outline, radius=5, outline=RUST, width=5)

    def table(self, y, rows, accent=None, links=False):
        cols = (109, 282, 620, 971)
        heights = [y] + [y + 110 + index * 125 for index in range(len(rows))]
        for row_id, row in enumerate(rows):
            for col_id, value in enumerate(row):
                cell = (cols[col_id], heights[row_id], cols[col_id + 1], heights[row_id + 1])
                active = (row_id, col_id) in (accent or ())
                fill = WARM if active else SOFT if row_id == 0 else SHEET
                self.d.rectangle(cell, fill=fill, outline=LINE, width=2)
                x = (cell[0] + cell[2]) // 2
                if len(value) > 6:
                    cut = 4 if value.startswith("能否离线") else (len(value) + 1) // 2
                    for index, part in enumerate((value[:cut], value[cut:])):
                        self.text(x, cell[1] + 14 + index * 44, part, 37, anchor="mt", bold=True,
                                  max_width=cell[2] - cell[0] - 18)
                else:
                    self.text(x, (cell[1] + cell[3]) // 2 - (9 if links and row_id else 0),
                              value, 56 if active else 43, RUST if active else INK,
                              True, "mm", cell[2] - cell[0] - 18)
        if links:
            self.arrow((743, y + 208), (202, y + 208), RUST)
            self.arrow((909, y + 180), (909, y + 90), RUST)

    def output(self, y, height, label, lines, highlight_last=False, question=False):
        self.card(y, height, label, fill=SOFT)
        if question:
            self.text(142, y + 101, "？", 79, RUST, True)
            return
        for index, line in enumerate(lines):
            active = highlight_last and index == len(lines) - 1
            self.text(142, y + (79 if len(lines) == 1 else 92) + index * 65,
                      line, 36 if len(line) > 14 else 43, RUST if active else INK, active, max_width=790)


def draw_scene(background, scene, source, quote, pdf, docx, practice_rows):
    p = Frame(background, scene)
    number = int(scene["number"])
    pdf_lines = pdf["page_text"].splitlines()
    table = pdf["table_rows_from_fixed_regions"]
    word_rows, = (block["rows"] for block in docx["body_blocks"] if block["kind"] == "table")
    assert table == word_rows
    cell = (679, 450, 1090, 555)

    if number == 1:
        p.card(440, 245, "用户 · 新版笔记应用", fill=SOFT)
        p.text(145, 552, "没网时，能打开正文吗？", 60, INK, True)
        p.card(753, 233, "客服手里的说明书", "PDF / Word")
        p.text(145, 857, "《新版说明》", 64, INK, True)
        p.arrow((145, 1013), (145, 1093), RUST)
        p.card(1117, 226, "导入知识库", fill=WARM)
        p.text(145, 1221, "答案会一起读进去吗？", 59, RUST, True)
    elif number == 2:
        p.document(source, 421, 518, "文档里的内容", "新版说明")
        p.arrow((540, 963), (540, 1034))
        p.card(1056, 366, "读出来，整理成可以搜索的资料", fill=SOFT)
        items = (("文字", pdf_lines[0]), ("段落", pdf_lines[1]), ("表格", "离线功能表  ·  保留行和列"))
        for index, (label, content) in enumerate(items):
            y = 1151 + index * 75
            p.text(146, y, label, 36, GREEN, True)
            p.text(334, y, content, 36)
    elif number == 3:
        p.card(404, 171, "用户问客服", fill=SOFT)
        p.text(140, 504, "新版没网时，能打开正文吗？", 44, INK, True)
        p.document(quote, 622, 343, "《新版说明》", "第八课 · 第 1 页")
        p.arrow((540, 988), (540, 1046))
        p.text(110, 1090, "客服整理的离线功能表", 37, GREEN, True)
        p.table(1160, table, {(1, 1), (1, 2)})
    elif number == 4:
        p.card(416, 183, "原文件", "Word")
        p.text(142, 506, "新版说明.docx", 55, INK, True)
        p.arrow((145, 623), (145, 682))
        p.document(source, 711, 510, "导出后的新版说明.pdf", "第 1 页", (685, 471, 753, 511))
        p.text(142, 1302, "从 PDF 第 1 页直接取字", 48, GREEN, True)
    elif number == 5:
        p.document(source.crop((0, 298, 1130, 586)), 424, 328, "PDF 原页里的表", "第 1 页")
        p.arrow((145, 779), (145, 846))
        p.output(877, 487, "取出的整页文字 · 实测", pdf_lines, highlight_last=True)
    elif number == 6:
        p.document(source, 401, 505, "新版说明.pdf", "第 1 页 · 原页选区", cell)
        p.arrow((792, 919), (792, 997))
        p.text(111, 984, "按行列排回 · 实测", 35, GREEN, True)
        p.table(1060, table, {(1, 2)})
        p.text(111, 1375, "出处  新版说明.pdf · 第 1 页", 39, MUTED)
    elif number in (7, 8):
        p.output(397, 164, "刚才的 PDF 结果 · 最后一行", pdf_lines[-1:], highlight_last=True)
        p.text(112, 622, "新版说明.docx", 42, INK, True)
        p.text(966, 632, "Word 原表 · 放大排版", 30, MUTED, anchor="rt")
        p.table(703, word_rows, {(1, 2)})
        p.output(1001, 350, "Word 读取结果",
                 [] if number == 7 else docx["paragraphs_only"], question=number == 7)
    elif number == 9:
        p.card(408, 461, "本次程序读过的段落", fill=SOFT)
        p.line((161, 564), (161, 774), GREEN, 5)
        for index, line in enumerate(docx["paragraphs_only"]):
            y = 564 + index * 105
            p.d.ellipse((149, y - 12, 173, y + 12), fill=GREEN)
            p.text(214, y, line, 43, anchor="lm")
        p.text(112, 945, "原文件里的表格", 38, INK, True)
        p.text(964, 950, "这次跳过", 34, RUST, True, "rt")
        p.table(1017, word_rows)
    elif number == 10:
        p.text(111, 461, "读回 Word 表格 · 实测", 39, GREEN, True)
        p.table(549, word_rows, {(1, 2)}, links=True)
        p.card(912, 294, "按表头整理出的答案", fill=SOFT)
        p.text(145, 1019, "新版笔记应用", 46, INK, True)
        p.text(145, 1100, "不能离线打开正文。", 52, RUST, True)
    elif number == 11:
        p.card(398, 177, "用户 · 新版笔记应用")
        p.text(144, 495, "没网时，能打开正文吗？", 46, INK, True)
        p.card(625, 307, "客服回复", fill=SOFT)
        p.text(145, 737, "新版没网时能看笔记标题。", 46, INK, True)
        p.text(145, 827, "打开正文需要联网。", 54, GREEN, True)
        p.arrow((145, 949), (145, 1014))
        p.card(1038, 342, "可以回到原表核对")
        p.text(144, 1122, "新版说明.docx  /  离线功能表", 40)
        p.text(144, 1212, "行  新版", 36, GREEN, True)
        p.text(144, 1297, "列  能否离线打开正文", 36, GREEN, True)
    elif number == 12:
        p.card(420, 412, "表格位置变了", "版式示意")
        for x in (267, 487, 641, 796):
            p.line((x, 552), (x, 753), LINE, 4)
        for y in (552, 634, 753):
            p.line((267, y), (796, y), LINE, 4)
        p.d.rounded_rectangle((648, 642, 789, 747), radius=5, outline=RUST, width=6)
        p.card(887, 520, "有两栏文字", "版式示意")
        p.line((540, 993), (540, 1308), LINE, 2)
        for index, (x, y) in enumerate(((162, 1024), (162, 1178), (581, 1024), (581, 1178)), 1):
            p.text(x, y, str(index), 47, RUST, True)
            for shift, length in ((10, 229), (44, 177)):
                p.line((x + 67, y + shift), (x + 67 + length, y + shift), LINE, 4)
        p.text(142, 1327, "对照原页，核对句子的先后顺序。", 39)
    elif number in (13, 14):
        reveal = number == 14
        p.card(402, 178, "用户问")
        p.text(143, 503, "基础版能导出全部笔记吗？", 49, INK, True)
        p.text(111, 628, "导出功能表", 40, GREEN, True)
        p.text(964, 635, "新 Word 练习", 31, MUTED, anchor="rt")
        p.table(698, practice_rows, {(1, 2)} if reveal else None, links=reveal)
        if reveal:
            p.card(1103, 181, "核对结果", fill=SOFT)
            p.text(142, 1200, "基础版不支持导出全部笔记。", 45, INK, True)
            p.text(113, 1344, "课程笔记 · 原 Word 文件与读取命令", 36, GREEN, True)
            p.text(113, 1431, "下一课 · 从网页里提取正文", 36, MUTED)
        else:
            p.card(1103, 181, "假设记录只写了", fill=WARM)
            p.text(142, 1188, "支持", 55, RUST, True)
            p.text(113, 1354, "你会查哪一行、哪一列？", 46, INK, True)
    return p.im


def first_comparison(first):
    png = subprocess.check_output([
        "ffmpeg", "-v", "error", "-ss", "130", "-i", str(REFERENCE),
        "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "pipe:1",
    ])
    with Image.open(BytesIO(png)) as ref:
        assert ref.size == first.size
        result = Image.new("RGB", (2224, 2032), PAPER)
        result.paste(ref.convert("RGB"), (24, 88))
        result.paste(first, (1120, 88))
    draw = ImageDraw.Draw(result)
    for x, label in ((24, "第 08 课定稿 · 02:10"), (1120, "第 09 课首镜")):
        draw.text((x, 22), label, font=font(37, True), fill=INK, anchor="lt")
    result.save(HERE / "首镜网格对照.png", optimize=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--first", action="store_true")
    args = parser.parse_args()
    with Image.open(GRID) as backdrop, Image.open(HERE / "素材/新版说明-内页.png") as source, \
            Image.open(HERE / "素材/第八课-原句.png") as quote:
        grid = backdrop.convert("RGB")
        assert grid.size == (1080, 1920)
        pdf, docx = load_experiment("PDF"), load_experiment("DOCX")
        exercise = load_experiment("练习")
        practice_rows, = (block["rows"] for block in exercise["body_blocks"] if block["kind"] == "table")
        for scene in read_scenes()[:1 if args.first else None]:
            frame = draw_scene(grid, scene, source, quote, pdf, docx, practice_rows)
            frame.save(HERE / f"{scene['number']}.png", optimize=True)
            if args.first:
                first_comparison(frame)
