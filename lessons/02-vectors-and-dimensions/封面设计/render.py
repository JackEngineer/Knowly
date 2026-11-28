"""用第二课主图生成各平台封面和视频号卡片本地模拟图。

从仓库根目录运行：python3 lessons/02-vectors-and-dimensions/封面设计/render.py
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps


HERE = Path(__file__).resolve().parent
OUTPUT = HERE.parent / "发布素材"
SERIES = "知识库实战学习"
ISSUE = "第 02 课"
TITLE = "向量与维度"
QUESTION = ("同样是 640 维，", "两组向量", "能直接比较吗？")
FONT = "/System/Library/Fonts/Hiragino Sans GB.ttc"
NAVY, IVORY, ORANGE = "#131936", "#fff1d5", "#ff753d"
WECHAT_COVER = "03-微信视频号/封面.jpg"

# 文件名、成品宽高、中心预览范围的高度。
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


def padded_art_panel(art, width, height, max_width_ratio):
    """取纯纸面延展背景，缩小主图并柔化边缘，保留卡片上下留白。"""
    size = min(round(width * max_width_ratio), round(height * 0.96))
    picture = ImageOps.fit(art, (size, size), Image.Resampling.LANCZOS)
    # 顶部 1/12 为无插画的纸面，避免把卡片边缘拉进背景。
    paper = art.crop((0, 0, art.width, max(1, art.height // 12)))
    panel = ImageOps.fit(paper, (width, height), Image.Resampling.LANCZOS)
    panel = panel.filter(ImageFilter.GaussianBlur(round(width * 0.025)))
    # 主图边沿仅含纸面，羽化以消除不同取样区域的拼接线。
    mask = Image.new("L", (size, size), 0)
    inset = max(1, round(size * 0.035))
    ImageDraw.Draw(mask).rounded_rectangle((inset, inset, size - inset, size - inset),
                                          radius=inset, fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(max(1, round(size * 0.025))))
    panel.paste(picture, ((width - size) // 2, (height - size) // 2), mask)
    return panel


def art_panel(art, width, height, *, wechat_card):
    if wechat_card:
        return padded_art_panel(art, width, height, 0.60)
    if height <= width:
        # 3:4 竖封面的插画区较矮，保留两张地图全貌，避免居中裁切。
        return padded_art_panel(art, width, height, 0.80)

    # 横幅较窄时，让完整主体在中间，边缘用纸面延展。
    panel_height = min(height, round(width * 1.16))
    detail = ImageOps.fit(art, (width, panel_height), Image.Resampling.LANCZOS)
    panel = Image.new("RGB", (width, height))
    above = (height - panel_height) // 2
    below = height - panel_height - above
    band = max(1, width // 20)
    if above:
        panel.paste(ImageOps.flip(detail.crop((0, 0, width, band))).resize((width, above)), (0, 0))
    panel.paste(detail, (0, above))
    if below:
        strip = detail.crop((0, panel_height - band, width, panel_height))
        panel.paste(ImageOps.flip(strip).resize((width, below)), (0, above + panel_height))
    return panel


def make_cover(art, width, height, safe_height, *, wechat_card=False):
    vertical = height > width
    unit = width if vertical else round(width * 0.60)
    if wechat_card:
        unit = round(width * 0.84)
    origin = (width - unit) // 2 if vertical else 0
    margin = round(unit * 0.066)
    safe_top = (height - safe_height) // 2
    safe_bottom = safe_top + safe_height
    text_bottom = round(height * 0.44) if wechat_card else safe_bottom
    safe_left = max(130, round(width * 0.12)) if wechat_card else origin
    safe_right = width - safe_left if wechat_card else origin + unit
    left_x = origin + margin
    right_x = origin + unit - margin
    available = safe_right - left_x

    def font(ratio):
        return ImageFont.truetype(FONT, round(unit * ratio), index=2)

    def fit_font(text, preferred, max_width):
        size = preferred.size
        while size > 1:
            candidate = ImageFont.truetype(FONT, size, index=2)
            left, _, right, _ = candidate.getbbox(text)
            if right - left <= max_width:
                return candidate
            size -= 1
        raise ValueError(f"文字放不进封面：{text}")

    masthead = font(0.05 if wechat_card else (0.042 if vertical else 0.052))
    opening = fit_font(QUESTION[0], font(0.086), available)
    headline = font(0.124)
    # 两行标题统一字号，避免长问句压出安全区。
    headline = fit_font(QUESTION[1], headline, available)
    headline = fit_font(QUESTION[2], headline, available)
    course = font(0.063 if wechat_card else (0.055 if vertical else 0.064))
    masthead_y = (safe_top + round(unit * 0.028) if vertical
                  else (height - round(unit * 0.68)) // 2)
    steps = (0.079, 0.098, 0.132, 0.134) if wechat_card else (0.096, 0.106, 0.142, 0.177)
    to_opening, to_middle, to_last, to_course = (round(unit * step) for step in steps)
    opening_y = masthead_y + to_opening
    middle_y = opening_y + to_middle
    last_y = middle_y + to_last
    course_y = last_y + to_course
    edge = course_y + round(unit * 0.105)
    box = (0, edge, width, height) if vertical else (unit, 0, width, height)

    canvas = Image.new("RGB", (width, height), NAVY)
    canvas.paste(art_panel(art, box[2] - box[0], box[3] - box[1], wechat_card=wechat_card), box[:2])
    draw = ImageDraw.Draw(canvas)

    def label(x, y, value, face, color, anchor="lt"):
        bounds = draw.textbbox((x, y), value, font=face, anchor=anchor)
        if not (safe_left <= bounds[0] and bounds[2] <= safe_right
                and safe_top <= bounds[1] and bounds[3] <= text_bottom):
            raise ValueError(f"{width}×{height} 安全区放不下“{value}”：{bounds}")
        draw.text((x, y), value, font=face, fill=color, anchor=anchor)

    label(left_x, masthead_y, SERIES, masthead, IVORY)
    label(right_x, masthead_y, ISSUE, masthead, IVORY, "rt")
    label(left_x, opening_y, QUESTION[0], opening, IVORY)
    label(left_x, middle_y, QUESTION[1], headline, IVORY)
    label(left_x, last_y, QUESTION[2], headline, ORANGE)
    rule_w = round(unit * 0.057)
    rule_y = course_y + round(course.size * 0.46)
    draw.rectangle((left_x, rule_y, left_x + rule_w, rule_y + round(unit * 0.006)), fill=ORANGE)
    label(left_x + rule_w + round(unit * 0.022), course_y, TITLE, course, IVORY)
    return canvas


def make_wechat_previews(cover):
    """按参考卡片尺寸模拟；上传平台后的实际裁切仍需另行核对。"""
    home = ImageOps.fit(cover, (134, 178), Image.Resampling.LANCZOS)
    share = ImageOps.fit(cover, (192, 256), Image.Resampling.LANCZOS).convert("RGBA")
    # 播放键只用于模拟分享卡片遮挡，不写进上传用封面。
    mask = Image.new("RGBA", share.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(mask)
    cx, cy, radius = 96, 128, 18
    draw.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=(0, 0, 0, 130))
    draw.polygon(((cx - 4, cy - 8), (cx - 4, cy + 8), (cx + 9, cy)), fill=(255, 255, 255, 245))
    share = Image.alpha_composite(share, mask).convert("RGB")
    home.save(HERE / "视频号-主页卡片-本地模拟.jpg", quality=95, subsampling=0)
    share.save(HERE / "视频号-分享卡片-本地模拟.jpg", quality=95, subsampling=0)


def make_contact_sheet():
    """按原比例排放八张成品，供本地一次审阅。"""
    sheet = Image.new("RGB", (1600, 1160), "#f1f0ed")
    draw = ImageDraw.Draw(sheet)
    title_font = ImageFont.truetype(FONT, 24, index=2)
    note_font = ImageFont.truetype(FONT, 17, index=2)
    for index, (name, width, height, _) in enumerate(FORMATS):
        column, row = index % 4, index // 4
        x, y = column * 400, row * 580
        label = name.split("/")[0].split("-", 1)[-1]
        if "横版" in name:
            label += " · 横版"
        elif label == "抖音":
            label += " · 竖版"
        draw.text((x + 24, y + 15), label, font=title_font, fill=NAVY)
        draw.text((x + 24, y + 49), f"{width} × {height}", font=note_font, fill="#525866")
        with Image.open(OUTPUT / name) as original:
            thumbnail = original.convert("RGB")
            thumbnail.thumbnail((352, 475), Image.Resampling.LANCZOS)
        sheet.paste(thumbnail, (x + (400 - thumbnail.width) // 2,
                                y + 80 + (475 - thumbnail.height) // 2))
    sheet.save(HERE / "七平台封面联系表-本地审阅.jpg", quality=94, subsampling=0)


def main():
    with Image.open(HERE / "主图.png") as image:
        art = image.convert("RGB")
    for filename, width, height, safe_height in FORMATS:
        cover = make_cover(art, width, height, safe_height, wechat_card=filename == WECHAT_COVER)
        output = OUTPUT / filename
        output.parent.mkdir(parents=True, exist_ok=True)
        cover.save(output, quality=94, subsampling=0, optimize=True)
        if filename == WECHAT_COVER:
            # 从最终 JPG 重载，避免模拟图和交付图出现色彩或裁切差异。
            with Image.open(output) as rendered:
                make_wechat_previews(rendered.convert("RGB"))
    make_contact_sheet()


if __name__ == "__main__":
    main()
