import hashlib
import json
import math
from pathlib import Path
import unittest


HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]


class DatabaseEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.evidence = json.loads((HERE / "数据库回读.json").read_text(encoding="utf-8"))
        cls.documents = {row["embedding_id"]: row for row in cls.evidence["documents"]}
        cls.queries = {row["id"]: row for row in cls.evidence["queries"]}
        rows = (HERE / "数据库实验向量.jsonl").read_text(encoding="utf-8").splitlines()
        cls.vectors = {row["id"]: row["vector"] for row in map(json.loads, rows)}

    def test_database_rows_match_original_documents(self):
        self.assertTrue(self.evidence["read_only"])
        self.assertEqual(self.evidence["knowledge_base_model"]["name"], self.evidence["model"]["tag"])
        self.assertEqual(set(self.documents), set(range(51, 57)))
        for doc in self.documents.values():
            with self.subTest(embedding_id=doc["embedding_id"]):
                raw = (REPO / doc["source_path"]).read_bytes()
                self.assertEqual(hashlib.sha256(raw).hexdigest(), doc["source_sha256"])
                self.assertEqual(raw.decode("utf-8")[doc["start_at"]:doc["end_at"]], doc["text"])
                self.assertEqual(doc["indexed_text"], f'{doc["title"]}\n{doc["text"].strip()}')
        self.assertIn("长按一篇笔记，再点「置顶」", self.documents[53]["text"])
        self.assertIn("再点「恢复」", self.documents[54]["text"])
        self.assertNotIn("30 天", self.documents[54]["text"])
        self.assertIn("只保留删除未满 30 天", self.documents[55]["text"])
        self.assertIn("未下载的附件要联网后再打开", self.documents[56]["text"])

    def test_paired_inputs_change_only_the_query_instruction(self):
        cases = {"pinned": 53, "recovery": 55, "attachment": 56}
        self.assertEqual(set(self.queries), set(cases) | {f"{case}_instructed" for case in cases})
        for case, reference_id in cases.items():
            with self.subTest(case=case):
                plain = self.queries[case]
                instructed = self.queries[f"{case}_instructed"]
                self.assertFalse(plain["with_instruction"])
                self.assertTrue(instructed["with_instruction"])
                self.assertEqual(plain["question"], instructed["question"])
                self.assertEqual(plain["input"], plain["question"])
                self.assertEqual(
                    instructed["input"],
                    f'Instruct: {self.evidence["instruction"]}\nQuery:{plain["question"]}',
                )
                self.assertEqual(plain["reference_embedding_id"], reference_id)
                self.assertEqual(instructed["reference_embedding_id"], reference_id)
                self.assertNotEqual(self.vectors[case], self.vectors[f"{case}_instructed"])

    def test_all_scores_recompute_from_persisted_vectors(self):
        self.assertEqual(self.evidence["model"]["dimensions"], 1024)
        self.assertEqual(set(self.vectors), set(self.queries) | {f"doc_{doc}" for doc in self.documents})
        normalized = {}
        for vector_id, vector in self.vectors.items():
            self.assertEqual(len(vector), 1024)
            norm = math.hypot(*vector)
            self.assertTrue(math.isfinite(norm) and norm > 0)
            normalized[vector_id] = [value / norm for value in vector]
        for query in self.queries.values():
            with self.subTest(query=query["id"]):
                scores = {
                    doc: 1 - math.dist(normalized[query["id"]], normalized[f"doc_{doc}"]) ** 2 / 2
                    for doc in self.documents
                }
                ranking = sorted(scores, key=lambda doc: (-scores[doc], doc))
                self.assertEqual([item["embedding_id"] for item in query["ranking"]], ranking)
                for item in query["ranking"]:
                    doc = item["embedding_id"]
                    self.assertAlmostEqual(item["cosine_similarity"], scores[doc], delta=1e-6)
                    self.assertAlmostEqual(item["cosine_distance"], 1 - scores[doc], delta=1e-6)

    def test_ranking_reversal_and_remaining_evidence_gap(self):
        expected = {
            "pinned": [54, 53],
            "pinned_instructed": [53, 54],
            "recovery": [54, 55],
            "recovery_instructed": [54, 55],
            "attachment": [56, 54],
            "attachment_instructed": [56, 54],
        }
        for query_id, top_two in expected.items():
            with self.subTest(query=query_id):
                ranking = self.queries[query_id]["ranking"]
                self.assertEqual([row["embedding_id"] for row in ranking[:2]], top_two)
        self.assertLess(
            self.queries["pinned_instructed"]["ranking"][0]["cosine_similarity"],
            self.queries["pinned"]["ranking"][1]["cosine_similarity"],
        )


if __name__ == "__main__":
    unittest.main()
