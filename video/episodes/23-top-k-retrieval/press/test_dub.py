"""刘飞配音以已审画面为准。切坏首尾或改动时间轴必须中止导出。"""

import unittest
import numpy as np
from audio import lines, root
from dub import load_recording, fit_track, RATE, STEP


class DubTest(unittest.TestCase):
    def test_default_narration_needs_no_trial_audio(self):
        from pathlib import Path
        from tempfile import TemporaryDirectory
        from unittest.mock import patch
        import audio

        with TemporaryDirectory() as tmp, patch.object(audio, "out", Path(tmp)):
            clips = [clip for _, clip in audio.recordings()]
            self.assertEqual(audio.rate, RATE)
            self.assertTrue(np.array_equal(np.concatenate(clips), self.audio))

    def test_greeting_uses_approved_liufei_recording(self):
        import sys
        import soundfile as sf
        from unittest.mock import patch

        with patch.object(sys, "path", [str(root / "video/brand"), *sys.path]):
            from malou_pixel.sound import pcm as brand_pcm

        src = (
            root
            / "video/episodes/07-rag-basics/assets/full-voice/source/intro-approved.wav"
        )
        approved, sr = sf.read(src, dtype="int16")
        self.assertEqual(sr, RATE)
        expected = np.rint(approved.astype(float) * 10 ** (-2 / 20)).astype("<i2")
        voice = np.frombuffer(brand_pcm("intro", "voice"), "<i2").reshape(-1, 2)
        for channel in voice.T:
            self.assertTrue(
                np.array_equal(channel[30 * STEP : 30 * STEP + len(expected)], expected)
            )
            self.assertFalse(channel[30 * STEP + len(expected) :].any())

    @classmethod
    def setUpClass(cls):
        cls.source, cls.cuts, cls.frames = load_recording(lines)
        cls.audio = fit_track(cls.source, cls.cuts, cls.frames)

    def test_matches_video(self):
        self.assertEqual(len(self.cuts), 46)
        self.assertEqual(self.cuts[4][0], 344)
        self.assertEqual(len(self.audio), 4050 * STEP)
        self.assertLess(abs(self.audio).max(), 0.96)
        for (start, *_), end in zip(self.cuts, [r[0] for r in self.cuts[1:]] + [4050]):
            voice = self.audio[start * STEP : end * STEP]
            self.assertGreater(np.max(abs(voice[: RATE // 3])), 0.03)
            self.assertLess(np.max(abs(voice[-RATE // 25 :])), 0.03)
            self.assertEqual(voice[-1], 0)

    def test_script_drift(self):
        with self.assertRaises(ValueError):
            load_recording([lines[0].replace("三十", "十三"), *lines[1:]])

    def test_cannot_clip_last_syllable(self):
        with self.assertRaises(ValueError):
            fit_track(self.source, self.cuts, self.cuts[-1][0] + 1)

    def test_separate_number_and_verb(self):
        # 一共 / 四百四十三，二 / 是最佳答案。停顿之后的音节应完整保留。
        for number, split, duration in [(29, 90476, 155), (31, 96873, 210)]:
            frame, begin, _, _ = self.cuts[number - 1]
            start = frame * STEP + (split - begin) * 48
            end = start + duration * 48
            self.assertFalse(self.audio[start:end].any())
            ref = self.source[(split + 10) * 48 : (split + 140) * 48]
            self.assertGreater(
                np.corrcoef(self.audio[end + 480 : end + 140 * 48], ref)[0, 1], 0.99999
            )

    def test_initial_consonants_and_answers(self):
        # 声学起音早于接口句首时标，按原声逐样本检查句首与关键否定词。
        for number, left, right in [
            (12, 37860, 38140),
            (20, 62380, 62670),
            (22, 67080, 67480),
            (34, 105930, 106140),
            (46, 153540, 154090),
        ]:
            frame, begin, _, _ = self.cuts[number - 1]
            ref = self.source[left * 48 : right * 48]
            a = frame * STEP + (left - begin - (190 if number == 22 else 0)) * 48
            self.assertGreater(
                np.corrcoef(self.audio[a : a + len(ref)], ref)[0, 1], 0.99999
            )
