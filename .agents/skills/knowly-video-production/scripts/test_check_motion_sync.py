#!/usr/bin/env python3
"""check-motion-sync.py 单元测试。"""
from __future__ import annotations

import importlib.util
from pathlib import Path
import unittest

SCRIPT_PATH = Path(__file__).resolve().parent / "check-motion-sync.py"
SPEC = importlib.util.spec_from_file_location("check_motion_sync", SCRIPT_PATH)
MOD = importlib.util.module_from_spec(SPEC)
assert SPEC and SPEC.loader
SPEC.loader.exec_module(MOD)


class CheckMotionSyncTest(unittest.TestCase):
    def test_passes_when_beats_dense_and_consumed(self) -> None:
        timing = {"fps": 30, "shots": [{"id": 1, "length": 360, "speechEnd": 240, "pauseFrames": 120}]}
        anim = {"1": {"a": 10, "b": 120, "c": 210, "countdownStart": 240}}
        jsx = """
function Shot01Demo({frame, fps, events}) {
  const pA = springProgress(frame, events.a, fps);
  const pB = springProgress(frame, events.b, fps);
  const pC = springProgress(frame, events.c, fps);
  return null;
}
"""
        errors = MOD.check_episode(timing, anim, jsx, max_gap_sec=6.0)
        self.assertEqual(errors, [])

    def test_catches_dead_air_unused_anchor_and_early_reveal(self) -> None:
        timing = {"fps": 30, "shots": [{"id": 5, "length": 600, "speechEnd": 600}]}
        anim = {"5": {"small": 240, "big": 540}}
        jsx = """
function Shot05Scale({frame, fps, events}) {
  const pSmall = springProgress(frame, 0, fps);
  const pBig = springProgress(frame, events.big, fps);
  return null;
}
"""
        errors = MOD.check_episode(timing, anim, jsx, max_gap_sec=6.0)
        joined = "\n".join(errors)
        self.assertIn("静止窗口超限", joined)
        self.assertIn("未消费的动画锚点：events.small", joined)
        self.assertIn("frame=0 抢跑触发", joined)


if __name__ == "__main__":
    unittest.main()
