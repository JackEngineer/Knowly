"""有完整审片的课程必须保留可直接发布的七平台标题和正文。"""

from pathlib import Path
import re
import struct
import subprocess
import sys
import tempfile
import unittest
from zipfile import BadZipFile, ZipFile

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / ".agents/skills/knowly-video-production/scripts"))
from release_materials import COVER_SPECS, PLATFORMS, material_paths, validate_materials


def _fake_jpeg(width: int, height: int, components: int = 3) -> bytes:
    """构造仅含 SOF0 帧头的最小合法 JPEG 字节流供包测试使用。"""
    sof = struct.pack(">BHHB", 8, height, width, components) + b"\x00" * (components * 3)
    return b"\xff\xd8\xff\xc0" + struct.pack(">H", len(sof) + 2) + sof + b"\xff\xd9"


def complete_lesson_numbers(paths):
    """仅用文件名识别全片，不读取 MP4；兼容前三课的历史成片命名。"""
    numbers = set()
    for name in paths:
        match = re.fullmatch(r"dist/Knowly-第(\d+)课-(.+)\.mp4", name)
        if not match:
            continue
        number, suffix = int(match[1]), match[2]
        if ("完整审片" in suffix or "完整版" in suffix
                or (number == 2 and suffix == "向量与维度-刘飞男声审片版-v3")
                or (number == 3 and suffix == "余弦相似度-刘飞配音版")):
            numbers.add(number)
    return sorted(numbers)


LEGACY_LONG_XHS_TITLE_LESSONS = frozenset({15, 16, 17})


def publication_errors(root, paths):
    errors = []
    for number in complete_lesson_numbers(paths):
        lessons = sorted((root / "lessons").glob(f"{number:02d}-*"))
        if len(lessons) != 1:
            errors.append(f"第 {number:02d} 课已有完整审片，须有唯一课程目录和七平台文案")
            continue
        lesson = lessons[0]
        problems = validate_materials(
            lambda name: (lesson / name).read_bytes(),
            include_covers=False,
            legacy_linked_xhs_topics=number == 9,
            legacy_long_xhs_title=number in LEGACY_LONG_XHS_TITLE_LESSONS,
            require_lesson_number=number if number >= 9 else None,
        )
        errors.extend(f"{lesson.name}: {message}" for message in problems)
    return errors


def archive_errors(root, paths):
    errors = []
    expected = set(material_paths())
    for number in complete_lesson_numbers(paths):
        if number < 12:
            continue
        archive = root / "dist" / f"知识库实战学习-第{number:02d}课-七平台发布素材.zip"
        lessons = list((root / "lessons").glob(f"{number:02d}-*"))
        if len(lessons) != 1:
            errors.append(f"{archive.name}：须有唯一课程源目录供逐字节核对")
            continue
        try:
            with ZipFile(archive) as package:
                names = package.namelist()
                if len(names) != len(set(names)):
                    errors.append(f"{archive.name}：ZIP 含重复条目")
                if set(names) != expected:
                    errors.append(f"{archive.name}：须精确包含23份素材；"
                                  f"缺少 {sorted(expected - set(names))}；"
                                  f"多出 {sorted(set(names) - expected)}")
                if damaged := package.testzip():
                    errors.append(f"{archive.name}：ZIP 校验失败 {damaged}")
                errors.extend(f"{archive.name}: {message}" for message in
                              validate_materials(
                                  package.read,
                                  check_cover_specs=True,
                                  check_chapter_min_gap=10,
                                  legacy_long_xhs_title=number in LEGACY_LONG_XHS_TITLE_LESSONS,
                                  require_lesson_number=number if number >= 9 else None,
                              ))
                for name in sorted(expected.intersection(names)):
                    if package.read(name) != (lessons[0] / name).read_bytes():
                        errors.append(f"{archive.name}: {name}：包内文件与源文件不一致")
        except (OSError, BadZipFile, RuntimeError) as error:
            errors.append(f"{archive.name}：无法校验素材包（{error}）")
    return errors


def repository_review_paths():
    tracked = subprocess.run(
        ["git", "ls-files", "-z", "--", "dist"], cwd=ROOT,
        check=True, stdout=subprocess.PIPE,
    ).stdout.decode("utf-8").split("\0")
    local = [path.relative_to(ROOT).as_posix() for path in (ROOT / "dist").glob("*.mp4")]
    return tracked + local


class ReleaseMaterialsTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.lesson = self.root / "lessons/12-test"
        self.paths = ["dist/Knowly-第12课-数据清洗与去重-完整审片-v1.mp4"]
        for platform in PLATFORMS:
            directory = self.lesson / "发布素材" / platform.directory
            directory.mkdir(parents=True)
            (directory / platform.title).write_text("合并前先看版本", encoding="utf-8")
            (directory / platform.body).write_text(
                "知识库实战学习 · 第 12 课《数据清洗与去重》\n\n"
                "同样的操作写着不同的时限，先核对版本再决定能不能合并。\n\n#知识库 #学习笔记\n",
                encoding="utf-8",
            )
            for name in platform.covers:
                spec_key = f"发布素材/{platform.directory}/{name}"
                width, height = COVER_SPECS[spec_key][0]
                (directory / name).write_bytes(_fake_jpeg(width, height))
            if platform.tags:
                (directory / platform.tags).write_text("知识库,学习笔记", encoding="utf-8")

    def test_complete_review_requires_real_text_without_any_archive(self):
        self.assertEqual(publication_errors(self.root, self.paths), [])
        self.assertFalse((self.root / "dist").exists())

    def test_missing_empty_and_placeholder_text_are_rejected_for_every_platform(self):
        for platform in PLATFORMS:
            for name in (platform.title, platform.body):
                path = self.lesson / "发布素材" / platform.directory / name
                original = path.read_bytes()
                for replacement in (None, b"", b" \n\t"):
                    with self.subTest(platform=platform.directory, file=name, replacement=replacement):
                        if replacement is None:
                            path.unlink()
                        else:
                            path.write_bytes(replacement)
                        self.assertTrue(publication_errors(self.root, self.paths))
                        path.write_bytes(original)
            body = self.lesson / "发布素材" / platform.directory / platform.body
            original = body.read_bytes()
            for text in ("知识库实战学习 · 第 12 课《数据清洗与去重》\n\n#知识库 #学习笔记\n",
                         "#知识库 #学习笔记\n"):
                with self.subTest(platform=platform.directory, text=text):
                    body.write_text(text, encoding="utf-8")
                    self.assertTrue(publication_errors(self.root, self.paths))
            body.write_bytes(original)

    def test_removing_an_entire_platform_or_lesson_is_rejected(self):
        platform = PLATFORMS[0]
        directory = self.lesson / "发布素材" / platform.directory
        for path in directory.iterdir():
            path.unlink()
        directory.rmdir()
        self.assertTrue(publication_errors(self.root, self.paths))
        self.lesson.rename(self.lesson.with_name("unmapped-test"))
        self.assertTrue(publication_errors(self.root, self.paths))

    def test_missing_entire_material_directory_is_rejected(self):
        directory = self.lesson / "发布素材"
        directory.rename(self.lesson / "archived-materials")
        self.assertTrue(publication_errors(self.root, self.paths))

    def test_cover_only_samples_are_not_treated_as_complete_reviews(self):
        self.assertEqual(publication_errors(self.root, [
            "dist/Knowly-第14课-测试-带声样片-v1.mp4",
            "dist/Knowly-第15课-测试-封面样片.mp4",
        ]), [])

    def test_historical_full_film_names_and_review_versions_are_recognized(self):
        self.assertEqual(complete_lesson_numbers([
            "dist/Knowly-第01课-文字如何变成向量-Remotion完整版.mp4",
            "dist/Knowly-第02课-向量与维度-刘飞男声审片版-v3.mp4",
            "dist/Knowly-第03课-余弦相似度-刘飞配音版.mp4",
            *self.paths,
            "dist/Knowly-第12课-数据清洗与去重-完整审片-v2.mp4",
            "dist/Knowly-第02课-向量与维度-带声样片.mp4",
        ]), [1, 2, 3, 12])

    def test_repository_complete_reviews_have_seven_platform_titles_and_bodies(self):
        paths = repository_review_paths()
        self.assertTrue(complete_lesson_numbers(paths), "未发现完整审片，检查不能空跑")
        errors = publication_errors(ROOT, paths)
        self.assertEqual(errors, [], "\n" + "\n".join(errors))


    def write_archive(self, omitted=None, extra=None):
        archive = self.root / "dist/知识库实战学习-第12课-七平台发布素材.zip"
        archive.parent.mkdir(exist_ok=True)
        with ZipFile(archive, "w") as package:
            for name in material_paths():
                if name != omitted:
                    value = (self.lesson / name).read_bytes()
                    package.writestr(name, value)
            if extra:
                package.writestr(extra, b"extra")
        return archive

    def test_actual_archive_requires_all_materials_and_exact_source_bytes(self):
        self.write_archive()
        self.assertEqual(archive_errors(self.root, self.paths), [])
        platform = PLATFORMS[0]
        for name in (platform.title, platform.body, *platform.covers):
            relative = f"发布素材/{platform.directory}/{name}"
            with self.subTest(omitted=relative):
                self.write_archive(omitted=relative)
                self.assertIn(relative, "\n".join(archive_errors(self.root, self.paths)))
        self.write_archive(extra="unexpected.txt")
        self.assertIn("多出", "\n".join(archive_errors(self.root, self.paths)))
        self.write_archive()
        title = self.lesson / "发布素材" / platform.directory / platform.title
        title.write_text("新的真实标题", encoding="utf-8")
        self.assertIn("不一致", "\n".join(archive_errors(self.root, self.paths)))

    def test_missing_corrupt_and_duplicate_archives_are_rejected(self):
        self.assertIn("无法校验素材包", "\n".join(archive_errors(self.root, self.paths)))
        archive = self.write_archive()
        archive.write_bytes(b"invalid ZIP")
        self.assertIn("无法校验素材包", "\n".join(archive_errors(self.root, self.paths)))
        self.write_archive()
        with self.assertWarns(UserWarning):
            with ZipFile(archive, "a") as package:
                name = material_paths()[0]
                package.writestr(name, (self.lesson / name).read_bytes())
        self.assertIn("重复条目", "\n".join(archive_errors(self.root, self.paths)))

    def test_archive_validates_its_own_text_even_when_source_bytes_match(self):
        platform = PLATFORMS[0]
        (self.lesson / "发布素材" / platform.directory / platform.body).write_text(
            "知识库实战学习 · 第 12 课《测试》\n\n#知识库 #学习笔记\n", encoding="utf-8")
        self.write_archive()
        self.assertIn("实际内容", "\n".join(archive_errors(self.root, self.paths)))

    def test_historical_courses_do_not_require_new_material_archives(self):
        self.assertEqual(archive_errors(self.root, [
            "dist/Knowly-第11课-OCR文本识别-完整审片-v2.mp4",
        ]), [])

    def test_only_lesson_nine_accepts_historical_linked_topics(self):
        platform = PLATFORMS[1]
        body = self.lesson / "发布素材" / platform.directory / platform.body
        body.write_text("知识库实战学习 · 第 12 课《测试》\n\n核对原文后再回答。\n\n"
                        "[#知识库](https://www.xiaohongshu.com/topic)\n", encoding="utf-8")
        self.assertTrue(publication_errors(self.root, self.paths))
        lesson_nine = self.lesson.rename(self.lesson.with_name("09-test"))
        for item in PLATFORMS:
            text_path = lesson_nine / "发布素材" / item.directory / item.body
            text_path.write_text(
                text_path.read_text(encoding="utf-8").replace("第 12 课", "第 09 课"),
                encoding="utf-8",
            )
        self.assertEqual(publication_errors(self.root, [
            "dist/Knowly-第09课-PDF与Word解析-完整审片-v1.mp4",
        ]), [])

    def test_xiaohongshu_title_exceeding_20_chars_is_rejected(self):
        platform = PLATFORMS[1]
        title = self.lesson / "发布素材" / platform.directory / platform.title
        title.write_text("一二三四五六七八九十一二三四五六七八九十", encoding="utf-8")
        self.assertEqual(publication_errors(self.root, self.paths), [])
        title.write_text("一二三四五六七八九十一二三四五六七八九十一", encoding="utf-8")
        errors = "\n".join(publication_errors(self.root, self.paths))
        self.assertIn("02-小红书/标题.txt", errors)
        self.assertIn("20", errors)

    def test_missing_lesson_header_on_first_line_is_rejected(self):
        platform = PLATFORMS[1]
        body = self.lesson / "发布素材" / platform.directory / platform.body
        body.write_text("没有课号首行的正文。\n\n实质内容。\n\n#知识库 #学习笔记\n", encoding="utf-8")
        errors = "\n".join(publication_errors(self.root, self.paths))
        self.assertIn("02-小红书/笔记正文.txt", errors)
        self.assertIn("知识库实战学习 · 第 12 课", errors)

    def test_repository_complete_reviews_have_current_material_archives(self):
        paths = repository_review_paths()
        self.assertTrue(any(number >= 12 for number in complete_lesson_numbers(paths)),
                        "未发现第12课起的完整审片，素材包检查不能空跑")
        errors = archive_errors(ROOT, paths)
        self.assertEqual(errors, [], "\n" + "\n".join(errors))


if __name__ == "__main__":
    unittest.main()
