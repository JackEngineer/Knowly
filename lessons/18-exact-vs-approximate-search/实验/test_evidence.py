#!/usr/bin/env python3
"""第 18 课实测回读离线核验测试。"""
from __future__ import annotations

import hashlib
import json
from pathlib import Path
import unittest

EXP_DIR = Path(__file__).resolve().parent
ROOT = EXP_DIR.parents[2]
SOURCE_DIR = ROOT / "lessons/13-chunking-basics/实验/原件"
EVIDENCE_PATH = EXP_DIR / "实验回读.json"


class Lesson18EvidenceTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.data = json.loads(EVIDENCE_PATH.read_text(encoding="utf-8"))
        cls.bench = cls.data["benchmark"]

    def test_persistent_table_untouched_and_sources_match(self) -> None:
        env = self.data["environment"]
        self.assertEqual(env["persistent_table_rows_before"], 54)
        self.assertEqual(env["persistent_table_rows_after"], 54)
        self.assertEqual(env["embed_model"], "qwen3-embedding:0.6b")
        for title, expected_sha in env["source_sha256"].items():
            actual_sha = hashlib.sha256((SOURCE_DIR / title).read_bytes()).hexdigest()
            self.assertEqual(actual_sha, expected_sha, f"原件摘要不符：{title}")
        for row in self.data["real_rows_meta"]:
            text = (SOURCE_DIR / row["knowledge_title"]).read_text(encoding="utf-8")
            self.assertEqual(text[row["start_at"]:row["end_at"]], row["chunk_content"])

    def test_exact_vs_ann_speed_and_recall_tradeoff(self) -> None:
        small_ms = self.bench["small_table_54_exact"]["median_ms"]
        batch = self.bench["batch_30_queries_20k"]
        exact_ms = batch["exact"]["median_ms"]
        self.assertLess(small_ms, 1.0)
        self.assertGreater(exact_ms, small_ms * 50)

        ef10 = batch["hnsw"]["10"]
        ef20 = batch["hnsw"]["20"]
        ef40 = batch["hnsw"]["40"]
        ef100 = batch["hnsw"]["100"]

        # 召回率随 ef_search 单调不降，耗时随 ef_search 单调不降
        self.assertLess(ef10["avg_recall_at_10"], 0.85)
        self.assertLessEqual(ef10["avg_recall_at_10"], ef20["avg_recall_at_10"])
        self.assertLessEqual(ef20["avg_recall_at_10"], ef40["avg_recall_at_10"])
        self.assertLessEqual(ef40["avg_recall_at_10"], ef100["avg_recall_at_10"])
        self.assertEqual(ef100["avg_recall_at_10"], 1.0)

        self.assertLessEqual(ef10["median_ms"], ef20["median_ms"])
        self.assertLessEqual(ef20["median_ms"], ef40["median_ms"])
        self.assertLessEqual(ef40["median_ms"], ef100["median_ms"])
        self.assertGreater(ef40["speedup_vs_exact"], 50.0)

    def test_filtered_postfilter_trap_and_iterative_fix(self) -> None:
        flt = self.bench["filtered_search_1pct"]
        self.assertEqual(flt["exact"]["returned_count"], 10)
        self.assertEqual(flt["exact"]["returned_ids"][0], 56)
        # 关闭迭代扫描时，后过滤返回远不足 10 条
        self.assertLess(flt["hnsw_off_ef10"]["returned_count"], 10)
        self.assertLess(flt["hnsw_off_ef40"]["returned_count"], 10)
        self.assertEqual(flt["hnsw_off_ef40"]["returned_count"], 1)
        # 开启严格顺序迭代扫描后恢复满 10 条且召回率 100%
        self.assertEqual(flt["hnsw_iterative_strict_ef40"]["returned_count"], 10)
        self.assertEqual(flt["hnsw_iterative_strict_ef40"]["recall_at_10"], 1.0)
        self.assertEqual(
            flt["hnsw_iterative_strict_ef40"]["returned_ids"],
            flt["exact"]["returned_ids"],
        )


if __name__ == "__main__":
    unittest.main()
