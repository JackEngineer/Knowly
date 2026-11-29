"""按系列版式生成第五课的八张封面与三张审阅图。"""

from pathlib import Path
from runpy import run_path

from PIL import Image, ImageDraw, ImageOps


HERE = Path(__file__).resolve().parent
COURSE = HERE.parent
OUTPUT = COURSE / "发布素材"
ART = COURSE / "分镜" / "问句与帮助文档.jpg"
template = run_path(str(COURSE.parent / "04-embedding-models" / "封面设计" / "render.py"))
FORMATS = template["FORMATS"]
WECHAT = template["WECHAT"]
NAVY, IVORY, ORANGE = (template[color] for color in ("NAVY", "IVORY", "ORANGE"))
art_panel = template["art_panel"]
font = template["font"]

SERIES = "知识库实战学习"
LESSON = "第 05 课"
HEADLINE = ("换个说法，", "还能搜到吗？")
COURSE_TITLE = "语义检索与关键词检索"


def fit_font(size, strings, width):
    face = font(size)
    while any(face.getlength(text) > width for text in strings):
        face = font(face.size - 1)
    return face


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
    headline = fit_font(unit * (.137 if wechat else .154), HEADLINE, usable)
    rule_width = round(unit * .057)
    course_x = margin + rule_width + round(unit * .022)
    course = fit_font(unit * (.064 if wechat else .068), (COURSE_TITLE,), panel_width - margin - course_x)

    mast_y = safe_top + (round(unit * .028) if vertical else (safe_height - round(unit * .62)) // 2)
    top_y = mast_y + round(unit * (.080 if wechat else .12))
    next_y = top_y + round(headline.size * (1.10 if wechat else 1.12))
    course_y = next_y + round(headline.size * (1.12 if wechat else 1.33))
    edge = course_y + course.size + round(unit * (.078 if wechat else .072))

    canvas = Image.new("RGB", (width, height), NAVY)
    if vertical:
        canvas.paste(art_panel(art, (width, height - edge), .82 if wechat else .96), (0, edge))
    else:
        canvas.paste(art_panel(art, (width - panel_width, height), 1), (panel_width, 0))
    draw = ImageDraw.Draw(canvas)
    side = 130 if wechat else 0
    bottom = min(safe_top + safe_height, height * .44) if wechat else safe_top + safe_height

    def write(x, y, value, face, color, anchor="lt"):
        left, top, right, lower = draw.textbbox((x, y), value, font=face, anchor=anchor)
        if left < side or right > panel_width - side or top < safe_top or lower > bottom:
            raise ValueError(f"{name} 的 {value} 超出文字安全区")
        draw.text((x, y), value, font=face, fill=color, anchor=anchor)

    write(margin, mast_y, SERIES, mast, IVORY)
    write(panel_width - margin, mast_y, LESSON, mast, IVORY, "rt")
    write(margin, top_y, HEADLINE[0], headline, IVORY)
    write(margin, next_y, HEADLINE[1], headline, ORANGE)
    rule_y = course_y + round(course.size * .46)
    draw.rectangle((margin, rule_y, margin + rule_width, rule_y + round(unit * .006)), fill=ORANGE)
    write(course_x, course_y, COURSE_TITLE, course, IVORY)
    return canvas


def make_wechat_reviews(output, review_directory):
    with Image.open(output / WECHAT) as cover:
        home = ImageOps.fit(cover, (134, 178), Image.Resampling.LANCZOS)
        share = ImageOps.fit(cover, (192, 256), Image.Resampling.LANCZOS).convert("RGBA")

    overlay = Image.new("RGBA", share.size)
    icon = ImageDraw.Draw(overlay)
    icon.ellipse((78, 110, 114, 146), fill=(0, 0, 0, 130))
    icon.polygon(((92, 120), (92, 136), (105, 128)), fill=(255, 255, 255, 245))
    home.save(review_directory / "视频号-主页卡片-本地模拟.jpg", quality=95, subsampling=0)
    Image.alpha_composite(share, overlay).convert("RGB").save(
        review_directory / "视频号-分享卡片-本地模拟.jpg", quality=95, subsampling=0
    )


def make_contact_sheet(output, review_directory):
    sheet = Image.new("RGB", (1600, 1160), "#f1f0ed")
    draw = ImageDraw.Draw(sheet)
    for i, (name, width, height, _) in enumerate(FORMATS):
        x, y = i % 4 * 400, i // 4 * 580
        label = name.split("/")[0].split("-", 1)[1]
        if label == "抖音":
            label += " · 横版" if "横版" in name else " · 竖版"
        draw.text((x + 24, y + 15), label, font=font(24), fill=NAVY)
        draw.text((x + 24, y + 49), f"{width} × {height}", font=font(17), fill="#525866")
        with Image.open(output / name) as cover:
            thumb = ImageOps.contain(cover, (352, 475), Image.Resampling.LANCZOS)
        sheet.paste(thumb, (x + (400 - thumb.width) // 2, y + 80 + (475 - thumb.height) // 2))
    sheet.save(review_directory / "七平台封面联系表-本地审阅.jpg", quality=94, subsampling=0)


def render(output=OUTPUT, review_directory=HERE):
    with Image.open(ART) as source:
        art = source.convert("RGB")
    for entry in FORMATS:
        path = output / entry[0]
        path.parent.mkdir(parents=True, exist_ok=True)
        make_cover(art, entry).save(path, quality=92, subsampling=0, optimize=True)
    review_directory.mkdir(parents=True, exist_ok=True)
    make_wechat_reviews(output, review_directory)
    make_contact_sheet(output, review_directory)


if __name__ == "__main__":
    render()
