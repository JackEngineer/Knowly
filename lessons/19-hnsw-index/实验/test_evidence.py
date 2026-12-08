#!/usr/bin/env python3
"""第 19 课 HNSW 索引实测回读离线核验测试。"""
from __future__ import annotations

import json
from pathlib import Path
import unittest

EXP_DIR = Path(__file__).resolve().parent
EVIDENCE_PATH = EXP_DIR / "实验回读.json"


class Lesson19EvidenceTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.data = json.loads(EVIDENCE_PATH.read_text(encoding="utf-8"))
        cls.bench = cls.data["benchmark"]
        cls.cfgs = {c["label"]: c for c in cls.bench["hnsw_configs"]}

    def test_exact_vs_hnsw_buffers_and_speedup(self) -> None:
        exact = self.bench["exact_baseline"]
        m16 = self.cfgs["m16_efc64"]
        self.assertGreater(exact["median_query_ms"], 15.0)
        self.assertLess(m16["median_query_ms"], 0.5)
        self.assertGreater(exact["median_query_ms"] / m16["median_query_ms"], 100.0)
        # 读页数下降超过 99%
        self.assertGreater(exact["median_buffers_blocks"], 100000)
        self.assertLess(m16["median_buffers_blocks"] / exact["median_buffers_blocks"], 0.01)

    def test_m_and_ef_construction_tradeoff(self) -> None:
        m4 = self.cfgs["m4_efc16"]
        m8 = self.cfgs["m8_efc32"]
        m16 = self.cfgs["m16_efc64"]
        m32 = self.cfgs["m32_efc128"]

        # 瘦图召回崩塌，默认甜点区接近满分
        self.assertLess(m4["avg_recall_at_10"], 0.25)
        self.assertEqual(m4["perfect_queries"], 0)
        self.assertLess(m8["avg_recall_at_10"], 0.85)
        self.assertGreaterEqual(m16["avg_recall_at_10"], 0.99)

        # m=32 建索引大幅变慢、查询更慢，但召回只多不到 1%
        self.assertGreater(m32["build_seconds"] / m16["build_seconds"], 2.0)
        self.assertGreater(m32["median_query_ms"], m16["median_query_ms"])
        self.assertLessEqual(m32["avg_recall_at_10"] - m16["avg_recall_at_10"], 0.01)

    def test_maintenance_work_mem_spill_warning(self) -> None:
        mt = self.bench["maintenance_work_mem_test"]
        self.assertGreater(mt["slowdown_ratio"], 3.0)
        notices = "\n".join(mt["pg_notices"])
        self.assertIn("no longer fits into maintenance_work_mem", notices)

    def test_real_query_matches_exact_top10(self) -> None:
        exact_ids = [r["id"] for r in self.bench["real_query_exact_top10"]]
        hnsw_ids = [r["id"] for r in self.bench["real_query_hnsw_m16_top10"]]
        self.assertEqual(hnsw_ids[:3], exact_ids[:3])
        self.assertIn(56, hnsw_ids[:3])


if __name__ == "__main__":
    unittest.main()
