"""导出指定课程的七平台封面、三张审阅图和封面 ZIP（支持竖屏 4 母图与 16:9 横屏 2 母图模式）。"""

import argparse
from io import BytesIO
from pathlib import Path
import re
from runpy import run_path
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZipInfo

from PIL import Image, ImageDraw, ImageFont, ImageOps

WIDESCREEN_FORMATS = (
    ("01-抖音/封面.jpg", 1920, 1080, "抖音 · 主封面 16:9"),
    ("01-抖音/横版封面-4比3.jpg", 1200, 900, "抖音 · 横版 4:3"),
    ("02-小红书/封面.jpg", 1920, 1080, "小红书 · 16:9"),
    ("03-微信视频号/封面.jpg", 1920, 1080, "微信视频号 · 16:9"),
    ("04-快手/封面.jpg", 1920, 1080, "快手 · 16:9"),
    ("05-B站/封面.jpg", 1920, 1080, "B站 · 16:9"),
    ("06-YouTube/封面.jpg", 3840, 2160, "YouTube · 16:9 4K"),
    ("07-TikTok/封面.jpg", 1920, 1080, "TikTok · 16:9"),
)


def _encode_jpeg(source: Path, size: tuple[int, int]) -> bytes:
    with Image.open(source) as original:
        image = ImageOps.exif_transpose(original)
        ratio_error = abs((image.width / image.height) / (size[0] / size[1]) - 1)
        if ratio_error > 0.06:
            raise ValueError(f"{source.name} 画幅 {image.size} 与目标 {size} 相差超过 6%，请核对构图")
        cover = ImageOps.fit(image.convert("RGB"), size, method=Image.Resampling.LANCZOS)
    buf = BytesIO()
    quality = 90 if size == (3840, 2160) else 94
    cover.save(buf, format="JPEG", quality=quality, subsampling=0, optimize=True)
    return buf.getvalue()


def _load_font(size: int):
    for candidate in (
        "/System/Library/Fonts/PingFang.ttc",
        "/System/Library/Fonts/STHeiti Medium.ttc",
        "/System/Library/Fonts/Helvetica.ttc",
    ):
        if Path(candidate).exists():
            try:
                return ImageFont.truetype(candidate, size)
            except OSError:
                continue
    return ImageFont.load_default()


def _build_widescreen_reviews(stage: Path, previews: Path) -> None:
    # 1. 八张封面联系表（4 列 × 2 行）
    cell_w, cell_h, pad, label_h = 480, 320, 28, 62
    cols, rows = 4, 2
    sheet = Image.new(
        "RGB",
        (cols * cell_w + (cols + 1) * pad, rows * (cell_h + label_h) + (rows + 1) * pad),
        (246, 245, 241),
    )
    draw = ImageDraw.Draw(sheet)
    title_font = _load_font(22)
    sub_font = _load_font(17)

    for idx, (rel, w, h, label) in enumerate(WIDESCREEN_FORMATS):
        r, c = divmod(idx, cols)
        x0 = pad + c * (cell_w + pad)
        y0 = pad + r * (cell_h + label_h + pad)
        draw.text((x0, y0), label, fill=(24, 34, 30), font=title_font)
        draw.text((x0, y0 + 30), f"{w} × {h}", fill=(95, 110, 104), font=sub_font)
        with Image.open(stage / rel) as im:
            thumb = ImageOps.contain(im.convert("RGB"), (cell_w, cell_h), method=Image.Resampling.LANCZOS)
        ox = x0 + (cell_w - thumb.width) // 2
        oy = y0 + label_h + (cell_h - thumb.height) // 2
        sheet.paste(thumb, (ox, oy))
    sheet.save(previews / "七平台封面联系表-本地审阅.jpg", format="JPEG", quality=92)

    # 2. 微信视频号 16:9 主页小卡与带中央播放键分享卡本地模拟
    with Image.open(stage / "03-微信视频号/封面.jpg") as wx:
        wx_rgb = wx.convert("RGB")
        home = wx_rgb.resize((640, 360), Image.Resampling.LANCZOS)
        home.save(previews / "视频号-主页卡片-本地模拟.jpg", format="JPEG", quality=92)

        share = wx_rgb.resize((640, 360), Image.Resampling.LANCZOS).convert("RGBA")
        overlay = Image.new("RGBA", share.size, (0, 0, 0, 0))
        odraw = ImageDraw.Draw(overlay)
        cx, cy, r = 320, 180, 38
        odraw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(0, 0, 0, 145), outline=(255, 255, 255, 220), width=3)
        odraw.polygon([(cx - 11, cy - 16), (cx - 11, cy + 16), (cx + 18, cy)], fill=(255, 255, 255, 240))
        Image.alpha_composite(share, overlay).convert("RGB").save(
            previews / "视频号-分享卡片-本地模拟.jpg", format="JPEG", quality=92,
        )


def _package_zip(covers: dict[str, bytes], archive: Path) -> None:
    with ZipFile(archive, "w") as bundle:
        for name, data in covers.items():
            entry = ZipInfo(name)
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            bundle.writestr(entry, data)
    with ZipFile(archive) as bundle:
        if bundle.namelist() != list(covers) or bundle.testzip() is not None:
            raise ValueError("封面包的文件清单或 CRC 校验失败")
        for name, data in covers.items():
            if bundle.read(name) != data:
                raise ValueError(f"压缩包内的 {name} 与源文件不同")


def build_widescreen(masters: list[Path], output: Path, review_dir: Path, archive: Path) -> None:
    if len(masters) != 2:
        raise ValueError("--widescreen 模式需要按顺序传入 2 张母图：<16x9> <4x3>")
    master_16x9, master_4x3 = masters
    archive.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=archive.parent) as stage_str:
        stage = Path(stage_str)
        previews = stage / "审阅"
        previews.mkdir()
        covers: dict[str, bytes] = {}
        for rel, w, h, _ in WIDESCREEN_FORMATS:
            src = master_4x3 if (w, h) == (1200, 900) else master_16x9
            data = _encode_jpeg(src, (w, h))
            with Image.open(BytesIO(data)) as final:
                if (final.format, final.mode, final.size) != ("JPEG", "RGB", (w, h)):
                    raise ValueError(f"{rel} 应为 RGB JPG，尺寸为 {w}×{h}")
                final.load()
            covers[rel] = data
            staged = stage / rel
            staged.parent.mkdir(exist_ok=True)
            staged.write_bytes(data)

        _build_widescreen_reviews(stage, previews)
        staged_archive = stage / archive.name
        _package_zip(covers, staged_archive)
        for rel in covers:
            target = output / rel
            target.parent.mkdir(parents=True, exist_ok=True)
            (stage / rel).replace(target)
        review_dir.mkdir(parents=True, exist_ok=True)
        for preview in previews.iterdir():
            preview.replace(review_dir / preview.name)
        staged_archive.replace(archive)
    print(f"已核对 {len(covers)} 张 16:9 横屏模式封面，生成三张审阅图和 {archive.name}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("course", type=Path, help="本仓库已有的 lessons/NN-课程目录")
    parser.add_argument(
        "--widescreen", action="store_true",
        help="16:9 横屏视频封面模式（--masters 传入 2 张母图：16x9 与 4x3）。",
    )
    parser.add_argument(
        "--masters", nargs="+", type=Path, default=(),
        help="竖屏模式按顺序传入 4 张母图（3x4 9x16 4x3 16x9）；--widescreen 模式传入 2 张（16x9 4x3）。",
    )
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[4]
    lessons = root / "lessons"
    course = args.course.resolve()
    match = re.fullmatch(r"([0-9]{2})-.+", course.name)
    if course.parent != lessons or not course.is_dir() or not match or match[1] == "00":
        parser.error("请选择本仓库 lessons 下真实存在的 NN-课程目录（课号从 01 开始）。")

    number = match[1]
    if any(other.is_dir() and other != course for other in lessons.glob(f"{number}-*")):
        parser.error(f"有多个第 {number} 课目录，请核对课号，避免覆盖同名封面包。")
    archive = root / "dist" / f"知识库实战学习-第{number}课-七平台封面.zip"

    if args.widescreen:
        build_widescreen(args.masters, course / "发布素材", course / "封面设计", archive)
        return

    if args.masters and len(args.masters) != 4:
        parser.error("竖屏模式 --masters 须按顺序传入 4 张母图（3x4 9x16 4x3 16x9）。")
    renderer = lessons / "12-data-cleaning-and-deduplication" / "封面设计" / "render.py"
    build = run_path(str(renderer))["build"]
    build(args.masters, course / "发布素材", course / "封面设计", archive)


if __name__ == "__main__":
    main()
