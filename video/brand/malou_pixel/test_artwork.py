"""身份标记与成片互相独立。"""

import unittest
import numpy as np
from artwork import scene, watermark, logo, letters, action_at


class ArtworkTest(unittest.TestCase):
    def test_typing(self):
        from artwork import keystroke, hands, workstation

        # 第 21 帧近手已经抬起准备挥手，最后一下由远手完成。
        self.assertEqual(keystroke("intro", 21)[1], 2)
        presses = [48, 55, 62, 69, 85]
        for n in presses:
            self.assertEqual(action_at("intro", n)[0], "blink")

            _, key = keystroke("intro", n)
            self.assertIsNotNone(key)
            self.assertIsNone(keystroke("intro", n + 3)[1])
            pressed = np.asarray(workstation(n, "intro"))
            up = np.asarray(workstation(n + 3, "intro"))
            self.assertFalse(
                np.array_equal(pressed[149:194, 77:152], up[149:194, 77:152])
            )
        self.assertGreaterEqual(len({hands(i, True).tobytes() for i in range(16)}), 12)
        self.assertIsNone(keystroke("outro", 75)[1])

    def test_greeting_arm_and_mouse(self):
        from artwork import workstation

        # 正片 00:16 和 02:56。肘下不能露出断层，桌面要有独立的浅色鼠标。
        for kind, f in [("intro", 40), ("outro", 30), ("sting", 16)]:
            im = np.asarray(workstation(f, kind))
            self.assertTrue(im[158:165, 111:132, 3].all(), kind)
            self.assertGreater((im[182:203, 141:174, 1] > 170).sum(), 48, kind)

    def test_physical_clicks(self):
        from artwork import workstation, keystroke

        for f in (136, 149, 158):
            self.assertIsNone(keystroke("outro", f)[1])
            a, b, c = [np.asarray(workstation(n, "outro")) for n in (f - 1, f, f + 2)]
            self.assertTrue(np.array_equal(a[145:178, 82:123], b[145:178, 82:123]))
            self.assertFalse(np.array_equal(a[171:198, 130:175], b[171:198, 130:175]))
            self.assertFalse(np.array_equal(b[171:198, 130:175], c[171:198, 130:175]))

    def test_monitor_faces_actor(self):
        from artwork import workstation

        for kind in ("intro", "outro", "sting"):
            im = np.asarray(workstation(20, kind), int)
            bright_glass = (im[:, :, 1] - im[:, :, 0] > 24) & (
                im[:, :, 2] - im[:, :, 0] > 24
            )
            self.assertFalse(bright_glass[97:165, 15:64].any())
            self.assertLessEqual(bright_glass[97:165, 65:85].sum(axis=1).max(), 5)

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
