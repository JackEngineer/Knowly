import hashlib
import json
import math
from pathlib import Path
import unittest


HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]


class EvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.evidence = json.loads((HERE / "实验回读.json").read_text(encoding="utf-8"))
        rows = (HERE / "模型向量.jsonl").read_text(encoding="utf-8").splitlines()
        cls.vectors = {row["id"]: row["vector"] for row in map(json.loads, rows)}

    def test_passages_match_the_original_files(self):
        for doc in self.evidence["documents"]:
            with self.subTest(document=doc["id"]):
                raw = (REPO / doc["source"]).read_bytes()
                self.assertEqual(hashlib.sha256(raw).hexdigest(), doc["source_sha256"])
                self.assertEqual(raw.decode("utf-8")[doc["start"]:doc["end"]], doc["input"])

        docs = {doc["id"]: doc for doc in self.evidence["documents"]}
        self.assertIn("打开离线模式后", docs["offline_open"]["input"])
        self.assertIn("未下载的附件要联网后再打开", docs["offline_condition"]["input"])

    def test_query_matrix_changes_only_question_or_instruction(self):
        queries = self.evidence["queries"]
        self.assertEqual(len(queries), 4)
        direct = {q["question"]: q["input"] for q in queries if not q["with_instruction"]}
        instructed = {q["question"]: q["input"] for q in queries if q["with_instruction"]}
        self.assertEqual(len(direct), 2)
        self.assertEqual(direct.keys(), instructed.keys())
        for question in direct:
            self.assertEqual(direct[question], question)
            self.assertEqual(instructed[question], f'Instruct: {self.evidence["instruction"]}\nQuery:{question}')

    def test_rankings_recomputed_using_unit_vector_distance(self):
        docs = {doc["id"] for doc in self.evidence["documents"]}
        queries = self.evidence["queries"]
        self.assertEqual(len(docs), 6)
        self.assertEqual(set(self.vectors), docs | {q["id"] for q in queries})
        self.assertEqual(self.evidence["model"]["dimensions"], 1024)
        unit_vectors = {}
        for vector_id, vector in self.vectors.items():
            self.assertEqual(len(vector), 1024)
            norm = math.hypot(*vector)
            self.assertTrue(math.isfinite(norm) and norm > 0)
            unit_vectors[vector_id] = [value / norm for value in vector]
        for query in queries:
            with self.subTest(query=query["id"]):
                normalized_query = unit_vectors[query["id"]]
                scores = {doc: 1 - math.dist(normalized_query, unit_vectors[doc]) ** 2 / 2 for doc in docs}
                ranking = sorted(docs, key=lambda doc: (-scores[doc], doc))
                self.assertEqual([item["id"] for item in query["ranking"]], ranking)
                for item in query["ranking"]:
                    self.assertAlmostEqual(item["cosine_similarity"], scores[item["id"]], places=11)
                self.assertEqual(ranking[:2], ["offline_open", "offline_condition"])
        by_id = {q["id"]: q for q in queries}
        self.assertNotEqual(self.vectors["original"], self.vectors["original_instructed"])
        self.assertNotEqual(self.vectors["original"], self.vectors["rephrased"])
        self.assertGreater(
            by_id["original_instructed"]["ranking"][1]["cosine_similarity"],
            by_id["original"]["ranking"][1]["cosine_similarity"],
        )
        self.assertLess(
            by_id["rephrased_instructed"]["ranking"][1]["cosine_similarity"],
            by_id["rephrased"]["ranking"][1]["cosine_similarity"],
        )


if __name__ == "__main__":
    unittest.main()
