"""复验新旧七平台 ZIP 中的标题、正文与话题。"""
import argparse
from pathlib import Path
from zipfile import BadZipFile, ZipFile

from release_materials import PLATFORMS, validate_materials


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path)
    parser.add_argument('--first-line', required=True, help='本课确认的正文首行')
    parser.add_argument('--topics', nargs='+', required=True, help='按确认顺序传入不带 # 的话题名')
    parser.add_argument('--omit-text', action='append', default=[], help='正文中已要求删除的原句，可重复指定')
    parser.add_argument('--legacy-linked-xhs-topics', action='store_true', help='复验使用链接话题的老版小红书正文')
    args = parser.parse_args()
    try:
        with ZipFile(args.archive) as package:
            names = package.namelist()
            if len(names) != len(set(names)):
                parser.exit(1, '发布包存在重复文件路径\n')
            errors = validate_materials(package.read, args.first_line, args.topics,
                                        args.omit_text, args.legacy_linked_xhs_topics,
                                        include_covers=False)
    except (OSError, BadZipFile) as error:
        parser.exit(1, f'无法核对发布包：{error}\n')
    if errors:
        parser.exit(1, '\n'.join(errors) + '\n')
    print(f'已核对 {len(PLATFORMS)} 个平台的非空单行标题、正文内容、首行和 {len(args.topics)} 个话题')


if __name__ == '__main__':
    main()
