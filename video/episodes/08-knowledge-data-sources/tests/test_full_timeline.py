import json
import unittest
import wave
from pathlib import Path


EPISODE = Path(__file__).resolve().parents[1]
LESSON = EPISODE.parents[2] / 'lessons/08-knowledge-data-sources'


class FullTimelineTest(unittest.TestCase):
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
