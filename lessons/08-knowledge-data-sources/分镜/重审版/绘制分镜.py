"""重绘第八课的十二张关键帧。参照底板和实验 PDF 原页沿用本课留存素材。"""

import argparse
import json
import sys
from pathlib import Path

from PIL import Image, ImageChops

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE.parent / "绘图"))
from render import assets, background
from visual import GREEN, INK, LINE, MUTED, RUST, SHEET, SOFT, WARM, Plate, font


def page_panel(p, picture, top, label, right="原页"):
    """保持两次试验的原页在同一位置，完整保留原始留白和两行正文。"""
    p.box((108, top, 972, top + 422), SHEET, LINE, radius=16)
    p.t(134, top + 27, label, 37, INK, True)
    p.t(942, top + 34, right, 30, MUTED, anchor="rt")
    p.image(picture, (122, top + 78, 958, top + 412))


def label(p, x, y, text, color=GREEN):
    p.t(x, y, text, 32, color, True)


def opening(p, scene_id, data):
    first = scene_id == 1
    record = data["record"]["records"][0 if first else 1]
    page_panel(p, data["pdf_text" if first else "pdf_image"], 458,
               "第一份 PDF" if first else "第二份 PDF")
    p.arrow((540, 908), (540, 1000), MUTED)
    p.box((108, 1032, 972, 1422), SOFT if first else WARM, radius=16)
    label(p, 147, 1076, "程序取出的文字", GREEN if first else RUST)
    p.rule(146, 1141, 935, 1141, LINE)
    if first:
        head, tail = record["raw_text"].splitlines()
        p.t(145, 1207, head, 48)
        p.t(145, 1303, tail, 62, GREEN, True)
    else:
        assert record["raw_text_was_nil"] and record["raw_text"] is None
        p.t(145, 1217, "未取到文字", 73, RUST, True)
        p.t(147, 1345, "原页上仍能看到这句话。", 37, MUTED)


def lesson_question(p):
    label(p, 117, 463, "《知识数据来源》")
    p.box((108, 548, 972, 913), SHEET, LINE, radius=20)
    p.t(151, 630, "你问知识库一个问题，", 61, INK, True)
    p.t(151, 742, "它能拿什么来回答？", 69, INK, True)
    p.arrow((169, 943), (169, 1050), RUST)
    p.page(131, 1100, 119, 160)
    p.t(288, 1107, "查《新版说明》", 54, GREEN, True)
    p.t(288, 1206, "回答问题用到的原始资料", 40, INK)
    p.rule(135, 1339, 938, 1339)
    p.t(138, 1384, "这样的资料就是知识数据来源。", 40, MUTED)


def same_source(p, data):
    label(p, 121, 413, "用新版笔记应用，没网能打开正文吗？")
    page_panel(p, data["pdf_text"], 492, "《新版说明》", "第 1 页")
    p.rule(540, 914, 540, 974, MUTED, 4)
    p.rule(311, 974, 769, 974, MUTED, 4)
    for center, name in [(311, "第一份 PDF"), (769, "第二份 PDF")]:
        p.arrow((center, 974), (center, 1052), MUTED)
        p.box((center - 192, 1095, center + 192, 1338), SOFT, LINE)
        p.page(center - 42, 1130, 84, 93, blank=True)
        p.t(center, 1262, name, 41, INK, True, anchor="mt")
    p.center(1421, "两份文件，出处都是这本说明书。", 39, GREEN)


def storage_types(p, data):
    """上下对照两种内部形态；截图局部放大直接从第二份原页采样。"""
    p.box((108, 449, 972, 881), SOFT, radius=18)
    label(p, 145, 488, "第一份 PDF")
    p.t(145, 571, "按文字保存", 63, INK, True)
    p.box((148, 709, 909, 808), SHEET, LINE, radius=8)
    phrase = data["record"]["expected_text"].partition("，")[2]
    p.t(176, 737, phrase, 47, GREEN)
    caret = round(176 + font(47).getlength(phrase) + 5)
    p.rule(caret, 728, caret, 787, GREEN, 3)
    p.box((108, 938, 972, 1415), SHEET, LINE, radius=18)
    label(p, 145, 975, "第二份 PDF", RUST)
    p.t(145, 1057, "整页存成图片", 63, INK, True)
    p.box((138, 1149, 694, 1372), SHEET, LINE, radius=4)
    p.image(data["pdf_image"], (140, 1151, 692, 1370))
    # 原页的文字像素只作取样，沿笔画放大以示解释，并非 OCR 输出。
    bitmap = data["pdf_image"]
    gray = bitmap.convert("L")
    ink_box = gray.point(lambda value: 255 if value < 128 else 0).getbbox()
    x, y = ink_box[:2]
    source = bitmap.crop((x, y, x + 36, y + 36)).resize((155, 155), Image.Resampling.NEAREST)
    p.t(757, 1162, "局部放大", 29, MUTED)
    p.box((737, 1202, 912, 1378), SOFT, LINE, radius=5)
    p.im.paste(source, (747, 1212))


def ocr(p, data):
    page_panel(p, data["pdf_image"], 417, "第二份 PDF", "原页")
    p.arrow((540, 862), (540, 943), MUTED, dashed=True)
    p.box((109, 968, 971, 1264), SOFT, LINE)
    label(p, 149, 1008, "处理办法 · 示意")
    p.t(149, 1082, "光学字符识别", 61, INK, True)
    p.t(915, 1098, "OCR", 48, GREEN, True, anchor="rt")
    p.t(150, 1184, "识别图里的字，再对照原页核对。", 38, INK)
    p.note(1387, "刚才的 PDF 对照没有运行 OCR。", RUST, 37)


def audio_source(p):
    p.box((108, 475, 972, 1135), SHEET, LINE)
    label(p, 150, 518, "假设有一段开发者答疑录音")
    p.t(149, 615, "回听讲到这项功能的一段", 50, INK, True)
    p.box((148, 763, 929, 977), SOFT, radius=13)
    p.box((370, 775, 727, 965), "#D1E4D8", radius=4)
    p.wave(162, 865, 745, 76, MUTED)
    p.rule(373, 761, 373, 978, RUST, 5)
    p.rule(725, 789, 725, 946, GREEN, 3)
    p.t(373, 1010, "02:18  片段起点（示意）", 32, RUST, True, anchor="mt")
    p.arrow((371, 1154), (371, 1218), RUST)
    p.box((108, 1249, 972, 1440), WARM, radius=16)
    label(p, 146, 1282, "对应片段的转写示例", RUST)
    p.t(146, 1360, "没网的时候，只能看见笔记标题。", 42, INK)


def table_case(p, reveal):
    """同一个格子跨镜锁位；孤格状态不泄露问题和版本。"""
    x1, xm, x2 = 116, 378, 960
    y1, ym, y2 = 679, 865, 1108
    label(p, 122, 518, "假设的功能表")
    p.box((x1, y1, x2, y2), SHEET, LINE, radius=13)
    p.box((xm + 5, ym + 5, x2 - 5, y2 - 5), SOFT if reveal else WARM, radius=8)
    p.rule(x1, ym, x2, ym, LINE, 3)
    p.rule(xm, y1, xm, y2, LINE, 3)
    p.t((xm + x2) // 2, (ym + y2) // 2, "不能", 79, INK if reveal else RUST, True, anchor="mm")
    if reveal:
        p.t(245, 773, "版本", 40, MUTED, True, anchor="mm")
        p.t(668, 773, "能否离线打开正文", 49, GREEN, True, anchor="mm")
        p.t(245, 988, "新版", 56, GREEN, True, anchor="mm")
        p.rule(606, 822, 730, 822, GREEN, 4)
        p.rule(206, 1047, 279, 1047, GREEN, 4)
        p.center(1242, "新版不能离线打开正文。", 55, INK, True)
    else:
        p.center(1242, "不能做什么？", 61, INK, True)


def back_to_page(p, data):
    p.box((108, 400, 972, 500), SOFT, radius=12)
    p.t(141, 431, "提问的人用的是新版", 42, GREEN, True)
    page_panel(p, data["pdf_text"], 543, "《新版说明》", "第 1 页")
    phrase = data["record"]["expected_text"].partition("，")[2]
    p.box((108, 986, 972, 1138), SOFT, radius=15)
    p.t(145, 1031, phrase, 50, GREEN, True)
    p.box((108, 1214, 972, 1445), SHEET, LINE, radius=15)
    label(p, 145, 1254, "上节课的《旧版说明》", MUTED)
    p.t(145, 1343, "离线时可以查看已下载的笔记", 46, INK)


def other_sources(p):
    p.box((108, 431, 972, 750), SHEET, LINE)
    p.t(146, 464, "网页", 48, INK, True)
    p.box((341, 456, 930, 525), SOFT, radius=8)
    p.t(370, 477, "原网页的网址", 30, MUTED)
    p.rule(150, 556, 929, 556)
    p.box((149, 591, 439, 659), "#D1E4D8", radius=4)
    p.t(167, 607, "相关的那段正文", 36, GREEN, True)
    p.rule(153, 701, 749, 701)
    p.box((108, 791, 972, 1170), SHEET, LINE)
    p.t(146, 826, "操作视频", 52, INK, True)
    p.rule(150, 917, 929, 917)
    p.box((149, 946, 386, 1071), SOFT, radius=8)
    p.t(175, 967, "设置", 34, INK, True)
    p.d.polygon(((286,1002),(295,1041),(304,1027),(321,1022)), fill=GREEN)
    p.t(438, 955, "把画面里的动作写下来", 37, GREEN, True)
    p.t(438, 1024, "画面示例 · 点开设置", 33, MUTED)
    p.rule(153, 1126, 919, 1126)
    p.d.ellipse((461, 1117, 479, 1135), fill=RUST)
    p.t(470, 1070, "00:42（示意）", 29, RUST, True, anchor="mt")
    p.box((108, 1243, 972, 1458), WARM, radius=14)
    label(p, 146, 1277, "入库前", RUST)
    p.t(146, 1352, "有权使用吗？谁可以查？", 45, INK, True)


def finding(p, data):
    head, tail = data["record"]["records"][0]["raw_text"].splitlines()
    p.box((108, 458, 972, 856), SOFT, radius=18)
    label(p, 146, 498, "在程序提取的文字里找")
    p.t(145, 610, head, 49)
    p.t(145, 722, tail, 58, GREEN, True)
    p.arrow((540, 891), (540, 987), MUTED)
    p.box((108, 1015, 972, 1262), SHEET, LINE)
    p.t(147, 1061, "《新版说明》", 56, INK, True)
    p.t(147, 1174, "新版", 37, GREEN, True)
    p.t(906, 1174, "第 1 页", 37, INK, True, anchor="rt")
    p.rule(121, 1356, 954, 1356)
    label(p, 130, 1400, "下一课")
    p.t(310, 1394, "从 PDF 和 Word 里取正文", 41, INK)


def draw(scene, grid, data):
    scene_id = int(scene["id"])
    if scene_id <= 6:
        section = "PDF 读取实验" if scene_id != 4 else "第八课"
    elif scene_id in (7, 8, 9):
        section = "录音与表格"
    else:
        section = "回查出处"
    p = Plate(grid, {**scene, "id": scene_id, "section": section}, 12)
    if scene_id <= 2:
        opening(p, scene_id, data)
    elif scene_id == 3:
        storage_types(p, data)
    elif scene_id == 4:
        lesson_question(p)
    elif scene_id == 5:
        same_source(p, data)
    elif scene_id == 6:
        ocr(p, data)
    elif scene_id == 7:
        audio_source(p)
    elif scene_id in (8, 9):
        table_case(p, reveal=scene_id == 9)
    elif scene_id == 10:
        back_to_page(p, data)
    elif scene_id == 11:
        other_sources(p)
    else:
        finding(p, data)
    if p.issues:
        raise ValueError(f"{scene_id:02d} 存在文字边界问题：{p.issues}")
    return p.im


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--first", action="store_true", help="只导出首镜以核对底板")
    parser.add_argument("--verify", action="store_true", help="逐像素比较交付图，不写文件")
    args = parser.parse_args()
    manifest = json.loads((HERE / "镜头数据.json").read_text())
    scenes = manifest["scenes"] if isinstance(manifest, dict) else manifest
    if [s["id"] for s in scenes] != [f"{n:02d}" for n in range(1, 13)]:
        raise ValueError("需要连续的十二镜")
    grid, data = background(verify=True), assets()
    for scene in scenes[:1] if args.first else scenes:
        frame = draw(scene, grid, data)
        path = HERE / f"{scene['id']}.png"
        if args.verify:
            with Image.open(path) as saved:
                if saved.size != (1080, 1920) or ImageChops.difference(saved.convert("RGB"), frame).getbbox():
                    raise ValueError(f"重绘结果不同：{path.name}")
        else:
            frame.save(path)


if __name__ == "__main__":
    main()
