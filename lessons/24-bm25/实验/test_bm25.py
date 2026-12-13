import json
import unittest

from replay import HERE, corpus, replay, rank


class BM25(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.docs = corpus()
        cls.result = replay(cls.docs)
        cls.pg = json.loads((HERE / "实验回读.json").read_text())["postgres"]

    def test_terms(self):
        self.assertEqual({i: len(tokens) for i, tokens in self.docs.items()},
                         {51: 46, 52: 45, 53: 51, 54: 33, 55: 15, 56: 32})
        self.assertEqual(self.result["avgdl"], 37)
        self.assertEqual(self.result["df"], {"笔记": 5, "回收站": 2})
        self.assertEqual(self.result["idf"], {"笔记": 0.241162, "回收站": 1.029619})

    def test_same_candidates_different_order(self):
        self.assertEqual([r["id"] for r in self.pg["main"]], [54, 55, 53, 52, 51])
        order = self.result["main"]
        self.assertEqual([r["id"] for r in order], [55, 54, 53, 52, 51])
        self.assertEqual([r["tf"] for r in order[:2]],
                         [{"笔记": 1, "回收站": 1}, {"笔记": 3, "回收站": 1}])
        self.assertEqual([round(r["score"], 3) for r in order[:2]], [1.679, 1.465])

    def test_controls(self):
        self.assertEqual([r["id"] for r in self.result["b_zero"][:2]], [54, 55])
        self.assertEqual([round(x, 2) for x in self.result["tf_at_avgdl"]], [0.24, 0.33, 0.38])
        self.assertEqual([round(x, 3) for x in self.result["bin_at_33_and_15"]], [1.077, 1.361])

    def test_exact_terms_only(self):
        self.assertEqual(self.pg["miss"], [])
        self.assertEqual(self.result["miss"], [])
        self.assertEqual(rank({55: ["回收站"]}, ["回收"]), [])

    def test_ties_by_id(self):
        rows = rank({55: ["回收站"], 54: ["回收站"]}, ["回收站"])
        self.assertEqual([r["id"] for r in rows], [54, 55])

    def test_record(self):
        saved = json.loads((HERE / "实验回读.json").read_text())
        self.assertEqual(saved["bm25"], self.result)
