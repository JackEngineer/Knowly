"""校对第 23 课的实验结果、分句、字幕、事件及可选的本地音轨。"""
import json
from pathlib import Path
import re
import wave

here = Path(__file__).resolve().parent
root = here.parents[2]
lesson = root / 'lessons' / here.name
timing = json.loads((here / 'full-build/timing.json').read_text())
anchors = json.loads((here / 'full-build/animation-events.json').read_text())
data = json.loads((lesson / '实验/实验回读.json').read_text())
assert data[2]['ids'] == [54, 55, 52, 53, 51, 56]
assert [r['chars'] for r in data] == [75, 106, 453, 422]
assert round(data[2]['chars']/data[1]['chars'], 2) == 4.27
fps = timing['fps']
duration = timing['durationInFrames']
script = (lesson / '初版/口播稿.txt').read_text().strip().split('\n\n')
srt = (lesson / '初版/中文字幕-完整审片.srt').read_text().strip().split('\n\n')


def millis(stamp):
    h, m, s, ms = map(int, re.split('[:,]', stamp))
    return ((h*60+m)*60+s)*1000+ms


cursor = 0
number = 0
for shot, paragraph in zip(timing['shots'], script, strict=True):
    assert cursor == shot['start']
    assert shot['lines'] == paragraph.splitlines()
    cues = anchors[str(shot['id'])]
    assert len(cues) == len(shot['lines']) <= 6
    for i, line in enumerate(shot['lines']):
        label, stamps, subtitle = srt[number].splitlines()
        start, end = map(millis, stamps.split(' --> '))
        number += 1
        assert label == str(number) and line == subtitle
        assert cursor == shot['start'] + cues[f'beat{i}']
        assert abs(start - cursor*1000/fps) <= .51
        cursor = round(end*fps/1000)
        assert end > start and abs(end - cursor*1000/fps) <= .51
    assert cursor == shot['start'] + shot['length']
assert cursor == duration and number == len(srt)
audio = root / '.knowly/23.wav'
if audio.exists():
    with wave.open(str(audio)) as wav:
        assert wav.getnframes()*fps == duration*wav.getframerate()
print(f'{number} 句与事件逐一对应，{cursor} 帧，音轨校对：{audio.exists()}')
