"""固定角标、字幕安全区与品牌片的交付约束。"""

import unittest
import numpy as np
from PIL import Image
from audio import lines
from signature import caption, overlay, plate


class SignatureTest(unittest.TestCase):
    def test_caption_contrast_and_safe_area(self):
        for line in lines:
            strip = caption(line)
            self.assertLessEqual(strip.width, 1690)
            self.assertLessEqual(strip.height, 112)

        def lum(rgb):
            return (((np.array(rgb) / 255 + 0.055) / 1.055) ** 2.4) @ [
                0.2126,
                0.7152,
                0.0722,
            ]

        self.assertGreater(
            (lum((248, 241, 217)) + 0.05) / (lum((25, 73, 85)) + 0.05), 7
        )

    def test_stationary_ids_animated_avatar(self):
        def stamp(f):
            img = Image.new("RGB", (1920, 1080))
            overlay(img, f, "")
            return np.asarray(img)

        a, b = stamp(0), stamp(10)
        self.assertTrue(np.array_equal(a[:111, 150:], b[:111, 150:]))
        self.assertTrue(np.any(a[:111, :146] != b[:111, :146]))
        self.assertTrue(a[:111, 1600:].any())
        self.assertFalse(a[114:].any())

    def test_brand_matches_standalone(self):
        from assemble import final_frame, cut, end, intro
        from malou_pixel.artwork import scene, watermark

        for n, kind, f in [(cut, "intro", 96), (end + intro, "outro", 150)]:
            actual = final_frame(n + f)
            original = np.asarray(scene(kind, f))
            self.assertTrue(np.array_equal(actual[120:900], original[120:900]))
            mark = np.asarray(watermark(n + f))
            self.assertTrue(
                np.array_equal(actual[43:97, 70:351], mark[15:69, 16:297, :3])
            )

    def test_title_plate(self):
        for ch in "TOP-K检索":
            self.assertEqual(plate(ch).size, (214, 324))

    def test_title_lock_and_wipe(self):
        from signature import flip, title_scene, transition

        for j, ch in enumerate("TOP-K检索"):
            self.assertEqual(flip(ch, j, 0).tobytes(), plate(" ").tobytes())
            self.assertEqual(flip(ch, j, 39).tobytes(), plate(ch).tobytes())
        start = Image.new("RGB", (1920, 1080), "red")
        transition(start, 19 / 20)
        self.assertEqual(start.tobytes(), title_scene(0).tobytes())

    def test_sound_lock(self):
        from signature_audio import signature_mix, STEP

        cut, intro, title, outro = 1, 144, 81, 240
        pcm = bytes((cut + intro + title + outro) * STEP * 4)
        mixed = signature_mix(pcm, cut, cut + intro)
        self.assertEqual(len(pcm), len(mixed))
        track = np.frombuffer(mixed, "<i2").reshape(-1, STEP, 2)
        self.assertEqual(np.abs(track).max(axis=(1, 2)).argmax(), cut + intro + 39)
        self.assertFalse(track[-outro:].any())
        self.assertFalse(track[-outro - 1].any())

    def test_readable_type(self):
        from film import mask, font
        from assemble import cues

        self.assertEqual(font(65, 0).getname(), ("PingFang SC", "Semibold"))
        self.assertEqual(font(65, 2).getname(), ("PingFang SC", "Medium"))
        for a, b, line in cues:
            stripe = np.asarray(caption(line))
            rows = np.flatnonzero((stripe[:, :, 0] > 200).any(axis=1))
            self.assertGreaterEqual(len(rows), 54, line)
            self.assertGreaterEqual(rows[0], 14, line)
            self.assertGreaterEqual(len(stripe) - rows[-1], 14, line)
            self.assertLessEqual(stripe.shape[1], 1690, line)
        for label, size, face, available in [
            ("0.711", 80, 1, 208),
            ("回收站只保留删除未满 30 天的笔记。", 65, 0, 1130),
            ("打开离线模式后，可以在没有网络时打开附件。", 64, 2, 1370),
            ("未下载的附件要联网后再打开。", 70, 0, 1100),
        ]:
            self.assertLessEqual(mask(label, size, face, 0).width, available, label)

    def test_rank_tickets_clear_heading(self):
        from motion import Rig
        from film import starts, fps

        rig = Rig()
        for cue in (6, 8):
            for step in range(starts[cue] - starts[cue - 1]):
                rig.begin(cue, step / fps, 0, None, None)
                for j in range(1, 5):
                    self.assertGreaterEqual(rig.ticket(j), 230, (cue, step, j))
