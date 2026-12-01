"""第08课第7–13镜：来源B的两个PDF表示与无OCR对照。

只消费调用方传入的真实原页和既有JSON；不创建、读取或导出任何资产。
第8–10镜共用同一组原页坐标，预测镜不提前读取、绘制实验结果。
"""

from visual import GREEN, INK, LINE, MUTED, RUST, SHEET, SOFT, WARM


# 真实原页均为1200×480，按同一比例缩至824×330，不裁切、不补画正文。
# 每个卡头60px；三镜中的原页位置、大小以及B标记完全相同。
_PAGE_CARDS = ((116, 615, 964, 1005), (116, 1035, 964, 1425))
_PAGE_IMAGES = ((128, 675, 952, 1005), (128, 1095, 952, 1425))


def _quote_lines(text):
    """沿教学原句的逗号换行，保证“打开正文需要联网。”完整一行。"""
    first, comma, rest = text.partition("，")
    return first + comma + "\n" + rest if comma else text


def _source_card(p, assets, top, label):
    source = assets["source"]
    p.box((128, top, 952, top + 350), SHEET)
    p.t(156, top + 27, label, 32, MUTED)
    p.t(156, top + 90, source["title"], 44, INK, True)
    p.lines(156, top + 172, _quote_lines(assets["record"]["expected_text"]),
            44, INK, leading=18)


def _representation_card(p, x, y, source_id, image_only=False):
    """本次样本的形态标签，不将PDF划分成穷尽的两类。"""
    center = x + 190
    p.box((x, y, x + 380, y + 324), SHEET)
    p.page(center - 48, y + 32, 96, 128, blank=True)
    p.t(center, y + 101, "PDF", 30, GREEN, True, anchor="mm")
    label = "纯图像" if image_only else "文字层"
    detail = "模拟扫描页" if image_only else "保留可提取文字"
    p.t(center, y + 190, f"{source_id} · {label}", 38, INK, True, anchor="mt")
    p.t(center, y + 254, detail, 32, MUTED, anchor="mt")


def _result_records(assets):
    """结果只在揭晓镜使用；图像版raw_text保留JSON中的null语义。"""
    record = assets["record"]
    text = next(row for row in record["records"] if "文字层" in row["file"])
    image = next(row for row in record["records"] if "纯图像" in row["file"])
    if (text["text_without_whitespace"] != record["expected_text"]
            or image["raw_text"] is not None
            or not image["raw_text_was_nil"]
            or image["non_whitespace_character_count"] != 0):
        raise ValueError("第10镜需使用本课已记录的无OCR对照结果，不可虚构识别输出")
    return text, image


def _page_pair(p, n, assets):
    """8、9、10镜的两个真实原页；只在10镜把原页卡头改为结果标签。"""
    source_id = assets["source"]["source_id"]
    for i, key in enumerate(("pdf_text", "pdf_image")):
        card = _PAGE_CARDS[i]
        p.box(card, SHEET, LINE, radius=14)
        p.image(assets[key], _PAGE_IMAGES[i])
        label = f"{source_id} · 文字层" if i == 0 else f"{source_id} · 纯图像 · 模拟扫描页"
        p.t(140, card[1] + 18, label, 34 if i == 0 else 32, INK, True)
        if n == 10:
            result = "取出完整原句" if i == 0 else "未取到文字"
            p.t(940, card[1] + 18, result, 34, GREEN if i == 0 else RUST,
                True, anchor="rt")
        else:
            p.t(940, card[1] + 19, "原页", 32, MUTED, anchor="rt")


def _picture_icon(p, x, y, w=96, h=128):
    """讲解示意的图片符号，不伪造新的扫描页或OCR输出。"""
    p.page(x, y, w, h, blank=True)
    left, right = x + 14, x + w - 14
    top, bottom = y + h * .37, y + h - 17
    p.box((left, top, right, bottom), SOFT, LINE, radius=3, width=1)
    p.d.ellipse((left + 8, top + 9, left + 20, top + 21), outline=MUTED, width=2)
    p.d.line([(left + 7, bottom - 8), (left + (right - left) * .32, bottom - 30),
              (left + (right - left) * .51, bottom - 17),
              (left + (right - left) * .72, bottom - 37), (right - 6, bottom - 8)],
             fill=MUTED, width=3)


def draw(p, n, assets):
    """向visual.Plate绘制第7–13镜主体；其他镜不改动画布。"""
    if n not in range(7, 14):
        return

    source_id = assets["source"]["source_id"]

    if n == 7:
        _source_card(p, assets, 450, f"本次唯一来源 {source_id} · 虚构教学资料")
        # 从一张完整原文卡分出两份表示，不画成两个独立来源。
        p.arrow((318, 800), (318, 985), GREEN, 4)
        p.arrow((762, 800), (762, 985), GREEN, 4)
        p.t(540, 868, "同一句原文", 38, INK, True, anchor="mt")
        p.t(540, 930, "本次做成两份 PDF", 32, MUTED, anchor="mt")
        _representation_card(p, 128, 1010, source_id)
        _representation_card(p, 572, 1010, source_id, image_only=True)
        p.note(1460, "虚构教学资料 · 同源内容的两份表示", size=32)

    elif n in (8, 9, 10):
        # 方法/输出区始终停留在页卡上方，不遮住任何原页文字。
        p.box((116, 420, 964, 555), SOFT, LINE, radius=14)
        if n == 8:
            p.t(140, 439, "同一句原文，保存形态不同", 42, INK, True)
            p.t(140, 505, f"两份均为 {source_id} · 虚构教学资料", 32, MUTED)
        elif n == 9:
            p.t(140, 439, "只取文件里已有的文字", 42, INK, True)
            p.t(140, 505, "不识别图片里的字 · 不调用 OCR", 34, RUST, True)
            # 问题由Plate的标题/既有字幕呈现；不重复问句、不填答案、倒计时或结果数。
        else:
            text_record, image_record = _result_records(assets)
            p.t(140, 439, "本次输出 · 只取已有文字", 34, GREEN, True)
            # 完整真实输出为21字（含标点），38px可在824px宽内完整显示。
            p.t(140, 498, text_record["text_without_whitespace"], 38, INK)
        _page_pair(p, n, assets)
        p.rule(128, 1444, 952, 1444)
        if n == 10:
            p.t(128, 1460, "页面有内容；当前方法未识别图片里的字。", 32, INK)
            # 数字直接取既有实测记录；0是去空白字符数，不是原始raw_text为空串。
            counts = ("去空白字符数（含标点）：文字层 "
                      f"{text_record['non_whitespace_character_count']} / 纯图像 "
                      f"{image_record['non_whitespace_character_count']}")
            p.t(128, 1504, counts, 30, MUTED)
        else:
            p.t(128, 1460, "纯图像页由原页栅格化，非真实扫描件。", 32, MUTED)

    elif n == 11:
        p.tag(128, 422, "处理路线 · 示意", GREEN, SOFT, 32)
        p.tag(582, 422, "本次未运行 OCR", RUST, WARM, 32)
        for top in (530, 880, 1230):
            p.box((156, top, 924, top + 220), SHEET, LINE)
        _picture_icon(p, 206, 573)
        p.t(350, 568, "图片", 44, INK, True)
        p.t(350, 636, "待处理的页面", 32, MUTED)
        p.arrow((540, 750), (540, 858), MUTED, 4, dashed=True)
        p.box((202, 932, 308, 1038), SOFT, LINE, radius=10)
        p.t(255, 985, "OCR", 30, GREEN, True, anchor="mm")
        p.t(350, 918, "光学字符识别", 42, INK, True)
        p.t(350, 984, "把图里的字识别成文字", 32, MUTED)
        p.arrow((540, 1100), (540, 1208), MUTED, 4, dashed=True)
        p.page(202, 1273, 70, 96, blank=True)
        p.d.ellipse((259, 1318, 305, 1364), outline=GREEN, width=4)
        p.rule(298, 1357, 319, 1378, GREEN, 4)
        p.t(350, 1268, "对照原图检查", 42, INK, True)
        p.t(350, 1334, "检查读错、漏字与条件", 32, MUTED)
        p.t(128, 1485, "虚线是处理路线示意，不是本次执行记录。", 30, MUTED)

    elif n == 12:
        p.tag(128, 422, "讲解示意 · 非新增实测样本", GREEN, SOFT, 32)
        p.t(140, 520, "有些扫描外观的 PDF", 42, INK, True)
        p.t(140, 586, "也可能附带文字层", 42, RUST, True)
        # 错位叠层只表达“外观之外可能有文字层”，不画已执行的OCR或识别结果。
        p.box((270, 770, 944, 1160), SOFT, LINE)
        p.t(306, 804, "可能附带的文字层", 38, GREEN, True)
        p.rule(306, 884, 866, 884, LINE, 5)
        p.rule(306, 924, 804, 924, LINE, 5)
        p.box((136, 962, 812, 1340), SHEET, LINE)
        p.t(172, 996, "扫描外观页面", 38, INK, True)
        _picture_icon(p, 172, 1070, 130, 184)
        for y, end in ((1106, 752), (1150, 700), (1194, 752), (1238, 658)):
            p.rule(346, y, end, y, LINE, 5)
        p.note(1460, "不能只凭扫描外观判断是否有可提取文字。", size=32)

    elif n == 13:
        _representation_card(p, 128, 450, source_id)
        _representation_card(p, 572, 450, source_id, image_only=True)
        # 两份表示回到一个来源B，而非产生两张证据票。
        p.rule(318, 774, 318, 862, GREEN, 4)
        p.rule(762, 774, 762, 862, GREEN, 4)
        p.rule(318, 862, 762, 862, GREEN, 4)
        p.arrow((540, 862), (540, 954), GREEN, 4)
        _source_card(p, assets, 980, f"同一来源 {source_id} · 虚构教学资料")
        p.box((128, 1380, 952, 1524), WARM, LINE, radius=14)
        p.t(152, 1402, "同源，不是两份独立证据", 40, RUST, True)
        p.t(152, 1470, "只比较本次样本，不是 PDF 的完整分类。", 30, MUTED)
