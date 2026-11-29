"""从已审口播对应的关键帧导出第六课分镜与三张总览。"""
import argparse
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

BOARD = Path(__file__).resolve().parents[1]
LESSONS = BOARD.parents[1]
sys.dont_write_bytecode = True
# 与第五课共用纸张、字族和绘图函数。
sys.path.append(str(LESSONS / "05-semantic-vs-keyword-search" / "分镜" / "绘图"))

from style import GEORGIA, GRID, INK, MUTED, PAPER, RED, TEAL
from style import box, font, line, serif, serif_font, txt

import budget
import evidence
import tokens


# 节名、标题、已确认稿的段号区间、该帧截取的字幕。换行仅用于排版。
FRAMES = [
    ("本课问题", "Token 与上下文窗口", 1, 1, "今天是《知识库实战学习》第六课\n《Token 与上下文窗口》。"),
    ("聊天记录", "这句话要一起带上吗？", 2, 2, "假如应用省掉了前面这句话，\n模型还能判断该看哪份说明吗？"),
    ("检索结果", "找回了三段资料", 3, 3, "那三段全带上，够不够地方写回答？"),
    ("分词", "文字怎么变成编号？", 4, 4, "模型接收到的就是这样一串编号。"),
    ("分词实测", "三个字，两种切法", 5, 5, "这套分词规则把这三个字节\n分进了两个 Token。"),
    ("分词实测", "添一个句号，再数一次", 6, 6, "就在“库”后面添一个句号，\n再数，变成了三个。"),
    ("上下文窗口", "输入和生成共用窗口", 7, 7, "这个容量要由输入和生成的内容共用。"),
    ("教学窗口", "先给回答留位置", 8, 8, "一百减二十五，这次发给模型的全部文字，\n合起来最多用七十五个。"),
    ("输入预算", "加资料前还剩多少？", 9, 10, "七十五减三十七，接下来加资料，\n整份输入最多还能增加三十八个 Token。"),
    ("输入预算", "三段原文都放进去", 11, 11, "一百减八十二，只剩十八个，\n比原先想留的二十五个少了七个。"),
    ("省略上一轮", "少发一句，省下多少？", 12, 12, "输入从八十二个降到七十一个，\n已经落在七十五个的输入预算里了。"),
    ("版本条件", "用户用的是哪一版？", 13, 13, "根据这些材料，可以分版本说明，\n也可以先问你用的是哪一版。"),
    ("候选原文", "把版本条件放回来", 14, 17, "标签说明写的是：\n“给笔记添加标签，可以按主题整理。”"),
    ("选原文", "你会留下哪一段？", 18, 18, "再找一找，原文里哪几个字\n能直接回答他的问题？"),
    ("核对依据", "打开正文，需要什么条件？", 19, 19, "整份输入是五十四个 Token。"),
    ("自己的知识库", "哪个条件会改变答案？", 20, 20, "把这个条件带进来，再选支持答案的原文。"),
    ("课末题", "两份输入，怎么选？", 21, 21, "你的依据是哪句话？"),
    ("下一课", "找到资料以后呢？", 22, 22, "看看 RAG 是怎么工作的。"),
]

GROUPS = [(1, 6, "问题与分词"), (7, 12, "上下文窗口与预算"), (13, 18, "选原文与验收题")]


def canvas(section, title, number, caption):
    im = Image.new("RGB", (1080, 1920), "#182521")
    for x in range(-2000, 3100, 185):
        line(im, [(540, 955), (x, 1920)], "#29372E", 2)
    for y in (1620, 1675, 1748, 1847):
        line(im, [(0, y), (1080, y)], "#29372E", 2)
    box(im, (50, 56, 1030, 1600), "#101815", radius=12)
    box(im, (46, 45, 1023, 1588), PAPER, "#DFDCCA", radius=12)
    ImageDraw.Draw(im).text((87, 81), "Knowly", font=ImageFont.truetype(GEORGIA, 54),
                            fill=INK, anchor="lt")
    line(im, [(315, 109), (567, 109)], GRID, 2)
    txt(im, (984, 110), "知识库实战学习  /  第 06 课", 30, MUTED, True, "rm")
    txt(im, (91, 178), section, 34, TEAL, True)
    size = 73
    while serif_font(size).getlength(title) > 893:
        size -= 1
    serif(im, (88, 240), title, size)
    line(im, [(92, 350), (223, 350)], RED, 5)

    caption_lines = caption.splitlines()
    size = 45
    while max(font(size).getlength(s) for s in caption_lines) > 920:
        size -= 1
    for j, s in enumerate(caption_lines):
        txt(im, (540, 1722 + (j - (len(caption_lines)-1)/2)*64), s, size,
            "#FFF9EB", anchor="mm")
    line(im, [(92, 1839), (977, 1839)], "#486154", 2)
    txt(im, (978, 1866), f"{number:02d} / {len(FRAMES):02d}", 27, "#D8DECE", anchor="rt")
    return im


def generate_frame(out, number, frame):
    section, title, _, _, caption = frame
    im = canvas(section, title, number, caption)
    module = tokens if number <= 6 else budget if number <= 12 else evidence
    module.draw(im, number)
    im.save(out / f"{number:02d}.jpg", quality=94, subsampling=0, optimize=True)


def overview(out, first, last, title):
    w, h = 450, 800
    im = Image.new("RGB", (1492, 1870), "#EBE5D7")
    serif(im, (42, 38), title, 58)
    txt(im, (1452, 69), f"第 06 课   /   {first:02d}—{last:02d}", 31, MUTED, True, "rm")
    line(im, [(42, 124), (1450, 124)], MUTED, 2)
    for pos, n in enumerate(range(first, last+1)):
        x = 42 + (pos % 3) * 479
        y = 153 + (pos // 3) * 852
        with Image.open(out / f"{n:02d}.jpg") as src:
            im.paste(src.resize((w, h), Image.Resampling.LANCZOS), (x, y))
        txt(im, (x + 1, y + h + 9), f"{n:02d}", 24, RED, True)
        txt(im, (x + 46, y + h + 8), FRAMES[n-1][1], 25, INK, True)
    im.save(out / f"总览-{first:02d}-{last:02d}.jpg", quality=94, subsampling=0, optimize=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out", nargs="?", type=Path, default=BOARD)
    out = parser.parse_args().out
    paragraphs = (BOARD.parent / "口播稿.txt").read_text().strip().split("\n\n")
    used = []
    for _, _, first, last, caption in FRAMES:
        used.extend(range(first, last+1))
        if caption.replace("\n", "") not in "".join(paragraphs[first-1:last]):
            raise ValueError(f"例字幕未匹配口播第 {first}–{last} 段：{caption}")
    if used != list(range(1, len(paragraphs)+1)):
        raise ValueError("分镜与口播段落未逐段对应")
    out.mkdir(exist_ok=True, parents=True)
    for number, frame in enumerate(FRAMES, 1):
        generate_frame(out, number, frame)
    prompt = paragraphs[4].split("？", 1)[0] + "？"
    question_frame = canvas("分词实测", "三个字会分成几块？", 5, prompt)
    tokens.predict_count(question_frame)
    question_frame.save(out / "05-作答.jpg", quality=94, subsampling=0, optimize=True)
    for group in GROUPS:
        overview(out, *group)


if __name__ == "__main__":
    main()
