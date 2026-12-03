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
REFERENCE = LESSONS.parent / "dist/Knowly-第10课-HTML网页解析-完整审片-v2.mp4"
REFERENCE_AT = 100
GRID = LESSONS / "08-knowledge-data-sources/分镜/素材/网格底图.png"
sys.dont_write_bytecode = True
sys.path.insert(0, str(LESSONS / "05-semantic-vs-keyword-search/分镜/绘图"))
from style import GEORGIA, arrow, box, font, serif_font

INK, MUTED, PAPER = "#203C34", "#52695F", "#F7F3E7"
GREEN, RUST, LINE = "#17685C", "#A54024", "#C9D3C4"
SOFT, SHEET, WARM = "#E7EFE4", "#FFFDFA", "#F3E4D6"
FAINT = "#9AA89F"
SECTIONS = ("扫描件里的字", "认识 OCR", "先看原件", "纯图像 PDF · 实测", "清晰图 · OCR 实测",
            "同页变模糊 · 猜题", "模糊图 · OCR 实测", "沿出处核对", "回答用户", "读取与核对",
            "换材料 · 假设练习", "续费核对")


def read_scenes():
    document = (HERE / "分镜表.md").read_text()
    parts = re.split(r"^## \[第 (\d{2}) 镜　(.+?)\]\(<\1\.png>\)\s*$", document, flags=re.M)
    scenes = []
    for number, title, block in zip(parts[1::3], parts[2::3], parts[3::3]):
        blocks = re.split(r"^\*\*(口播|视线落点|画面节拍|关键帧字幕)\*\*\s*$", block, flags=re.M)
        scene = {key: value.split("\n## ", 1)[0].strip() for key, value in zip(blocks[1::2], blocks[2::2])}
        scene["关键帧字幕"] = scene["关键帧字幕"].split("\n\n", 1)[0]
        scene.update(number=number, title=title)
        assert scene["关键帧字幕"] in scene["口播"], number
        scenes.append(scene)
    assert [s["number"] for s in scenes] == [f"{n:02d}" for n in range(1, len(SECTIONS) + 1)]
    narration = (HERE.parent / "口播稿.txt").read_text().strip().split("\n\n")
    assert [s["口播"] for s in scenes] == narration, "分镜口播与确认稿不一致"
    return scenes



class Frame:
    def __init__(self, background, scene):
        self.im = background.copy()
        self.d = ImageDraw.Draw(self.im)
        self.number = scene["number"]
        self.items = []
        box(self.im, (52, 52, 1030, 1596), "#121713", radius=14)
        box(self.im, (46, 45, 1024, 1588), PAPER, "#DFDCCA", radius=14)
        self.d.text((90, 87), "Knowly", font=ImageFont.truetype(GEORGIA, 55), fill=INK, anchor="lt")
        self.line((322, 117), (572, 117), LINE, 2)
        self.text(980, 103, "知识库实战学习  /  第 11 课", 29, MUTED, True, "rt")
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
        self.items.append({"kind": "text", "value": value, "bounds": list(bounds)})
        self.d.text((x, y), value, font=face, fill=color, anchor=anchor)
        return bounds

    def line(self, start, end, color=LINE, width=2):
        self.d.line((start, end), fill=color, width=width)

    def arrow(self, start, end, color=GREEN):
        arrow(self.im, start, end, color, width=4, head=19)

    def card(self, y, height, title, right="", fill=SHEET, x1=108, x2=972):
        assert 90 <= x1 < x2 <= 990 and 385 <= y < y + height <= 1550
        self.items.append({"kind": "card", "bounds": [x1, y, x2, y + height]})
        box(self.im, (x1, y, x2, y + height), fill, LINE, radius=16)
        self.text(x1 + 34, y + 27, title, 34, GREEN, True)
        if right:
            self.text(x2 - 32, y + 31, right, 28, MUTED, anchor="rt")

    def source(self, name, x, y, width, crop=None, outline=LINE):
        with Image.open(HERE.parent / "实验/输入" / name) as source:
            original = source.convert("RGB")
        source = original.crop(crop) if crop else original
        height = round(width * source.height / source.width)
        bounds = (x, y, x + width, y + height)
        assert 108 <= x < x + width <= 972 and 398 <= y < y + height <= 1540, bounds
        self.im.paste(source.resize((width, height), Image.Resampling.LANCZOS), (x, y))
        self.d.rectangle(bounds, outline=outline, width=2)
        self.items.append({"kind": "source", "file": name, "crop": crop, "bounds": list(bounds)})
        return width / source.width

    def rows(self, y, rows, size=39, step=66, color=INK, bold=False):
        for index, row in enumerate(rows):
            self.text(142, y + index * step, row, size, color, bold)


CLEAR = "导出链接-清晰.png"
BLUR = "导出链接-模糊.png"
MEMBER = "会员续费说明.png"
BODY = (52, 220, 800, 395)


def read_inputs():
    lab = HERE.parent / "实验"
    for line in (lab / "输入.sha256").read_text().splitlines():
        expected, filename = line.split(maxsplit=1)
        assert hashlib.sha256((lab / filename).read_bytes()).hexdigest() == expected, filename
    output = (lab / "实测输出.txt").read_text()
    results = {}
    for name in (CLEAR, BLUR):
        block = output.split(f"【{name}】Vision OCR\n", 1)[1].split("\n\n", 1)[0]
        results[name] = block.splitlines()
        assert len(results[name]) == 4
    assert results[CLEAR][2] == "导出链接的有效期为 48小时。"
    assert results[BLUR][2] == "导出链接的有效期为 4B小时。"
    return results


def exercise(p):
    p.text(112, 402, "《会员续费说明》· 原图", 32, GREEN, True)
    p.source(MEMBER, 142, 452, 796)
    p.card(872, 180, "假设识别结果", fill=WARM)
    p.rows(950, ("关闭自动续费后，到期时会自动扣费。",), 40)
    p.card(1082, 180, "用户问")
    p.rows(1160, ("我已经关了自动续费，到期还会扣费吗？",), 38)
    p.card(1292, 170, "哪个字决定了答案？", fill=SOFT)
    p.text(540, 1400, "？", 64, INK, True, "mm")


def renewal_answer(p):
    p.card(398, 194, "假设 OCR 识别结果", fill=WARM)
    p.rows(478, ("关闭自动续费后，到期时会自动扣费。",), 40)
    p.text(142, 545, "OCR 漏掉了“不会”的“不”", 27, RUST, True)
    p.card(622, 194, "只看 OCR 的错误答复", fill=WARM)
    p.rows(697, ("到期还会自动扣费",), 52, color=RUST, bold=True)
    p.text(112, 849, "《会员续费说明》· 原图", 34, GREEN, True)
    x, y = 108, 900
    scale = p.source(MEMBER, x, y, 864)
    p.d.rounded_rectangle((x + 498 * scale, y + 238 * scale,
                           x + 544 * scale, y + 285 * scale),
                          radius=5, outline=RUST, width=5)
    p.card(1340, 205, "核对后的正确答复", fill=SOFT)
    p.rows(1413, ("关闭自动续费后，", "到期时不会自动扣费。"), 44, 60, GREEN, True)


def draw_scene(background, scene, results, *, before_switch=False):
    p = Frame(background, scene)
    number = int(scene["number"])
    if number == 1:
        p.card(420, 240, "用户 · 笔记导出链接", fill=SOFT)
        p.rows(522, ("刚生成的导出链接，", "多久会过期？"), 52, 72, bold=True)
        p.card(700, 420, "客服手里的扫描版说明", "第 1 页")
        p.source(CLEAR, 142, 805, 430)
        p.text(610, 846, "《导出链接", 44, INK, True)
        p.text(610, 915, "使用说明》", 44, INK, True)
        p.arrow((540, 1140), (540, 1210), RUST)
        p.card(1230, 245, "读进知识库", fill=WARM)
        p.text(145, 1334, "图片里的字  →  ？", 56, RUST, True)
    elif number == 2:
        p.card(410, 230, "OCR", fill=SOFT)
        p.text(142, 510, "光学字符识别", 62, INK, True)
        p.card(680, 290, "照片里的纸质通知", "示意")
        p.d.rectangle((150, 775, 510, 925), fill="#FFFFFF", outline=LINE, width=2)
        p.text(330, 850, "通知日期", 46, INK, anchor="mm")
        p.arrow((548, 850), (620, 850), RUST)
        p.text(720, 850, "OCR", 60, GREEN, True, "mm")
        p.arrow((540, 990), (540, 1060))
        p.card(1085, 370, "可以复制和搜索的文字", fill=WARM)
        p.text(142, 1190, "通知日期", 52, INK, True)
        p.d.rounded_rectangle((142, 1290, 938, 1395), radius=12, fill=SHEET, outline=GREEN, width=3)
        p.text(180, 1320, "搜索：通知日期", 43, GREEN, True)
    elif number == 3:
        p.text(112, 405, "清晰原件 · 第 1 页", 32, GREEN, True)
        p.source(CLEAR, 108, 460, 864)
        p.text(112, 1000, "原图正文 · 放大", 32, GREEN, True)
        scale = p.source(CLEAR, 108, 1060, 864, BODY)
        for source_y, source_x2 in ((289, 610), (374, 535)):
            p.line((108 + 11 * scale, 1060 + (source_y - BODY[1]) * scale),
                   (108 + (source_x2 - BODY[0]) * scale, 1060 + (source_y - BODY[1]) * scale), RUST, 4)
        p.text(112, 1400, "两行正文，先对照原件读一遍", 38, MUTED)
    elif number == 4:
        p.text(112, 405, "PDF · 第 1 页 · 只有图像", 32, GREEN, True)
        p.source(CLEAR, 108, 460, 864)
        p.arrow((540, 965), (540, 1040), RUST)
        p.card(1070, 370, "PDFKit 直接取字", "实测", fill=WARM)
        p.text(142, 1165, "只读取 PDF 里已经存好的文字", 38, MUTED)
        p.text(142, 1233, "这一页的字是图片的一部分", 38, MUTED)
        p.text(540, 1350, "（无文字）", 72, RUST, True, "mm")
    elif number == 5:
        p.text(112, 405, "从 PDF 取出的图片 · 与清晰原图一致", 32, GREEN, True)
        p.source(CLEAR, 108, 460, 864)
        p.text(540, 1005, "↓  OCR  ↓", 46, GREEN, True, "mm")
        p.card(1060, 445, "清晰图识别结果", "本次实测", fill=SOFT)
        for index, row in enumerate(results[CLEAR]):
            p.text(142, 1160 + index * 72, row, 42,
                   GREEN if index >= 2 else INK, index >= 2)
    elif number == 6:
        variant = "清晰原图" if before_switch else "模糊副本"
        p.text(112, 402, f"同一页 · {variant}", 32, GREEN, True)
        p.source(CLEAR if before_switch else BLUR, 108, 460, 864)
        if not before_switch:
            p.text(540, 1008, "缩小后放回原尺寸", 38, MUTED, anchor="mm")
            p.card(1090, 380, "同一程序 · 同一设置")
            p.text(540, 1280, "？", 78, INK, True, "mm")
    elif number == 7:
        p.text(112, 402, "模糊输入 · 正文局部", 32, GREEN, True)
        scale = p.source(BLUR, 108, 455, 864, BODY)
        p.d.rounded_rectangle((108 + (458 - 52) * scale, 455 + (241 - 220) * scale,
                               108 + (486 - 52) * scale, 455 + (282 - 220) * scale),
                              radius=5, outline=RUST, width=5)
        p.arrow((540, 700), (540, 765), RUST)
        p.card(800, 490, "模糊图 OCR 输出", "本次实测", fill=SOFT)
        for index, row in enumerate(results[BLUR]):
            y = 906 + index * 80
            p.text(142, y, row, 42, INK, index in (1, 2))
            if index == 2:
                x = 142 + font(42, True).getlength(row.split("B")[0])
                p.d.rounded_rectangle((x - 5, y - 7, x + font(42, True).getlength("B") + 5, y + 48),
                                      radius=5, outline=RUST, width=4)
        p.text(540, 1410, "48  →  4B", 76, RUST, True, "mm")
    elif number == 8:
        p.card(400, 210, "假如存入知识库", fill=WARM)
        p.text(142, 494, "导出链接的有效期为 4B小时。", 45, RUST, True)
        p.card(645, 190, "这条文字来自")
        p.rows(731, ("《导出链接使用说明》· 第 1 页",), 41)
        p.arrow((540, 853), (540, 907), RUST)
        p.text(112, 934, "打开清晰原件核对", 32, GREEN, True)
        p.source(CLEAR, 108, 987, 864, BODY)
        p.card(1240, 260, "只有模糊图，数字看不清时", fill=SOFT)
        p.text(142, 1357, "有效期：待核对", 54, GREEN, True)
    elif number == 9:
        p.card(400, 190, "用户 · 笔记导出链接")
        p.text(142, 485, "刚生成的导出链接，多久会过期？", 42, INK, True)
        p.card(625, 300, "客服回复", fill=SOFT)
        p.rows(718, ("按照这份说明，有效期是 48 小时，", "过期后可以重新生成。"), 44, 82, bold=True)
        p.card(960, 190, "已核对资料 · 出处")
        p.text(142, 1045, "《导出链接使用说明》· 第 1 页", 41, GREEN, True)
        p.arrow((540, 1170), (540, 1220), RUST)
        p.source(CLEAR, 108, 1245, 864, BODY)
    elif number == 10:
        p.card(400, 250, "扫描 PDF", "示意")
        for x1, x2, head, body in ((142, 518, "本课这一份", "只有图片"),
                                 (562, 938, "有些扫描件", "图片 + 可搜索文字")):
            p.text(x1, 488, head, 32, MUTED, True)
            p.d.rectangle((x1, 545, x2, 620), fill=SOFT, outline=LINE, width=2)
            p.text((x1+x2)/2, 582, body, 31, INK, True, "mm")
        p.card(690, 270, "先直接取字，再对照页面", fill=SOFT)
        p.rows(785, ("读错了？漏掉关键内容了吗？", "关键内容只在图片里  →  对那部分做 OCR"), 36, 76)
        p.arrow((540, 985), (540, 1045))
        p.card(1080, 400, "识别后，回原图多看一眼", fill=WARM)
        for index, label in enumerate(("日期", "金额", "“能”还是“不能”")):
            p.text(142, 1185 + index * 88, label, 48, INK, True)
    elif number == 11:
        exercise(p)
    elif number == 12:
        renewal_answer(p)
    if number == 6:
        assert not any("4B" in item.get("value", "") or "B" in item.get("value", "") for item in p.items)
    if number == 11:
        assert not any(item.get("value") == "不" for item in p.items)
    return p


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
    for x, label in ((24, f"第 10 课定稿 · {minutes:02d}:{seconds:02d}"), (1120, "第 11 课首镜")):
        draw.text((x, 22), label, font=font(37, True), fill=INK, anchor="lt")
    result.save(HERE / "首镜网格对照.png", optimize=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--first", action="store_true")
    args = parser.parse_args()
    with Image.open(GRID) as backdrop:
        grid = backdrop.convert("RGB")
    assert grid.size == (1080, 1920)
    results = read_inputs()
    scenes = read_scenes()
    geometry = {}
    for scene in scenes[:1 if args.first else None]:
        frame = draw_scene(grid, scene, results)
        texts = [item for item in frame.items if item["kind"] == "text"]
        cards = [item["bounds"] for item in frame.items if item["kind"] == "card"]
        for index, item in enumerate(texts):
            a = item["bounds"]
            for card in cards:
                if card[0] <= a[0] < card[2] and card[1] <= a[1] < card[3]:
                    assert a[2] <= card[2] - 8 and a[3] <= card[3] - 8, (scene["number"], item)
            for other in texts[index + 1:]:
                b = other["bounds"]
                assert (min(a[2], b[2]) <= max(a[0], b[0]) or
                        min(a[3], b[3]) <= max(a[1], b[1])), (scene["number"], item, other)
        frame.im.save(HERE / f"{scene['number']}.png", optimize=True)
        geometry[scene["number"]] = frame.items
        if args.first:
            first_comparison(frame.im)
    if not args.first:
        before_scene = {**scenes[5], "关键帧字幕": "接下来，我们把同一页说明的图片缩小，"}
        before = draw_scene(grid, before_scene, results, before_switch=True)
        before_box = next(item["bounds"] for item in before.items if item["kind"] == "source")
        after_box = next(item["bounds"] for item in geometry["06"] if item["kind"] == "source")
        assert before_box == after_box
        before.im.save(HERE / "06-切换前.png", optimize=True)
        (HERE / "画面边界核验.json").write_text(json.dumps(geometry, ensure_ascii=False, indent=2) + "\n")
