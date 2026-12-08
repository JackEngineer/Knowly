#!/usr/bin/env python3
"""第 20 课 Metadata 元数据筛选实测回读离线核验测试。"""
from __future__ import annotations

import json
from pathlib import Path
import unittest

EXP_DIR = Path(__file__).resolve().parent
EVIDENCE_PATH = EXP_DIR / "实验回读.json"


class Lesson20EvidenceTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.data = json.loads(EVIDENCE_PATH.read_text(encoding="utf-8"))
        cls.bench = cls.data["benchmark"]
        cls.modes = cls.bench["global_hnsw_modes"]

    def test_dataset_selectivity_counts(self) -> None:
        ts = self.bench["table_stats"]
        self.assertEqual(ts["total"], 20000)
        self.assertEqual(ts["broad_20pct"], 4000)
        self.assertEqual(ts["strict_0p6pct"], 120)
        self.assertEqual(ts["narrow_0p15pct"], 30)

    def test_postfilter_starvation_and_iterative_recovery_on_broad(self) -> None:
        off_b = self.modes["off"]["broad_20pct"]
        rel_b = self.modes["relaxed_order"]["broad_20pct"]
        seq_b = self.bench["exact_seq_baseline"]["broad_20pct"]

        # 20% 宽松过滤下，默认后过滤全员凑不齐 10 条、召回大幅坍塌
        self.assertEqual(off_b["underfilled_queries"], 30)
        self.assertLess(off_b["avg_returned"], 5.0)
        self.assertLess(off_b["avg_recall_at_10"], 0.5)

        # 开启 relaxed_order 迭代扫描后 30/30 凑满 10 条、召回飙升至 >= 98%，远快于全表扫描
        self.assertEqual(rel_b["underfilled_queries"], 0)
        self.assertEqual(rel_b["avg_returned"], 10.0)
        self.assertGreaterEqual(rel_b["avg_recall_at_10"], 0.98)
        self.assertGreater(seq_b["median_query_ms"] / rel_b["median_query_ms"], 10.0)

    def test_strict_and_narrow_filters_favor_partial_and_prefilter(self) -> None:
        off_s = self.modes["off"]["strict_0p6pct"]
        rel_s = self.modes["relaxed_order"]["strict_0p6pct"]
        partial_s = self.bench["partial_hnsw_strict_0p6pct"]
        pre_s = self.bench["prefilter_exact_fallback"]["strict_0p6pct"]

        # 0.6% 严格过滤：默认 HNSW 后过滤 30/30 全空
        self.assertEqual(off_s["zero_result_queries"], 30)
        self.assertEqual(off_s["avg_recall_at_10"], 0.0)

        # Partial HNSW 体积不到全局 1%，且比迭代扫描快 > 100 倍、召回 100%
        fp = self.bench["index_footprint"]
        self.assertLess(fp["partial_hnsw_size_mb"] / fp["global_hnsw_size_mb"], 0.01)
        self.assertEqual(partial_s["avg_recall_at_10"], 1.0)
        self.assertGreater(rel_s["median_query_ms"] / partial_s["median_query_ms"], 100.0)
        self.assertEqual(pre_s["avg_recall_at_10"], 1.0)

        # 0.15% 极窄 JSONB 过滤：B-Tree + GIN 前置过滤比全局 HNSW 迭代扫描快 > 500 倍且 100% 召回
        rel_n = self.modes["relaxed_order"]["narrow_0p15pct"]
        pre_n = self.bench["prefilter_exact_fallback"]["narrow_0p15pct"]
        self.assertEqual(pre_n["avg_recall_at_10"], 1.0)
        self.assertIn("idx_meta_tags_gin", pre_n["sample_plan_nodes"])
        self.assertGreater(rel_n["median_query_ms"] / pre_n["median_query_ms"], 500.0)

    def test_real_query_recovers_row_56(self) -> None:
        rq = self.bench["real_query_comparison"]
        # 无过滤被归档废稿占满，有效目标 0 条
        unfiltered_valid = [
            r for r in rq["unfiltered_hnsw_top10"]
            if r["source_group"] == "kb_offline" and r["status"] == "active"
        ]
        self.assertEqual(len(unfiltered_valid), 0)

        # 默认 HNSW + WHERE 直接返回 0 条
        self.assertEqual(len(rq["filtered_hnsw_off_top10"]), 0)

        # 迭代扫描与 Partial HNSW 均稳稳命中 56 号《离线附件说明》排第 1 名，与精确真值一致
        exact_top3 = [r["id"] for r in rq["filtered_exact_top10"][:3]]
        iter_top3 = [r["id"] for r in rq["filtered_hnsw_strict_iter_top10"][:3]]
        partial_top3 = [r["id"] for r in rq["filtered_partial_hnsw_top10"][:3]]
        self.assertEqual(exact_top3[0], 56)
        self.assertEqual(iter_top3, exact_top3)
        self.assertEqual(partial_top3, exact_top3)


if __name__ == "__main__":
    unittest.main()
