"""身份标记与成片互相独立。"""

import unittest
import numpy as np
from artwork import scene, watermark, logo, letters, action_at


class ArtworkTest(unittest.TestCase):
    def test_exports(self):
        for kind, n in [("intro", 144), ("outro", 240), ("sting", 48)]:
            for vertical in (False, True):
                im = scene(kind, n - 1, vertical)
                self.assertEqual(im.mode, "RGB")
                self.assertEqual(im.size, (1080, 1920) if vertical else (1920, 1080))
                self.assertGreater(np.asarray(im).std(), 20)

    def test_tea_before_clicks(self):
        tea = [
            (f, i)
            for f in range(240)
            for action, i in [action_at("outro", f)]
            if action == "tea"
        ]
        self.assertEqual([f for f, i in tea], list(range(57, 100)))
        self.assertEqual(tea[0][1], tea[-1][1])
        self.assertEqual(max(i for f, i in tea), 3)

    def test_signature(self):
        self.assertEqual(len({letters(i).tobytes() for i in range(4)}), 4)
        for fn in [watermark, logo]:
            for n in [0, 16, 47]:
                im = fn(n)
                self.assertEqual(im.mode, "RGBA")
                self.assertEqual(im.getchannel("A").getextrema(), (0, 255))
                self.assertEqual(im.width % 2 + im.height % 2, 0)
        self.assertNotEqual(watermark(0).tobytes(), watermark(11).tobytes())
        self.assertEqual(watermark(0).tobytes(), watermark(48).tobytes())
        face = lambda f: np.asarray(watermark(f), float)[16:55, 19:58, :3]
        self.assertLess(np.abs(face(47) - face(0)).mean(), 19)
