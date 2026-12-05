"""用真实命令验证离线建库、检索和原文引用。"""

import os
from pathlib import Path
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[1]


class KnowledgeBaseCLI(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="knowly cli ")
        self.addCleanup(self.temp.cleanup)
        self.folder = Path(self.temp.name)
        self.db = self.folder / "索引.sqlite3"

    def run_cli(self, *args, cwd=ROOT, expected=0):
        result = subprocess.run(
            [sys.executable, "-m", "knowledge_base", "--db", str(self.db), *args],
            cwd=cwd, text=True, encoding="utf-8", capture_output=True,
        )
        self.assertEqual(result.returncode, expected, result.stdout + result.stderr)
        return result

    def source(self, name, text):
        path = self.folder / name
        path.write_text(text, encoding="utf-8")
        return path

    def build(self, *paths):
        args = ["build"]
        for path in paths:
            args.extend(["--source", str(path)])
        return self.run_cli(*args)

    def test_custom_corpus_exact_citation_and_two_character_han(self):
        source = self.source("笔记 说明.md", "# 使用说明\n\n## 离线\n\n离线时可以查看已下载的笔记。\n第二行保留原文。\n\n其他功能。\n")
        self.build(source)
        result = self.run_cli("search", "离线", "--top", "1")
        self.assertIn(str(source) + ":5-6", result.stdout)
        self.assertIn("离线时可以查看已下载的笔记。\n第二行保留原文。\n", result.stdout)
        self.assertIn("使用说明 / 离线", result.stdout)
        self.assertNotIn("其他功能。", result.stdout)

    def test_mixed_latin_query_and_single_han(self):
        source = self.source("混合.txt", "SQLite FTS5 支持本地全文检索。\n")
        self.build(source)
        for query in ("sqlite FTS5", "SQLite 检索", "检", 'sqlite \" OR * : ( )'):
            with self.subTest(query=query):
                self.assertIn("SQLite FTS5 支持本地全文检索。", self.run_cli("search", query).stdout)

    def test_no_match_is_success_and_query_is_validated(self):
        self.build(self.source("说明.md", "本地离线笔记。\n"))
        self.assertIn("未找到", self.run_cli("search", "unfindableword").stdout)
        self.assertIn("错误", self.run_cli("search", "!!!", expected=2).stderr)
        self.run_cli("search", "离线", "--top", "0", expected=2)

    def test_repeated_sources_and_rebuild_remove_stale_results(self):
        source = self.source("说明.md", "obsoleteword 离线笔记。\n")
        alias = self.folder / "alias.md"
        alias.symlink_to(source)
        built = self.build(source, source, alias)
        self.assertIn("1 个文件", built.stdout)
        first = self.run_cli("search", "obsoleteword").stdout
        self.build(source)
        self.assertEqual(first, self.run_cli("search", "obsoleteword").stdout)
        source.write_text("replacementword 在线正文。\n", encoding="utf-8")
        self.build(source)
        self.assertIn("未找到", self.run_cli("search", "obsoleteword").stdout)
        self.assertIn("replacementword", self.run_cli("search", "replacementword").stdout)

    def test_failed_rebuild_preserves_previous_index_and_search_snapshot(self):
        source = self.source("原文.md", "stableword 离线原文。\n")
        self.build(source)
        source.write_text("changedword 新内容。\n", encoding="utf-8")
        invalid = self.folder / "损坏.txt"
        invalid.write_bytes(b"\xff\xfe")
        result = self.run_cli("build", "--source", str(source), "--source", str(invalid), expected=2)
        self.assertIn("UTF-8", result.stderr)
        source.unlink()
        self.assertIn("stableword 离线原文。", self.run_cli("search", "stableword").stdout)
        self.assertIn("未找到", self.run_cli("search", "changedword").stdout)

    def test_fenced_heading_and_blank_lines_remain_verbatim(self):
        excerpt = "```md\r\n# 示例标题\r\n\r\nexampleword 离线示例\r\n```\r\n"
        source = self.folder / "代码.md"
        source.write_bytes(("# 真正标题\r\n\r\n" + excerpt).encode("utf-8"))
        self.build(source)
        result = self.run_cli("search", "exampleword")
        self.assertIn(str(source) + ":3-7", result.stdout)
        self.assertIn("章节：真正标题", result.stdout)
        with sqlite3.connect(self.db) as connection:
            stored = connection.execute("SELECT text FROM chunks WHERE text LIKE '%exampleword%'").fetchone()[0]
        self.assertEqual(stored, excerpt)

    def test_default_corpus_and_default_database_are_repo_scoped(self):
        repo = self.folder / "演示仓库"
        module = repo / "knowledge_base"
        module.mkdir(parents=True)
        shutil.copy(ROOT / "knowledge_base" / "__main__.py", module)
        for lesson, text in (("02-second", "secondword 第二课。\n"), ("01-first", "firstword 第一课。\n")):
            folder = repo / "lessons" / lesson
            folder.mkdir(parents=True)
            (folder / "课程原稿.md").write_text(text, encoding="utf-8")
            (folder / "口播稿.txt").write_text("excludedword 不应入库。", encoding="utf-8")
        env = dict(os.environ, PYTHONPATH=str(repo))
        built = subprocess.run([sys.executable, "-m", "knowledge_base", "build"], cwd=repo, env=env, capture_output=True, text=True)
        self.assertEqual(built.returncode, 0, built.stderr)
        default_db = repo / ".knowly" / "index.sqlite3"
        self.assertTrue(default_db.is_file())
        self.db = default_db
        result = self.run_cli("search", "firstword", cwd=repo)
        self.assertIn("lessons/01-first/课程原稿.md:1-1", result.stdout)
        self.assertIn("未找到", self.run_cli("search", "excludedword", cwd=repo).stdout)
        custom = repo / "自选.txt"
        custom.write_text("customword 指定材料。", encoding="utf-8")
        self.run_cli("build", "--source", str(custom), cwd=repo)
        self.assertIn("未找到", self.run_cli("search", "firstword", cwd=repo).stdout)

    def test_missing_database_sources_and_unsupported_files_are_clear_errors(self):
        self.assertIn("先运行", self.run_cli("search", "离线", expected=2).stderr)
        self.run_cli("build", "--source", str(self.folder / "不存在.md"), expected=2)
        self.run_cli("build", "--source", str(self.source("页面.html", "离线")), expected=2)

    def test_database_cannot_overwrite_a_source_even_when_source_is_empty(self):
        empty = self.source("空材料.txt", "")
        valid = self.source("正文.txt", "离线检索资料。\n")
        self.db = empty
        result = self.run_cli("build", "--source", str(empty), "--source", str(valid), expected=2)
        self.assertIn("材料", result.stderr)
        self.assertEqual(empty.read_bytes(), b"")

    def test_database_cannot_overwrite_a_hard_linked_source(self):
        empty = self.source("空材料.txt", "")
        valid = self.source("正文.txt", "离线检索资料。\n")
        os.link(empty, self.db)
        self.run_cli("build", "--source", str(empty), "--source", str(valid), expected=2)
        self.assertEqual(empty.read_bytes(), b"")

    def test_rebuild_preserves_unrelated_sqlite_database(self):
        with sqlite3.connect(self.db) as connection:
            connection.execute("CREATE TABLE chunks(a, b, c, d, e, f, g)")
            connection.execute("INSERT INTO chunks(a) VALUES ('existing data')")
        original = self.db.read_bytes()
        source = self.source("正文.txt", "离线检索资料。\n")
        self.run_cli("build", "--source", str(source), expected=2)
        self.assertEqual(self.db.read_bytes(), original)

    def test_plain_text_markers_and_physical_lines_are_preserved(self):
        source = self.source("纯文本.txt", "# 资料\n\n正文包含换页符\f和分隔符\u2028并保持同一物理行。\n")
        self.build(source)
        result = self.run_cli("search", "资料", "--top", "1")
        self.assertIn(str(source) + ":1-1", result.stdout)
        self.assertIn("# 资料\n", result.stdout)
        result = self.run_cli("search", "换页符", "--top", "1")
        self.assertIn(str(source) + ":3-3", result.stdout)

    def test_oversized_top_is_a_clear_argument_error(self):
        self.build(self.source("资料.txt", "离线原文。\n"))
        result = self.run_cli("search", "离线", "--top", str(2 ** 63), expected=2)
        self.assertIn("错误", result.stderr)
        self.assertNotIn("Traceback", result.stderr)

    def test_heading_preserves_hash_inside_title(self):
        source = self.source("语言.md", "# C#\n\nlanguageword 示例。\n")
        self.build(source)
        self.assertIn("章节：C#\n", self.run_cli("search", "languageword").stdout)


if __name__ == "__main__":
    unittest.main()
