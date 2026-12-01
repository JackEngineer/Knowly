import hashlib
import importlib.util
import json
import unittest
import wave
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch


EPISODE = Path(__file__).resolve().parents[1]
LESSON = EPISODE.parents[2] / 'lessons/08-knowledge-data-sources'
SPEC = importlib.util.spec_from_file_location('lesson08_full_render', EPISODE / 'full/render.py')
RENDER = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(RENDER)


class FullTimelineTest(unittest.TestCase):
    def test_render_rejects_the_approved_master_and_existing_outputs(self):
        with self.assertRaisesRegex(ValueError, '已定稿'):
            RENDER.render(RENDER.MASTER)
        with TemporaryDirectory() as directory:
            existing = Path(directory) / 'existing.mp4'
            existing.write_bytes(b'existing')
            with self.assertRaises(FileExistsError):
                RENDER.render(existing)
            self.assertEqual(existing.read_bytes(), b'existing')

    def test_opening_prefers_the_checked_local_copy_and_validates_the_archive(self):
        data = b'approved opening fixture'
        with TemporaryDirectory() as directory:
            root = Path(directory)
            source = root / 'opening.mp4'
            stage = root / 'stage'
            stage.mkdir()
            with patch.multiple(RENDER, ROOT=root, OPENING=source, OPENING_SHA=hashlib.sha256(data).hexdigest()):
                source.write_bytes(data)
                with patch.object(RENDER.subprocess, 'run', side_effect=AssertionError('不应调用 Git')):
                    self.assertEqual(RENDER.approved_opening(stage), source)
                    source.write_bytes(b'changed')
                    with self.assertRaisesRegex(ValueError, 'SHA-256'):
                        RENDER.approved_opening(stage)
                source.unlink()
                def git_show(command, *, stdout, stderr):
                    self.assertEqual(command[-1], f'{RENDER.ARCHIVE_COMMIT}:opening.mp4')
                    stdout.write(data)
                    return RENDER.subprocess.CompletedProcess(command, 0)
                with patch.object(RENDER.subprocess, 'run', side_effect=git_show):
                    restored = RENDER.approved_opening(stage)
                    self.assertEqual(restored.read_bytes(), data)
                    self.assertEqual(restored.parent, stage)
                    self.assertFalse(source.exists())
                    with patch.object(RENDER, 'OPENING_SHA', 'invalid'):
                        with self.assertRaisesRegex(ValueError, 'SHA-256'):
                            RENDER.approved_opening(stage)

    def test_approved_captions_and_new_script(self):
        full = (LESSON / '中文字幕-完整审片.srt').read_text()
        approved = (EPISODE / 'revised-opening/subtitles.srt').read_text()
        self.assertTrue(full.startswith(approved.rstrip() + '\n\n'))
        lines = [''.join(block.splitlines()[2:]) for block in full.strip().split('\n\n')]
        script = (LESSON / '口播稿-重审版.txt').read_text().splitlines()
        self.assertEqual(''.join(lines), ''.join(script))

    def test_table_question_holds_until_the_next_shot(self):
        timing = json.loads((EPISODE / 'full/timing.json').read_text())
        opening = json.loads((EPISODE / 'revised-opening/timing.json').read_text())
        first = timing['shots'][0]['from']
        self.assertEqual(first, opening['durationInFrames'])
        question, reveal = timing['shots'][4:6]
        self.assertEqual((question['id'], reveal['id']), (8, 9))
        start, end = question['pause']['from'], question['pause']['to']
        self.assertLessEqual(question['words'][-1]['to'], start)
        self.assertEqual(end - start, 2 * timing['fps'])
        self.assertEqual(end, reveal['from'])
        with wave.open(str(EPISODE / 'full/tail.wav'), 'rb') as voice:
            samples = voice.getframerate() // timing['fps']
            voice.setpos((start - first) * samples)
            silent = voice.readframes((end - start) * samples)
        self.assertEqual(len(silent), (end - start) * samples * 2)
        self.assertFalse(any(silent))

    def test_storyboard_and_recorded_captions_tell_the_same_story(self):
        boards = json.loads((LESSON / '分镜/重审版/镜头数据.json').read_text())
        timing = json.loads((EPISODE / 'full/timing.json').read_text())
        for shot in timing['shots']:
            with self.subTest(shot=shot['id']):
                board = boards[shot['id'] - 1]
                self.assertEqual(int(board['id']), shot['id'])
                self.assertEqual(''.join(cue['text'] for cue in shot['cues']), board['narration'])
