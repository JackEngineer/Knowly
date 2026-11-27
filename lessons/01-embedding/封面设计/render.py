"""在 macOS 上运行 python3 render.py，以 Pillow 输出七个平台的系列封面。"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

HERE = Path(__file__).resolve().parent
SERIES = "知识库实战学习"
ISSUE = "第 01 课"
TITLE = ("文字如何", "变成向量")
TOPIC = "文本嵌入 / Embedding"
FONT = "/System/Library/Fonts/Hiragino Sans GB.ttc"
NAVY, IVORY, ORANGE = "#131936", "#fff1d5", "#ff753d"
# 平台、上传宽高、封面中心区域的预览高度。
FORMATS = (
    ("01-抖音", 1080, 1440, 1080),
    ("02-小红书", 1080, 1440, 1080),
    ("03-微信视频号", 1080, 1260, 1080),
    ("04-快手", 1080, 1920, 1440),
    ("05-B站", 1200, 900, 675),
    ("06-YouTube", 1920, 1080, 1080),
    ("07-TikTok", 1080, 1920, 1350),
)


def make_cover(art, width, height, safe_height):
    vertical = height > width
    unit = width if vertical else round(width * .53)
    margin = round(unit * .068)
    safe_top = (height - safe_height) // 2
    safe_bottom = safe_top + safe_height
    cap = round(unit * (.155 if vertical else .198))
    if vertical:
        # 视频号的近方形画面也给模型插画留出上下边距。
        cap = min(cap, round((height - safe_top - .84 * width) * .5))
    title_font = ImageFont.truetype(FONT, cap, index=2)
    available = unit - 2 * margin
    cap = min(cap, int(cap * available / max(title_font.getlength(s) for s in TITLE)))
    title_font = ImageFont.truetype(FONT, cap, index=2)
    small = ImageFont.truetype(FONT, round(unit * (.035 if vertical else .048)), index=2)
    topic = ImageFont.truetype(FONT, round(unit * (.038 if vertical else .051)), index=2)

    top = safe_top + round(unit * .024) if vertical else round((height - unit * .685) / 2)
    first = top + round(unit * (.070 if vertical else .134))
    second = first + round(cap * (1.01 if vertical else 1.04))
    subtitle_y = second + cap + round(unit * (.014 if vertical else .042))
    edge = subtitle_y + topic.size + round(unit * .040)
    box = (0, edge, width, height) if vertical else (unit, 0, width, height)

    canvas = Image.new("RGB", (width, height), NAVY)
    art_w, art_h = box[2] - box[0], box[3] - box[1]
    if art_h <= art_w:
        panel = ImageOps.fit(art, (art_w, art_h), Image.Resampling.LANCZOS, centering=(.5, .49))
    else:
        # 窄横版右侧可保留整幅插画，顶底少量延展原图边缘的纸面背景。
        square = art.resize((art_w, art_w), Image.Resampling.LANCZOS)
        panel = Image.new("RGB", (art_w, art_h))
        above = (art_h - art_w) // 2
        below = art_h - art_w - above
        band = max(1, art_w // 20)
        if above:
            panel.paste(ImageOps.flip(square.crop((0, 0, art_w, band))).resize((art_w, above)), (0, 0))
        panel.paste(square, (0, above))
        if below:
            strip = square.crop((0, art_w - band, art_w, art_w))
            panel.paste(ImageOps.flip(strip).resize((art_w, below)), (0, above + art_w))
    canvas.paste(panel, box[:2])
    draw = ImageDraw.Draw(canvas)

    def label(x, y, value, font, color, anchor="lt"):
        bounds = draw.textbbox((x, y), value, font=font, anchor=anchor)
        if not (0 <= bounds[0] and bounds[2] <= width and safe_top <= bounds[1] and bounds[3] <= safe_bottom):
            raise ValueError(f"{width}×{height} 预览会裁掉“{value}”")
        draw.text((x, y), value, font=font, fill=color, anchor=anchor)

    label(margin, top, SERIES, small, IVORY)
    label(unit - margin, top, ISSUE, small, IVORY, "rt")
    label(margin, first, TITLE[0], title_font, IVORY)
    label(margin, second, TITLE[1], title_font, IVORY)
    stroke = max(4, round(unit * .006))
    rule_w = round(unit * .067)
    rule_y = subtitle_y + topic.size // 2
    draw.rectangle((margin, rule_y, margin + rule_w, rule_y + stroke), fill=ORANGE)
    label(margin + rule_w + round(unit * .020), subtitle_y, TOPIC, topic, ORANGE)
    return canvas


if __name__ == "__main__":
    with Image.open(HERE / "主图.jpg") as image:
        art = image.convert("RGB")
    for platform, width, height, safe_height in FORMATS:
        cover = make_cover(art, width, height, safe_height)
        output = HERE.parent / "发布素材" / platform / "封面.jpg"
        cover.save(output, quality=94, subsampling=0, optimize=True)
