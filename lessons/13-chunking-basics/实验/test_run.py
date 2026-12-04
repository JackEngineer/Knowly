import unittest

from run import SOURCE, compare


STEPS = "打开回收站，选中误删的笔记，再点「恢复」。"
DEADLINE = "回收站只保留删除未满 30 天的笔记。到期后系统会自动清除。"


class ExperimentTest(unittest.TestCase):
    def setUp(self):
        self.source = SOURCE.read_text(encoding="utf-8")
        self.result = compare(self.source)

    def test_whole_document_matches_but_budget_hides_both_passages(self):
        whole = self.result["cases"]["整份"]
        self.assertEqual(whole["ranking"][0]["matched_terms"], ["回收站", "恢复"])
        self.assertIn(STEPS, whole["retrieved_text"])
        self.assertIn(DEADLINE, whole["retrieved_text"])
        self.assertEqual(whole["kept_text"], self.source[:100])
        self.assertNotIn(STEPS, whole["kept_text"])
        self.assertNotIn(DEADLINE, whole["kept_text"])

    def test_chapter_keeps_both_passages(self):
        chapter = self.result["cases"]["按章"]
        self.assertEqual(chapter["ranking"][0]["lines"], [21, 25])
        self.assertEqual(chapter["kept_text"], chapter["retrieved_text"])
        self.assertIn(STEPS, chapter["kept_text"])
        self.assertIn(DEADLINE, chapter["kept_text"])

    def test_single_paragraph_returns_steps_without_deadline(self):
        paragraph = self.result["cases"]["按段"]
        first, second, *_ = paragraph["ranking"]
        self.assertEqual((first["lines"], first["matched_terms"]), ([23, 23], ["回收站", "恢复"]))
        self.assertEqual((second["lines"], second["matched_terms"]), ([25, 25], ["回收站"]))
        self.assertEqual(paragraph["kept_text"], STEPS)
        self.assertNotIn(DEADLINE, paragraph["kept_text"])

    def test_moving_deadline_to_another_chapter_keeps_it_out_of_first_hit(self):
        modified = self.source.replace(DEADLINE, f"第五章 保留期限\n\n{DEADLINE}")
        chapter = compare(modified)["cases"]["按章"]
        self.assertIn(STEPS, chapter["kept_text"])
        self.assertNotIn(DEADLINE, chapter["kept_text"])


if __name__ == "__main__":
    unittest.main()
