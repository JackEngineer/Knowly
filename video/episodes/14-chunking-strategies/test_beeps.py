"""检查第 14 课四声标记的识别范围。"""

import unittest

import numpy as np

from check_beeps import RATE, find_marks


def recording(freq=700, pulses=(1, 3, 1, 1), speed=1, gain=.45):
    unit = .06 / speed
    signal = [np.zeros(RATE // 5)]
    for pulse, gap in zip(pulses, (1, 3, 1, 2)):
        t = np.arange(round(pulse * unit * RATE)) / RATE
        signal.extend([gain * np.sin(2 * np.pi * freq * t), np.zeros(round(gap * unit * RATE))])
    return np.concatenate(signal)


class TestAudioMark(unittest.TestCase):
    def test_recognizes_the_old_editions_at_different_levels_and_tempos(self):
        for speed, gain in ((1, .5), (1.13, .18)):
            with self.subTest(speed=speed, gain=gain):
                marks = find_marks(recording(speed=speed, gain=gain))
                self.assertEqual(len(marks), 1)
                self.assertAlmostEqual(marks[0]["fromSeconds"], .2, delta=.02)

    def test_other_notes_and_other_rhythms_do_not_match(self):
        self.assertEqual(find_marks(recording(freq=440)), [])
        self.assertEqual(find_marks(recording(pulses=(1, 1, 1, 1))), [])
        self.assertEqual(find_marks(np.zeros(RATE)), [])
        self.assertEqual(find_marks(np.zeros(8)), [])


if __name__ == "__main__":
    unittest.main()
