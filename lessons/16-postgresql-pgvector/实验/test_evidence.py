#!/usr/bin/env python3
"""离线核验第 16 课 PostgreSQL + pgvector 实测证据、原件位置、字节占用与维度约束。"""
from __future__ import annotations

import json
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[3]
LESSON16_DIR = ROOT / "lessons/16-postgresql-pgvector"
EVIDENCE_PATH = LESSON16_DIR / "实验/实验回读.json"
LESSON15_EVIDENCE_PATH = ROOT / "lessons/15-vector-databases/实验/平台回读.json"
SRC_DIR = ROOT / "lessons/13-chunking-basics/实验/原件"


class Lesson16EvidenceTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.data = json.loads(EVIDENCE_PATH.read_text(encoding="utf-8"))
        cls.l15 = json.loads(LESSON15_EVIDENCE_PATH.read_text(encoding="utf-8"))
        cls.sources = {
            "知笺使用说明.txt": (SRC_DIR / "知笺使用说明.txt").read_text(encoding="utf-8"),
            "离线附件说明.txt": (SRC_DIR / "离线附件说明.txt").read_text(encoding="utf-8"),
        }

    def test_schema_and_pgvector_extension(self) -> None:
        self.assertIn("PostgreSQL 17.11", self.data["postgres_version"])
        self.assertEqual(self.data["pgvector_version"], "0.8.4")
        cols = {c["column_name"]: c for c in self.data["embeddings_columns"]}
        self.assertEqual(cols["embedding"]["data_type"], "halfvec")
        self.assertEqual(cols["dimension"]["data_type"], "integer")
        self.assertTrue(cols["dimension"]["not_null"])
        self.assertIn("chunk_id", cols)
        self.assertIn("knowledge_base_id", cols)

        idx_defs = {i["index_name"]: i["index_def"] for i in self.data["embeddings_hnsw_indexes"]}
        self.assertIn("embeddings_embedding_idx_1024", idx_defs)
        self.assertIn("WHERE (dimension = 1024)", idx_defs["embeddings_embedding_idx_1024"])

    def test_rows_match_lesson15_sources_and_hashes(self) -> None:
        rows = self.data["storage_rows"]
        self.assertEqual(len(rows), 6)

        l15_hashes = {r["chunk_id"]: r["vector_sha256"] for r in self.l15["after"]["vector_store"]["rows"]}
        for row in rows:
            self.assertEqual(row["dimension"], 1024)
            self.assertEqual(row["actual_dims"], 1024)
            self.assertEqual(row["col_type"], "halfvec")
            src_text = self.sources[row["knowledge_title"]]
            self.assertEqual(src_text[row["start_at"]:row["end_at"]], row["chunk_content"])
            self.assertEqual(row["vector_sha256"], l15_hashes[row["chunk_id"]])

    def test_storage_bytes_comparison(self) -> None:
        for row in self.data["storage_rows"]:
            self.assertEqual(row["halfvec_bytes"], 2052)
            self.assertGreaterEqual(row["text_bytes"], 12743)
            self.assertLessEqual(row["text_bytes"], 12790)
        for item in self.data["precision_comparison_all6"]:
            self.assertEqual(item["f32_bytes"], 4100)
            self.assertEqual(item["halfvec_bytes"], 2052)

    def test_dimension_constraints_and_filtered_query(self) -> None:
        dc = self.data["dimension_constraints"]
        self.assertIn("expected 1024 dimensions, not 1536", dc["fixed_vector_1024_insert_1536_error"])
        self.assertEqual(
            dc["flex_halfvec_dimension_counts"],
            [{"count": 6, "dimension": 1024}, {"count": 1, "dimension": 1536}],
        )
        self.assertIn("different halfvec dimensions 1536 and 1024", dc["flex_unfiltered_query_error"])

        top3 = dc["flex_filtered_top3"]
        self.assertEqual(len(top3), 3)
        self.assertEqual(top3[0]["knowledge_title"], "离线附件说明.txt")
        self.assertEqual(top3[0]["chunk_index"], 0)
        self.assertAlmostEqual(top3[0]["halfvec_score"], 0.710528, places=6)
        self.assertEqual(top3[1]["knowledge_title"], "知笺使用说明.txt")
        self.assertEqual(top3[1]["chunk_index"], 3)
        self.assertAlmostEqual(top3[1]["halfvec_score"], 0.442123, places=6)

    def test_halfvec_vs_float32_ranking_and_precision(self) -> None:
        items = self.data["precision_comparison_all6"]
        self.assertEqual(len(items), 6)
        halfvec_order = [x["id"] for x in sorted(items, key=lambda x: -x["halfvec_score"])]
        f32_order = [x["id"] for x in sorted(items, key=lambda x: -x["float32_score"])]
        self.assertEqual(halfvec_order, f32_order)
        max_diff = max(float(x["abs_diff"]) for x in items)
        self.assertLess(max_diff, 2e-5)


if __name__ == "__main__":
    unittest.main()
