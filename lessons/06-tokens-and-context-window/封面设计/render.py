"""从已审首镜插画导出第六课的八张平台封面与三张审阅图。"""
from pathlib import Path
from runpy import run_path

from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
COURSE = HERE.parent
OUTPUT = COURSE / "发布素材"
ART = COURSE / "分镜" / "窗口与资料.jpg"
previous = run_path(str(COURSE.parent / "05-semantic-vs-keyword-search" / "封面设计" / "render.py"))
FORMATS, WECHAT = previous["FORMATS"], previous["WECHAT"]
NAVY, IVORY, ORANGE = (previous[name] for name in ("NAVY", "IVORY", "ORANGE"))
font, fit_font, art_panel = (previous[name] for name in ("font", "fit_font", "art_panel"))

SERIES = "知识库实战学习"
LESSON = "第 06 课"
QUESTION = ("资料都塞进去，", "还能答好吗？")
TITLE = "Token 与上下文窗口"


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
    title_face = fit_font(unit * (.137 if wechat else .154), QUESTION, usable)
    rule_width = round(unit * .057)
    course_x = margin + rule_width + round(unit * .022)
    course_face = fit_font(unit * (.064 if wechat else .068), [TITLE], text_width - margin - course_x)
    mast_y = safe_top + (round(unit * .028) if vertical else (safe_height - round(unit * .62)) // 2)
    first_y = mast_y + round(unit * (.080 if wechat else .12))
    second_y = first_y + round(title_face.size * (1.10 if wechat else 1.12))
    course_y = second_y + round(title_face.size * (1.12 if wechat else 1.33))
    edge = course_y + course_face.size + round(unit * (.078 if wechat else .072))

    canvas = Image.new("RGB", (width, height), NAVY)
    if wechat:
        # 给中央播放键留白，插画下缘与第一课视频号定稿对齐。
        art_height = height - edge
        shift = 100
        panel = art_panel(art, (width, art_height + 2 * shift), .86)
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
    write(margin, first_y, QUESTION[0], title_face, IVORY)
    write(margin, second_y, QUESTION[1], title_face, ORANGE)
    rule_y = course_y + round(course_face.size * .46)
    draw.rectangle((margin, rule_y, margin + rule_width, rule_y + round(unit * .006)), fill=ORANGE)
    write(course_x, course_y, TITLE, course_face, IVORY)
    return canvas


def render(output=OUTPUT, review_directory=HERE):
    with Image.open(ART) as original:
        art = original.convert("RGB")
    for entry in FORMATS:
        path = output / entry[0]
        path.parent.mkdir(parents=True, exist_ok=True)
        make_cover(art, entry).save(path, quality=92, subsampling=0, optimize=True)
    review_directory.mkdir(parents=True, exist_ok=True)
    previous["make_wechat_reviews"](output, review_directory)
    previous["make_contact_sheet"](output, review_directory)


if __name__ == "__main__":
    render()
