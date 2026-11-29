"""生成第四课七平台封面。运行 python3 lessons/04-embedding-models/封面设计/render.py。"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps


HERE = Path(__file__).resolve().parent
OUTPUT = HERE.parent / "发布素材"
FONT = "/System/Library/Fonts/Hiragino Sans GB.ttc"
NAVY, IVORY, ORANGE = "#131936", "#fff1d5", "#ff753d"
WECHAT = "03-微信视频号/封面.jpg"
# 各平台沿用第三课画幅和列表展示时的中心安全高度。
FORMATS = (
    ("01-抖音/封面.jpg", 1080, 1440, 1080),
    ("01-抖音/横版封面-4比3.jpg", 1200, 900, 675),
    ("02-小红书/封面.jpg", 1080, 1440, 1080),
    (WECHAT, 1080, 1440, 1152),
    ("04-快手/封面.jpg", 1080, 1920, 1440),
    ("05-B站/封面.jpg", 1200, 900, 675),
    ("06-YouTube/封面.jpg", 3840, 2160, 2160),
    ("07-TikTok/封面.jpg", 1080, 1920, 1350),
)


def font(size):
    return ImageFont.truetype(FONT, round(size), index=2)


def art_panel(art, size, inset):
    """用原图边缘的纸面延伸底色，完整保留笔记、说明书和放大镜。"""
    width, height = size
    paper = art.crop((0, 0, art.width, max(1, art.height // 18)))
    panel = ImageOps.fit(paper, size, Image.Resampling.LANCZOS)
    panel = panel.filter(ImageFilter.GaussianBlur(max(5, round(width * .025))))
    bounds = (round(width * inset), round(height * .96))
    detail = ImageOps.contain(art, bounds, Image.Resampling.LANCZOS)
    dx, dy = (width - detail.width) // 2, (height - detail.height) // 2
    bleed = max(2, round(min(detail.size) * .027))
    mask = Image.new("L", detail.size, 0)
    ImageDraw.Draw(mask).rectangle((bleed, bleed, detail.width - bleed, detail.height - bleed), fill=255)
    panel.paste(detail, (dx, dy), mask.filter(ImageFilter.GaussianBlur(bleed / 2)))
    return panel


def make_cover(art, entry):
    name, width, height, safe_height = entry
    vertical = height > width
    wechat = name == WECHAT
    panel_width = width if vertical else round(width * .51)
    margin = 146 if wechat else round(panel_width * .066)
    usable = panel_width - 2 * margin
    unit = usable / .868
    safe_top = (height - safe_height) // 2

    mast = font(unit * (.050 if wechat else .046))
    headline = font(unit * (.137 if wechat else .154))
    question = "谁排第一？"
    while headline.getlength(question) > usable:
        headline = font(headline.size - 1)
    course = font(unit * (.064 if wechat else .068))
    mast_y = safe_top + (round(unit * .028) if vertical else (safe_height - round(unit * .62)) // 2)
    top_y = mast_y + round(unit * (.080 if wechat else .12))
    next_y = top_y + round(headline.size * (1.10 if wechat else 1.12))
    course_y = next_y + round(headline.size * (1.12 if wechat else 1.33))
    edge = course_y + course.size + round(unit * (.078 if wechat else .072))
    box = (0, edge, width, height) if vertical else (panel_width, 0, width, height)
    art_width, art_height = box[2] - box[0], box[3] - box[1]
    inset = .84 if wechat else (.96 if vertical else 1.0)
    canvas = Image.new("RGB", (width, height), NAVY)
    canvas.paste(art_panel(art, (art_width, art_height), inset), box[:2])
    draw = ImageDraw.Draw(canvas)

    def label(x, y, value, face, color, anchor="lt"):
        left, top, right, bottom = draw.textbbox((x, y), value, font=face, anchor=anchor)
        if left < (130 if wechat else 0) or right > panel_width - (130 if wechat else 0):
            raise ValueError(f"{name} 的 {value} 超出文字安全宽度")
        if top < safe_top or bottom > min(safe_top + safe_height, height * .44 if wechat else height):
            raise ValueError(f"{name} 的 {value} 超出文字安全高度")
        draw.text((x, y), value, font=face, fill=color, anchor=anchor)

    label(margin, mast_y, "知识库实战学习", mast, IVORY)
    label(panel_width - margin, mast_y, "第 04 课", mast, IVORY, "rt")
    label(margin, top_y, "换个模型，", headline, IVORY)
    label(margin, next_y, question, headline, ORANGE)
    rule_w = round(unit * .057)
    rule_y = course_y + round(course.size * .46)
    draw.rectangle((margin, rule_y, margin + rule_w, rule_y + round(unit * .006)), fill=ORANGE)
    label(margin + rule_w + round(unit * .022), course_y, "Embedding 模型", course, IVORY)
    return canvas


def reviews():
    with Image.open(OUTPUT / WECHAT) as original:
        home = ImageOps.fit(original, (134, 178), Image.Resampling.LANCZOS)
        share = ImageOps.fit(original, (192, 256), Image.Resampling.LANCZOS).convert("RGBA")
    overlay = Image.new("RGBA", share.size)
    icon = ImageDraw.Draw(overlay)
    icon.ellipse((78, 110, 114, 146), fill=(0, 0, 0, 130))
    icon.polygon(((92, 120), (92, 136), (105, 128)), fill=(255, 255, 255, 245))
    home.save(HERE / "视频号-主页卡片-本地模拟.jpg", quality=95, subsampling=0)
    Image.alpha_composite(share, overlay).convert("RGB").save(
        HERE / "视频号-分享卡片-本地模拟.jpg", quality=95, subsampling=0)

    sheet = Image.new("RGB", (1600, 1160), "#f1f0ed")
    draw = ImageDraw.Draw(sheet)
    for i, (name, width, height, _) in enumerate(FORMATS):
        x, y = i % 4 * 400, i // 4 * 580
        label = name.split("/")[0].split("-", 1)[1]
        if label == "抖音":
            label += " · 横版" if "横版" in name else " · 竖版"
        draw.text((x + 24, y + 15), label, font=font(24), fill=NAVY)
        draw.text((x + 24, y + 49), f"{width} × {height}", font=font(17), fill="#525866")
        with Image.open(OUTPUT / name) as cover:
            thumb = ImageOps.contain(cover, (352, 475), Image.Resampling.LANCZOS)
        sheet.paste(thumb, (x + (400 - thumb.width) // 2, y + 80 + (475 - thumb.height) // 2))
    sheet.save(HERE / "七平台封面联系表-本地审阅.jpg", quality=94, subsampling=0)


if __name__ == "__main__":
    with Image.open(HERE.parent / "分镜" / "笔记与说明书.jpg") as source:
        art = source.convert("RGB")
    for entry in FORMATS:
        path = OUTPUT / entry[0]
        path.parent.mkdir(parents=True, exist_ok=True)
        make_cover(art, entry).save(path, quality=92, subsampling=0, optimize=True)
    reviews()
