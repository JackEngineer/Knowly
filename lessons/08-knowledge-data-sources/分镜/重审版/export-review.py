#!/usr/bin/env python3
"""用 Pillow 和 ReportLab 从镜头数据与逐镜 PNG 导出分镜表、审阅 PDF、总览。"""

import json
from math import ceil
from pathlib import Path
from xml.sax.saxutils import escape

from PIL import Image, ImageDraw, ImageFont
from reportlab import rl_config
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import Paragraph
from 审片取帧 import review_frame


BOARD = Path(__file__).resolve().parent
FONT_ROOT = Path('/System/Library/Fonts')
FONTS = {
    'Body': (FONT_ROOT / 'STHeiti Light.ttc', 1),
    'Bold': (FONT_ROOT / 'STHeiti Medium.ttc', 1),
    'Title': (FONT_ROOT / 'Supplemental/Songti.ttc', 1),
}
PAPER, INK, SECONDARY, ACCENT, RULE = '#F7F4EC', '#222C2B', '#475654', '#965130', '#CCC6B8'
PAGE_W, PAGE_H = landscape(A4)


def write_markdown(scenes):
    paragraphs = [
        '# 第八课《知识数据来源》分镜表',
        '[逐页审阅 PDF](<分镜审阅.pdf>) · [全课总览](<总览.png>) · [完整口播](<../../口播稿-重审版.txt>) · '
        '[开场带声样片](<../../../../dist/样片/第08课/Knowly-第08课-开场01至03镜-拆开图片PDF-v3.mp4>)',
        '第 01–03 镜的定格取自开场样片。第 02 镜在提问前交代第二份 PDF 怎样制成，第 03 镜展示从文件取出的图片和移除该图后剩下的页面。[查看实验记录](<../../实验/图片核验/证据.json>)',
        '第 08 镜里，用户来问离线功能。客服把《新版说明》里的答案整理成表，接着试给你看，只存一个“不能”会丢掉什么。第 09 镜补全版本和功能，再回原表核对。两张分镜都取自整片。[观看完整审片](<../../../../dist/Knowly-第08课-知识数据来源-完整审片-v2.mp4>)',
    ]
    for scene in scenes:
        number = scene['id']
        paragraphs.extend([
            f"## [第 {number} 镜　{scene['title']}](<{number}.png>)",
            '**口播**\n\n' + scene['narration'],
            '**视线落点**\n\n' + scene['focus'],
            '**画面节拍**\n\n' + '\n'.join(f'{i}. {beat}' for i, beat in enumerate(scene['beats'], 1)),
            '**关键帧字幕' + sample_time(scene) + '**\n\n' + scene['caption'].replace('\n', '<br>'),
        ])
    paragraphs.extend([
        '## 重导分镜',
        '请先备好上方链接的开场样片、完整审片及其对应的[字幕时标](<../../../../video/episodes/08-knowledge-data-sources/full/timing.json>)。第 08、09 镜取关键帧字幕区间的中间一帧。重导使用 macOS 系统中文字体、FFmpeg 和装有 Pillow、NumPy、ReportLab 的 Python。在本目录依次运行以下命令。',
        '```sh\npython3 -B 绘制分镜.py\npython3 -B export-review.py\n```',
        '运行 `python3 -B 绘制分镜.py --verify` 可只读比对交付的逐镜 PNG 与重绘结果。',
    ])
    (BOARD / '分镜表.md').write_text('\n\n'.join(paragraphs) + '\n', encoding='utf-8')


def sample_time(scene):
    if 'sample_frame' in scene:
        return f"　·　样片 {scene['sample_frame'] / 30:.2f} 秒"
    if scene.get('use_review_cue'):
        frame = review_frame(scene['id'], scene['caption'])
        return f"　·　完整审片 {frame / 30:.2f} 秒"
    return ''


def write_pdf(scenes):
    rl_config.useA85 = False
    for name, (path, face) in FONTS.items():
        pdfmetrics.registerFont(TTFont(name, str(path), subfontIndex=face))
    pdf = Canvas(str(BOARD / '分镜审阅.pdf'), pagesize=(PAGE_W, PAGE_H), invariant=True)
    pdf.setTitle('第八课《知识数据来源》分镜审阅')
    pdf.setAuthor('Knowly')
    frame_height = PAGE_H - 64
    frame_width = frame_height * 9 / 16
    left = 32 + frame_width + 34
    width = PAGE_W - left - 34

    def line(text, top, font, size, color, x=left):
        pdf.setFont(font, size)
        pdf.setFillColor(HexColor(color))
        pdf.drawString(x, PAGE_H - top, text)

    def paragraph(text, top, face, size, leading, color, indent=0):
        style = ParagraphStyle('text', fontName=face, fontSize=size, leading=leading,
                               textColor=HexColor(color), wordWrap='CJK', splitLongWords=True)
        block = Paragraph(escape(text).replace('\n', '<br/>'), style)
        _, height = block.wrap(width - indent, PAGE_H)
        block.drawOn(pdf, left + indent, PAGE_H - top - height)
        return top + height

    for scene in scenes:
        number = scene['id']
        pdf.bookmarkPage(number)
        pdf.addOutlineEntry(f"{number}　{scene['title']}", number)
        pdf.setFillColor(HexColor(PAPER))
        pdf.rect(0, 0, PAGE_W, PAGE_H, fill=1, stroke=0)
        pdf.drawImage(str(BOARD / f'{number}.png'), 32, 32, frame_width, frame_height)
        line('第八课　知识数据来源' + sample_time(scene), 43, 'Bold', 11, ACCENT)
        page_number = f'{number} / {len(scenes):02d}'
        line(page_number, 43, 'Body', 11, SECONDARY,
             PAGE_W - 34 - pdfmetrics.stringWidth(page_number, 'Body', 11))
        pdf.setStrokeColor(HexColor(RULE))
        pdf.line(left, PAGE_H - 57, PAGE_W - 34, PAGE_H - 57)
        top = paragraph(scene['title'], 73, 'Title', 27, 34, INK) + 32
        line('口播', top, 'Bold', 11, ACCENT)
        top = paragraph(scene['narration'], top + 9, 'Body', 16.5, 24, INK) + 31
        line('视线落点', top, 'Bold', 11, ACCENT)
        top = paragraph(scene['focus'], top + 9, 'Body', 13.5, 20, INK) + 29
        line('画面节拍', top, 'Bold', 11, ACCENT)
        top += 11
        for index, beat in enumerate(scene['beats'], 1):
            line(f'{index:02d}', top + 13, 'Body', 10, SECONDARY)
            top = paragraph(beat, top, 'Body', 12.5, 18.5, INK, indent=23) + 7
        if top > PAGE_H - 25:
            raise ValueError(f'第 {number} 页的画面节拍超出页底，请调整版式。')
        pdf.showPage()
    pdf.save()


def write_overview(scenes):
    cols = 4
    thumb_w, thumb_h = 342, 608
    margin, gutter, header, row_h = 45, 25, 150, 690
    rows = ceil(len(scenes) / cols)
    sheet_w = 2 * margin + cols * thumb_w + (cols - 1) * gutter
    sheet = Image.new('RGB', (sheet_w, header + rows * row_h + 12), PAPER)
    draw = ImageDraw.Draw(sheet)

    def font(name, size):
        path, index = FONTS[name]
        return ImageFont.truetype(str(path), size, index=index)

    draw.text((margin, 31), '知识数据来源', font=font('Title', 57), fill=INK, anchor='lt')
    draw.text((sheet_w - margin, 60), f'第八课　分镜总览　/　{len(scenes)} 镜',
              font=font('Bold', 23), fill=ACCENT, anchor='rm')
    draw.line((margin, 116, sheet_w - margin, 116), fill=RULE, width=2)
    for i, scene in enumerate(scenes):
        number = scene['id']
        x = margin + (i % cols) * (thumb_w + gutter)
        y = header + (i // cols) * row_h
        with Image.open(BOARD / f'{number}.png') as frame:
            if frame.width * 16 != frame.height * 9:
                raise ValueError(f'镜头 {number} 画幅不是 9:16。')
            sheet.paste(frame.convert('RGB').resize((thumb_w, thumb_h), Image.Resampling.LANCZOS), (x, y))
        label_y = y + thumb_h + 12
        draw.text((x, label_y), number, font=font('Bold', 21), fill=ACCENT, anchor='lt')
        title_font = font('Bold', 21)
        first = ''
        next_line = label_y
        for char in scene['title']:
            if draw.textlength(first + char, font=title_font) > thumb_w - 40:
                draw.text((x + 40, next_line), first, font=title_font, fill=INK, anchor='lt')
                next_line += 24
                first = ''
            first += char
        draw.text((x + 40, next_line), first, font=title_font, fill=INK, anchor='lt')
    sheet.save(BOARD / '总览.png', optimize=True)


if __name__ == '__main__':
    scenes = json.loads((BOARD / '镜头数据.json').read_text(encoding='utf-8'))
    write_markdown(scenes)
    write_pdf(scenes)
    write_overview(scenes)
