"""基于自然起音定位镜头。正文、品牌和思考停顿共用一条 24 fps 时间线。"""

import hashlib
import json
from math import ceil
from pathlib import Path
import subprocess
import sys
from types import SimpleNamespace

import numpy as np

here = Path(__file__).resolve().parent
root = here.parents[2]
lesson = root / "lessons" / here.name
out = root / ".knowly/24-liufei"
out.mkdir(exist_ok=True, parents=True)
sys.path.insert(0, str(root / "video/brand"))
from malou_pixel.artwork import CUES, DURATIONS
from malou_pixel.sound import pcm

fps = 24
step = 48000 // fps
master = root / "dist/Knowly-第24课-BM25-精密天平版-刘飞2.0.mp4"
srt = lesson / "中文字幕-完整审片.srt"
lines = (lesson / "口播稿.txt").read_text().splitlines()
voice = here / "liufei"
meta = json.loads((voice / "source.json").read_text())
if (meta["model"], meta["speaker"], meta["sample_rate"]) != (
    "doubao-seed-tts-2.0",
    "zh_male_liufei_uranus_bigtts",
    24000,
):
    raise ValueError("请核对刘飞 2.0 的录音来源和采样率")
service = [
    json.loads(row) for row in (voice / "word-timings.jsonl").read_text().splitlines()
]
records = meta["cuts"]
if (
    "".join(r["text"] for r in service).splitlines() != lines
    or [r["text"] for r in records] != lines
):
    raise ValueError("原声时标、波形剪辑表与口播稿不符")
keys = """hook ask query weigh title define sum six split either chosen
longHits shortHits pg pgWon replace bmWon compare narrow common rare
idf doc weight both extra isolate assume once twice thrice diminishing
saturate spread firstLength secondLength focus inspect revenue margin
combine deficit winner parameter dial predict result paraphrase empty
exact diagnose debug source excerpt expiry synonyms tryCode""".split()
assert len(keys) == len(lines)
intro = DURATIONS["intro"]
source_clips = []
start = []
cues = []
clock = 0
for i, (record, line) in enumerate(zip(records, lines, strict=True), 1):
    if i == 5:
        cut = clock
        cues.extend((clock + a, clock + b, c) for a, b, c in CUES["intro"])
        clock += intro
    words = record["words"]
    a = round(words[0]["startTime"] * 48000)
    b = round(words[-1]["endTime"] * 48000)
    # 首音前留 75ms 辅音余量。剪辑表记录服务端原声的绝对位置。
    assert record["onset_ms"] * 48 - a == 3600
    start.append(clock)
    source_clips.append((a, b))
    duration = ceil((b - a) / step)
    text = line.replace("BM 二十五", "BM25")
    cues.append((clock, clock + duration + 2, text))
    clock += duration + {
        1: 9,
        4: 7,
        5: 11,
        11: 9,
        18: 10,
        24: 9,
        33: 12,
        37: 11,
        38: 10,
        43: 10,
        46: 65,
        55: 12,
        57: 12,
    }.get(i, 5)
outro = clock
total = outro + DURATIONS["outro"]
cues.extend((outro + a, outro + b, c) for a, b, c in CUES["outro"])
events = SimpleNamespace(**dict(zip(keys, start, strict=True)))


def phrase(n, k=1):
    """第 n 句第 k 个标点后的短语起音，映射到成片帧号。"""
    r = records[n - 1]
    return start[n - 1] + round(
        fps * (r["words"][k]["startTime"] - r["words"][0]["startTime"])
    )


def read_voice():
    path = voice / "source.flac"
    assert hashlib.sha256(path.read_bytes()).hexdigest() == meta["sha256"]
    raw = np.frombuffer(
        subprocess.check_output(
            [
                "ffmpeg",
                "-v",
                "error",
                "-xerror",
                "-i",
                path,
                "-ar",
                "48000",
                "-ac",
                "1",
                "-f",
                "f32le",
                "-",
            ]
        ),
        "<f4",
    )
    # 只处理气口。首尾渐变均落在保留区，音节不拉伸。
    fade = np.sin(np.linspace(0, np.pi / 2, 480)) ** 2
    y = np.zeros(total * step, dtype=np.float32)
    for (a, b), f in zip(source_clips, start, strict=True):
        assert 0 <= a < b <= len(raw)
        part = y[f * step : f * step + b - a]
        part[:] = raw[a:b]
        part[: len(fade)] *= fade
        part[-len(fade) :] *= fade[::-1]
    return y


def mix():
    x = read_voice()
    # 匹配问候与正文的响度，最高峰保留余量。只对正文整体调一次增益。
    x *= 10 ** (0.5 / 20)
    audio = np.column_stack((x, x))
    for kind, at in [("intro", cut), ("outro", outro)]:
        segment = np.frombuffer(pcm(kind), "<i2").reshape((-1, 2))
        audio[at * step : at * step + len(segment)] = segment / 32768

    def strike(frame, freq, volume, pan=0):
        t = np.arange(12000) / 48000
        wave = (
            np.sin(2 * np.pi * freq * t) + 0.33 * np.sin(2 * np.pi * 2.43 * freq * t)
        ) * np.exp(-28 * t)
        wave += (
            0.45 * np.random.default_rng(frame).normal(size=t.size) * np.exp(-180 * t)
        )
        wave *= volume * (1 - np.exp(-1300 * t))
        wave[-480:] *= np.linspace(1, 0, 480)
        audio[frame * step : frame * step + len(t)] += wave[:, None] * [
            1 - pan,
            1 + pan,
        ]

    for i in (
        1,
        5,
        8,
        12,
        13,
        15,
        17,
        20,
        21,
        29,
        30,
        31,
        35,
        36,
        39,
        41,
        43,
        45,
        47,
        49,
        53,
        55,
    ):
        strike(start[i - 1] + 3, (166, 220, 294)[i % 3], 0.063, 0.12 * (-1) ** i)
    for j in range(4):
        strike(events.title + 4 + j * 4, 245 + j * 45, 0.067)
    for delay in (60, 40, 20):
        strike(events.result - delay, 260, 0.092)
    assert abs(audio).max() < 0.99
    return (audio * 32768).round().astype("<i2")


def stamp(f):
    ms = round(1000 * f / fps)
    return f"00:{ms//60000:02}:{ms//1000%60:02},{ms%1000:03}"


def subtitles():
    return (
        "".join(
            f"{i}\n{stamp(a)} --> {stamp(b)}\n{s}\n\n"
            for i, (a, b, s) in enumerate(cues, 1)
        ).rstrip()
        + "\n"
    )


def export():
    # 品牌是独立短片，动作门禁分别检查开场、正文至猜题和揭晓至结尾。
    shots, table = [], {}
    for n, (a, b) in enumerate(
        [(0, cut), (cut + intro, events.result - 60), (events.result, outro)], 1
    ):
        table[n] = {key: f - a for key, f in vars(events).items() if a <= f < b}
        shots.append(dict(id=n, length=b - a))
    (out / "timing.json").write_text(json.dumps(dict(fps=fps, shots=shots)))
    (out / "animation-events.json").write_text(json.dumps(table))
    (out / srt.name).write_text(subtitles())
    (out / "master.pcm").write_bytes(mix().tobytes())
    print(f"{total} frames, {total/fps:.3f}s, intro {cut}, outro {outro}")
    for n, (key, t, line) in enumerate(zip(keys, start, lines), 1):
        print(n, key, t, stamp(t), line)


if __name__ == "__main__":
    export()
