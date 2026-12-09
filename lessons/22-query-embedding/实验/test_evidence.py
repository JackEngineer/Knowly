"""校验第 22 课的实测快照、对照条件和检索分数。"""

from collections import Counter
import hashlib
import json
import math
import unittest

import run_experiment as experiment


class ExperimentEvidenceTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.evidence = json.loads(experiment.OUTPUT.read_text(encoding="utf-8"))
        cls.database = cls.evidence["database"]
        cls.results = cls.evidence["results"]
        cls.documents = {row["id"]: row for row in cls.database["documents"]}
        cls.full = {key: row["vector"] for key, row in cls.documents.items()}
        cls.local = {key: cls.full[key] for key, row in cls.documents.items()
                     if row["knowledge_base_id"] == experiment.KB_ID}

    def test_database_snapshot_matches_live_read_only_source(self):
        live = experiment.read_snapshot()
        self.assertTrue(live["read_only"])
        self.assertEqual(self.database, live)
        counts = Counter(row["knowledge_base_id"] for row in self.documents.values())
        inventory = self.evidence["inventory"]
        self.assertEqual(counts, inventory["by_knowledge_base_id"])
        self.assertEqual(len(self.documents), inventory["total"])
        self.assertEqual(inventory["target_kb"], experiment.KB_ID)
        self.assertEqual(len(self.local), inventory["target_count"])
        self.assertEqual(set(self.local), set(range(51, 57)))
        self.assertTrue(all(row["dimension"] == row["actual_dimensions"] == 1024
                            for row in self.documents.values()))
        binding = next(row for row in live["bindings"] if row["knowledge_base_id"] == experiment.KB_ID)
        self.assertEqual(binding["embedding_model_id"], binding["model_id"])
        self.assertEqual((binding["model_name"], binding["model_dimension"]), (experiment.MODEL, 1024))

    def test_ollama_model_identity_and_recorded_vectors(self):
        model = self.evidence["environment"]["model"]
        live = next(row for row in experiment.request("/api/tags")["models"]
                    if row["name"] == experiment.MODEL)
        self.assertEqual(model["digest"], live["digest"])
        self.assertEqual(self.evidence["environment"]["ollama"], experiment.request("/api/version")["version"])
        inputs = self.evidence["query_inputs"]
        for name, actual in zip(inputs, experiment.encode(list(inputs.values())), strict=True):
            with self.subTest(query=name):
                captured = self.evidence["queries"][name]
                self.assertEqual(len(captured), len(actual))
                self.assertLess(math.dist(captured, actual), 1e-4)
        for name, rows in self.evidence["document_variants"].items():
            actual = experiment.encode([row["input"] for row in rows.values()])
            for doc_id, row, vector in zip(rows, rows.values(), actual, strict=True):
                with self.subTest(corpus=name, document=doc_id):
                    self.assertEqual(len(row["vector"]), len(vector))
                    self.assertLess(math.dist(row["vector"], vector), 1e-4)

    def test_original_text_hash_offsets_and_answer_evidence(self):
        for doc_id in self.local:
            row = self.documents[doc_id]
            path = experiment.REPO / row["source_path"]
            source = path.read_bytes()
            self.assertEqual(hashlib.sha256(source).hexdigest(), row["source_sha256"])
            self.assertEqual(source.decode("utf-8")[row["start_at"]:row["end_at"]], row["text"])
        self.assertIn("置顶", self.documents[53]["text"])
        self.assertIn("点「恢复」", self.documents[54]["text"])
        self.assertNotIn("30 天", self.documents[54]["text"])
        self.assertIn("未满 30 天", self.documents[55]["text"])
        self.assertIn("未下载的附件要联网后再打开", self.documents[56]["text"])

    def test_query_and_document_controls(self):
        template = "Instruct: Given a web search query, retrieve relevant passages that answer the query\nQuery:{}"
        inputs = self.evidence["query_inputs"]
        for name, question in experiment.QUESTIONS.items():
            bare, prompted = f"{name}_bare", f"{name}_instructed"
            self.assertEqual(inputs[bare], question)
            self.assertEqual(inputs[prompted], template.format(question))
            for group in (bare, prompted):
                self.assertEqual(self.results[group]["query"], group)
                self.assertEqual(self.results[group]["corpus"], "stored_local")
        for variant in ("bare", "instructed"):
            self.assertEqual(self.results[f"full_{variant}"]["query"], f"pinned_{variant}")
            self.assertEqual(self.results[f"full_{variant}"]["corpus"], "stored_full")
        for variant in ("bare", "instructed"):
            name = f"reencoded_{variant}"
            case = self.results[f"document_{variant}"]
            self.assertEqual(case["query"], "pinned_instructed")
            self.assertEqual(case["corpus"], name)
            rows = self.evidence["document_variants"][name]
            self.assertEqual({int(key) for key in rows}, self.local.keys())
            for doc_id, row in rows.items():
                indexed = self.documents[int(doc_id)]["indexed_text"]
                self.assertEqual(row["input"], indexed if variant == "bare" else template.format(indexed))
        self.assertEqual(self.results["cross_space"]["query"], "pinned_instructed")
        self.assertEqual(self.results["both_rotated"]["query"], "pinned_rotated")
        for case in ("cross_space", "both_rotated"):
            self.assertEqual(self.results[case]["corpus"], "rotated_local")

    def test_complete_rankings_and_distances_recompute(self):
        queries = self.evidence["queries"]

        def quarter_turn(vector):
            return [(-vector[i + 1] if i % 2 == 0 else vector[i - 1])
                    for i in range(len(vector))]

        self.assertEqual(queries["pinned_rotated"], quarter_turn(queries["pinned_instructed"]))
        corpora = {
            "stored_local": self.local,
            "stored_full": self.full,
            "rotated_local": {key: quarter_turn(vector) for key, vector in self.local.items()},
            **{name: {int(key): row["vector"] for key, row in rows.items()}
               for name, rows in self.evidence["document_variants"].items()},
        }
        for name, data in self.results.items():
            with self.subTest(group=name):
                query = queries[data["query"]]
                vectors = corpora[data["corpus"]]
                ranking = data["ranking"]
                ids = [row["id"] for row in ranking]
                self.assertCountEqual(ids, vectors)
                self.assertEqual([row["rank"] for row in ranking], list(range(1, len(ids) + 1)))
                self.assertEqual(ids, [row["id"] for row in sorted(
                    ranking, key=lambda row: (-row["similarity"], row["id"]),
                )])
                for row in ranking:
                    doc = vectors[row["id"]]
                    self.assertEqual(len(query), 1024)
                    self.assertEqual(len(doc), 1024)
                    score = sum(a * b for a, b in zip(query, doc)) / (math.dist(query, [0] * 1024)
                                                                    * math.dist(doc, [0] * 1024))
                    self.assertAlmostEqual(score, row["similarity"], places=12)
                    self.assertAlmostEqual(1 - score, row["distance"], places=12)
                    if "pgvector_distances" in data:
                        self.assertAlmostEqual(1 - score, data["pgvector_distances"][str(row["id"])], places=6)

    def test_observed_rankings_and_rotation(self):
        expected = {
            "pinned_bare": [54, 53, 52], "pinned_instructed": [53, 54, 52],
            "noisy_bare": [56, 54, 52], "noisy_instructed": [56, 54, 53],
            "short_bare": [56, 54, 53], "short_instructed": [56, 54, 53],
            "recovery_bare": [54, 55, 52], "recovery_instructed": [54, 55, 52],
            "full_bare": [42, 47, 54], "full_instructed": [42, 46, 53],
            "document_bare": [53, 54, 52], "document_instructed": [53, 54, 52],
            "cross_space": [53, 54, 55], "both_rotated": [53, 54, 52],
        }
        self.assertEqual(set(self.results), set(expected))
        for name, ids in expected.items():
            with self.subTest(group=name):
                self.assertEqual([row["id"] for row in self.results[name]["ranking"][:3]], ids)
        self.assertEqual(self.results["pinned_instructed"]["ranking"], self.results["both_rotated"]["ranking"])
        self.assertLess(max(abs(row["similarity"]) for row in self.results["cross_space"]["ranking"]), 0.08)
        self.assertLess(self.results["document_instructed"]["ranking"][0]["similarity"],
                        self.results["document_bare"]["ranking"][0]["similarity"])

    def test_reported_differences_recompute(self):
        self.assertEqual(len(self.evidence["comparisons"]), 12)
        for pair in self.evidence["comparisons"]:
            with self.subTest(before=pair["before"], after=pair["after"]):
                before = self.results[pair["before"]]["ranking"]
                after = self.results[pair["after"]]["ranking"]
                before_gap = before[0]["similarity"] - before[1]["similarity"]
                after_gap = after[0]["similarity"] - after[1]["similarity"]
                self.assertAlmostEqual(pair["top1_top2_gap_delta"], after_gap - before_gap, places=12)
                for target in pair["targets"]:
                    old = next(row for row in before if row["id"] == target["id"])
                    new = next(row for row in after if row["id"] == target["id"])
                    self.assertEqual((target["rank_before"], target["rank_after"]), (old["rank"], new["rank"]))
                    self.assertEqual(target["rank_delta"], new["rank"] - old["rank"])
                    for metric in ("distance", "similarity"):
                        self.assertAlmostEqual(target[f"{metric}_delta"], new[metric] - old[metric], places=12)

    def test_source_evidence(self):
        source = self.evidence["source"]
        if not (experiment.REPO / "WeKnora").is_dir():
            self.assertIsNone(source)
            return
        self.assertEqual(source["version_file"], (experiment.REPO / "WeKnora/VERSION").read_text().strip())
        self.assertEqual({row["path"] for row in source["matches"]},
                         {"WeKnora/" + path for path in experiment.SOURCE_CHECKS})
        for row in source["matches"]:
            lines = (experiment.REPO / row["path"]).read_text().splitlines()
            self.assertEqual(lines[row["line"] - 1].strip(), row["text"])


if __name__ == "__main__":
    unittest.main()
