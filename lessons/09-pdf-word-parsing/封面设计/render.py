"""沿用第八课版式，用已审文档原页预览生成八张封面与三张本地审阅图。"""
from pathlib import Path
from random import Random
from runpy import run_path

from PIL import Image, ImageDraw, ImageFilter, ImageOps

HERE = Path(__file__).resolve().parent
COURSE = HERE.parent
OUTPUT = COURSE / "发布素材"
PAGE = COURSE / "分镜" / "素材" / "新版说明-内页.png"
template = run_path(str(COURSE.parent / "05-semantic-vs-keyword-search" / "封面设计" / "render.py"))
FORMATS, WECHAT = template["FORMATS"], template["WECHAT"]
NAVY, IVORY, ORANGE = (template[name] for name in ("NAVY", "IVORY", "ORANGE"))
font, fit_font, art_panel = (template[name] for name in ("font", "fit_font", "art_panel"))

SERIES = "知识库实战学习"
LESSON = "第 09 课"
QUESTION = ("文档读进去了，", "答案还在吗？")
TITLE = "PDF / Word 解析"


def paper_art():
    size = (1400, 1000)
    art = Image.new("RGB", size, "#eedcc0")
    rng = Random(9)
    pixels = []
    for y in range(size[1]):
        for x in range(size[0]):
            shade = rng.randrange(-3, 4) + round(5 * (1 - y / size[1]))
            pixels.append(tuple(max(0, min(255, c + shade)) for c in (236, 217, 188)))
    art.putdata(pixels)
    art = art.convert("RGBA")

    with Image.open(PAGE) as page:
        preview = page.convert("RGB").crop((0, 0, 1130, 443))
    preview = ImageOps.contain(preview, (624, 245), Image.Resampling.LANCZOS)

    def sheet(xy, angle, kind):
        card = Image.new("RGBA", (690, 500), "#fffaf0")
        d = ImageDraw.Draw(card)
        d.text((35, 29), kind, font=font(35), fill=NAVY)
        d.line((35, 91, 655, 91), fill="#d9ccb7", width=2)
        card.paste(preview, (33, 121))
        d.line((35, 367, 655, 367), fill="#d9ccb7", width=2)
        d.text((35, 407), "…", font=font(34), fill="#b4a48c")
        if kind == "PDF":
            d.rounded_rectangle((25, 111, 665, 378), radius=3, outline=ORANGE, width=4)
        card = card.rotate(angle, resample=Image.Resampling.BICUBIC, expand=True)
        shadow = Image.new("RGBA", size)
        tint = Image.new("RGBA", card.size, (64, 43, 25, 90))
        shadow.paste(tint, (xy[0] + 12, xy[1] + 22), card.getchannel("A"))
        art.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(18)))
        art.alpha_composite(card, xy)

    sheet((80, 205), 9, "Word · DOCX")
    sheet((590, 385), -9, "PDF")
    return art.convert("RGB")


def make_cover(art, entry):
    name, width, height, safe_height = entry
    vertical = height > width
    wechat = name == WECHAT
    text_width = width if vertical else round(width * .51)
    margin = 146 if wechat else round(text_width * .066)
    usable = text_width - 2 * margin
    unit = usable / .868
    safe_top = (height - safe_height) // 2

    mast = font(unit * (.050 if wechat else .046))
    headline = fit_font(unit * (.137 if wechat else .154), QUESTION, usable)
    rule_width = round(unit * .057)
    course_x = margin + rule_width + round(unit * .022)
    course_face = fit_font(unit * (.064 if wechat else .068), [TITLE], text_width - margin - course_x)
    mast_y = safe_top + (round(unit * .028) if vertical else (safe_height - round(unit * .62)) // 2)
    first_y = mast_y + round(unit * (.080 if wechat else .12))
    second_y = first_y + round(headline.size * (1.10 if wechat else 1.12))
    course_y = second_y + round(headline.size * (1.12 if wechat else 1.33))
    edge = course_y + course_face.size + round(unit * (.078 if wechat else .072))

    canvas = Image.new("RGB", (width, height), NAVY)
    if wechat:
        art_height = height - edge
        panel = art_panel(art, (width, art_height + 200), .86)
        canvas.paste(panel.crop((0, 0, width, art_height)), (0, edge))
    elif vertical:
        canvas.paste(art_panel(art, (width, height - edge), .98), (0, edge))
    else:
        canvas.paste(art_panel(art, (width - text_width, height), 1), (text_width, 0))

    draw = ImageDraw.Draw(canvas)
    side = 130 if wechat else 0
    bottom = min(safe_top + safe_height, height * .44) if wechat else safe_top + safe_height

    def write(x, y, text, face, color, anchor="lt"):
        left, top, right, lower = draw.textbbox((x, y), text, font=face, anchor=anchor)
        if left < side or right > text_width - side or top < safe_top or lower > bottom:
            raise ValueError(f"{name} 的「{text}」超出文字安全区")
        draw.text((x, y), text, font=face, fill=color, anchor=anchor)

    write(margin, mast_y, SERIES, mast, IVORY)
    write(text_width - margin, mast_y, LESSON, mast, IVORY, "rt")
    write(margin, first_y, QUESTION[0], headline, IVORY)
    write(margin, second_y, QUESTION[1], headline, ORANGE)
    rule_y = course_y + round(course_face.size * .46)
    draw.rectangle((margin, rule_y, margin + rule_width, rule_y + round(unit * .006)), fill=ORANGE)
    write(course_x, course_y, TITLE, course_face, IVORY)
    return canvas


def render(output=OUTPUT, review_directory=HERE):
    art = paper_art()
    for entry in FORMATS:
        path = output / entry[0]
        path.parent.mkdir(parents=True, exist_ok=True)
        make_cover(art, entry).save(path, quality=92, subsampling=0, optimize=True)
    review_directory.mkdir(parents=True, exist_ok=True)
    template["make_wechat_reviews"](output, review_directory)
    template["make_contact_sheet"](output, review_directory)


if __name__ == "__main__":
    render()
