import argparse
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

import concepts
import migration
import ranking
from style import GEORGIA, GRID, INK, MUTED, PAPER, RED, TEAL, box, font, line, serif, txt

BOARD = Path(__file__).resolve().parents[1]

FRAMES = [
    ("本课问题", "Embedding 模型", "只换一个 Embedding 模型，\n排第一的原文会变吗？"),
    ("上一课回顾", "文字怎样变成箭头？", "Embedding 模型先把文字算成一组坐标。"),
    ("实验资料", "三段笔记资料", "我还是用上节课的三段资料。"),
    ("实验方法", "同一批文字，两套模型", "我们拿各自算出来的向量，\n用同一个余弦公式打分，再从高到低排。"),
    ("第一轮", "先看第一名", "两个模型都把 A 排在第一。"),
    ("第一轮", "只看前两条", "假如页面只显示前两条，\n两个模型找出来的资料就已经不一样了。"),
    ("第二轮", "猜猜谁排第一", "你猜，两个模型还会都把 A 排在第一吗？\n先在心里选一下。"),
    ("第二轮", "第二轮排名", "Mac 模型的第一名还是 A，新版的 B 排第二。\nBGE 这次把 B 排到了第一。"),
    ("核对来源", "打开原文，核对版本", "真要回答用户，还得核对找到的说明适用于哪个版本。"),
    ("排序原理", "谁和问题的夹角更小？", "夹角越小，余弦分数越高，\n所以这次排第一的资料也就变了。"),
    ("相似度", "同一段 B，两张榜单", "看分数的时候，先看它在各自那张榜单里排第几。"),
    ("更换模型", "新问题能直接搜旧库吗？", "就算数字个数一样，也得先确认\n两边是不是用的同一套坐标。"),
    ("更换模型", "用新模型重算资料", "以后就用这批新向量来搜资料。\n用户的新问题，也交给同一个模型。"),
    ("选择模型", "用自己的问题选模型", "要是页面只展示前两条，就数一数，\n每套模型有多少道题能在前两条里找到你标的原文。"),
    ("课后题", "只点开第一条，怎么算？", "如果用户只会点开第一条，\n你该按前几条来比较模型？"),
    ("下一课", "没网，还是离线？", "我们来对比语义检索和关键词检索。"),
]

GROUPS = [
    (1, 4, "同一批文字，两套模型"),
    (5, 8, "两轮检索，名次怎么变"),
    (9, 12, "从原文和分数看结果"),
    (13, 16, "重算资料与选择模型"),
]


def frame_background():
    im = Image.new("RGB", (1080, 1920), "#141A19")
    horizon = (540, 840)
    for x in range(-2200, 3000, 180):
        line(im, [horizon, (x, 1920)], "#27312D", 2)
    for y in [1550, 1600, 1654, 1718, 1797, 1886]:
        line(im, [(0, y), (1080, y)], "#27312D", 2)
    box(im, (62, 56, 1028, 1602), "#0C100F", radius=12)
    box(im, (53, 48, 1025, 1594), PAPER, "#CFD2BF", radius=12)
    return im


def header(im, section, title):
    logo = ImageFont.truetype(GEORGIA, 50)
    ImageDraw.Draw(im).text((89, 86), "Knowly", font=logo, fill=INK, anchor="lt")
    line(im, [(305, 113), (574, 113)], GRID, 2)
    txt(im, (985, 112), "知识库实战学习  /  第 04 课", 30, MUTED, True, "rm")
    txt(im, (92, 175), section, 35, TEAL, True)
    serif(im, (88, 237), title, 73)
    line(im, [(92, 349), (221, 349)], RED, 5)


def footer(im, number, caption):
    lines = caption.splitlines()
    size = 42
    while max(font(size).getlength(text) for text in lines) > 868:
        size -= 1
    box(im, (66, 1660, 1014, 1818), "#151D1A", "#3A4B40", radius=19)
    for i, text in enumerate(lines):
        txt(im, (540, 1739 + (i - (len(lines) - 1) / 2) * 56),
            text, size, PAPER, anchor="mm")
    txt(im, (988, 1854), f"{number:02d} / {len(FRAMES):02d}", 27, "#C7CFC2",
        anchor="rt")


def render_frame(out, number, speech):
    section, title, caption = FRAMES[number - 1]
    assert caption.replace("\n", "") in speech, f"镜 {number:02d} 字幕与口播不符"
    im = frame_background()
    header(im, section, title)
    if number in (1, 2, 3, 4, 10):
        concepts.draw_frame(im, number)
    elif number in (5, 6, 7, 8, 9, 11):
        ranking.draw_frame(im, number)
    else:
        migration.draw_frame(im, number)
    footer(im, number, caption)
    im.save(out / f"{number:02d}.jpg", quality=94, subsampling=0, optimize=True)


def render_overview(out, start, end, title):
    width, gap, margin = 333, 24, 41
    height = round(width * 16 / 9)
    overview_width = 2 * margin + (end - start + 1) * width + (end - start) * gap
    im = Image.new("RGB", (overview_width, height + 221), "#ECE6D8")
    serif(im, (margin, 35), title, 47)
    txt(im, (im.width - margin, 61), f"第 04 课  ·  镜 {start:02d}–{end:02d}",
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
        name = FRAMES[number - 1][1]
        name_size = 25
        while font(name_size, True).getlength(name) > width - 47:
            name_size -= 1
        txt(im, (x + 43, y + height + 21), name, name_size, INK, True)
    im.save(out / f"总览-{start:02d}-{end:02d}.jpg", quality=94, subsampling=0,
            optimize=True)


def main():
    parser = argparse.ArgumentParser(description="导出第 04 课分镜图与四张总览。")
    parser.add_argument("out", nargs="?", type=Path, default=BOARD)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    speech = (BOARD.parent / "口播稿.txt").read_text(encoding="utf-8")
    for number in range(1, len(FRAMES) + 1):
        render_frame(args.out, number, speech)
    for group in GROUPS:
        render_overview(args.out, *group)


if __name__ == "__main__":
    main()
