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

    def test_liufei_source(self):
        import hashlib
        import subprocess

        meta = json.loads((t.voice / "source.json").read_text())
        self.assertEqual(meta["speaker"], "zh_male_liufei_uranus_bigtts")
        self.assertEqual(meta["model"], "doubao-seed-tts-2.0")
        subtitles = [
            json.loads(row)
            for row in (t.voice / "word-timings.jsonl").read_text().splitlines()
        ]
        self.assertEqual(
            "".join(item["text"] for item in subtitles).splitlines(), t.lines
        )
        raw = subprocess.check_output(
            ["ffmpeg", "-v", "error", "-i", t.voice / "source.flac", "-f", "s16le", "-"]
        )
        self.assertEqual(hashlib.sha256(raw).hexdigest(), meta["pcm_sha256"])
        self.assertEqual(sum(len(r["words"]) for r in t.records), 115)
        for (_, end), (start, _) in zip(t.source_clips, t.source_clips[1:]):
            self.assertLessEqual(end, start)

    def test_dial_and_scores_readable(self):
        self.assertGreaterEqual(t.events.predict - t.phrase(45, 1), 46)
        self.assertGreaterEqual(t.events.margin - t.phrase(39, 3), 15)
        self.assertGreaterEqual(t.events.replace - t.phrase(15, 2), 12)
        self.assertGreaterEqual(t.events.diagnose - t.phrase(50, 1), 20)
        self.assertGreaterEqual(t.events.result - t.cues[46][1], 60)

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

    def test_scale_motion(self):
        from balance import pans, swing

        for f in range(80):
            x, y = pans(swing(f, 40))
            self.assertAlmostEqual(x[0] + y[0], 0)
            self.assertAlmostEqual(x[1] + y[1], 0)
            self.assertAlmostEqual(x[0] ** 2 + y[1] ** 2, 3.46**2)
        self.assertLess(swing(10, 40), 0)
        self.assertGreater(swing(70, 40), 0)
        self.assertEqual(swing(39, 40), swing(40, 40))

    def test_score_animation(self):
        import film

        for i in [54, 55]:
            self.assertEqual(film.parts(i, t.events.inspect), (0, 0))
            a, b = film.parts(i, t.events.combine)
            self.assertEqual(b, 0)
            self.assertEqual(a, film.scores[i]["contributions"]["回收站"])
            a, b = film.parts(i, t.events.winner)
            self.assertAlmostEqual(a + b, film.scores[i]["score"], places=5)

    def test_projected_parts(self):
        from stage import asset

        for name in ["base", "hub", "arm", "left", "right"]:
            obj = asset("scale-" + name)
            self.assertEqual(obj.size, (2160, 1080))
            l, u, r, b = obj.getbbox()
            self.assertGreater(min(l, u, 2160 - r, 1080 - b), 0)
        left = asset("scale-left").getbbox()
        right = asset("scale-right").getbbox()
        self.assertAlmostEqual(left[0] + right[2], 2160, delta=2)
        self.assertAlmostEqual(left[3], right[3], delta=2)

    def test_scale_reading(self):
        # 用最终合成画面的亮色区域验证两次领先方向，避免模型方向与屏幕坐标颠倒。
        import film
        import numpy as np

        for f, leader in [
            (25, 54),
            (77, 55),
            (t.events.winner + 30, 55),
            (t.events.result + 54, 54),
        ]:
            im = np.asarray(film.frame(f))
            edges = []
            for x in (418, 1502):
                mask = im[320:740, x - 48 : x + 48, :].max(axis=2) > 125
                edges.append(np.flatnonzero(mask.any(axis=1))[-1])
            self.assertEqual(54 if edges[0] > edges[1] else 55, leader)

    def test_legibility(self):
        import film

        from stage import caption

        for _, _, line in t.cues:
            self.assertLessEqual(caption(line).width, 1760)
        self.assertEqual(len(t.start), len(film.beats))
        self.assertEqual(t.start, film.beats)


if __name__ == "__main__":
    unittest.main()
