"""纯内存回归：虚拟进程结果与字节故障注入；不读真源、不调用FFmpeg，非实音验收。"""

import importlib.util
from fractions import Fraction
from pathlib import Path
import subprocess
import sys
import unittest
from unittest.mock import patch


SCRIPT = Path(__file__).resolve().parents[1] / "prepare-sample.py"
SPEC = importlib.util.spec_from_file_location("lesson08_prepare_sample_offline_test", SCRIPT)
PREP = importlib.util.module_from_spec(SPEC)
sys.modules[SPEC.name] = PREP
SPEC.loader.exec_module(PREP)
# 只有两个内存int16样本，用于测试拒绝/返回路径；从不写入媒体文件。
PCM_FIXTURE = b"\x00\x00\x01\x00"


def completed(*, code=0, stdout=PCM_FIXTURE, stderr=b""):
    return subprocess.CompletedProcess(["memory-only-process"], code, stdout=stdout, stderr=stderr)


def timestamp_ms(text):
    hours, minutes, rest = text.split(":")
    seconds, milliseconds = rest.split(",")
    return ((int(hours) * 60 + int(minutes)) * 60 + int(seconds)) * 1000 + int(milliseconds)


class OfflineOnly(unittest.TestCase):
    def setUp(self):
        # 未显式注入结果的进程与生产入口必须失败，防止测试误读真源/构建资产。
        targets = [(PREP.subprocess, "run"), (PREP, "load_evidence"), (PREP, "load_takes"),
                   (PREP, "build_outputs"), (PREP.Path, "read_bytes"), (PREP.Path, "read_text")]
        for owner, name in targets:
            guard = patch.object(owner, name, side_effect=AssertionError(f"离线测试禁止调用{name}"))
            guard.start()
            self.addCleanup(guard.stop)


class DecodeFailureTests(OfflineOnly):
    def test_decode_command_enables_xerror_at_error_log_level(self):
        command = PREP.decode_command("memory-only-input.mp3")
        self.assertIn("-xerror", command)
        self.assertEqual(command[command.index("-loglevel") + 1], "error")
        self.assertEqual(command[command.index("-protocol_whitelist") + 1], "file,pipe")
        self.assertEqual(command[-3:], ["-f", "s16le", "pipe:1"])

    def test_clean_mock_decode_returns_bytes_without_a_real_process(self):
        for stderr in (b"", b" \t\n"):
            with self.subTest(stderr=stderr):
                with patch.object(PREP.subprocess, "run", return_value=completed(stderr=stderr)) as child:
                    self.assertEqual(PREP.decode_pcm("memory-only-input.mp3"), PCM_FIXTURE)
                child.assert_called_once()
                self.assertIn("-xerror", child.call_args.args[0])
                self.assertIs(child.call_args.kwargs["stderr"], subprocess.PIPE)

    def test_exit_zero_error_stderr_rejects_even_aligned_partial_pcm_and_keeps_all_evidence(self):
        stderr = b"decode error at start\n" + b"x" * 5000 + b"\ncorrupt packet at end\n"
        with patch.object(PREP.subprocess, "run", return_value=completed(stderr=stderr)):
            with self.assertRaises(PREP.PrepError) as caught:
                PREP.decode_pcm("memory-only-input.mp3")
        self.assertEqual(caught.exception.code, "local_tool_failed")
        self.assertEqual(caught.exception.details["exit_code"], 0)
        self.assertEqual(caught.exception.details["stderr"], stderr.decode("utf-8"))
        self.assertIn("-xerror", caught.exception.details["command"])

    def test_nonzero_exit_rejects_partial_stdout_under_both_stderr_policies(self):
        for strict in (False, True):
            with self.subTest(strict=strict):
                with patch.object(PREP.subprocess, "run", return_value=completed(code=1, stderr=b"fatal decode\n")):
                    with self.assertRaises(PREP.PrepError) as caught:
                        PREP.run(["memory-only-process"], strict_error_stderr=strict)
                self.assertEqual(caught.exception.code, "local_tool_failed")
                self.assertEqual(caught.exception.details["exit_code"], 1)
                self.assertEqual(caught.exception.details["stderr"], "fatal decode\n")

    def test_ordinary_success_may_have_legitimate_stderr(self):
        with patch.object(PREP.subprocess, "run", return_value=completed(stdout=b"ok", stderr=b"ordinary status\n")):
            self.assertEqual(PREP.run(["memory-only-process"]), b"ok")

    def test_timeout_rejects_partial_stdout_and_preserves_stderr(self):
        timeout = subprocess.TimeoutExpired(["memory-only-process"], 180,
                                            output=PCM_FIXTURE, stderr=b"decoder timeout evidence\n")
        with patch.object(PREP.subprocess, "run", side_effect=timeout):
            with self.assertRaises(PREP.PrepError) as caught:
                PREP.decode_pcm("memory-only-input.mp3")
        self.assertEqual(caught.exception.code, "local_tool_failed")
        self.assertEqual(caught.exception.details["stderr"], "decoder timeout evidence\n")

    def test_missing_local_tool_still_fails_without_retry(self):
        with patch.object(PREP.subprocess, "run", side_effect=OSError("memory-only missing tool")) as child:
            with self.assertRaises(PREP.PrepError) as caught:
                PREP.decode_pcm("memory-only-input.mp3")
        child.assert_called_once()
        self.assertEqual(caught.exception.code, "local_tool_failed")
        self.assertIn("memory-only missing tool", caught.exception.details["detail"])

    def test_empty_or_odd_mock_pcm_is_not_accepted(self):
        for stdout in (b"", b"\x00"):
            with self.subTest(stdout=stdout):
                with patch.object(PREP.subprocess, "run", return_value=completed(stdout=stdout)):
                    with self.assertRaises(PREP.PrepError):
                        PREP.decode_pcm("memory-only-input.mp3")


class SrtBoundaryTests(OfflineOnly):
    def test_start_ceil_and_end_floor_bracket_exact_frame_time(self):
        frames = list(range(122)) + [1799, 1800, 1801, 107999, 108000, 108001]
        for frame in frames:
            with self.subTest(frame=frame):
                exact = Fraction(frame, PREP.FPS)
                start = Fraction(timestamp_ms(PREP.srt_time(frame)), 1000)
                end = Fraction(timestamp_ms(PREP.srt_time(frame, end=True)), 1000)
                self.assertGreaterEqual(start, exact)
                self.assertLessEqual(end, exact)
                self.assertLess(start - exact, Fraction(1, 1000))
                self.assertLess(exact - end, Fraction(1, 1000))
        self.assertEqual(PREP.srt_time(1), "00:00:00,034")
        self.assertEqual(PREP.srt_time(1, end=True), "00:00:00,033")
        self.assertEqual(PREP.srt_time(120, end=True), "00:00:04,000")

    def test_exported_adjacent_captions_do_not_overlap_or_exceed_exact_clip_end(self):
        ranges = [(0, 1), (1, 2), (2, 3), (3, 4), (119, 120), (120, 121)]
        captions = [{"from": start, "to": end, "lines": ["纯内存边界自检"]} for start, end in ranges]
        blocks = PREP.srt_text(captions).strip().split("\n\n")
        self.assertEqual(len(blocks), len(captions))
        previous_to = 0
        for (start_frame, end_frame), block in zip(ranges, blocks):
            start_text, end_text = block.splitlines()[1].split(" --> ")
            start_ms, end_ms = timestamp_ms(start_text), timestamp_ms(end_text)
            self.assertLessEqual(previous_to, start_ms)
            self.assertLess(start_ms, end_ms)
            self.assertGreaterEqual(Fraction(start_ms, 1000), Fraction(start_frame, PREP.FPS))
            self.assertLessEqual(Fraction(end_ms, 1000), Fraction(end_frame, PREP.FPS))
            previous_to = end_ms
        self.assertEqual(previous_to, 4033)
        self.assertLessEqual(Fraction(previous_to, 1000), Fraction(121, PREP.FPS))

    def test_invalid_frame_types_and_negative_frames_fail(self):
        for frame in (-1, True, False, 1.0, "1", None):
            with self.subTest(frame=frame):
                with self.assertRaises(PREP.PrepError) as caught:
                    PREP.srt_time(frame)
                self.assertEqual(caught.exception.code, "invalid_srt_boundary")

    def test_empty_reversed_overlapping_or_out_of_order_intervals_fail(self):
        bad_ranges = [[(0, 0)], [(2, 1)], [(0, 2), (1, 3)], [(3, 4), (0, 1)]]
        for ranges in bad_ranges:
            with self.subTest(ranges=ranges):
                captions = [{"from": start, "to": end, "lines": ["仅内存"]} for start, end in ranges]
                with self.assertRaises(PREP.PrepError) as caught:
                    PREP.srt_text(captions)
                self.assertEqual(caught.exception.code, "invalid_srt_boundary")

    def test_empty_caption_list_remains_empty(self):
        self.assertEqual(PREP.srt_text([]), "")

    def test_self_test_cli_preserves_all_original_six_checks_without_input_reads(self):
        original = {"30fps/1600samples", "ceil_not_round", "no_subword_interpolation",
                    "missing_word_coverage_rejected", "explicit_data_wrapper", "srt_no_earlier"}
        with patch.object(sys, "argv", [str(SCRIPT), "--self-test"]):
            result = PREP.main()
        self.assertEqual(result["status"], "self_test_ok")
        self.assertTrue(original <= set(result["checks"]))
        self.assertTrue({"srt_end_not_later", "srt_non_overlapping"} <= set(result["checks"]))
        self.assertEqual(result["files_written"], [])
        self.assertIs(result["media_generated"], False)


if __name__ == "__main__":
    unittest.main()
