"""通用录音准备器：输入一致性、词边界与整组输出保护。"""

import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch
import wave

import prepare_voice as voice


class PrepareVoiceTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.audio_dir = self.root / "recordings"
        self.audio_dir.mkdir()
        self.story_file = self.root / "story.json"
        self.output_dir = self.root / "version"
        self.story = {"lessonNumber": "12", "fps": 30, "script": "script.txt", "shots": [
            {"id": 4, "cards": [{"at": "reveal"}], "anchors": {"reveal": "再读原文"}, "pauseFrames": 5},
            {"id": 8, "cards": [{"at": 0}]},
        ]}
        self.narrations = ["先看原图，再读原文。", "保持出处。"]
        self.write_story()
        for scene, narration in zip((4, 8), self.narrations):
            self.recording(scene, narration)
        # 每镜 1 秒 PCM；测试不依赖 TTS 或本机编码器。
        self.decode = patch.object(voice.subprocess, "run", return_value=subprocess.CompletedProcess([], 0, b"\1\0" * 48000))
        self.decode.start()
        self.addCleanup(self.decode.stop)

    def write_story(self):
        voice.write_json(self.story_file, self.story)
        (self.root / "script.txt").write_text("\n\n".join(self.narrations) + "\n", encoding="utf-8")

    def recording(self, scene, narration):
        audio = f"archived mp3 {scene}".encode()
        normalized = voice.letters(narration)
        words = [{"word": word, "startTime": index * 0.05, "endTime": index * 0.05 + 0.04}
                 for index, word in enumerate(normalized)]
        meta = {"scene": scene, "narration": narration, "model": voice.MODEL, "speaker": voice.SPEAKER,
                "sha256": hashlib.sha256(audio).hexdigest(), "words": words}
        (self.audio_dir / f"{scene:02d}.mp3").write_bytes(audio)
        voice.write_json(self.audio_dir / f"{scene:02d}.json", meta)
        return meta

    def test_version_records_source_hash_and_preserves_subtitles_and_frame_aligned_pause(self):
        timeline = voice.prepare(self.story_file, self.audio_dir, self.output_dir)
        self.assertEqual(timeline["durationInFrames"], 65)
        self.assertEqual([(s["from"], s["to"]) for s in timeline["shots"]], [(0, 35), (35, 65)])
        self.assertEqual(timeline["shots"][0]["events"]["reveal"], 6)
        for shot, narration in zip(timeline["shots"], self.narrations):
            self.assertEqual("".join(cue["text"] for cue in shot["cues"]), narration)
            self.assertEqual(shot["sourceSha256"], hashlib.sha256(
                (self.audio_dir / f"{shot['id']:02d}.mp3").read_bytes()).hexdigest())
        config = voice.read_json(self.output_dir / "lesson.json")
        self.assertEqual(config, {"design": "../story.json", "audio": "voice.wav",
                                 "timing": {"file": "timing.json"}})
        self.assertEqual({path.name for path in self.output_dir.iterdir()},
                         {"lesson.json", "voice.wav", "timing.json"})
        with wave.open(str(self.output_dir / "voice.wav"), "rb") as audio:
            self.assertEqual((audio.getframerate(), audio.getnchannels(), audio.getsampwidth()), (48000, 1, 2))
            self.assertEqual(audio.getnframes(), 65 * 1600)
            raw = audio.readframes(audio.getnframes())
            self.assertFalse(any(raw[30 * 3200:35 * 3200]))
        self.assertEqual(voice.subprocess.run.call_args.kwargs["input"], b"archived mp3 8")

    def test_wrong_voice_stale_narration_and_hash_fail_without_partial_output(self):
        for field, value, message in (("speaker", "other", "音色"), ("model", "old", "模型"),
                                      ("narration", "旧稿", "原稿"), ("sha256", "wrong", "sha256")):
            with self.subTest(field=field):
                meta = self.recording(8, self.narrations[1])
                meta[field] = value
                voice.write_json(self.audio_dir / "08.json", meta)
                with self.assertRaisesRegex(ValueError, message):
                    voice.prepare(self.story_file, self.audio_dir, self.output_dir)
                self.assertFalse(self.output_dir.exists())
                self.assertFalse(list(self.root.glob(".prepare-voice-*")))

    def test_timing_rejects_nonfinite_overlap_out_of_audio_and_wrong_words(self):
        for mutate in (lambda words: words[0].update(startTime=float("nan")),
                       lambda words: words[1].update(startTime=0.01),
                       lambda words: words[-1].update(endTime=2),
                       lambda words: words[0].update(word="错")):
            meta = self.recording(4, self.narrations[0])
            mutate(meta["words"])
            voice.write_json(self.audio_dir / "04.json", meta)
            with self.assertRaises(ValueError):
                voice.prepare(self.story_file, self.audio_dir, self.output_dir)
            self.assertFalse(self.output_dir.exists())

    def test_anchors_require_exact_unique_phrase_and_word_start(self):
        for phrase in ("先", "原", "原图。", "English"):
            with self.subTest(phrase=phrase):
                # “先” 出现两次；“图”是一个双字词的内部字符。
                narration = "先看原图，再先读原文。"
                meta = self.recording(4, narration)
                meta["words"][2:4] = [{"word": "原图", "startTime": 0.1, "endTime": 0.19}]
                starts = voice.word_starts(meta, narration, 1)
                checked = "图" if phrase == "原" else phrase
                with self.assertRaises(ValueError):
                    voice.event_frame("reveal", checked, narration, starts, 30)

    def test_subtitles_split_long_text_without_changing_any_character(self):
        narration = "“" + "这是一段没有标点但必须按词边界拆开的很长口播" * 3 + "。”再读原文。"
        starts = {index: index * 0.1 for index in range(len(voice.letters(narration)))}
        cues = voice.subtitle_cues(narration, starts, 400, 30)
        self.assertEqual("".join(cue["text"] for cue in cues), narration)
        self.assertTrue(all(len(cue["text"]) <= voice.MAX_CUE_CHARS for cue in cues))
        self.assertGreater(len(cues), 3)

    def test_existing_nonempty_output_is_untouched_and_empty_directory_allowed(self):
        self.output_dir.mkdir()
        sentinel = self.output_dir / "approved.txt"
        sentinel.write_text("保留")
        with self.assertRaisesRegex(ValueError, "非空"):
            voice.prepare(self.story_file, self.audio_dir, self.output_dir)
        self.assertEqual(sentinel.read_text(), "保留")
        sentinel.unlink()
        voice.prepare(self.story_file, self.audio_dir, self.output_dir)
        self.assertTrue((self.output_dir / "lesson.json").is_file())

    def test_hash_bound_calibration_shares_subtitle_and_event_onset(self):
        digest = voice.read_json(self.audio_dir / "04.json")["sha256"]
        # 跨过后续单字服务时标，但不改变已审字幕和卡片的顺序。
        self.story["shots"][0]["anchors"] = {"reveal": "原图"}
        self.story["shots"][0]["calibration"] = {"sha256": digest, "starts": {"原图": 0.18}}
        self.write_story()
        timeline = voice.prepare(self.story_file, self.audio_dir, self.output_dir)
        shot = timeline["shots"][0]
        self.assertEqual(shot["events"]["reveal"], 6)
        self.assertTrue(shot["cues"][1]["text"].startswith("原图"))
        self.assertEqual(shot["cues"][1]["from"], shot["events"]["reveal"])

    def test_calibration_rejects_stale_hash_invalid_seconds_and_reversed_cues(self):
        digest = voice.read_json(self.audio_dir / "04.json")["sha256"]
        for calibration in ({"sha256": "old", "starts": {"再读原文": 0.62}},
                            {"sha256": digest, "starts": {"再读原文": float("nan")}},
                            {"sha256": digest, "starts": {"再读原文": 1.2}},
                            {"sha256": digest, "starts": {"看不到这句": 0.2}},
                            {"sha256": digest, "starts": {"先看原图": 0.8}}):
            with self.subTest(calibration=calibration):
                self.story["shots"][0]["calibration"] = calibration
                self.write_story()
                with self.assertRaises(ValueError):
                    voice.prepare(self.story_file, self.audio_dir, self.output_dir)
                self.assertFalse(self.output_dir.exists())

    def test_selected_shots_and_paragraph_count_are_validated(self):
        for selected in ([4, 8], [8, 4], [4, 4], [999], []):
            with self.subTest(selected=selected), self.assertRaises(ValueError):
                voice.prepare(self.story_file, self.audio_dir, self.output_dir, selected)
        sample_dir = self.root / "sample"
        voice.prepare(self.story_file, self.audio_dir, sample_dir, [4])
        self.assertEqual(voice.read_json(sample_dir / "lesson.json")["shotIds"], [4])
        (self.root / "script.txt").write_text(self.narrations[0])
        with self.assertRaisesRegex(ValueError, "段数"):
            voice.prepare(self.story_file, self.audio_dir, self.output_dir)


if __name__ == "__main__":
    unittest.main()
