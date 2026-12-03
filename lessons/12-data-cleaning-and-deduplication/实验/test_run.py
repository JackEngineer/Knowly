import unittest
from html.parser import HTMLParser
from run import ROOT, exact_index, naive_index, run


class Anchors(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()

    def handle_starttag(self, tag, attrs):
        self.ids.update(value for key, value in attrs if key == "id")


class ExperimentTest(unittest.TestCase):
    def test_every_source_resolves_to_original_fragment(self):
        for row in run()["原始条目"]:
            file, fragment = row["source"].split("#")
            parser = Anchors()
            parser.feed((ROOT / file).read_text(encoding="utf-8"))
            self.assertIn(fragment, parser.ids)

    def test_exact_preserves_versions_and_every_source(self):
        result = run()
        cleaned, index = result["清洗条目"], result["精确去重"]
        self.assertEqual(
            [(row["version"], row["text"], row["sources"]) for row in index],
            [("新版", "导出链接的有效期为 48 小时。",
              ["原件/详细说明.html#export-new", "原件/常见问题.html#export-new"]),
             ("旧版", "导出链接的有效期为 24 小时。", ["原件/详细说明.html#export-old"])],
        )
        self.assertEqual(sorted(row["source"] for row in cleaned),
                         sorted(source for row in index for source in row["sources"]))
        self.assertTrue(all(row["kind"] == "资料" for row in cleaned))

    def test_exact_does_not_merge_same_text_across_versions(self):
        rows = [{"id": version, "version": version, "text": "同一句话。", "source": version}
                for version in ("新版", "旧版")]
        self.assertEqual(len(exact_index(rows)), 2)

    def test_naive_loses_old_evidence_when_new_comes_first(self):
        result = run()
        self.assertEqual([], result["对照结果"]["索引中按旧版筛选"]["相似度去重"])
        self.assertEqual([row["source"] for row in result["清洗条目"]],
                         result["相似度去重"][0]["sources"])
        self.assertIn("48", result["相似度去重"][0]["text"])
        reversed_index, _ = naive_index(list(reversed(result["清洗条目"][:2])))
        self.assertIn("24", reversed_index[0]["text"])


if __name__ == "__main__":
    unittest.main()
