"""从第二份教学 PDF 导出内嵌图片，再在内存副本中移除图片并渲染剩余页。

需要 pypdf、pypdfium2 和 Pillow。运行此脚本重建素材，加 --verify 只读复验。
"""

import argparse
import hashlib
import json
from io import BytesIO
from pathlib import Path

import pypdfium2 as pdfium
from PIL import ImageChops
from pypdf import PdfReader, PdfWriter
from pypdf.constants import ImageType


HERE = Path(__file__).resolve().parent
EXPERIMENT = HERE.parent
EXPORTED = "图像对象.png"
REMAINDER = "剩余页面.png"


def digest(data):
    return hashlib.sha256(data).hexdigest()


def require(condition, explanation):
    if not condition:
        raise ValueError(explanation)


def render_page(data, scale):
    with pdfium.PdfDocument(data) as document:
        return document[0].render(scale=scale).to_pil().convert("RGB")


def collect():
    reference = json.loads((EXPERIMENT / "实验输出.json").read_text(encoding="utf-8"))
    records = []
    for expected in reference["records"]:
        data = (EXPERIMENT / expected["file"]).read_bytes()
        require(digest(data) == expected["sha256"], "输入 PDF 与原实验的 SHA-256 不同")
        reader = PdfReader(BytesIO(data))
        require(len(reader.pages) == 1, "教学原件应只有一页")
        with pdfium.PdfDocument(data) as document:
            text = document[0].get_textpage().get_text_bounded()
        normalized = "".join(text.split())
        require(normalized == expected["text_without_whitespace"], "与 PDFKit 留存的全文不符")
        records.append({
            "file": expected["file"],
            "sha256": digest(data),
            "image_count": len(reader.pages[0].images),
            "text_count": len(normalized),
        })

    require([row["image_count"] for row in records] == [0, 1], "两份教学原件的图片对象数已变化")
    original = (EXPERIMENT / records[1]["file"]).read_bytes()
    reader = PdfReader(BytesIO(original))
    page = reader.pages[0]
    embedded = page.images[0]
    require(embedded.name.endswith(".png"), "期望此 RGB 图像对象能无损导出为 PNG")
    image = embedded.image.convert("RGB")
    scale = image.width / float(page.mediabox.width)
    rendered = render_page(original, scale)
    matches = rendered.size == image.size and ImageChops.difference(rendered, image).getbbox() is None
    require(matches, "图片尺寸或像素与原 PDF 整页不同")

    copy = PdfWriter(clone_from=reader)
    copy.remove_images(ImageType.XOBJECT_IMAGES)
    buffer = BytesIO()
    copy.write(buffer)
    buffer.seek(0)
    require(len(PdfReader(buffer).pages[0].images) == 0, "副本中仍有内嵌图片")
    remaining = render_page(buffer.getvalue(), scale)
    white = remaining.getextrema() == ((255, 255),) * 3
    require(remaining.size == image.size and white, "移除图片后仍可见其他页面内容")
    remaining_png = BytesIO()
    remaining.save(remaining_png, format="PNG")

    evidence = {
        "method": "pypdf 读取内嵌图片，在内存副本中移除图像对象；PDFium 直接取字并按图像分辨率渲染页面，未启用 OCR。",
        "records": records,
        "image": {"file": EXPORTED, "object": embedded.name.rsplit(".", 1)[0],
                  "width": image.width, "height": image.height, "sha256": digest(embedded.data)},
        "matches_rendered_page": matches,
        "remaining_page": {"file": REMAINDER, "all_white": white,
                           "sha256": digest(remaining_png.getvalue())},
    }
    report = (json.dumps(evidence, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
    return {EXPORTED: embedded.data, REMAINDER: remaining_png.getvalue(), "证据.json": report}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify", action="store_true", help="与已有交付逐字节比较，保持原文件不变")
    args = parser.parse_args()
    for filename, content in collect().items():
        path = HERE / filename
        if args.verify:
            require(path.read_bytes() == content, f"{filename} 与本次拆图结果不同")
        else:
            path.write_bytes(content)
    print("已验证两份原件。第二份的内嵌图片与原页像素完全相同，移除后整页全白。")
