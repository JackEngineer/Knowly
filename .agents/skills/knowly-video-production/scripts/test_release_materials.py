"""七平台发布素材的命令行回归测试。"""
from pathlib import Path
import struct
import subprocess
import sys
import tempfile
import unittest
from zipfile import ZipFile

SCRIPTS = Path(__file__).resolve().parent
COVER_DIMENSIONS = {
    '01-抖音/封面.jpg': (1080, 1440),
    '01-抖音/横版封面-4比3.jpg': (1200, 900),
    '02-小红书/封面.jpg': (1080, 1440),
    '03-微信视频号/封面.jpg': (1080, 1440),
    '04-快手/封面.jpg': (1080, 1920),
    '05-B站/封面.jpg': (1200, 900),
    '06-YouTube/封面.jpg': (3840, 2160),
    '07-TikTok/封面.jpg': (1080, 1920),
}


def fake_jpeg(width: int, height: int, components: int = 3) -> bytes:
    """构造仅含 SOF0 帧头的最小合法 JPEG 字节流供测试夹具使用。"""
    sof_payload = struct.pack('>BHHB', 8, height, width, components) + b'\x00' * (components * 3)
    sof_segment = b'\xff\xc0' + struct.pack('>H', len(sof_payload) + 2) + sof_payload
    return b'\xff\xd8' + sof_segment + b'\xff\xd9'
FIRST = '知识库实战学习 · 第 99 课《测试课程》'
TOPICS = ['知识库', '学习笔记']
PLATFORMS = (
    ('01-抖音', '标题.txt', '整段描述.txt'),
    ('02-小红书', '标题.txt', '笔记正文.txt'),
    ('03-微信视频号', '短标题.txt', '视频描述.txt'),
    ('04-快手', '标题.txt', '整段描述.txt'),
    ('05-B站', '标题.txt', '投稿简介.txt'),
    ('06-YouTube', '标题.txt', '视频说明.txt'),
    ('07-TikTok', '标题.txt', '整段描述.txt'),
)


class ReleaseMaterialsTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.lesson = self.root / 'lessons/99-test'
        self.materials = self.lesson / '发布素材'
        for platform, title, body in PLATFORMS:
            self.write(f'{platform}/{title}', '怎样从资料中找到答案？\n')
            value = FIRST + '\n\n用两份资料比较检索结果，跟着原文核对答案。\n'
            if platform != '05-B站':
                value += '\n#知识库 #学习笔记\n'
            self.write(f'{platform}/{body}', value)
            self.write(f'{platform}/封面.jpg', fake_jpeg(*COVER_DIMENSIONS[f'{platform}/封面.jpg']))
        self.write('01-抖音/横版封面-4比3.jpg', fake_jpeg(*COVER_DIMENSIONS['01-抖音/横版封面-4比3.jpg']))
        self.write('05-B站/投稿标签.txt', '\n'.join(TOPICS) + '\n')
        self.output = self.root / 'dist/知识库实战学习-第99课-七平台发布素材.zip'

    def write(self, path, value):
        target = self.materials / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(value.encode() if isinstance(value, str) else value)

    def run_cli(self, script, *args):
        return subprocess.run([sys.executable, '-B', str(SCRIPTS / script), *map(str, args),
                               '--first-line', FIRST, '--topics', *TOPICS],
                              capture_output=True, text=True)

    def check(self, *extra):
        archive = self.root / 'old.zip'
        with ZipFile(archive, 'w') as package:
            for source in self.materials.rglob('*'):
                if source.is_file():
                    package.write(source, '发布素材/' + source.relative_to(self.materials).as_posix())
        return self.run_cli('check-release-copy.py', archive, *extra)

    def assert_rejected(self, result, filename):
        self.assertNotEqual(result.returncode, 0, result.stdout)
        self.assertIn(filename, result.stderr)

    def test_complete_copy_accepted(self):
        result = self.check()
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_missing_title_rejected(self):
        (self.materials / '01-抖音/标题.txt').unlink()
        self.assert_rejected(self.check(), '01-抖音/标题.txt')

    def test_blank_title_rejected(self):
        self.write('03-微信视频号/短标题.txt', ' \n\t\n')
        self.assert_rejected(self.check(), '03-微信视频号/短标题.txt')

    def test_multiline_title_rejected(self):
        self.write('06-YouTube/标题.txt', '第一行\n第二行\n')
        self.assert_rejected(self.check(), '06-YouTube/标题.txt')

    def test_missing_body_rejected(self):
        (self.materials / '02-小红书/笔记正文.txt').unlink()
        self.assert_rejected(self.check(), '02-小红书/笔记正文.txt')

    def test_first_line_and_topics_only_rejected(self):
        self.write('01-抖音/整段描述.txt', FIRST + '\n\n#知识库 #学习笔记\n')
        self.assert_rejected(self.check(), '01-抖音/整段描述.txt')

    def test_bilibili_first_line_only_rejected(self):
        self.write('05-B站/投稿简介.txt', FIRST + '\n')
        self.assert_rejected(self.check(), '05-B站/投稿简介.txt')

    def test_bilibili_topics_only_rejected(self):
        self.write('05-B站/投稿简介.txt', FIRST + '\n\n#知识库 #学习笔记\n')
        self.assert_rejected(self.check(), '05-B站/投稿简介.txt')

    def test_legacy_linked_topics_supported(self):
        value = FIRST + '\n\n介绍如何查原文核对答案。\n\n[#知识库](https://example.com/a) [#学习笔记](https://example.com/b)\n'
        self.write('02-小红书/笔记正文.txt', value)
        self.assertEqual(self.check('--legacy-linked-xhs-topics').returncode, 0)
        self.assert_rejected(self.check(), '02-小红书/笔记正文.txt')

    def test_bilibili_plain_tag_list_is_not_body(self):
        self.write('05-B站/投稿简介.txt', FIRST + '\n\n知识库\n学习笔记\n')
        self.assert_rejected(self.check(), '05-B站/投稿简介.txt')

    def test_complete_materials_without_movie(self):
        self.write('发布清单.md', '[本机审图](../封面设计/审阅.jpg)\n')
        self.write('.DS_Store', b'ignored')
        result = self.run_cli('package-release-materials.py', self.lesson)
        self.assertEqual(result.returncode, 0, result.stderr)
        with ZipFile(self.output) as package:
            self.assertIsNone(package.testzip())
            self.assertEqual(len(package.namelist()), 23)
            for name in package.namelist():
                self.assertEqual(package.read(name), (self.lesson / name).read_bytes())
            self.assertNotIn('发布素材/发布清单.md', package.namelist())
        self.assertEqual(self.run_cli('check-release-copy.py', self.output).returncode, 0)

    def test_bad_source_preserves_previous_archive(self):
        self.output.parent.mkdir()
        self.output.write_bytes(b'previous successful delivery')
        self.write('01-抖音/标题.txt', '\n')
        result = self.run_cli('package-release-materials.py', self.lesson)
        self.assert_rejected(result, '01-抖音/标题.txt')
        self.assertEqual(self.output.read_bytes(), b'previous successful delivery')
        self.assertEqual(list(self.output.parent.iterdir()), [self.output])

    def test_missing_cover_prevents_package(self):
        (self.materials / '01-抖音/横版封面-4比3.jpg').unlink()
        result = self.run_cli('package-release-materials.py', self.lesson)
        self.assert_rejected(result, '01-抖音/横版封面-4比3.jpg')
        self.assertFalse(self.output.exists())

    def test_empty_cover_prevents_package(self):
        self.write('07-TikTok/封面.jpg', b'')
        result = self.run_cli('package-release-materials.py', self.lesson)
        self.assert_rejected(result, '07-TikTok/封面.jpg')
        self.assertFalse(self.output.exists())

    def test_wrong_cover_dimension_or_format_prevents_package(self):
        self.write('06-YouTube/封面.jpg', fake_jpeg(1080, 1440))
        result = self.run_cli('package-release-materials.py', self.lesson)
        self.assert_rejected(result, '06-YouTube/封面.jpg')
        self.assertFalse(self.output.exists())

    def test_too_long_wechat_short_title_rejected(self):
        self.write('03-微信视频号/短标题.txt', '这是一条故意超过十六个字符限制的微信视频号短标题\n')
        result = self.run_cli('package-release-materials.py', self.lesson)
        self.assert_rejected(result, '03-微信视频号/短标题.txt')

    def test_short_chapter_gap_rejected(self):
        self.write(
            '05-B站/投稿简介.txt',
            FIRST + '\n\n实测向量检索与片段回归。\n\n章节\n00:00 开场\n00:18 建表\n00:24 仅六秒短章\n',
        )
        result = self.run_cli('package-release-materials.py', self.lesson)
        self.assert_rejected(result, '05-B站/投稿简介.txt')


if __name__ == '__main__':
    unittest.main()
