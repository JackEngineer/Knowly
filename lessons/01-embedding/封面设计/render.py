"""在 macOS 上运行 python3 render.py，以 Pillow 输出七个平台的系列封面。"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

HERE = Path(__file__).resolve().parent
SERIES = "知识库实战学习"
ISSUE = "第 01 课"
TITLE = "文字如何变成向量"
QUESTION = ("我问一句，", "知识库怎么知道", "该找哪段资料？")
FONT = "/System/Library/Fonts/Hiragino Sans GB.ttc"
NAVY, IVORY, ORANGE = "#131936", "#fff1d5", "#ff753d"
WECHAT_COVER = "03-微信视频号/封面.jpg"
# 发布素材下的文件名、上传宽高、居中裁切后的预览高度。
FORMATS = (
    ("01-抖音/封面.jpg", 1080, 1440, 1080),
    ("01-抖音/横版封面-4比3.jpg", 1200, 900, 675),
    ("02-小红书/封面.jpg", 1080, 1440, 1080),
    (WECHAT_COVER, 1080, 1440, 1152),
    ("04-快手/封面.jpg", 1080, 1920, 1440),
    ("05-B站/封面.jpg", 1200, 900, 675),
    ("06-YouTube/封面.jpg", 1920, 1080, 1080),
    ("07-TikTok/封面.jpg", 1080, 1920, 1350),
)


def wechat_art_panel(art, width, height):
    # 取原图上方的空白纸面补两侧，让缩小后的纸雕仍在连续的纸面上。
    inner_width = round(width * .70)
    picture = ImageOps.fit(art, (inner_width, height), Image.Resampling.LANCZOS)
    left = (width - inner_width) // 2
    right = width - inner_width - left
    paper = art.crop((0, 0, art.width, art.height // 7)).transpose(Image.Transpose.ROTATE_90)
    panel = Image.new("RGB", (width, height))
    panel.paste(ImageOps.fit(paper, (left, height)), (0, 0))
    panel.paste(picture, (left, 0))
    panel.paste(ImageOps.fit(ImageOps.mirror(paper), (right, height)), (left + inner_width, 0))
    return panel


def make_cover(art, width, height, safe_height, *, wechat_card=False):
    vertical = height > width
    # 横版把插画收在右侧；竖版留出下半幅，让纸张与橙色段落都看得清。
    unit = width if vertical else round(width * .60)
    if wechat_card:
        unit = round(width * .84)
    origin = (width - unit) // 2 if vertical else 0
    margin = round(unit * .066)
    safe_top = (height - safe_height) // 2
    safe_bottom = safe_top + safe_height

    def font(ratio):
        return ImageFont.truetype(FONT, round(unit * ratio), index=2)

    masthead = font(.042 if vertical else .052)
    opening = font(.086)
    headline = font(.124)
    course = font(.055 if vertical else .064)
    masthead_y = (safe_top + round(unit * .028) if vertical
                  else (height - round(unit * .68)) // 2)
    if wechat_card:
        # 缩略图中保留页眉和课名字号，课名放在分享卡中央播放键上方。
        masthead = font(.05)
        course = font(.063)
        line_steps = (.079, .098, .132, .134)
    else:
        line_steps = (.096, .106, .142, .177)
    to_opening, to_middle, to_last, to_course = (round(unit * step) for step in line_steps)
    opening_y = masthead_y + to_opening
    middle_y = opening_y + to_middle
    last_y = middle_y + to_last
    course_y = last_y + to_course
    edge = course_y + round(unit * .105)
    box = (0, edge, width, height) if vertical else (unit, 0, width, height)

    canvas = Image.new("RGB", (width, height), NAVY)
    art_w, art_h = box[2] - box[0], box[3] - box[1]
    if wechat_card:
        panel = wechat_art_panel(art, art_w, art_h)
    elif art_h <= art_w:
        panel = ImageOps.fit(art, (art_w, art_h), Image.Resampling.LANCZOS, centering=(.5, .49))
    else:
        # 横版让被抽出的段落占满右栏，两端用原图的空白纸面延展。
        panel_height = art_w if vertical else min(art_h, round(art_w * 1.16))
        detail = ImageOps.fit(art, (art_w, panel_height), Image.Resampling.LANCZOS)
        panel = Image.new("RGB", (art_w, art_h))
        above = (art_h - panel_height) // 2
        below = art_h - panel_height - above
        band = max(1, art_w // 20)
        if above:
            panel.paste(ImageOps.flip(detail.crop((0, 0, art_w, band))).resize((art_w, above)), (0, 0))
        panel.paste(detail, (0, above))
        if below:
            strip = detail.crop((0, panel_height - band, art_w, panel_height))
            panel.paste(ImageOps.flip(strip).resize((art_w, below)), (0, above + panel_height))
    canvas.paste(panel, box[:2])
    draw = ImageDraw.Draw(canvas)
    safe_left = round(width * .12) if wechat_card else origin
    safe_right = width - safe_left if wechat_card else origin + unit
    text_bottom = round(height * .44) if wechat_card else safe_bottom

    def label(x, y, value, font, color, anchor="lt"):
        x += origin
        bounds = draw.textbbox((x, y), value, font=font, anchor=anchor)
        if not (safe_left <= bounds[0] and bounds[2] <= safe_right and
                safe_top <= bounds[1] and bounds[3] <= text_bottom):
            raise ValueError(f"{width}×{height} 预览会裁掉“{value}”")
        draw.text((x, y), value, font=font, fill=color, anchor=anchor)

    label(margin, masthead_y, SERIES, masthead, IVORY)
    label(unit - margin, masthead_y, ISSUE, masthead, IVORY, "rt")
    label(margin, opening_y, QUESTION[0], opening, IVORY)
    label(margin, middle_y, QUESTION[1], headline, IVORY)
    label(margin, last_y, QUESTION[2], headline, ORANGE)
    rule_w = round(unit * .057)
    rule_y = course_y + round(course.size * .46)
    draw.rectangle((origin + margin, rule_y, origin + margin + rule_w, rule_y + round(unit * .006)), fill=ORANGE)
    label(margin + rule_w + round(unit * .022), course_y, TITLE, course, IVORY)
    return canvas


if __name__ == "__main__":
    with Image.open(HERE / "主图.jpg") as image:
        art = image.convert("RGB")
    for filename, width, height, safe_height in FORMATS:
        cover = make_cover(art, width, height, safe_height, wechat_card=filename == WECHAT_COVER)
        output = HERE.parent / "发布素材" / filename
        cover.save(output, quality=94, subsampling=0, optimize=True)
