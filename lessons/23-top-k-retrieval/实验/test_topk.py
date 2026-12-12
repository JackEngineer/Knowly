import unittest
from replay import replay


class TopK(unittest.TestCase):
    def test_limit(self):
        rows = replay()
        self.assertEqual([row['ids'] for row in rows], [
            [54], [54, 55], [54, 55, 52, 53, 51, 56], [54, 52, 53, 51, 56]])
        self.assertEqual([row['chars'] for row in rows], [75, 106, 453, 422])
        self.assertEqual([row['deadline'] for row in rows], [False, True, True, False])
