"""导出指定课程的七平台封面、三张审阅图和封面 ZIP。"""

import argparse
import re
from pathlib import Path
from runpy import run_path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("course", type=Path, help="本仓库已有的 lessons/NN-课程目录")
    parser.add_argument(
        "--masters", nargs=4, type=Path, default=(), metavar=("3x4", "9x16", "4x3", "16x9"),
        help="按顺序传入四张已排版的原画，省略时使用本课已有的八张 JPG。",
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
    renderer = lessons / "12-data-cleaning-and-deduplication" / "封面设计" / "render.py"
    build = run_path(str(renderer))["build"]
    build(args.masters, course / "发布素材", course / "封面设计", archive)


if __name__ == "__main__":
    main()
