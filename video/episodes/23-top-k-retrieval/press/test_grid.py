import unittest
import cv2
import numpy as np
from PIL import Image
from grid import composite, field


class GridTest(unittest.TestCase):
    def test_quiet_motion(self):
        start = field(0)
        self.assertLessEqual(start.max(), 36)
        # 远景固定，透视线缓慢前移。
        later = field(24)
        self.assertTrue(np.array_equal(start[430:560], later[430:560]))
        self.assertGreater(cv2.absdiff(start, later).mean(), 0.01)
        self.assertLess(cv2.absdiff(start, field(1)).mean(), 0.15)

    def test_foreground_is_unchanged(self):
        im = Image.new("RGB", (1920, 1080), "#10181b")
        im.paste("#66e3ba", (120, 50, 450, 300))
        result = composite(im, 12)
        self.assertTrue(np.all(result[50:300, 120:450] == [102, 227, 186]))
