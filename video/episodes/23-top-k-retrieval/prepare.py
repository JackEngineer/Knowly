"""在 macOS 离线合成分句旁白，按实录长度和静音边界对齐。"""
import json
from pathlib import Path
import subprocess
import wave
import numpy as np

here = Path(__file__).resolve().parent
root = here.parents[2]
lesson = root / 'lessons' / here.name
build = here / 'full-build'
build.mkdir(exist_ok=True)
rate, fps = 48000, 30
step = rate // fps
audio, shots, events, subtitles = [], [], {}, {}
start = 0


def stamp(frame):
    ms = round(frame * 1000 / fps)
    return f'00:{ms//60000:02}:{ms//1000%60:02},{ms%1000:03}'


for sid, paragraph in enumerate((lesson / '初版/口播稿.txt').read_text().strip().split('\n\n'), 1):
    cues = {}
    lines = paragraph.splitlines()
    offset = 0
    for n, line in enumerate(lines):
        spoken = line.replace('Top-K', 'Top K').replace('知笺', '知尖')
        file = root / '.knowly' / 'line23.aiff'
        file.parent.mkdir(exist_ok=True)
        subprocess.run(['say', '-v', 'Tingting', '-r', '213', '-o', file, spoken], check=True)
        raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', file, '-ar', str(rate),
                                       '-ac', '1', '-f', 'f32le', '-'])
        x = np.frombuffer(raw, '<f4')
        live = np.flatnonzero(abs(x) > .003)
        x = x[max(0, live[0]-480):live[-1]+960]
        pause = 64 if (sid, n) == (6, 2) else 13 if n == len(lines)-1 else 7
        length = (len(x)+step-1)//step + pause
        cues['beat'+str(n)] = offset
        subtitles[start+offset] = (line, length)
        track = np.zeros(length*step)
        track[:len(x)] = x*.78/max(abs(x))
        t = np.arange(9600)/rate
        if n == 0 or (sid, n) in [(4,1),(6,1),(6,3)]:
            track[:len(t)] += .09*np.sin(6.283*t*(135-220*t))*np.exp(-24*t)
        if pause == 64:
            for i in [60,30]:
                a = len(track)-step*i
                track[a:a+len(t)] += .055*np.sin(6.283*t*410)*np.exp(-45*t)
        audio.append(track)
        offset += length
    events[str(sid)] = cues
    shots.append(dict(id=sid, start=start, length=offset, lines=lines))
    start += offset

with wave.open(str(root / '.knowly/23.wav'), 'wb') as out:
    out.setparams((1, 2, rate, 0, 'NONE', ''))
    out.writeframes((np.concatenate(audio)*32767).astype('<i2').tobytes())
for name, obj in [('timing',dict(fps=fps,durationInFrames=start,shots=shots)),('animation-events', events)]:
    (build / (name+'.json')).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n')
(lesson / '初版/中文字幕-完整审片.srt').write_text('\n'.join(
    f'{i}\n{stamp(f)} --> {stamp(f+l)}\n{s}\n' for i,(f,(s,l)) in enumerate(subtitles.items(),1)))
print(start, start/fps)
