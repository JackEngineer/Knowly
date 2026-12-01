"""第08课14—26镜的主体静帧；页眉、镜号、标题和字幕由入口绘制。

这里只使用 Pillow 与 visual.Plate，不读取或写出媒体文件。
14/15共用同一张假设表；18/19/21共用 B 的摘录位置和定位关系。
来源文字、署名、版本及页码取自传入的真实 JSON；空线只表示待填字段。
"""

from math import hypot

from visual import (
    INK, GREEN, SHEET,
    RUST, SOFT, WARM, MUTED, LINE, font,
)


# 主体安全区比 Plate 的全片边界更窄，单独检查，避免与固定字幕相碰。
BODY = (100, 400, 980, 1535)


def _text(p, x, y, text, size=40, color=INK, bold=False, anchor="lt", width=None):
    text = str(text)
    advance = font(size, bold).getlength(text)
    if width is not None and advance > width + 0.5:
        p.issues.append({"kind": "detail_text_width", "shot": p.scene,
                         "text": text, "width": round(advance, 1), "allowed": width})
    bbox = p.t(x, y, text, size, color, bold, anchor)
    if (bbox[0] < BODY[0] or bbox[1] < BODY[1] or
            bbox[2] > BODY[2] or bbox[3] > BODY[3]):
        p.issues.append({"kind": "detail_safe_area", "shot": p.scene,
                         "text": text, "box": list(bbox)})
    return bbox


def _rule(p, bounds, color=LINE, width=2, dashed=False):
    """Plate.rule 的四坐标接口；虚线只用于建议路线和待填字段。"""
    x1, y1, x2, y2 = bounds
    if not dashed:
        p.rule(x1, y1, x2, y2, color, width)
        return
    length = hypot(x2 - x1, y2 - y1)
    if not length:
        return
    ux, uy = (x2 - x1) / length, (y2 - y1) / length
    for offset in range(0, int(length), 22):
        end = min(offset + 11, length)
        p.rule(x1 + ux * offset, y1 + uy * offset,
               x1 + ux * end, y1 + uy * end, color, width)


def _note(p, text, y=1440, color=MUTED):
    _text(p, 116, y, text, 32, color, width=848)


def _tag(p, text, y=418, fill=SOFT, color=GREEN):
    # 短标识同样经过文字安全区检查，而不把安全检查交给 box。
    w = font(32, True).getlength(text) + 36
    p.box((116, y, 116 + w, y + 53), fill, None, radius=12)
    _text(p, 134, y + 8, text, 32, color, True, width=812)


def _b_source(assets):
    """兼容 record/source 两个真实 JSON 的命名顺序，不生成缺失出处。"""
    candidates = [assets.get("source"), assets.get("record")]
    source = next((v for v in candidates if isinstance(v, dict)
                   and "creator" in v and "app_version" in v), None)
    record = next((v for v in candidates if isinstance(v, dict)
                   and "expected_text" in v), None)
    if source is None or record is None:
        raise ValueError("14—26镜需要来源记录与实验输出两个真实 JSON")
    if source.get("source_id") != "B":
        raise ValueError("回查镜必须对应真实教学来源 B")
    text = "".join(str(record["expected_text"]).split())
    creator = str(source["creator"])
    version = str(source["app_version"])
    # 这两处是本课真实来源字段的短展示名，长字段含义由短注保留。
    creator_label = "课程自编" if "课程自编" in creator else creator
    version_label = ("新版（教学标签）"
                     if version.startswith("新版（") and "教学标签" in version else version)
    original_file = record["records"][0]["file"]
    representation = next(v for v in source["representations"]
                          if v["file"] == original_file)
    return {"id": source["source_id"], "title": source["title"],
            "creator": creator_label, "creator_full": creator,
            "version": version_label, "position": representation["locator"],
            "text": text}


def _excerpt(p, info):
    """18、19、21镜保持同一位置；原句只按中文逗号换行。"""
    p.page(116, 510, 848, 260, blank=True)
    _text(p, 152, 533, "B · 提取文字", 34, GREEN, True, width=750)
    parts = info["text"].split("，")
    for i, part in enumerate(parts):
        line = part + ("，" if i < len(parts) - 1 else "")
        _text(p, 152, 600 + i * 64, line, 42, INK, True, width=770)


def _original(p, assets, rect, info):
    """原页是输入 PDF 的真实截图；不把重绘文字冒充原件。"""
    x1, y1, x2, y2 = rect
    p.page(x1, y1, x2 - x1, y2 - y1, blank=True)
    _text(p, x1 + 26, y1 + 24, "B · 原件", 34, GREEN, True, width=x2 - x1 - 72)
    p.image(assets["pdf_text"], (x1 + 26, y1 + 86, x2 - 26, y2 - 68))
    _text(p, x1 + 26, y2 - 49, info["position"], 32, MUTED, width=x2 - x1 - 52)


def _feature_table(p, emphasize=False):
    """同表同位置；假设只有一行，不补造单位、脚注或真实测试结果。"""
    x0, x1, x2 = 116, 356, 964
    top, mid, bottom = 600, 770, 970
    p.box((x0, top, x2, bottom), SHEET, INK, width=3, radius=0)
    p.d.rectangle((x0 + 2, top + 2, x2 - 2, mid), fill=SOFT)
    if emphasize:
        p.box((x0 + 18, mid + 36, x1 - 18, bottom - 36),
              SOFT, GREEN, width=2, radius=8)
        p.box((x1 + 26, mid + 36, x2 - 26, bottom - 36),
              WARM, RUST, width=3, radius=8)
        p.d.rectangle((x1 + 22, top + 30, x2 - 22, mid - 30), outline=GREEN, width=2)
    _rule(p, (x1, top, x1, bottom), INK, 3)
    _rule(p, (x0, mid, x2, mid), INK, 3)
    _text(p, (x0 + x1) / 2, 682, "版本", 42, INK, True, "mm", 204)
    _text(p, (x1 + x2) / 2, 682, "能否离线打开正文", 42, INK, True, "mm", 554)
    _text(p, (x0 + x1) / 2, 866, "新版", 44, INK, True, "mm", 190)
    _text(p, (x1 + x2) / 2, 866, "不能", 46, RUST, True, "mm", 540)


def _s14(p, assets):
    _tag(p, "假设功能表")
    _text(p, 116, 512, "先看列名，再看同一行。", 40, width=848)
    _feature_table(p)
    # 表格是主体；下方只用一条括线强调同一行，不另堆解释卡。
    _rule(p, (236, 994, 236, 1052), GREEN, 3)
    _rule(p, (660, 994, 660, 1052), GREEN, 3)
    _rule(p, (236, 1052, 660, 1052), GREEN, 3)
    _rule(p, (448, 1052, 448, 1100), GREEN, 3)
    _text(p, 448, 1150, "这一行一起读", 44, GREEN, True, "mm", 760)
    _text(p, 116, 1288, "表头说功能，行里说明适用版本。", 40, width=848)
    _note(p, "教学假设；不代表真实产品功能或本次实测。")


def _s15(p, assets):
    _tag(p, "假设功能表")
    _text(p, 116, 512, "只抽出“不能”，意思还不完整。", 40, width=848)
    _feature_table(p, emphasize=True)
    _rule(p, (236, 993, 236, 1052), GREEN, 3)
    _rule(p, (660, 993, 660, 1052), RUST, 3)
    _rule(p, (236, 1052, 942, 1052), GREEN, 3)
    _rule(p, (942, 718, 942, 1052), GREEN, 3)
    _text(p, 540, 1130, "单元格 ＋ 表头 ＋ 版本", 42, INK, True, "mm", 848)
    _text(p, 116, 1252, "“不能”对应新版的哪项功能？", 40, width=848)
    _note(p, "原表有单位或脚注时，再连同这些信息保留。")


def _s16(p, assets):
    _tag(p, "处理建议 · 本次未转写")
    # 一条工作路线，三种对象，不给出虚构的转写完成页。
    _text(p, 386, 548, "讲话", 44, INK, True, width=540)
    p.wave(386, 665, 508, 43, GREEN)
    p.d.ellipse((184, 592, 304, 712), outline=GREEN, width=4)
    p.wave(202, 652, 84, 27, GREEN)
    p.arrow((244, 735), (244, 822), color=MUTED, width=3, dashed=True)
    p.page(185, 842, 118, 152, blank=True)
    for y in (904, 930, 956):
        _rule(p, (205, y, 277, y), LINE, 3)
    _text(p, 386, 856, "转写成文字", 44, INK, True, width=540)
    _text(p, 386, 926, "再用于文本检索", 34, MUTED, width=540)
    p.arrow((244, 1014), (244, 1092), color=MUTED, width=3, dashed=True)
    # 简化耳机轮廓指回听，不模拟任何实际音频播放器。
    p.d.arc((183, 1120, 305, 1242), 180, 360, fill=GREEN, width=6)
    p.box((179, 1170, 204, 1238), SOFT, GREEN, radius=8)
    p.box((285, 1170, 310, 1238), SOFT, GREEN, radius=8)
    _text(p, 386, 1114, "回听核对", 44, INK, True, width=540)
    for x, label in ((386, "人名"), (554, "数字"), (722, "否定词")):
        _text(p, x, 1204, label, 40, RUST, True, width=200)
        _rule(p, (x, 1266, x + font(40, True).getlength(label), 1266), RUST, 3)
    _note(p, "图示为处理路线，不是转写完成结果。")


def _s17(p, assets):
    _tag(p, "视频信息范围 · 示意")
    _text(p, 310, 526, "视频画面", 40, INK, True, "mt", 390)
    _text(p, 774, 526, "讲话转写", 40, INK, True, "mt", 350)
    # 画面中的无数值图表与指针只是示意，不是已抽取的业务数据。
    p.box((116, 600, 510, 1015), SHEET, INK, radius=10)
    _rule(p, (144, 651, 482, 651), LINE, 2)
    _rule(p, (167, 852, 455, 852), MUTED, 2)
    _rule(p, (167, 691, 167, 852), MUTED, 2)
    for x, h in ((205, 72), (284, 134), (363, 104)):
        p.box((x, 850 - h, x + 45, 850), SOFT, GREEN, width=2, radius=0)
    p.d.polygon(((404, 894), (404, 950), (419, 934), (433, 960),
                 (445, 953), (431, 927), (454, 926)), fill=INK)
    _text(p, 146, 917, "图表／操作", 34, GREEN, width=246)
    _text(p, 552, 812, "≠", 46, RUST, True, "mm", 76)
    p.page(596, 600, 368, 415, blank=True)
    _text(p, 628, 663, "只对应讲话", 40, GREEN, True, width=300)
    _rule(p, (627, 741, 924, 741), LINE, 2)
    _text(p, 628, 788, "未说出的内容", 34, MUTED, width=300)
    _text(p, 628, 849, "不会自动补入", 34, RUST, True, width=300)
    p.wave(154, 1124, 314, 26, GREEN)
    _text(p, 310, 1170, "讲话", 34, GREEN, True, "mt", 340)
    p.arrow((510, 1124), (596, 1124), GREEN, 3)
    _text(p, 780, 1124, "转写稿", 40, INK, True, "mm", 330)
    _text(p, 540, 1290, "转写稿 ≠ 全部画面信息", 42, INK, True, "mm", 848)
    _note(p, "图表或操作若未说清，仍需另行读取或核对。")


def _s18(p, assets):
    info = _b_source(assets)
    _tag(p, "回查示意 · 教学来源 B")
    _excerpt(p, info)
    # 定位线从提取文字折返到真实原页，避免画成“提取即正确”的单向流程。
    _rule(p, (152, 791, 152, 1060), RUST, 3)
    p.arrow((152, 1060), (187, 1060), RUST, 3)
    _text(p, 330, 817, "回到原处核对", 40, RUST, True, width=600)
    _original(p, assets, (187, 910, 517, 1350), info)
    _text(p, 583, 966, "有没有读错？", 40, INK, True, width=355)
    _text(p, 583, 1060, "有没有漏条件？", 40, INK, True, width=355)
    _rule(p, (583, 1155, 930, 1155), LINE, 2)
    _text(p, 583, 1206, "对照原文，", 38, GREEN, width=355)
    _text(p, 583, 1265, "再确认意思。", 38, GREEN, width=355)
    _note(p, "留原件便于回查，不是保证提取无误。")


def _s19(p, assets):
    info = _b_source(assets)
    _tag(p, "真实教学来源 B")
    _excerpt(p, info)
    # 用完整横向登记单为每个字段留下自己的行，不挤成细小角注。
    p.box((116, 824, 964, 1370), SHEET, INK, width=2, radius=0)
    _rule(p, (370, 824, 370, 1370), LINE, 2)
    rows = (("资料名", info["title"]), ("发布者", info["creator"]),
            ("适用版本", info["version"]), ("原文位置", info["position"]))
    for i, (label, value) in enumerate(rows):
        top = 824 + i * 136
        if i:
            _rule(p, (116, top, 964, top), LINE, 2)
        _text(p, 150, top + 43, label, 40, MUTED, width=200)
        _text(p, 410, top + 41, value, 42, INK, True, width=514)
    _note(p, "“新版”为教学标签，并非真实产品版本号。")


def _s20(p, assets):
    _tag(p, "来源记录建议 · 字段示意")
    # 字段为空，不伪造网址、日期或录音时间点。
    p.box((116, 530, 964, 885), SHEET, INK, width=2, radius=0)
    _text(p, 152, 560, "网页 · 回到原网址", 42, INK, True, width=770)
    _rule(p, (116, 635, 964, 635), LINE, 2)
    for y, label in ((674, "原网址"), (782, "采集时间")):
        _text(p, 152, y, label, 40, MUTED, width=210)
        _rule(p, (386, y + 53, 919, y + 53), LINE, 2)
    p.box((116, 970, 964, 1362), SHEET, INK, width=2, radius=0)
    _text(p, 152, 1000, "录音 · 回到对应片段", 42, INK, True, width=770)
    _rule(p, (116, 1075, 964, 1075), LINE, 2)
    _text(p, 152, 1114, "对应时间点", 40, MUTED, width=230)
    _rule(p, (415, 1167, 919, 1167), LINE, 2)
    _rule(p, (160, 1257, 918, 1257), GREEN, 3)
    for x in (160, 918):
        _rule(p, (x, 1245, x, 1269), GREEN, 3)
    _rule(p, (585, 1184, 585, 1245), RUST, 2, dashed=True)
    p.d.polygon(((585, 1245), (574, 1228), (596, 1228)), fill=RUST)
    _text(p, 585, 1290, "定位到片段", 32, GREEN, True, "mt", 690)
    _note(p, "空线只示意字段，不是本次采集或转写记录。")


def _s21(p, assets):
    info = _b_source(assets)
    _tag(p, "保存建议 · 有权留存时")
    _excerpt(p, info)
    # 关联线表示同一个来源，不表示必须建三个库或按此顺序入库。
    _text(p, 540, 811, "用同一个 B 对应", 40, GREEN, True, "mt", 848)
    _rule(p, (540, 882, 540, 922), GREEN, 3)
    _rule(p, (303, 922, 777, 922), GREEN, 3)
    _rule(p, (303, 922, 303, 968), GREEN, 3)
    _rule(p, (777, 922, 777, 968), GREEN, 3)
    _rule(p, (540, 790, 540, 800), GREEN, 3)
    _original(p, assets, (116, 986, 490, 1348), info)
    p.page(590, 986, 374, 362, blank=True)
    _text(p, 618, 1010, "B · 来源记录", 34, GREEN, True, width=306)
    _text(p, 618, 1080, info["title"], 38, INK, True, width=306)
    _text(p, 618, 1142, info["creator"], 34, INK, width=306)
    _text(p, 618, 1202, info["version"], 32, INK, width=306)
    _text(p, 618, 1262, info["position"], 34, INK, width=306)
    _text(p, 540, 1392, "位置可分开，关联不能断。", 40, INK, True, "mt", 848)
    _note(p, "不要求全部放进向量库。", y=1465)


def _s22(p, assets):
    _tag(p, "适用性判断 · 示意")
    # 不给“出处齐全”画绿勾；旧版只是可回查，不因此适配新版问题。
    p.page(116, 555, 400, 602, blank=True)
    _text(p, 150, 596, "旧版说明 A", 42, INK, True, width=322)
    p.box((150, 685, 462, 747), SOFT, None, radius=8)
    _text(p, 173, 697, "适用：旧版", 38, GREEN, True, width=268)
    _text(p, 150, 804, "即便完整记录了", 38, INK, width=322)
    for y, text in ((890, "资料名／发布者"), (962, "版本／原文位置")):
        _text(p, 150, y, text, 38, MUTED, width=322)
        _rule(p, (150, y + 54, 467, y + 54), LINE, 2)
    _text(p, 732, 592, "用户用新版", 42, INK, True, "mt", 416)
    _text(p, 562, 691, "断网能打开", 40, INK, True, width=370)
    _text(p, 562, 755, "笔记正文吗？", 40, INK, True, width=370)
    p.arrow((538, 904), (572, 904), RUST, 3)
    _rule(p, (595, 867, 595, 942), RUST, 5)
    _text(p, 642, 881, "版本不匹配", 38, RUST, True, width=304)
    _text(p, 562, 1013, "不能直接拿来答", 38, RUST, width=370)
    _rule(p, (116, 1230, 964, 1230), LINE, 2)
    _text(p, 540, 1282, "有出处 ≠ 一定正确或适用", 42, INK, True, "mt", 848)
    _note(p, "出处帮你回查，适用性仍要对着问题判断。")


def _s23(p, assets):
    _tag(p, "使用前核对 · 建议")
    _text(p, 116, 514, "先明确：要用资料回答什么问题？", 40, width=848)
    # 浏览器轮廓而非真实网页，无伪造地址、发布日或许可文本。
    p.box((116, 620, 964, 851), SHEET, INK, width=2, radius=10)
    _rule(p, (116, 674, 964, 674), LINE, 2)
    for x in (147, 173, 199):
        p.d.ellipse((x, 641, x + 10, 651), fill=MUTED)
    _text(p, 540, 756, "公开可读的网页", 44, INK, True, "mm", 770)
    p.arrow((540, 875), (540, 931), GREEN, 3)
    _rule(p, (116, 977, 964, 977), LINE, 2)
    _text(p, 540, 1007, "核对版本 · 时间 · 使用权限", 40, RUST, True, "mt", 848)
    _rule(p, (116, 1085, 964, 1085), LINE, 2)
    _rule(p, (540, 1102, 540, 1151), GREEN, 3)
    _rule(p, (270, 1151, 810, 1151), GREEN, 3)
    for x, label in ((270, "复制"), (540, "上传"), (810, "分享")):
        p.arrow((x, 1151), (x, 1195), GREEN, 3)
        _text(p, x, 1231, label, 42, INK, True, "mt", 232)
    _text(p, 540, 1345, "能否使用、怎样使用，按授权范围判断。",
          38, INK, False, "mt", 848)
    _note(p, "公开可读，不等于可任意复制、上传、分享。")


def _s24(p, assets):
    _tag(p, "权限要求 · 示意", fill=WARM, color=RUST)
    _text(p, 116, 524, "公司资料、个人隐私：先核对权限。", 40, width=848)
    # 未核对时，路线在边界处停止；不是实测过的外传拦截功能。
    p.page(137, 640, 154, 190, blank=True)
    for y in (711, 747, 783):
        _rule(p, (159, y, 260, y), LINE, 3)
    _text(p, 334, 636, "未核对权限", 38, RUST, True, width=340)
    p.arrow((327, 756), (626, 756), RUST, 3, dashed=True)
    _rule(p, (659, 706, 659, 807), RUST, 5)
    p.box((747, 674, 943, 838), SOFT, MUTED, width=2, radius=10)
    _text(p, 845, 718, "外部", 38, MUTED, True, "mt", 160)
    _text(p, 845, 774, "服务", 38, MUTED, True, "mt", 160)
    _text(p, 540, 885, "先不外传", 42, RUST, True, "mt", 848)
    _text(p, 116, 1001, "入库后：可见范围不得扩大。", 40, width=848)
    # 同一条授权边界围住入库前后，避免把“入库”画成自动公开。
    p.box((116, 1095, 964, 1376), SOFT, GREEN, width=3, radius=16)
    _text(p, 152, 1120, "原有授权边界", 34, GREEN, True, width=770)
    p.page(154, 1192, 90, 121, blank=True)
    _text(p, 280, 1237, "原资料", 38, INK, True, width=170)
    p.arrow((464, 1252), (580, 1252), GREEN, 3)
    p.page(620, 1192, 90, 121, blank=True)
    _text(p, 748, 1237, "入库后", 38, INK, True, width=170)
    _note(p, "这是权限要求，不代表已实测访问隔离系统。")


def _s25(p, assets):
    _tag(p, "练习 · 先不急着导入")
    _text(p, 116, 524, "我关心的一个问题：", 42, INK, True, width=848)
    _rule(p, (116, 637, 964, 637), GREEN, 3)
    # 空登记表表示读者待做的计划，不是假装已经导入或验证成功。
    xs = (116, 276, 505, 734, 964)
    ys = (748, 850, 980, 1110, 1240)
    p.box((xs[0], ys[0], xs[-1], ys[-1]), SHEET, INK, width=2, radius=0)
    p.d.rectangle((118, 750, 962, 849), fill=SOFT)
    for x in xs[1:-1]:
        _rule(p, (x, ys[0], x, ys[-1]), LINE, 2)
    for y in ys[1:-1]:
        _rule(p, (xs[0], y, xs[-1], y), LINE, 2)
    for i, label in enumerate(("资料", "回答什么", "怎样读出", "怎样回查")):
        _text(p, (xs[i] + xs[i + 1]) / 2, 798, label, 38, INK, True, "mm", xs[i + 1] - xs[i] - 20)
    for i, label in enumerate(("文档", "网页", "扫描页")):
        cy = (ys[i + 1] + ys[i + 2]) / 2
        _text(p, 196, cy, label, 38, INK, True, "mm", 140)
        for j in range(1, 4):
            _rule(p, (xs[j] + 24, cy + 16, xs[j + 1] - 24, cy + 16), LINE, 2, dashed=True)
    p.arrow((540, 1264), (540, 1330), GREEN, 3)
    _text(p, 540, 1370, "再核对：版本与使用权限", 42, INK, True, "mt", 848)
    _note(p, "登记的是处理计划，不是导入完成记录。", y=1460)


def _s26(p, assets):
    # 同一张长纸页收束三件事，不重复三张无关系的总结卡。
    p.page(116, 446, 848, 748, blank=True)
    _rule(p, (214, 574, 214, 1030), LINE, 3)
    rows = (("01", "读出相关内容", "找出与问题有关的内容"),
            ("02", "保住原意", "保留必要条件与上下文"),
            ("03", "留下出处", "能够回到原处核对"))
    for i, (number, label, note) in enumerate(rows):
        y = 535 + i * 222
        p.d.ellipse((177, y, 251, y + 74), fill=SOFT, outline=GREEN, width=2)
        _text(p, 214, y + 37, number, 34, GREEN, True, "mm", 66)
        _text(p, 294, y + 3, label, 46, INK, True, width=610)
        _text(p, 294, y + 90, note, 32, MUTED, width=610)
    _rule(p, (116, 1264, 964, 1264), LINE, 2)
    _text(p, 116, 1302, "下一课 · 读出文档内容", 38, INK, True, width=848)
    p.page(244, 1380, 115, 135, blank=True)
    _text(p, 301, 1457, "PDF", 32, RUST, True, "mm", 93)
    _text(p, 410, 1432, "和", 38, MUTED, False, "mt", 80)
    p.page(555, 1380, 115, 135, blank=True)
    _text(p, 612, 1457, "Word", 30, GREEN, True, "mm", 97)


_SCENES = {14: _s14, 15: _s15, 16: _s16, 17: _s17, 18: _s18,
           19: _s19, 20: _s20, 21: _s21, 22: _s22, 23: _s23,
           24: _s24, 25: _s25, 26: _s26}


def draw(p, n, assets):
    """仅画14—26镜的主体；命中返回 True，其他镜不作任何改动。"""
    scene = _SCENES.get(n)
    if scene is None:
        return False
    scene(p, assets)
    return True
