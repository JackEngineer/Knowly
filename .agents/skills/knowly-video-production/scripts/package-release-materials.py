"""校验并打包七平台直接可用的23份素材，无需母片。"""
import argparse
from pathlib import Path
import re
from tempfile import NamedTemporaryFile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from release_materials import material_paths, validate_materials


def build(lesson, first_line, topics):
    lesson = lesson.resolve()
    match = re.fullmatch(r'(\d{2})-.+', lesson.name)
    if not lesson.is_dir() or lesson.parent.name != 'lessons' or not match:
        raise ValueError('课程路径须为 lessons/NN-slug 的现有目录')
    destination = lesson.parent.parent / 'dist' / f'知识库实战学习-第{match[1]}课-七平台发布素材.zip'
    read_source = lambda name: (lesson / name).read_bytes()
    sources = {}
    for name in material_paths():
        try:
            sources[name] = read_source(name)
        except OSError as error:
            raise ValueError(f'{name}：无法读取文件（{error}）') from error
    lesson_number = int(match[1])
    errors = validate_materials(
        sources.__getitem__, first_line, topics,
        check_cover_specs=True, check_chapter_min_gap=10,
        require_lesson_number=lesson_number if lesson_number >= 9 else None,
    )
    if errors:
        raise ValueError('\n'.join(errors))
    destination.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=destination.parent, prefix='.release-', suffix='.zip', delete=False) as temp:
        draft = Path(temp.name)
    try:
        with ZipFile(draft, 'w') as package:
            for name, data in sources.items():
                info = ZipInfo(name)
                info.create_system = 3
                info.external_attr = 0o100644 << 16
                package.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=6)
        with ZipFile(draft) as package:
            if package.namelist() != list(sources):
                raise ValueError('包内文件清单不一致')
            if damaged := package.testzip():
                raise ValueError(f'ZIP 校验失败：{damaged}')
            for name, original in sources.items():
                if package.read(name) != original or read_source(name) != original:
                    raise ValueError(f'包内文件与源文件不一致，或打包期间源文件有变化：{name}')
        draft.chmod(0o644)
        draft.replace(destination)
    finally:
        draft.unlink(missing_ok=True)
    return destination


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('lesson', type=Path)
    parser.add_argument('--first-line', required=True)
    parser.add_argument('--topics', nargs='+', required=True)
    args = parser.parse_args()
    try:
        destination = build(args.lesson, args.first_line, args.topics)
    except (OSError, ValueError) as error:
        parser.exit(1, f'无法生成发布素材包：{error}\n')
    print(f'已校验并打包 {len(material_paths())} 个文件：{destination}')


if __name__ == '__main__':
    main()
