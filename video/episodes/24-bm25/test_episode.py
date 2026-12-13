"""第 24 课的原件、声画时间与读屏边界。"""

import json
import unittest

import timeline as t


class TestEpisode(unittest.TestCase):
    def test_segments(self):
        self.assertEqual(len(t.lines), 57)
        self.assertEqual(len(t.cues), 61)
        self.assertEqual(t.cut, t.start[4] - 144)
        self.assertEqual(t.total, t.outro + 240)
        self.assertTrue(
            all(
                a < b <= c
                for (a, b, _), c in zip(t.cues, [x[0] for x in t.cues[1:]] + [t.total])
            )
        )
        self.assertGreaterEqual(t.start[46] - t.cues[46][1], 48)

    def test_recording(self):
        track = t.read_voice()
        self.assertEqual(len(track), t.total * 2000)
        for n, s in enumerate(t.start):
            self.assertGreater(
                abs(track[s * 2000 : s * 2000 + 6000]).max(), 0.005, n + 1
            )

    def test_phrase_boundaries(self):
        track = t.read_voice()
        for n, (record, line) in enumerate(zip(t.records, t.lines, strict=True), 1):
            words = record["words"]
            self.assertEqual("".join(w["word"] for w in words), line)
            for i, w in enumerate(words):
                self.assertLess(w["startTime"], w["endTime"])
                if i:
                    self.assertLessEqual(words[i - 1]["endTime"], w["startTime"])
                f = t.phrase(n, i)
                self.assertGreater(
                    abs(track[f * t.step : (f + 3) * t.step]).max(), 0.005, (n, i)
                )
                self.assertLess(f, t.start[n] if n < len(t.start) else t.outro)

    def test_chapters(self):
        import re

        for prefix in ("05-", "06-"):
            folder = next((t.lesson / "发布素材").glob(prefix + "*"))
            all_text = "\n".join(file.read_text() for file in folder.glob("*.txt"))
            tags = re.findall(r"^(\d\d):(\d\d) ", all_text, re.M)
            self.assertEqual(
                [60 * int(m) + int(s) for m, s in tags],
                [t.start[i - 1] // t.fps for i in [1, 5, 12, 19, 25, 34, 44, 48, 53]],
            )

    def test_evidence(self):
        report = json.loads((t.lesson / "实验/实验回读.json").read_text())
        bm = report["bm25"]
        short, long = bm["main"][:2]
        self.assertEqual((long["id"], short["id"]), (54, 55))
        self.assertEqual(
            [round(row["score"], 2) for row in (long, short)], [1.47, 1.68]
        )
        self.assertEqual(
            [
                round(
                    abs(long["contributions"][word] - short["contributions"][word]), 2
                )
                for word in report["query"]
            ],
            [0.07, 0.28],
        )
        self.assertEqual(
            [round(row["score"], 3) for row in bm["b_zero"][:2]], [1.409, 1.271]
        )
        self.assertEqual(
            [round(x["score"], 5) for x in report["postgres"]["main"][:2]],
            [0.07177, 0.06079],
        )

    def test_legibility(self):
        import film

        for _, _, line in t.cues:
            self.assertLessEqual(film.caption(line).width, 1760)
        self.assertEqual(len(t.start), len(film.beats))
        self.assertEqual(t.start, film.beats)


if __name__ == "__main__":
    unittest.main()
