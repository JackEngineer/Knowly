"""成品和源码可在仓库之外重用。"""

from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from zipfile import ZipFile
from export import include_source, archive


class BundleTest(unittest.TestCase):
    def test_portable(self):
        with TemporaryDirectory() as temp:
            root = Path(temp) / "品牌包"
            root.mkdir()
            include_source(root)
            self.assertIn(
                "00:00:01,250 --> 00:00:03,625", (root / "intro.srt").read_text()
            )
            self.assertEqual((root / "outro.srt").read_text().count("-->"), 3)
            files = [p.relative_to(root) for p in root.rglob("*") if p.is_file()]
            (root / "personal.txt").write_text("不应打包")
            with ZipFile(archive(root, files)) as z:
                self.assertIsNone(z.testzip())
                self.assertNotIn("品牌包/personal.txt", z.namelist())
                for asset in (
                    "intro.wav",
                    "outro.wav",
                    "avatar-loops/tea.png",
                    "avatar-loops/wave.png",
                    "avatar-loops/blink.png",
                ):
                    self.assertGreater(
                        z.getinfo("品牌包/source/assets/" + asset).file_size, 0
                    )
                self.assertIn("品牌包/source/export.py", z.namelist())
                self.assertIn("品牌包/source/typing-avatar.gif", z.namelist())
                self.assertIn("品牌包/README.md", z.namelist())
