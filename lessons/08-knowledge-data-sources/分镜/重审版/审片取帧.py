"""让分镜定格与图注使用同一条正式配音字幕的中间帧。"""

import json
from functools import cache
from pathlib import Path

TIMING = Path(__file__).resolve().parents[4] / 'video/episodes/08-knowledge-data-sources/full/timing.json'


@cache
def review_frame(scene_id, caption):
    shots = json.loads(TIMING.read_text(encoding='utf-8'))['shots']
    shot = next(s for s in shots if s['id'] == int(scene_id))
    matches = [cue for cue in shot['cues'] if cue['text'] == caption]
    if len(matches) != 1:
        raise ValueError(f'第 {scene_id} 镜需恰有一条相符的取帧字幕：{caption}')
    cue = matches[0]
    return (cue['from'] + cue['to'] - 1) // 2
