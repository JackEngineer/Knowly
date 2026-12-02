from math import ceil
from xml.sax.saxutils import escape

from PIL import Image, ImageDraw
from reportlab import rl_config
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import Paragraph

from 绘制分镜 import HERE, INK, LINE, MUTED, PAPER, RUST, font, read_scenes, serif_font


def write_overview(scenes):
    columns, margin, gap, header = 4, 38, 22, 132
    row_height = 609
    thumb = (315, 560)
    width = 2 * margin + columns * thumb[0] + (columns - 1) * gap
    height = header + ceil(len(scenes) / columns) * row_height + 20
    sheet = Image.new("RGB", (width, height), PAPER)
    draw = ImageDraw.Draw(sheet)
    draw.text((margin, 29), "OCR 文本识别", fill=INK, font=serif_font(52), anchor="lt")
    draw.text((width - margin, 42), f"第 11 课  /  {len(scenes)} 镜", fill=RUST,
              font=font(26, True), anchor="rt")
    draw.line((margin, 104, width - margin, 104), fill=LINE, width=2)
    for index, scene in enumerate(scenes):
        row, col = divmod(index, columns)
        x = margin + col * (thumb[0] + gap)
        y = header + row * row_height
        with Image.open(HERE / f"{scene['number']}.png") as frame:
            assert frame.size == (1080, 1920)
            sheet.paste(frame.resize(thumb, Image.Resampling.LANCZOS), (x, y))
        label = scene["number"] + "  " + scene["title"]
        size = 21
        while font(size, True).getlength(label) > thumb[0]:
            size -= 1
        draw.text((x, y + thumb[1] + 13), label, fill=INK, font=font(size, True), anchor="lt")
    sheet.save(HERE / "总览.png", optimize=True)


def write_pdf(scenes):
    rl_config.useA85 = False
    for role, path in [
        ("Body", "/System/Library/Fonts/STHeiti Light.ttc"),
        ("Bold", "/System/Library/Fonts/STHeiti Medium.ttc"),
        ("Title", "/System/Library/Fonts/Supplemental/Songti.ttc"),
    ]:
        pdfmetrics.registerFont(TTFont(role, path, subfontIndex=1))

    page_width, page_height = landscape(A4)
    frame_height = page_height - 64
    frame_width = frame_height * 9 / 16
    left = frame_width + 65
    right = page_width - 34
    canvas = Canvas(str(HERE / "分镜审阅.pdf"), pagesize=(page_width, page_height), invariant=True)
    canvas.setTitle("第十一课《OCR 文本识别》分镜审阅")
    canvas.setAuthor("Knowly")

    def text(value, top, face, size, color):
        canvas.setFont(face, size)
        canvas.setFillColor(HexColor(color))
        canvas.drawString(left, page_height - top, value)

    def wrap(value, top, face, size, step, color):
        # 以小幅字号变化避开行首中文标点，不改原文、不压缩行距。
        for adjustment in range(11):
            style = ParagraphStyle("CJK", fontName=face, fontSize=size - adjustment / 10,
                                   leading=step, textColor=HexColor(color), wordWrap="CJK")
            p = Paragraph(escape(value), style)
            _, height = p.wrap(right - left, page_height)
            lines = ["".join(line[1]).lstrip() for line in p.blPara.lines]
            if all(not line or line[0] not in "，。？！；：、）》】”’" for line in lines):
                break
        else:
            raise AssertionError(f"未能避开行首标点：{value}")
        p.drawOn(canvas, left, page_height - top - height)
        return top + height

    for scene in scenes:
        number = scene["number"]
        canvas.bookmarkPage(number)
        canvas.addOutlineEntry(f"{number}  {scene['title']}", number)
        canvas.setFillColor(HexColor(PAPER))
        canvas.rect(0, 0, page_width, page_height, fill=1, stroke=0)
        canvas.drawImage(str(HERE / f"{number}.png"), 32, 32, frame_width, frame_height)
        text(f"第 11 课  /  OCR 文本识别  /  第 {number} 镜", 42, "Bold", 11, RUST)
        canvas.setStrokeColor(HexColor(LINE))
        canvas.line(left, page_height - 55, right, page_height - 55)
        top = wrap(scene["title"], 70, "Title", 26, 34, INK) + 22
        for key, size, leading, color in [
            ("口播", 15, 21, INK), ("视线落点", 13, 18, MUTED), ("画面节拍", 11.5, 16, INK),
        ]:
            text(key, top, "Bold", 11, RUST)
            top += 9
            for paragraph in scene[key].splitlines():
                top = wrap(paragraph, top, "Body", size, leading, color) + 4
            top += 13
        assert top <= page_height - 21, f"第 {number} 页超出页底"
        print(f"第 {number} 页正文底部 {top:.1f} / {page_height - 21:.1f} pt")
        canvas.showPage()
    canvas.save()


if __name__ == "__main__":
    scenes = read_scenes()
    write_overview(scenes)
    write_pdf(scenes)
