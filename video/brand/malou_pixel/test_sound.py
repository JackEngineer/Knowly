"""独立运行 python3 -B -m unittest discover -s video/brand/malou_pixel。"""

import unittest
import wave
import numpy as np

if __package__:
    from . import sound
else:
    import sound


def samples(kind, layer="mix"):
    return np.frombuffer(sound.pcm(kind, layer), dtype="<i2").reshape(-1, 2)


class PixelSound(unittest.TestCase):
    def test_stems_and_headroom(self):
        for kind, frames in [("intro", 144), ("outro", 240), ("sting", 48)]:
            with self.subTest(kind=kind):
                mix = samples(kind)
                voice, fx = samples(kind, "voice"), samples(kind, "fx")
                self.assertEqual(mix.shape, (frames * 2000, 2))
                self.assertTrue(np.array_equal(mix, voice.astype(np.int32) + fx))
                self.assertTrue(np.array_equal(fx, samples(kind, "fx")))
                self.assertLess(np.abs(mix.astype(np.int32)).max(), 24000)
                self.assertFalse(mix[[0, -1]].any())
                self.assertGreater(np.corrcoef(mix.T)[0, 1], 0.95)
        self.assertFalse(samples("sting", "voice").any())
        self.assertTrue(samples("sting", "mix").any())

    def test_voice_samples_and_sync(self):
        for kind, start in [("intro", 30), ("outro", 24)]:
            voice = samples(kind, "voice")
            with wave.open(str(sound.asset(kind)), "rb") as wav:
                original = wav.readframes(wav.getnframes())
            self.assertEqual(voice[start * 2000 :].tobytes()[: len(original)], original)
            self.assertFalse(voice[: start * 2000].any())
            fx = samples(kind, "fx")
            active = slice(start * 2000, (85 if kind == "intro" else 212) * 2000)
            self.assertLess(fx[active].std(), 0.12 * voice[active].std())

    def test_action_frames(self):
        for kind, marks in [
            ("intro", [15, 48, 55, 62, 69, 85, 90, 101, 112]),
            ("outro", [136, 149, 158, 212, 220, 228]),
            ("sting", [4, 10, 16, 22, 30]),
        ]:
            fx = samples(kind, "fx").reshape(-1, 2000, 2)
            for f in marks:
                self.assertGreater(np.abs(fx[f]).max(), 300, (kind, f))

    def test_invalid(self):
        with self.assertRaises(ValueError):
            sound.pcm("missing")
        with self.assertRaises(ValueError):
            sound.pcm("intro", "missing")


if __name__ == "__main__":
    unittest.main()
