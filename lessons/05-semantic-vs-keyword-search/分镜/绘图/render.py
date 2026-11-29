import argparse
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

sys.dont_write_bytecode = True

import opening
import results
from style import GEORGIA, GRID, INK, MUTED, PAPER, RED, TEAL, box, font, line, serif, serif_font, txt

BOARD = Path(__file__).resolve().parents[1]

FRAMES = [
    ("本课问题", "语义检索与关键词检索",
     "今天是《知识库实战学习》第五课\n《语义检索与关键词检索》。"),
    ("笔记知识库", "没网，还是离线？",
     "一个说“没网”，一个说“离线”。\n这个人能搜到那段说明吗？"),
    ("实验资料", "三段笔记原文",
     "B 是新版说明：“离线时只能看到笔记标题，\n打开正文需要联网。”"),
    ("关键词检索", "同词怎样计分？",
     "两边每对上一个词，\n这段原文就得一分。"),
    ("关键词检索", "有「网」字，为什么没命中？",
     "分词时，“联网”是一个词，\n和单独的“网”对不上。"),
    ("语义检索", "用向量找相近的原文",
     "再用第三课的余弦相似度\n比较方向。"),
    ("预测题", "你猜谁排第一？",
     "还是“没网怎么办？”，\n你猜这次排第一的是哪段？"),
    ("第一次搜索", "只看前两条，会漏掉什么？",
     "不过，第二名是讲标签的 C，\n另一段离线说明 B 排到了第五。"),
    ("换个问法", "直接搜「离线」",
     "关键词这次找到了 A 和 B，\n两段都有这个词。"),
    ("预测题", "两种搜索会选同一条吗？",
     "你猜，两种搜索会先给你同一条吗？"),
    ("编号搜索", "报错码相近，处理不同",
     "向量这次把 D 排在第一，\nE 排在第二。"),
    ("自己动手", "用自己的问题测一遍",
     "先标好每道题应该找到哪段原文，\n再看看页面前几条里能不能找到它。"),
    ("课后题", "多一个词，会搜出什么？",
     "你猜，关键词会不会把只讲标签的\n那一段也找出来？"),
    ("下一课", "搜到的原文能全发进去吗？",
     "我们来讲 Token 和上下文窗口。"),
]

GROUPS = [
    (1, 4, "问题、原文与词项匹配"),
    (5, 8, "没有命中的词，向量怎么找"),
    (9, 11, "原词和报错码怎么查"),
    (12, 14, "动手实验与下一课"),
]


def frame_background():
    im = Image.new("RGB", (1080, 1920), "#141A19")
    horizon = (540, 840)
    for x in range(-2200, 3000, 180):
        line(im, [horizon, (x, 1920)], "#27312D", 2)
    for y in (1550, 1600, 1654, 1718, 1797, 1886):
        line(im, [(0, y), (1080, y)], "#27312D", 2)
    box(im, (62, 56, 1028, 1602), "#0C100F", radius=12)
    box(im, (53, 48, 1025, 1594), PAPER, "#CFD2BF", radius=12)
    return im


def header(im, section, title):
    logo = ImageFont.truetype(GEORGIA, 50)
    ImageDraw.Draw(im).text((89, 86), "Knowly", font=logo, fill=INK, anchor="lt")
    line(im, [(305, 113), (574, 113)], GRID, 2)
    txt(im, (985, 112), "知识库实战学习  /  第 05 课", 30, MUTED, True, "rm")
    txt(im, (92, 175), section, 35, RED if section == "关键词检索" else TEAL, True)
    size = 73
    while serif_font(size).getlength(title) > 886:
        size -= 1
    serif(im, (88, 237), title, size)
    line(im, [(92, 349), (221, 349)], RED, 5)


def footer(im, number, caption):
    lines = caption.splitlines()
    size = 42
    while max(font(size).getlength(text) for text in lines) > 864:
        size -= 1
    box(im, (66, 1660, 1014, 1818), "#151D1A", "#3A4B40", radius=19)
    for i, text in enumerate(lines):
        y = 1739 + (i - (len(lines) - 1) / 2) * 56
        txt(im, (540, y), text, size, PAPER, anchor="mm")
    txt(im, (988, 1854), f"{number:02d} / {len(FRAMES):02d}", 27, "#C7CFC2", anchor="rt")


def validate_captions():
    script = (BOARD.parent / "口播稿.txt").read_text(encoding="utf-8").strip()
    paragraphs = script.split("\n\n")
    if len(paragraphs) != len(FRAMES):
        raise ValueError(f"口播有 {len(paragraphs)} 段，分镜有 {len(FRAMES)} 镜。")
    for number, (frame, paragraph) in enumerate(zip(FRAMES, paragraphs), 1):
        if "".join(frame[2].splitlines()) not in paragraph:
            raise ValueError(f"第 {number:02d} 镜的示例字幕与对应口播不符。")


def render_frame(out, number):
    section, title, caption = FRAMES[number - 1]
    im = frame_background()
    header(im, section, title)
    if number <= 7:
        opening.draw_frame(im, number)
    else:
        results.draw_frame(im, number)
    footer(im, number, caption)
    im.save(out / f"{number:02d}.jpg", quality=94, subsampling=0, optimize=True)


def render_overview(out, start, end, title):
    width, gap, margin = 333, 24, 41
    height = round(width * 16 / 9)
    count = end - start + 1
    overview_width = margin * 2 + count * width + (count - 1) * gap
    im = Image.new("RGB", (overview_width, height + 221), "#ECE6D8")
    serif(im, (margin, 35), title, 47)
    txt(im, (im.width - margin, 61), f"第 05 课  ·  镜 {start:02d}–{end:02d}",
        27, MUTED, anchor="rm")
    line(im, [(margin, 111), (im.width - margin, 111)], MUTED, 2)
    for index, number in enumerate(range(start, end + 1)):
        x, y = margin + index * (width + gap), 144
        ImageDraw.Draw(im).rectangle((x + 3, y + 4, x + width + 3, y + height + 4),
                                     fill="#D3C9B6")
        with Image.open(out / f"{number:02d}.jpg") as source:
            frame = source.resize((width, height), Image.Resampling.LANCZOS)
        im.paste(frame, (x, y))
        txt(im, (x, y + height + 20), f"{number:02d}", 27, RED, True)
        label = FRAMES[number - 1][1]
        label_size = 25
        while font(label_size, True).getlength(label) > width - 47:
            label_size -= 1
        txt(im, (x + 43, y + height + 21), label, label_size, INK, True)
    im.save(out / f"总览-{start:02d}-{end:02d}.jpg", quality=94, subsampling=0, optimize=True)


def main():
    parser = argparse.ArgumentParser(description="导出第 05 课分镜图与四张总览。")
    parser.add_argument("out", nargs="?", type=Path, default=BOARD)
    args = parser.parse_args()
    validate_captions()
    args.out.mkdir(parents=True, exist_ok=True)
    for number in range(1, len(FRAMES) + 1):
        render_frame(args.out, number)
    for group in GROUPS:
        render_overview(args.out, *group)


if __name__ == "__main__":
    main()
