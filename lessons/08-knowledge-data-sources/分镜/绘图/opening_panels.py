"""来源、读取路线与PDF外壳：第1至6镜。"""
from visual import INK, MUTED, PAPER, GREEN, RUST, BLUE, SOFT, LINE, SHEET, WARM


def draw(p, n, assets):
    if n == 1:
        # 同一照明方向的叠纸与文件夹；主体是原始资料，不预示读取已完成。
        p.d.polygon([(215, 768), (215, 721), (384, 721), (428, 763), (858, 763),
                     (858, 1118), (215, 1118)], fill="#285247")
        p.page(227, 606, 203, 365, blank=True)
        p.t(251, 648, "网页", 35, GREEN, True)
        p.page(435, 550, 220, 408, blank=True)
        p.t(462, 591, "文档", 38, GREEN, True)
        p.page(660, 627, 172, 324, BLUE, blank=True)
        p.t(683, 674, "扫描", 34, BLUE, True)
        for x, y, width in [(251, 712, 135), (251, 755, 96), (462, 668, 161), (462, 712, 121), (683, 746, 119), (683, 788, 88)]:
            p.rule(x, y, x+width, y, LINE, 4)
        p.d.polygon([(227, 821), (873, 790), (824, 1135), (272, 1135)], fill="#DADAC7")
        p.d.polygon([(207, 806), (854, 777), (805, 1118), (252, 1118)], fill=GREEN)
        p.rule(236, 829, 827, 803, "#558F7B", 3)
        p.t(526, 933, "原始资料", 57, PAPER, True, anchor="mt")
        p.rule(264, 1163, 815, 1163)
        p.center(1212, "拿来查找、核对和回答", 42, GREEN, True)
        p.center(1301, "第 08 课  ·  知识数据来源", 34, MUTED)
        p.note(1450, "先看资料从哪里来，再看内容怎样读出来。", size=34)
    elif n == 2:
        p.t(113, 424, "资料可以来自", 38, MUTED)
        xs = [158, 445, 732]
        for x in xs:
            p.page(x, 518, 170, 184)
        # 网页的地址栏、表格的行列与文档段落分别可见。
        p.box((456, 534, 603, 564), SOFT, radius=4)
        for row in range(3):
            p.rule(751, 570+row*33, 878, 570+row*33)
        p.rule(813, 551, 813, 660)
        for x, text in zip(xs, ["文档", "网页", "表格"]):
            p.t(x+85, 748, text, 39, INK, True, anchor="mt")
        p.page(158, 920, 170, 184, BLUE)
        p.rule(168, 948, 168, 1076, BLUE, 4)
        p.page(445, 920, 170, 184, blank=True)
        p.box((466, 955, 594, 1069), SOFT, LINE, 4)
        p.t(530, 989, "字", 45, BLUE, anchor="mt")
        p.box((732, 922, 902, 1104), SHEET, LINE, 10)
        p.wave(750, 995, 132, 35)
        p.d.polygon([(800, 1052), (800, 1083), (825, 1067)], fill=GREEN)
        for x, text in zip(xs, ["自己的笔记", "扫描／图片", "音视频"]):
            p.t(x+85, 1148, text, 36, INK, True, anchor="mt")
        p.box((112, 1290, 968, 1456), SOFT, radius=12)
        p.center(1324, "能否直接导入", 42, GREEN, True)
        p.center(1390, "看所用工具的支持范围", 37, MUTED)
    elif n == 3:
        for x in (254, 435, 616):
            p.page(x, 495, 155, 218)
        p.box((164, 660, 912, 871), SOFT, LINE, 14)
        p.box((165, 629, 407, 690), SOFT, LINE, 8)
        p.center(713, "收进文件夹", 54, GREEN, True)
        p.center(795, "只是收到了文件", 36, MUTED)
        p.center(926, "≠", 108, RUST, True)
        p.rule(113, 1105, 968, 1105)
        p.center(1150, "内容已经能被检索", 49, INK, True)
        p.center(1275, "还要读取、整理相关内容", 40, MUTED)
        p.note(1450, "从“有文件”到“可检索”，中间还有工作。", size=33)
    elif n == 4:
        p.tag(113, 423, "本系列先讲这条路线")
        rows = [(550, "原始资料"), (792, "相关内容整理成文字"), (1034, "文本检索")]
        for i, (y, label) in enumerate(rows):
            p.box((155, y, 929, y+151), SHEET if i!=1 else SOFT, LINE, 14)
            p.center(y+49, label, 47 if i!=1 else 43, GREEN if i==1 else INK, True)
            if i < 2:
                p.arrow((540, y+171), (540, y+220))
        p.box((112, 1293, 968, 1500), WARM, radius=12)
        p.t(137, 1318, "也有多模态检索方案", 34, RUST, True)
        p.t(137, 1380, "图片、音视频等，也可以参与检索", 37)
        p.t(137, 1445, "取决于具体工具与方案", 31, MUTED)
    elif n == 5:
        p.box((112, 433, 968, 535), SHEET, LINE, 12)
        p.t(164, 466, "文件名", 39, MUTED)
        p.t(520, 466, "／", 39, MUTED)
        p.t(729, 466, "网址", 39, MUTED)
        p.arrow((540, 555), (540, 615))
        p.box((148, 649, 932, 1293), SHEET, LINE, 12)
        p.tag(181, 690, "标题", size=32)
        p.t(334, 699, "产品说明", 43, INK, True)
        p.rule(181, 779, 900, 779)
        p.tag(181, 819, "章节", size=32)
        p.t(334, 827, "离线使用", 41, INK, True)
        p.box((181, 934, 900, 1214), SOFT, radius=10)
        p.t(214, 980, "与问题有关的正文", 44, GREEN, True)
        for j, width in enumerate([606, 557, 625]):
            p.rule(214, 1074+j*40, 214+width, 1074+j*40, LINE, 4)
        p.center(1368, "入口 ≠ 正文", 48, RUST, True)
        p.center(1453, "标题、章节这些上下文也要保留", 35, MUTED)
    elif n == 6:
        p.center(441, "PDF", 111, GREEN, True)
        p.center(589, "便携式文档格式", 42, MUTED)
        p.rule(113, 699, 968, 699)
        p.center(742, "只看后缀，内部还不确定", 42, INK, True)
        p.arrow((480, 829), (331, 907))
        p.arrow((600, 829), (748, 907))
        p.page(232, 945, 192, 231)
        p.page(651, 945, 192, 231, blank=True)
        p.box((672, 988, 822, 1139), SOFT, LINE, 5)
        for y in [1022, 1058, 1094]:
            p.rule(691, y, 797 if y!=1094 else 770, y, BLUE, 5)
        p.t(327, 1225, "文字内容", 40, INK, True, anchor="mt")
        p.t(747, 1225, "整页图片", 40, INK, True, anchor="mt")
        p.note(1415, "这里仅举两种内部形态；也可能混合存在。", size=33)
