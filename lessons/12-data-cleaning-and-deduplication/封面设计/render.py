"""从四种海报构图导出平台 JPG，或从现有 JPG 重建审阅图和封面 ZIP。"""

import argparse
from io import BytesIO
from pathlib import Path
from runpy import run_path
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZipInfo

from PIL import Image, ImageOps


DESIGN = Path(__file__).resolve().parent
COURSE = DESIGN.parent
RELEASE = COURSE / "发布素材"
ARCHIVE = COURSE.parents[1] / "dist" / "知识库实战学习-第12课-七平台封面.zip"
REVIEW = run_path(str(COURSE.parent / "05-semantic-vs-keyword-search" / "封面设计" / "render.py"))
FORMATS = REVIEW["FORMATS"]
MASTER_SIZES = ((1080, 1440), (1080, 1920), (1200, 900), (3840, 2160))


def encode_master(source, size):
    with Image.open(source) as original:
        image = ImageOps.exif_transpose(original)
        ratio_error = abs((image.width / image.height) / (size[0] / size[1]) - 1)
        if ratio_error > 0.06:
            raise ValueError(f"{source.name} 画幅 {image.size} 与目标 {size} 相差超过 6%，请核对构图")
        cover = ImageOps.fit(image.convert("RGB"), size, method=Image.Resampling.LANCZOS)
    buffer = BytesIO()
    # 这课的 4K 宽版以质量 90 导出，可保留原尺寸并将文件控制在 2 MB 内。
    quality = 90 if size == (3840, 2160) else 94
    cover.save(buffer, format="JPEG", quality=quality, subsampling=0, optimize=True)
    return buffer.getvalue()


def package(covers, archive):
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


def build(masters, output, review_directory, archive):
    images = {size: encode_master(source, size) for size, source in zip(MASTER_SIZES, masters)}
    archive.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=archive.parent) as stage:
        stage = Path(stage)
        previews = stage / "审阅"
        previews.mkdir()
        covers = {}
        for name, width, height, _ in FORMATS:
            data = images[(width, height)] if masters else (output / name).read_bytes()
            with Image.open(BytesIO(data)) as final:
                if (final.format, final.mode, final.size) != ("JPEG", "RGB", (width, height)):
                    raise ValueError(f"{name} 应为 RGB JPG，尺寸为 {width}×{height}")
                final.load()
            covers[name] = data
            staged = stage / name
            staged.parent.mkdir(exist_ok=True)
            staged.write_bytes(data)

        REVIEW["make_wechat_reviews"](stage, previews)
        REVIEW["make_contact_sheet"](stage, previews)
        staged_archive = stage / archive.name
        package(covers, staged_archive)
        if masters:
            for name in covers:
                target = output / name
                target.parent.mkdir(parents=True, exist_ok=True)
                (stage / name).replace(target)
        review_directory.mkdir(parents=True, exist_ok=True)
        for preview in previews.iterdir():
            preview.replace(review_directory / preview.name)
        staged_archive.replace(archive)
    print(f"已核对 {len(covers)} 张封面，生成三张审阅图和 {archive.name}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--masters", nargs=4, type=Path, default=(), metavar=("3x4", "9x16", "4x3", "16x9"),
        help="四张已排好字的独立构图。省略时，从发布素材中的八张 JPG 重建。"
    )
    build(parser.parse_args().masters, RELEASE, DESIGN, ARCHIVE)
