"""用第十一课的真实输入图生成八张封面和三张本地审阅图。"""

import argparse
from pathlib import Path
from random import Random
from runpy import run_path

from PIL import Image, ImageDraw, ImageFilter, ImageOps


HERE = Path(__file__).resolve().parent
COURSE = HERE.parent
OUTPUT = COURSE / "发布素材"
INPUTS = COURSE / "实验" / "输入"
TEMPLATE = run_path(str(COURSE.parent / "09-pdf-word-parsing" / "封面设计" / "render.py"))
REVIEW = TEMPLATE["template"]
FORMATS = TEMPLATE["FORMATS"]
NAVY, ORANGE, font = (TEMPLATE[key] for key in ("NAVY", "ORANGE", "font"))
make_cover = TEMPLATE["make_cover"]
make_cover.__globals__.update(
    LESSON="第 11 课", QUESTION=("扫描件里的字，", "知识库怎么读？"), TITLE="OCR 文本识别"
)


def paper_art():
    size = (1400, 1000)
    backdrop = Image.new("RGB", size)
    rng = Random(11)
    pixels = []
    for y in range(size[1]):
        for _ in range(size[0]):
            shade = rng.randrange(-3, 4) + round(5 * (1 - y / size[1]))
            pixels.append(tuple(channel + shade for channel in (236, 217, 188)))
    backdrop.putdata(pixels)
    art = backdrop.convert("RGBA")

    sheets = (
        ("导出链接-清晰.png", "清晰原图", (76, 180), 8),
        ("导出链接-模糊.png", "模糊副本", (582, 358), -8),
    )
    for filename, label, xy, angle in sheets:
        with Image.open(INPUTS / filename) as page:
            preview = ImageOps.contain(page.convert("RGB"), (624, 345), Image.Resampling.LANCZOS)
        card = Image.new("RGBA", (690, 488), "#fffaf0")
        draw = ImageDraw.Draw(card)
        draw.text((33, 27), label, font=font(39), fill=NAVY)
        draw.line((33, 87, 657, 87), fill="#d9ccb7", width=2)
        card.paste(preview, (33, 111))
        if label == "模糊副本":
            # 框线标出原图的有效期一行。字形与识读难度均来自输入图。
            draw.rounded_rectangle((65, 278, 478, 326), radius=4, outline=ORANGE, width=5)

        card = card.rotate(angle, resample=Image.Resampling.BICUBIC, expand=True)
        shadow = Image.new("RGBA", size)
        tint = Image.new("RGBA", card.size, (64, 43, 25, 90))
        shadow.paste(tint, (xy[0] + 12, xy[1] + 22), card.getchannel("A"))
        art.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(18)))
        art.alpha_composite(card, xy)

    return art.convert("RGB")


def render(output=OUTPUT, review_directory=HERE):
    art = paper_art()
    for entry in FORMATS:
        path = output / entry[0]
        path.parent.mkdir(parents=True, exist_ok=True)
        make_cover(art, entry).save(path, quality=92, subsampling=0, optimize=True)
    review_directory.mkdir(parents=True, exist_ok=True)
    REVIEW["make_wechat_reviews"](output, review_directory)
    REVIEW["make_contact_sheet"](output, review_directory)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=OUTPUT)
    parser.add_argument("--review-directory", type=Path, default=HERE)
    args = parser.parse_args()
    render(args.output, args.review_directory)
