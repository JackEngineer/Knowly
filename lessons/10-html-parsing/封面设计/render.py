"""沿用第九课版式，用本课浏览器实测截图生成八张封面与三张本地审阅图。"""
from pathlib import Path
from random import Random
from runpy import run_path

from PIL import Image, ImageDraw, ImageFilter, ImageOps

HERE = Path(__file__).resolve().parent
COURSE = HERE.parent
OUTPUT = COURSE / "发布素材"
SCREENSHOTS = COURSE / "实验"
template = run_path(str(COURSE.parent / "05-semantic-vs-keyword-search" / "封面设计" / "render.py"))
lesson9 = run_path(str(COURSE.parent / "09-pdf-word-parsing" / "封面设计" / "render.py"))
FORMATS, WECHAT = template["FORMATS"], template["WECHAT"]
NAVY, ORANGE = template["NAVY"], template["ORANGE"]
font = template["font"]

SERIES = "知识库实战学习"
LESSON = "第 10 课"
QUESTION = ("网页里的答案，", "读得对吗？")
TITLE = "HTML 网页解析"


def browser_art():
    size = (1400, 1000)
    art = Image.new("RGB", size, "#eedcc0")
    rng = Random(10)
    pixels = []
    for y in range(size[1]):
        for x in range(size[0]):
            shade = rng.randrange(-3, 4) + round(5 * (1 - y / size[1]))
            pixels.append(tuple(max(0, min(255, c + shade)) for c in (236, 217, 188)))
    art.putdata(pixels)
    art = art.convert("RGBA")

    def sheet(xy, angle, tab):
        with Image.open(SCREENSHOTS / f"浏览器-{tab}标签.png") as page:
            preview = page.convert("RGB").crop((1170, 80, 1990, 570))
        preview = ImageOps.contain(preview, (624, 316), Image.Resampling.LANCZOS)
        card = Image.new("RGBA", (690, 500), "#fffaf0")
        d = ImageDraw.Draw(card)
        d.text((35, 29), f"浏览器 · 选中{tab}", font=font(35), fill=NAVY)
        d.line((35, 91, 655, 91), fill="#d9ccb7", width=2)
        card.paste(preview, (33, 121))
        d.line((35, 452, 655, 452), fill="#d9ccb7", width=2)
        if tab == "旧版":
            d.rounded_rectangle((25, 113, 41 + preview.width, 129 + preview.height), radius=3, outline=ORANGE, width=4)
        card = card.rotate(angle, resample=Image.Resampling.BICUBIC, expand=True)
        shadow = Image.new("RGBA", size)
        tint = Image.new("RGBA", card.size, (64, 43, 25, 90))
        shadow.paste(tint, (xy[0] + 12, xy[1] + 22), card.getchannel("A"))
        art.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(18)))
        art.alpha_composite(card, xy)

    sheet((80, 205), 9, "新版")
    sheet((590, 385), -9, "旧版")
    return art.convert("RGB")


lesson9["make_cover"].__globals__.update(LESSON=LESSON, QUESTION=QUESTION, TITLE=TITLE)


def render(output=OUTPUT, review_directory=HERE):
    art = browser_art()
    for entry in FORMATS:
        path = output / entry[0]
        path.parent.mkdir(parents=True, exist_ok=True)
        lesson9["make_cover"](art, entry).save(path, quality=92, subsampling=0, optimize=True)
    review_directory.mkdir(parents=True, exist_ok=True)
    template["make_wechat_reviews"](output, review_directory)
    template["make_contact_sheet"](output, review_directory)


if __name__ == "__main__":
    render()
