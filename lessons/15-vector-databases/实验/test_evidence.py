import hashlib
import json
import unittest
from pathlib import Path


HERE = Path(__file__).resolve().parent
ORIGINALS = HERE.parents[1] / "13-chunking-basics" / "实验" / "原件"
GUIDE = "知笺使用说明.txt"
ATTACHMENTS = "离线附件说明.txt"
QUESTION = "附件没提前下载，飞机上没网还能打开吗？"
PRACTICE = "删掉的笔记最多在回收站留多久？"


class LessonEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        evidence = json.loads((HERE / "平台回读.json").read_text(encoding="utf-8"))
        cls.before = evidence["before"]
        cls.after = evidence["after"]

    def test_sources_chunks_and_stored_vectors(self):
        for stage in (self.before, self.after):
            rows = stage["vector_store"]["rows"]
            by_chunk = {row["chunk_id"]: row for row in rows}
            chunk_ids = []
            for doc in stage["documents"]:
                source = (ORIGINALS / doc["file"]).read_bytes()
                self.assertEqual(doc["parse_status"], "completed")
                self.assertEqual(doc["summary_status"], "none")
                self.assertEqual(hashlib.sha256(source).hexdigest(), doc["upload_sha256"])
                self.assertEqual(doc["upload_sha256"], doc["download_sha256"])
                for part in doc["chunks"]:
                    chunk_ids.append(part["id"])
                    row = by_chunk[part["id"]]
                    excerpt = source.decode("utf-8")[part["start_at"]:part["end_at"]]
                    self.assertEqual(excerpt, part["content"])
                    self.assertEqual((row["knowledge_id"], row["chunk_index"]),
                                     (doc["knowledge_id"], part["chunk_index"]))
                    self.assertEqual(row["indexed_text"], doc["file"] + "\n" + excerpt.strip())
                    self.assertEqual((row["dimensions"], row["source_type"]), (1024, 0))
                    self.assertRegex(row["vector_sha256"], r"^[0-9a-f]{64}$")
            self.assertCountEqual(chunk_ids, [row["chunk_id"] for row in rows])

    def test_existing_vectors_survive_addition(self):
        self.assertEqual(self.before["kb"], self.after["kb"])
        self.assertEqual(self.before["model"], self.after["model"])
        self.assertEqual(self.after["model"]["name"], "qwen3-embedding:0.6b")
        self.assertEqual(self.after["kb"]["indexing_strategy"],
                         dict(vector_enabled=True, keyword_enabled=False,
                              graph_enabled=False, wiki_enabled=False))
        self.assertEqual([d["file"] for d in self.before["documents"]], [GUIDE])
        self.assertEqual([d["file"] for d in self.after["documents"]], [GUIDE, ATTACHMENTS])
        self.assertEqual(self.before["documents"][0], self.after["documents"][0])
        old = {r["chunk_id"]: r for r in self.before["vector_store"]["rows"]}
        new = {r["chunk_id"]: r for r in self.after["vector_store"]["rows"]}
        self.assertEqual((len(old), len(new)), (5, 6))
        for chunk_id, row in old.items():
            self.assertEqual(row, new[chunk_id])
        self.assertEqual(new.keys() - old.keys(),
                         {p["id"] for p in self.after["documents"][1]["chunks"]})

    def test_ranked_hits_point_back_to_originals(self):
        cases = [
            (self.before, QUESTION, [(GUIDE, 4), (GUIDE, 3), (GUIDE, 2)]),
            (self.after, QUESTION, [(ATTACHMENTS, 1), (GUIDE, 4), (GUIDE, 3)]),
            (self.after, PRACTICE, [(GUIDE, 5), (GUIDE, 4), (GUIDE, 3)]),
        ]
        for stage, question, expected in cases:
            search, = (s for s in stage["searches"] if s["request"]["query_text"] == question)
            self.assertEqual(search["request"], dict(
                query_text=question, disable_keywords_match=True, disable_vector_match=False,
                match_count=3, vector_threshold=0, skip_context_enrichment=True,
            ))
            parts = {p["id"]: (d, p) for d in stage["documents"] for p in d["chunks"]}
            hits = search["results"]
            self.assertEqual([(h["knowledge_title"], h["chunk_index"] + 1) for h in hits], expected)
            for hit in hits:
                doc, part = parts[hit["id"]]
                self.assertEqual((hit["match_type"], hit["knowledge_id"], hit["knowledge_title"]),
                                 (0, doc["knowledge_id"], doc["file"]))
                for key in ("content", "start_at", "end_at", "chunk_index", "chunk_type"):
                    self.assertEqual(hit[key], part[key])


if __name__ == "__main__":
    unittest.main()
