"""从实际渲染的三态静帧导出第 13 课的分镜审阅材料。"""

import argparse
import hashlib
import io
import json
import re
import shutil
import tempfile
from math import ceil
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
from reportlab import rl_config
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas


PAPER, INK, TEAL, RUST, RULE = "#F8F4E9", "#203C34", "#17685C", "#A54024", "#BFCABB"
FONTS = {
    "Body": "/System/Library/Fonts/STHeiti Light.ttc",
    "Bold": "/System/Library/Fonts/STHeiti Medium.ttc",
    "Title": "/System/Library/Fonts/Supplemental/Songti.ttc",
}


def frame_path(source, shot, step):
    return source / f"{shot['id']:02d}-{step + 1}.png"


def write_table(output, shots):
    lines = [
        "# 第 13 课《Chunking 原理》分镜表", "",
        "[逐页看三幅画面](分镜审阅.pdf) · [看全课总览](总览.png) · [已确认口播](../口播稿.txt)", "",
    ]
    for shot in shots:
        number = f"{shot['id']:02d}"
        lines.extend([
            f"## 第 {number} 镜　{shot['heading']}", "",
            f"**口播**　{shot['narration']}", "",
            f"**视线落点**　{shot['focus']}", "",
        ])
        for n, state in enumerate(shot["states"], 1):
            lines.append(f"{n}. 听到「{state['at']}」时，{state['action']}")
        lines.append("")
        if shot.get("hold"):
            lines.extend([f"**读屏与停顿**　{shot['hold']}", ""])
        lines.extend([f"[查看本镜第 {shot['boardStep'] + 1} 幅代表帧]({number}.png)", ""])
    (output / "分镜表.md").write_text("\n".join(lines), encoding="utf-8")


def write_overview(output, shots):
    columns, margin, gap, header = 4, 46, 20, 145
    thumb_w, thumb_h, row_h = 324, 576, 640
    width = 2 * margin + columns * thumb_w + (columns - 1) * gap
    height = header + ceil(len(shots) / columns) * row_h + 16
    sheet = Image.new("RGB", (width, height), PAPER)
    draw = ImageDraw.Draw(sheet)

    def font(face, size):
        return ImageFont.truetype(FONTS[face], size, index=1)

    draw.text((margin, 31), "Chunking 原理", font=font("Title", 54), fill=INK, anchor="lt")
    draw.text((width - margin, 51), f"知识库实战学习　/　第 13 课　/　{len(shots)} 镜",
              font=font("Bold", 26), fill=TEAL, anchor="rt")
    draw.line((margin, 111, width - margin, 111), fill=RULE, width=2)

    for i, shot in enumerate(shots):
        row, col = divmod(i, columns)
        x, y = margin + col * (thumb_w + gap), header + row * row_h
        with Image.open(output / f"{shot['id']:02d}.png") as frame:
            sheet.paste(frame.convert("RGB").resize((thumb_w, thumb_h), Image.Resampling.LANCZOS), (x, y))
        label = f"{shot['id']:02d}　{shot['heading']}"
        size = 24
        while font("Bold", size).getlength(label) > thumb_w:
            size -= 1
        draw.text((x, y + thumb_h + 12), label, fill=INK, font=font("Bold", size), anchor="lt")
    sheet.save(output / "总览.png", optimize=True)


def write_pdf(source, output, shots):
    rl_config.useA85 = False
    for face, path in FONTS.items():
        pdfmetrics.registerFont(TTFont(face, path, subfontIndex=1))
    width, height = 1150, 735
    margin, col_width, gap = 32, 217, 12
    frame_top = 103
    frame_height = col_width * 16 / 9
    side_x = margin + 3 * (col_width + gap) + 13
    side_width = width - margin - side_x
    doc = Canvas(str(output / "分镜审阅.pdf"), pagesize=(width, height), invariant=1,
                 pageCompression=1)
    doc.setTitle("第 13 课《Chunking 原理》分镜审阅")
    doc.setAuthor("Knowly")

    def label(x, top, value, face="Bold", size=12, color=TEAL):
        doc.setFillColor(HexColor(color))
        doc.setFont(face, size)
        doc.drawString(x, height - top - size, value)

    def paragraph(x, top, available_width, value, face="Body", size=15, color=INK):
        for block in value.splitlines():
            line = ""
            for unit in re.findall(r"[“‘《「（【]*(?:[A-Za-z0-9.:]+|.)[，。？！；：、）》】”’」]*", block):
                if line and pdfmetrics.stringWidth(line + unit, face, size) > available_width:
                    label(x, top, line, face, size, color)
                    top += size * 1.55
                    line = ""
                line += unit
            label(x, top, line, face, size, color)
            top += size * 1.55
        if top > height - 22:
            raise ValueError(f"审阅页文字超出底边：{value}")
        return top

    for shot in shots:
        number = f"{shot['id']:02d}"
        doc.bookmarkPage(number)
        doc.addOutlineEntry(f"{number}  {shot['heading']}", number)
        doc.setFillColor(HexColor(PAPER))
        doc.rect(0, 0, width, height, fill=1, stroke=0)
        label(margin, 14, "知识库实战学习　/　第 13 课　/　Chunking 原理", size=11)
        label(margin, 40, shot["heading"], face="Title", size=29, color=INK)
        doc.setFont("Bold", 13)
        doc.setFillColor(HexColor(RUST))
        doc.drawRightString(width - margin, height - 54, f"第 {number} 镜　/　{len(shots):02d}")
        doc.setStrokeColor(HexColor(RULE))
        doc.line(margin, height - 82, width - margin, height - 82)

        for step, state in enumerate(shot["states"]):
            x = margin + step * (col_width + gap)
            jpeg = io.BytesIO()
            with Image.open(frame_path(source, shot, step)) as frame:
                frame.convert("RGB").save(jpeg, format="JPEG", quality=89, subsampling=0, optimize=True)
            jpeg.seek(0)
            doc.drawImage(ImageReader(jpeg), x, height - frame_top - frame_height, col_width, frame_height)
            top = frame_top + frame_height + 13
            top = paragraph(x, top, col_width, f"{step + 1}　{state['caption']}", "Bold", 12.5, RUST)
            top = paragraph(x, top + 4, col_width, f"「{state['at']}」", "Bold", 12.5)
            paragraph(x, top + 5, col_width, state["action"], size=12.5)

        top = frame_top
        for name, value in [("本镜口播", shot["narration"]), ("视线落点", shot["focus"]),
                            ("读屏与停顿", shot.get("hold"))]:
            if value:
                label(side_x, top, name)
                top = paragraph(side_x, top + 23, side_width, value, size=15.2) + 24
        doc.showPage()
    doc.save()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="review.json 和每镜三张已渲染静帧的目录")
    parser.add_argument("output", type=Path, help="分镜审阅输出目录")
    args = parser.parse_args()
    shots = json.loads((args.source / "review.json").read_text(encoding="utf-8"))
    if [s["id"] for s in shots] != list(range(1, 13)):
        raise ValueError("第 13 课需要从 01 到 12 的连续镜号")
    seen_shots = {}
    for shot in shots:
        teaching_area = []
        if len(shot["states"]) != 3 or shot["boardStep"] not in range(3):
            raise ValueError(f"第 {shot['id']} 镜的三步画面或代表帧配置有误")
        for step in range(3):
            path = frame_path(args.source, shot, step)
            with Image.open(path) as frame:
                if frame.format != "PNG" or frame.size != (1080, 1920):
                    raise ValueError(f"{path} 应为 1080×1920 PNG")
                pixels = frame.crop((92, 405, 988, 1515)).convert("RGB")
                teaching_area.append(hashlib.sha256(pixels.tobytes()).digest())
        fingerprint = tuple(teaching_area)
        if fingerprint in seen_shots:
            raise ValueError(f"第 {shot['id']:02d} 镜与第 {seen_shots[fingerprint]:02d} 镜的三幅教学画面完全相同")
        seen_shots[fingerprint] = shot["id"]

    args.output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=args.output) as temp:
        staging = Path(temp)
        for shot in shots:
            shutil.copyfile(frame_path(args.source, shot, shot["boardStep"]), staging / f"{shot['id']:02d}.png")
        write_table(staging, shots)
        write_overview(staging, shots)
        write_pdf(args.source, staging, shots)
        for file in staging.iterdir():
            file.replace(args.output / file.name)


if __name__ == "__main__":
    main()
