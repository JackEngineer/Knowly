"""Knowly 仓库规则 linter 的回归单元测试。"""
from __future__ import annotations

from pathlib import Path
import sys
import tempfile
import unittest

SCRIPTS = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPTS))
import lint_repo_rules as linter  # noqa: E402


class RepoRulesLinterTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        (self.root / "video/src").mkdir(parents=True)
        (self.root / "video/src/index.jsx").write_text("registerRoot(Root);\n", encoding="utf-8")
        (self.root / "video/episodes/16-pgvector").mkdir(parents=True)
        (self.root / "video/episodes/16-pgvector/full-entry.jsx").write_text(
            "registerRoot(Full);\n", encoding="utf-8"
        )
        (self.root / "lessons/16-pgvector/发布素材").mkdir(parents=True)
        (self.root / "docs").mkdir()
        (self.root / "AGENTS.md").write_text("[指南](docs/guide.md)\n", encoding="utf-8")
        (self.root / "docs/guide.md").write_text("# 指南\n", encoding="utf-8")

    def test_clean_repo_passes(self):
        self.assertEqual(linter.run_all_checks(self.root), [])

    def test_register_root_in_non_entry_component_rejected(self):
        bad = self.root / "video/episodes/16-pgvector/Scenes.jsx"
        bad.write_text("import {registerRoot} from 'remotion';\nregisterRoot(Bad);\n", encoding="utf-8")
        errors = linter.check_register_root(self.root)
        self.assertTrue(any("Scenes.jsx" in err for err in errors), errors)

    def test_register_root_in_shared_component_rejected(self):
        bad = self.root / "video/src/Shared.jsx"
        bad.write_text("registerRoot(Shared);\n", encoding="utf-8")
        errors = linter.check_register_root(self.root)
        self.assertTrue(any("Shared.jsx" in err for err in errors), errors)

    def test_broken_markdown_link_rejected(self):
        (self.root / "AGENTS.md").write_text("[丢失](docs/missing.md)\n", encoding="utf-8")
        errors = linter.check_markdown_links(self.root)
        self.assertTrue(any("docs/missing.md" in err for err in errors), errors)

    def test_ds_store_in_release_materials_rejected(self):
        (self.root / "lessons/16-pgvector/发布素材/.DS_Store").write_bytes(b"junk")
        errors = linter.check_ds_store(self.root)
        self.assertTrue(any(".DS_Store" in err for err in errors), errors)

    def test_snowman_in_voice_timings_rejected(self):
        timings = self.root / "video/episodes/16-pgvector/voice/word-timings.jsonl"
        timings.parent.mkdir(parents=True)
        timings.write_text('{"char":"☃","start":1.0,"end":1.2}\n', encoding="utf-8")
        errors = linter.check_voice_timings(self.root)
        self.assertTrue(any("word-timings.jsonl" in err for err in errors), errors)

    def test_ci_sparse_checks_docs_and_skips_unfetched_lesson_paths(self):
        (self.root / "AGENTS.md").write_text("[大纲](docs/guide.md) [旧原稿](lessons/01-embedding/课程原稿.md)\n", encoding="utf-8")
        self.assertEqual(linter.run_all_checks(self.root, ci_sparse=True), [])
        (self.root / "AGENTS.md").write_text("[缺失指南](docs/missing.md)\n", encoding="utf-8")
        errors = linter.run_all_checks(self.root, ci_sparse=True)
        self.assertTrue(any("docs/missing.md" in err for err in errors), errors)


if __name__ == "__main__":
    unittest.main()
