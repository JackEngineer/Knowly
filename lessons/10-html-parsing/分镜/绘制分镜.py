"""按分镜表绘制第 10 课静帧。"""

import argparse
import hashlib
import json
import re
import subprocess
import sys
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
LESSONS = HERE.parents[1]
REFERENCE = LESSONS.parent / "dist/Knowly-第09课-PDF与Word解析-完整审片-v1.mp4"
REFERENCE_AT = 100
GRID = LESSONS / "08-knowledge-data-sources/分镜/素材/网格底图.png"
sys.dont_write_bytecode = True
sys.path.insert(0, str(LESSONS / "05-semantic-vs-keyword-search/分镜/绘图"))
from style import GEORGIA, arrow, box, font, serif_font

INK, MUTED, PAPER = "#203C34", "#52695F", "#F7F3E7"
GREEN, RUST, LINE = "#17685C", "#A54024", "#C9D3C4"
SOFT, SHEET, WARM = "#E7EFE4", "#FFFDFA", "#F3E4D6"
FAINT = "#9AA89F"
SECTIONS = ("网页解析 · HTML", "网页解析", "浏览器显示", "去掉标签 · 猜题", "去掉标签 · 实测",
            "读取原因", "版本对不上", "只读正文", "保留出处", "回答用户", "换网站核对",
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


def load_page(name):
    lab = HERE.parent / "实验"
    result = json.loads((lab / f"{name}实测.json").read_text())
    assert hashlib.sha256((lab / result["file"]).read_bytes()).hexdigest() == result["sha256"]
    panels = [block for block in result["main_blocks"] if "tab" in block]
    assert len(panels) == 2
    return {
        **result,
        "host": result["url"].removeprefix("https://"),
        "title": result["main_blocks"][0]["text"],
        "tabs": [block["tab"] for block in panels],
        "sentences": [block["text"] for block in panels],
    }


class Frame:
    def __init__(self, background, scene):
        self.im = background.copy()
        self.d = ImageDraw.Draw(self.im)
        self.number = scene["number"]
        box(self.im, (52, 52, 1030, 1596), "#121713", radius=14)
        box(self.im, (46, 45, 1024, 1588), PAPER, "#DFDCCA", radius=14)
        self.d.text((90, 87), "Knowly", font=ImageFont.truetype(GEORGIA, 55), fill=INK, anchor="lt")
        self.line((322, 117), (572, 117), LINE, 2)
        self.text(980, 103, "知识库实战学习  /  第 10 课", 29, MUTED, True, "rt")
        self.text(92, 183, SECTIONS[int(self.number) - 1], 34, GREEN, True)
        title_face = serif_font(72)
        while title_face.getlength(scene["title"]) > 890:
            title_face = serif_font(title_face.size - 1)
        self.text(88, 244, scene["title"], title_face.size, face=title_face)
        self.line((93, 352), (225, 352), RUST, 6)
        caption = scene["关键帧字幕"]
        if font(43).getlength(caption) > 890:
            split = min((i for i, c in enumerate(caption) if c in "，。？"),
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
        return bounds

    def line(self, start, end, color=LINE, width=2):
        self.d.line((start, end), fill=color, width=width)

    def arrow(self, start, end, color=GREEN):
        arrow(self.im, start, end, color, width=4, head=19)

    def card(self, y, height, title, right="", fill=SHEET, x1=108, x2=972):
        box(self.im, (x1, y, x2, y + height), fill, LINE, radius=16)
        self.text(x1 + 34, y + 27, title, 34, GREEN, True)
        if right:
            self.text(x2 - 32, y + 31, right, 28, MUTED, anchor="rt")

    def browser(self, y, page, selected, show_panel=True, mark_panel=False):
        box(self.im, (108, y, 972, y + 400), SHEET, LINE, radius=16)
        for index in range(3):
            self.d.ellipse((136 + index * 30, y + 24, 152 + index * 30, y + 40), fill=LINE)
        self.text(940, y + 20, page["host"], 26, MUTED, anchor="rt")
        self.line((108, y + 62), (972, y + 62), LINE, 2)
        self.text(142, y + 84, "首页    帮助中心    下载    登录", 28, MUTED)
        self.text(142, y + 136, page["title"], 44, INK, True)
        for index, label in enumerate(page["tabs"]):
            x = 142 + index * 150
            active = index == selected
            self.d.rectangle((x, y + 206, x + 136, y + 262), fill=INK if active else SHEET,
                             outline=INK, width=2)
            self.text(x + 68, y + 234, label, 30, SHEET if active else INK, True, "mm")
        self.d.rectangle((142, y + 262, 938, y + 370), fill=SHEET,
                         outline=RUST if mark_panel else INK, width=5 if mark_panel else 2)
        if show_panel:
            self.text(172, y + 316, page["sentences"][selected], 34, INK, anchor="lm")

    def panel(self, y, label, sentence, fill=SHEET, outline=LINE, note=""):
        self.d.rectangle((142, y, 938, y + 150), fill=fill, outline=outline, width=4 if outline != LINE else 2)
        self.text(172, y + 24, label, 32, GREEN, True)
        if note:
            self.text(908, y + 28, note, 28, RUST, True, "rt")
        self.text(172, y + 84, sentence, 36, INK)

    def code(self, x, y, source, size=30):
        def write(value, color, bold):
            nonlocal x
            bounds = self.text(x, y, value, size, color, bold)
            x += font(size, bold).getlength(value)
            return bounds

        for token in re.split(r"(<[^>]*>)", source):
            if token.startswith("<") and " hidden" in token:
                before, _, after = token.partition(" hidden")
                write(before + " ", GREEN, True)
                mark = write("hidden", RUST, True)
                self.d.rounded_rectangle((mark[0] - 7, mark[1] - 7, mark[2] + 7, mark[3] + 7),
                                         radius=6, outline=RUST, width=4)
                x += 8
                write(after, GREEN, True)
            elif token:
                tag = token.startswith("<")
                write(token, GREEN if tag else INK, tag)

    def record(self, y, title, tab, sentence, quiet=False, label="记录"):
        self.card(y, 210, label, fill=PAPER if quiet else SOFT)
        prefix = self.text(142, y + 86, f"{title} · ", 38, FAINT if quiet else INK, True)
        self.text(prefix[2], y + 86, f"{tab}：", 38, FAINT if quiet else RUST, True)
        self.text(142, y + 146, sentence, 36, FAINT if quiet else INK)


def draw_scene(background, scene, page, practice):
    p = Frame(background, scene)
    number = int(scene["number"])
    lines = page["all_text"]
    new, old = page["sentences"]
    new_record, old_record = page["records"]

    if number == 1:
        p.card(440, 245, "用户 · 新版笔记应用", fill=SOFT)
        p.text(145, 552, "没网时，能打开正文吗？", 60, INK, True)
        p.card(753, 233, "官网帮助中心 · 网页", page["host"])
        p.text(145, 857, f"《{page['title']}》", 64, INK, True)
        p.arrow((145, 1013), (145, 1093), RUST)
        p.card(1117, 226, "放进知识库", fill=WARM)
        p.text(145, 1221, "答案能读对吗？", 59, RUST, True)
    elif number == 2:
        p.card(410, 190, "HTML")
        p.text(142, 500, "超文本标记语言", 56, INK, True)
        p.card(636, 330, "网页背后的 HTML · 节选", fill=SOFT)
        for index, source in enumerate((f"<h1>{page['title']}</h1>", f"<p>{lines[5]}</p>",
                                        "<nav>首页 帮助中心 …</nav>")):
            p.code(142, 740 + index * 72, source, 34)
        p.arrow((540, 990), (540, 1060))
        p.card(1082, 430, "网页解析", fill=WARM)
        for index, item in enumerate(("找出正文", "记下每句话属于哪一部分", "整理成可以搜索的资料")):
            y = 1180 + index * 100
            p.text(142, y, str(index + 1), 44, RUST, True)
            p.text(212, y + 2, item, 42, INK, True)
    elif number == 3:
        p.text(112, 400, "选中新版", 34, GREEN, True)
        p.browser(452, page, 0)
        p.text(112, 900, "点一下旧版", 34, GREEN, True)
        p.browser(952, page, 1)
        p.text(112, 1400, "两句都是前几课见过的原句", 36, MUTED)
    elif number == 4:
        p.text(112, 400, "浏览器 · 切回新版", 34, GREEN, True)
        p.browser(452, page, 0)
        p.text(112, 900, "程序的读法", 34, GREEN, True)
        p.text(112, 958, "不点按钮 · 去掉全部标签 · 只留文字", 40, INK, True)
        p.card(1060, 300, "读出来的文字 · 实测", fill=SOFT)
        p.text(142, 1160, "？", 79, RUST, True)
        p.text(112, 1420, "有旧版那句话吗？", 46, INK, True)
    elif number == 5:
        p.card(398, 1150, "去掉标签后的全部文字 · 实测", f"{len(lines)} 行", fill=SOFT)
        quiet = set(range(4)) | set(range(len(lines) - 3, len(lines)))
        for index, line in enumerate(lines):
            y = 486 + index * 80
            p.text(142, y, f"{index + 1:02d}", 28, FAINT, True)
            if line == old:
                p.d.rounded_rectangle((196, y - 10, 948, y + 50), radius=8, fill=WARM)
            color = RUST if line == old else FAINT if index in quiet else INK
            p.text(210, y - 2, line, 36, color, line in (new, old))
    elif number == 6:
        p.card(398, 790, "HTML 源代码 · 节选，已简化")
        source = (
            f"<nav>{' '.join(lines[:4])}</nav>",
            "<main>",
            f"  <h1>{page['title']}</h1>",
            f"  <p>{lines[5]}</p>",
            '  <section id="panel-new">',
            f"    <p>{new}</p>",
            "  </section>",
            '  <section id="panel-old" hidden>',
            f"    <p>{old}</p>",
            "  </section>",
            "</main>",
            f"<footer>{lines[-1]}</footer>",
        )
        for index, row in enumerate(source):
            indent = len(row) - len(row.lstrip())
            p.code(142 + indent * 14, 500 + index * 56, row.lstrip(), 29)
        for x1, x2, head, body in ((108, 528, "浏览器", "藏住这一框"), (552, 972, "程序去掉标签", "字全留下")):
            p.card(1222, 290, head, fill=SOFT if x1 == 108 else WARM, x1=x1, x2=x2)
            p.text(x1 + 34, 1330, body, 46, INK if x1 == 108 else RUST, True)
    elif number == 7:
        p.card(398, 520, "刚才的结果 · 第 07–10 行", fill=SOFT)
        start = lines.index(page["tabs"][0])
        for offset, line in enumerate(lines[start:start + 4]):
            y = 490 + offset * 96
            if line in (new, old):
                p.text(142, y - 2, "？", 40, RUST, True)
                p.text(196, y, line, 36, INK, True)
            else:
                p.text(142, y, line, 40, INK, True)
        p.d.rounded_rectangle((126, 478, 300, 640), radius=8, outline=RUST, width=4)
        p.text(330, 540, "版本只在这两行", 32, RUST, True)
        p.arrow((540, 940), (540, 1000), RUST)
        p.card(1020, 210, "一条条存进知识库", "未写版本", fill=WARM)
        p.text(142, 1112, old, 40, INK, True)
        p.arrow((540, 1250), (540, 1310), RUST)
        p.card(1330, 210, "新版用户问")
        p.text(142, 1420, "没网时，能打开正文吗？", 44, RUST, True)
    elif number == 8:
        p.card(398, 600, "页面分区")
        for y, label in ((470, "导航"), (870, "相关文章"), (930, "页脚")):
            p.d.rectangle((142, y, 938, y + 46), fill="#ECEBE3", outline=LINE, width=2)
            p.text(162, y + 23, label, 26, FAINT, True, "lm")
            p.text(918, y + 23, "跳过", 26, FAINT, True, "rm")
        p.d.rectangle((142, 530, 938, 852), fill=SOFT, outline=GREEN, width=4)
        p.text(162, 548, "main · 文章正文", 28, GREEN, True)
        for index, label in enumerate(page["tabs"]):
            x = 172 + index * 130
            p.d.rectangle((x, 600, x + 116, 646), fill=SHEET, outline=INK, width=2)
            p.text(x + 58, 623, label, 26, INK, True, "mm")
            y = 680 + index * 84
            p.d.rectangle((420, y, 908, y + 64), fill=SHEET, outline=INK, width=2)
            p.text(440, y + 32, page["sentences"][index][:10] + "…", 26, INK, anchor="lm")
            p.line((x + 58, 646), (x + 58, y + 32), RUST, 3)
            p.arrow((x + 58, y + 32), (412, y + 32), RUST)
        p.record(1030, page["title"], page["tabs"][0], new)
        p.record(1268, page["title"], page["tabs"][1], old)
    elif number == 9:
        p.record(398, page["title"], page["tabs"][0], new)
        p.card(636, 300, "出处 · 实测", fill=SHEET)
        url, anchor = new_record["source"].split("#")
        p.text(142, 720, url, 32, INK)
        p.text(142, 790, f"#{anchor}", 48, RUST, True)
        p.text(938, 800, "锚点 · 指向新版那一框", 30, RUST, True, "rt")
        p.arrow((220, 880), (220, 1000), RUST)
        p.browser(1010, page, 0, mark_panel=True)
        p.text(112, 1450, f"旧版记录 · #{old_record['source'].split('#')[1]} · 核对时选中旧版按钮",
               30, MUTED)
    elif number == 10:
        p.card(398, 177, "用户 · 新版笔记应用")
        p.text(144, 495, "没网时，能打开正文吗？", 46, INK, True)
        p.card(605, 320, "客服回复", fill=SOFT)
        p.text(145, 712, "新版没网时只能看到笔记标题，", 44, INK, True)
        p.text(145, 800, "打开正文需要联网。", 54, GREEN, True)
        p.card(950, 190, "出处")
        p.text(142, 1040, f"帮助中心《{page['title']}》· 新版那一框", 36, INK)
        p.record(1170, page["title"], page["tabs"][1], old, quiet=True, label="库里的旧版记录")
        p.text(112, 1420, "带着“旧版”，不拿来答新版用户", 36, MUTED, True)
    elif number == 11:
        p.card(398, 500, "按钮和导航，换了写法", "示意")
        for x, head, source in ((142, "本课这一页", "<nav>…</nav>"),
                                (552, "另一个网站", '<div class="menu">…')):
            p.text(x, 500, head, 32, MUTED, True)
            p.d.rectangle((x, 560, x + 386 if x == 142 else 938, 680), fill=SOFT, outline=LINE, width=2)
            p.code(x + 20, 604, source, 26)
        p.text(142, 760, "先打开 HTML 对一对", 42, GREEN, True)
        p.card(938, 590, "正文要等脚本运行", "示意")
        for x, head, body in ((142, "直接拿到的 HTML", "加载中…"), (602, "浏览器显示后", "正文出现")):
            p.text(x, 1040, head, 32, MUTED, True)
            p.d.rectangle((x, 1100, x + 336, 1300), fill=WARM if x == 142 else SOFT, outline=LINE, width=2)
            p.text(x + 168, 1200, body, 42, RUST if x == 142 else GREEN, True, "mm")
        p.arrow((490, 1200), (594, 1200))
        p.text(142, 1360, "等页面显示出来再读", 42, GREEN, True)
    elif number in (12, 13):
        reveal = number == 13
        p.card(398, 170, "用户 · 基础版")
        p.text(142, 486, "能一次导出全部笔记吗？", 48, INK, True)
        p.card(598, 470, f"《{practice['title']}》网页", practice["host"])
        basic, pro = practice["sentences"]
        p.panel(690, practice["tabs"][0], basic, WARM if reveal else SHEET, GREEN if reveal else LINE,
                "答案在这一框" if reveal else "")
        p.panel(880, practice["tabs"][1], pro, SHEET, RUST if reveal else LINE,
                "假设记录在这一框" if reveal else "")
        if reveal:
            p.card(1098, 220, "核对结果", fill=SOFT)
            p.text(142, 1186, "基础版不能一次导出全部笔记，", 42, INK, True)
            p.text(142, 1250, "可以导出单篇。", 42, GREEN, True)
            p.text(113, 1380, "课程笔记 · 两个网页 + 读取程序", 36, GREEN, True)
            p.text(113, 1460, "下一课 · 图片和扫描件里的字", 36, MUTED)
        else:
            p.card(1098, 200, "假设记录", "未带版本", fill=WARM)
            p.text(142, 1190, pro, 44, RUST, True)
            p.text(113, 1380, "这句话能回答他吗？", 46, INK, True)
            p.text(113, 1460, "你会翻回哪一框核对？", 46, INK, True)
    return p.im


def first_comparison(first):
    png = subprocess.check_output([
        "ffmpeg", "-v", "error", "-ss", str(REFERENCE_AT), "-i", str(REFERENCE),
        "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "pipe:1",
    ])
    with Image.open(BytesIO(png)) as ref:
        assert ref.size == first.size
        result = Image.new("RGB", (2224, 2032), PAPER)
        result.paste(ref.convert("RGB"), (24, 88))
        result.paste(first, (1120, 88))
    draw = ImageDraw.Draw(result)
    minutes, seconds = divmod(REFERENCE_AT, 60)
    for x, label in ((24, f"第 09 课定稿 · {minutes:02d}:{seconds:02d}"), (1120, "第 10 课首镜")):
        draw.text((x, 22), label, font=font(37, True), fill=INK, anchor="lt")
    result.save(HERE / "首镜网格对照.png", optimize=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--first", action="store_true")
    args = parser.parse_args()
    with Image.open(GRID) as backdrop:
        grid = backdrop.convert("RGB")
    assert grid.size == (1080, 1920)
    page, practice = load_page("网页"), load_page("练习")
    for scene in read_scenes()[:1 if args.first else None]:
        frame = draw_scene(grid, scene, page, practice)
        frame.save(HERE / f"{scene['number']}.png", optimize=True)
        if args.first:
            first_comparison(frame)
