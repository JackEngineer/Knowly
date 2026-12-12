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
            self.assertLessEqual(strip.height, 101)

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
        self.assertTrue(track[-outro:].any())
        self.assertFalse(track[-outro - 1].any())
