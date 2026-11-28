from pathlib import Path
import sys
from PIL import Image, ImageDraw, ImageFont, ImageOps
from style import GRID, INK, MUTED, PAPER, RED, TEAL, arrow, font, line, txt
import map_scenes, calculation, retrieval

board = Path(__file__).resolve().parent.parent
episode = board.parent
out = Path(sys.argv[1]) if len(sys.argv) > 1 else board
titles = [
    "余弦相似度",
    "从坐标画出箭头",
    "同一个入口，三个终点",
    "只看方向，选谁？",
    "箭头变长，方向相同",
    "夹角怎样变成分数？",
    "坐标怎样算成分数？",
    "把箭头调到一样长",
    "零点六是怎么算的？",
    "三段资料都提到笔记",
    "一组向量有 640 项",
    "同一问句，两种分数",
    "换个问法，名次变了",
    "新版能离线读正文吗？",
    "每个数都乘以二",
]
caps = [
    "电脑拿到这个问题，怎么决定\n把哪一段排在前面？",
    "从同一个起点，分别朝这些位置画出箭头，\n我们就可以比较箭头的方向。",
    "代表资料 B 的箭头，\n从入口向右三米就到了。",
    "但如果只看方向，你觉得 A 和 B，\n谁跟问题的箭头更接近？",
    "箭头拉长了，方向却没变。",
    "方向完全相反时是负一。",
    "然后，把两支箭头的长度相乘，\n再用点积除以这个长度的乘积。",
    "长度统一了，方向还是原来的方向。",
    "九除以十五，B 的分数就是零点六。",
    "这是第一课用过的三段资料。",
    "每组向量有六百四十个数。",
    "这次用同一个问题和三段资料，\n两种分数排出来的顺序一样。",
    "再算一遍，这次 B 升到了第二，\nA 还是第一。",
    "要回答新版能不能离线读正文，\n就要看新版说明 B。",
    "把某段资料向量里的每个数都乘以二，\n问题照旧，它的余弦相似度会变吗？",
]
sections = [
    "知识库检索",
    "上一课的坐标",
    "图书馆地图",
    "图书馆地图",
    "图书馆地图",
    "余弦值",
    "点积与长度",
    "单位长度",
    "二维算例",
    "检索实验",
    "检索实验",
    "检索实验",
    "检索实验",
    "核对原文",
    "课后练习",
]
speech = (episode / "口播稿.txt").read_text()


def serif(im, pos, s, size, color=INK, anchor="lt"):
    f = ImageFont.truetype(
        "/System/Library/Fonts/Supplemental/Songti.ttc", size, index=1
    )
    ImageDraw.Draw(im).text(pos, s, font=f, fill=color, anchor=anchor)


def header(im, n):
    d = ImageDraw.Draw(im)
    logo = ImageFont.truetype("/System/Library/Fonts/Supplemental/Georgia Bold.ttf", 51)
    d.text((77, 72), "Knowly", font=logo, fill=INK, anchor="lt")
    line(im, [(298, 101), (598, 101)], GRID, 2)
    txt(im, (1002, 100), "知识库实战学习  /  第 03 课", 29, MUTED, True, "rm")
    txt(im, (80, 176), sections[n - 1], 35, RED, True)
    serif(im, (76, 231), titles[n - 1], 77)
    line(im, [(82, 338), (225, 338)], RED, 5)


def footer(im, n):
    line(im, [(82, 1626), (998, 1626)], GRID, 2)
    lines = caps[n - 1].splitlines()
    assert "".join(lines) in speech
    for i, t in enumerate(lines):
        sz = 42
        while font(sz).getlength(t) > 905:
            sz -= 1
        txt(im, (540, 1717 - (len(lines) - 1) * 28 + i * 58), t, sz, INK, anchor="mt")
    txt(im, (996, 1855), f"{n:02d} / 15", 27, MUTED, anchor="rt")


def opener(im):
    photo = Image.open(board / "资料抽屉.jpg")
    photo = ImageOps.fit(photo, (918, 605), method=Image.Resampling.LANCZOS)
    im.paste(photo, (81, 631))
    txt(im, (83, 420), "我的问题", 37, TEAL, True)
    serif(im, (80, 501), "没网时还能查笔记吗？", 74)
    txt(im, (82, 1315), "三段资料", 39, MUTED, True)
    line(im, [(82, 1397), (996, 1397)], GRID, 2)
    for x, ch, label in [
        (93, "A", "已下载的笔记"),
        (423, "B", "笔记正文"),
        (745, "C", "笔记标签"),
    ]:
        txt(im, (x, 1435), ch, 51, TEAL, True)
        txt(im, (x, 1510), label, 35, INK)


def position(im):
    txt(im, (85, 436), "同一个模型", 42, TEAL, True)
    line(im, [(86, 525), (993, 525)], GRID, 2)
    txt(im, (90, 591), "问题的坐标", 48, RED, True)
    txt(im, (593, 591), "资料的坐标", 48, TEAL, True)
    ox, oy = 297, 1375
    d = ImageDraw.Draw(im)
    for x in range(ox - 90, 950, 90):
        line(im, [(x, 742), (x, 1430)], GRID, 2)
    for y in range(oy - 630, 1440, 90):
        line(im, [(145, y), (925, y)], GRID, 2)
    q = (488, 884)
    a = (829, 1091)
    arrow(im, (ox, oy), q, RED, 13, 39)
    arrow(im, (ox, oy), a, TEAL, 13, 39)
    txt(im, (q[0] - 40, q[1] - 68), "问题", 46, RED, True)
    txt(im, (a[0] - 40, a[1] - 68), "资料", 46, TEAL, True)
    d.ellipse((ox - 12, oy - 12, ox + 12, oy + 12), fill=INK)
    txt(im, (ox, oy + 35), "共同起点", 43, INK, True, "mt")
    txt(im, (986, 1519), "方向示意", 33, MUTED, anchor="rt")


def exercise(im):
    txt(im, (90, 429), "问题", 43, RED, True)
    txt(im, (89, 512), "(3, 4)", 77, RED, True)
    origin = (585, 655)
    arrow(im, origin, (729, 463), RED, 9, 25)
    arrow(im, origin, (729, 655), TEAL, 9, 25)
    ImageDraw.Draw(im).ellipse(
        (origin[0] - 7, origin[1] - 7, origin[0] + 7, origin[1] + 7), fill=INK
    )
    txt(im, (745, 448), "问题", 35, RED, True)
    txt(im, (746, 630), "资料 B", 35, TEAL, True)
    line(im, [(86, 711), (995, 711)], GRID, 3)
    txt(im, (90, 766), "资料 B", 43, TEAL, True)
    txt(im, (90, 887), "(3, 0)", 83, INK, True)
    arrow(im, (421, 930), (626, 930), TEAL, 6, 25)
    txt(im, (524, 827), "× 2", 45, TEAL, True, "mt")
    txt(im, (681, 887), "(6, 0)", 83, INK, True)
    line(im, [(86, 1088), (995, 1088)], GRID, 3)
    serif(im, (91, 1190), "相似度会变吗？", 82)
    d = ImageDraw.Draw(im)
    for x, s in [(150, "会变"), (550, "不变")]:
        d.ellipse((x, 1400, x + 30, 1430), outline=TEAL, width=4)
        txt(im, (x + 61, 1384), s, 49, TEAL, True)


def render(n):
    im = Image.new("RGB", (1080, 1920), PAPER)
    header(im, n)
    if n == 1:
        opener(im)
    elif n == 2:
        position(im)
    elif n == 15:
        exercise(im)
    elif n in (3, 4, 5, 6):
        map_scenes.draw_frame(im, n)
    elif n in (7, 8, 9, 11):
        calculation.draw_frame(im, n)
    else:
        retrieval.draw_frame(im, n)
    footer(im, n)
    im.save(out / f"{n:02d}.jpg", quality=94, subsampling=0, optimize=True)


def overview(start, end, name):
    w, gap, margin = 382, 23, 43
    h = round(w * 16 / 9)
    cols = 3
    rows = (end - start + 3) // 3
    sheet = Image.new(
        "RGB",
        (2 * margin + cols * w + (cols - 1) * gap, 157 + rows * (h + 73) + 20),
        "#E9E2D2",
    )
    serif(sheet, (margin, 42), name, 42)
    txt(
        sheet,
        (sheet.width - margin, 66),
        f"第 03 课  ·  镜 {start:02d}–{end:02d}",
        26,
        MUTED,
        anchor="rm",
    )
    line(sheet, [(margin, 113), (sheet.width - margin, 113)], MUTED, 2)
    for i, n in enumerate(range(start, end + 1)):
        x = margin + (i % 3) * (w + gap)
        y = 146 + (i // 3) * (h + 73)
        ImageDraw.Draw(sheet).rectangle(
            (x + 3, y + 4, x + w + 3, y + h + 4), fill="#D7CEBA"
        )
        frame = Image.open(out / f"{n:02d}.jpg").resize(
            (w, h), Image.Resampling.LANCZOS
        )
        sheet.paste(frame, (x, y))
        txt(sheet, (x, y + h + 16), f"{n:02d}", 29, RED, True)
        txt(sheet, (x + 55, y + h + 16), titles[n - 1], 28, INK, True)
    sheet.save(
        out / f"总览-{start:02d}-{end:02d}.jpg",
        quality=93,
        subsampling=0,
        optimize=True,
    )


if __name__ == "__main__":
    out.mkdir(exist_ok=True, parents=True)
    for n in range(1, 16):
        render(n)
    overview(1, 6, "从地图看方向")
    overview(7, 9, "跟着坐标算一次")
    overview(10, 15, "从排名回到原文")
