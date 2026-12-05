"""导出第十三课七平台封面，或从八张平台 JPG 重建审阅图和 ZIP。"""

import argparse
from pathlib import Path
from runpy import run_path


DESIGN = Path(__file__).resolve().parent
COURSE = DESIGN.parent
RELEASE = COURSE / "发布素材"
ARCHIVE = COURSE.parents[1] / "dist" / "知识库实战学习-第13课-七平台封面.zip"
PREVIOUS_DESIGN = COURSE.parent / "12-data-cleaning-and-deduplication" / "封面设计"
build = run_path(str(PREVIOUS_DESIGN / "render.py"))["build"]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--masters", nargs=4, type=Path, default=(), metavar=("3x4", "9x16", "4x3", "16x9"),
        help="按画幅顺序传入四份海报，省略时使用本课现有的八张 JPG。",
    )
    build(parser.parse_args().masters, RELEASE, DESIGN, ARCHIVE)
