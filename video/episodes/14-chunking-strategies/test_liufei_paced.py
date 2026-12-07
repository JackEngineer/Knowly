"""新 Seed Audio 1.5 刘飞干声：真实录音绑定、完整采样、静音裁剪与教学停顿。"""

from hashlib import sha256
import importlib.util
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
spec = importlib.util.spec_from_file_location("new_liufei_prepare", HERE / "prepare-liufei-paced.py")
voice = importlib.util.module_from_spec(spec)
spec.loader.exec_module(voice)


class NewLiufeiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.designs = voice.story()
        cls.generation, cls.original, cls.paragraphs = voice.source_inputs(voice.SOURCE, cls.designs)
        cls.timing, cls.pcm = voice.assemble(cls.designs, voice.SOURCE)

    def test_seed15_only_with_exact_new_source_sha_and_request(self):
        self.assertEqual(self.timing["model"], "doubao-seed-audio-1-5-261128")
        self.assertEqual(self.timing["speaker"], "zh_male_liufei_uranus_bigtts")
        self.assertEqual(self.timing["generation"]["narrationSha256"],
                         "7c95c954ca66d80e9413cfc723db60433e7dbc9d49c922e635df848766bd790f")
        self.assertEqual(self.timing["audio"], "liufei-paced-voice.m4a")
        self.assertTrue(all(source["requestId"] == self.generation["request_id"]
                            and source["file"] == "seed15-liufei/narration.wav"
                            for source in self.timing["sources"]))
        self.assertEqual(self.timing["audioAssembly"]["encodePasses"], 1)
        self.assertEqual(self.timing["audioAssembly"]["sourceSpeed"], 1)

    def test_source_samples_unchanged_and_every_deleted_sample_is_quiet(self):
        for shot, source in zip(self.timing["shots"], self.timing["sources"], strict=True):
            clip = self.original[source["startSample"] * 2:source["endSample"] * 2]
            at = shot["from"] * voice.FRAME_BYTES
            self.assertEqual(self.pcm[at:at + len(clip)], clip)
            self.assertEqual(sha256(clip).hexdigest(), source["decodedPcmSha256"])
            self.assertFalse(any(self.pcm[at + len(clip):(shot["from"] + shot["length"]) * voice.FRAME_BYTES]))
        cuts = self.timing["audioAssembly"]["removedSilence"]
        self.assertEqual(len(cuts), 22)
        for cut in cuts:
            self.assertLessEqual(cut["peakDbfs"], -48)
        retained = sum(s["endSample"] - s["startSample"] for s in self.timing["sources"])
        self.assertEqual(retained + sum(c["removedSamples"] for c in cuts), len(self.original) // 2)

    def test_pov_events_follow_this_new_audio_and_all_captions_are_approved(self):
        self.assertEqual(self.timing["shots"][0]["events"], {
            "remember": 15, "evidence": 101, "restore": 155, "limit": 203,
            "under": 292, "question": 342, "split": 417})
        cursor = 0
        for shot in self.timing["shots"]:
            self.assertEqual(shot["from"], cursor)
            self.assertEqual("".join(cue["text"] for cue in shot["cues"]), self.designs[shot["id"]][1])
            self.assertTrue(all(0 <= cue["from"] < cue["to"] <= shot["length"] for cue in shot["cues"]))
            cursor += shot["length"]
        self.assertEqual(cursor, self.timing["frames"])
        self.assertLess(cursor / 30, 290.87)

    def test_three_parameter_reading_and_real_question_deadline_pause(self):
        shots = self.timing["shots"]
        self.assertEqual([shots[i - 1]["pauseFrames"] for i in (8, 10, 11)], [75, 90, 135])
        self.assertGreaterEqual((shots[14]["length"] - shots[14]["events"]["deadline"]) / 30, 6.67)
        self.assertGreaterEqual(shots[16]["length"] / 30 - shots[16]["wordEndSeconds"], 5.27)
        self.assertTrue(shots[2]["showSourceOnEntry"])
        self.assertEqual(shots[16]["reading"], voice.reading_material())
        self.assertIn("只查当前文件夹", shots[16]["reading"])

    def test_wrong_model_hash_and_changed_spoken_word_rejected(self):
        original_read = voice.read_json
        for mutation in (lambda value: value.update(model="doubao-seed-tts-2.0"),
                         lambda value: value["narration"].update(sha256="0" * 64)):
            def changed(path):
                value = original_read(path)
                if path.name == "generation.json":
                    mutation(value)
                return value
            with patch.object(voice, "read_json", side_effect=changed):
                with self.assertRaises(ValueError):
                    voice.source_inputs(voice.SOURCE, self.designs)
        designs = dict(self.designs)
        design, text = designs[15]
        designs[15] = design, text.replace("三十六", "三十五")
        with self.assertRaisesRegex(ValueError, "确认稿不一致"):
            voice.source_inputs(voice.SOURCE, designs)

    def test_never_blind_cut_nonquiet_gap_or_drop_early_next_syllable(self):
        rate = voice.SAMPLE_RATE
        raw = np.zeros(rate, dtype="<i2")
        raw[int(.65 * rate):int(.8 * rate)] = 8000
        groups = [[{"end": .2}], [{"start": .8}]]
        cut = voice.quiet_cuts(raw.tobytes(), groups)[0]
        self.assertLess(cut["endSample"], int(.65 * rate))
        raw[:] = 8000
        with self.assertRaisesRegex(ValueError, "拒绝按字时标盲切"):
            voice.quiet_cuts(raw.tobytes(), groups)


if __name__ == "__main__":
    unittest.main()
