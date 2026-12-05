"""从实际 MP4 复核两道题的收音、停顿、字幕和揭晓帧。"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess

from PIL import Image, ImageChops, ImageStat
from sample_audio import SAMPLE_RATE, SPEECH_RMS, WINDOW, decode, sustained_windows

HERE = Path(__file__).resolve().parent
FPS = 30
SAMPLES_PER_FRAME = SAMPLE_RATE // FPS
SPECS = {
    "restoration": ("恢复步骤与期限", 6, 4, "这位用户照做能找回笔记吗？", 8, "third"),
    "practice": ("离线附件判断", 10, 5, "哪一句决定了答案？", 11, "first"),
}
DRAWING = (92, 405, 988, 1515)
CAPTION = (74, 1623, 1006, 1818)


def ffmpeg(*args):
    return subprocess.check_output(["ffmpeg", "-nostdin", "-v", "error", "-xerror", *args])


def difference(left, right, region):
    with Image.open(left) as a, Image.open(right) as b:
        a, b = a.crop(region), b.crop(region)
        if region == CAPTION:
            levels = [0] * 170 + [255] * 86
            a, b = a.convert("L").point(levels), b.convert("L").point(levels)
        delta = ImageChops.difference(a, b)
        return max(ImageStat.Stat(delta).mean)


def extract(path, points, directory):
    numbers = sorted(set(points.values()))
    selector = "+".join(f"eq(n\\,{number})" for number in numbers)
    directory.mkdir(parents=True, exist_ok=True)
    ffmpeg("-y", "-i", str(path), "-map", "0:v:0", "-vf", "select=" + selector,
           "-fps_mode", "vfr", "-frames:v", str(len(numbers)), "-start_number", "0",
           str(directory / "frame-%02d.png"))
    frames = {number: directory / f"frame-{index:02d}.png" for index, number in enumerate(numbers)}
    return {name: frames[number] for name, number in points.items()}


def srt_time(frame):
    ms = round(frame * 1000 / FPS)
    return f"{ms // 3600000:02d}:{(ms // 60000) % 60:02d}:{(ms // 1000) % 60:02d},{ms % 1000:03d}"


def verify(kind, sample, output, evidence):
    title, question_id, seconds, question, reveal_id, event = SPECS[kind]
    stem = f"Knowly-第13课-{title}-带声样片"
    movie = output / f"{stem}.mp4"
    srt = output / f"{stem}.srt"
    shots = {shot["id"]: shot for shot in sample["shots"]}
    shot = shots[question_id]
    pause = shot["pause"]
    begin, end = (shot["from"] + pause[key] for key in ("from", "to"))
    floor = pause["voiceFloorS16"]
    assert end - begin == seconds * FPS, kind
    pcm = decode(movie)
    assert pcm == decode(HERE / sample["audio"]), f"{kind} 封装后 PCM 与母带不符"
    begin_sample, end_sample = begin * SAMPLES_PER_FRAME, end * SAMPLES_PER_FRAME
    last = next(i for i in range(begin_sample - 1, begin_sample - SAMPLE_RATE, -1) if abs(pcm[i]) > floor)
    first = next(i for i in range(end_sample, end_sample + SAMPLE_RATE) if abs(pcm[i]) > floor)
    peak = max(abs(value) for value in pcm[begin_sample:end_sample])
    assert peak <= floor, f"{kind} 预留作答区间有超过门槛的声音"
    assert first - last - 1 >= seconds * SAMPLE_RATE, kind
    speech_band = decode(movie, speech_band=True)
    shot_start = shot["from"] * SAMPLES_PER_FRAME
    speech_end = sustained_windows(speech_band, shot_start, begin_sample)[-1] + 2 * WINDOW
    speech_resumes = sustained_windows(speech_band, end_sample, end_sample + SAMPLE_RATE)[0]
    assert abs(speech_end - shot_start - pause["sourceSpeechEndSample"]) <= 2 * WINDOW, kind
    assert speech_resumes - speech_end >= seconds * SAMPLE_RATE, kind
    cue = shot["cues"][-1]
    assert cue["text"] == question and cue["to"] == shot["length"], kind
    assert f"{srt_time(shot['from'] + cue['from'])} --> {srt_time(end)}\n{question}" in srt.read_text(), kind
    reveal = shots[reveal_id]["from"] + shots[reveal_id]["events"][event]
    points = {"holdFirst": begin, "holdMiddle": (begin + end) // 2, "holdLast": end - 1,
              "afterHold": end, "beforeReveal": reveal - 1, "reveal": reveal}
    if kind == "practice":
        points.update({"beforeAnswer": shots[11]["from"] + shots[11]["events"]["second"] - 1,
                       "answer": shots[11]["from"] + shots[11]["events"]["second"]})
    frames = extract(movie, points, evidence / kind)
    hold_difference = {
        name: max(difference(frames["holdFirst"], frames[name], region) for region in (DRAWING, CAPTION))
        for name in ("holdMiddle", "holdLast")
    }
    assert max(hold_difference.values()) < 0.35, f"{kind} 作答期间题材或字幕变动"
    assert difference(frames["beforeReveal"], frames["reveal"], DRAWING) > 0.25, kind
    if kind == "practice":
        assert difference(frames["beforeAnswer"], frames["answer"], DRAWING) > 0.25, kind
    return {
        "movie": movie.name, "movieSha256": hashlib.sha256(movie.read_bytes()).hexdigest(),
        "srtSha256": hashlib.sha256(srt.read_bytes()).hexdigest(), "frames": sample["frames"],
        "questionShot": question_id, "question": question, "terminalWord": pause["terminalWord"],
        "pcmMatchesMaster": True, "floorS16": floor, "silencePeakS16": peak,
        "lastActiveSample": last, "nextActiveSample": first, "speechBandRmsS16": SPEECH_RMS,
        "speechEndSeconds": speech_end / SAMPLE_RATE, "nextSpeechSeconds": speech_resumes / SAMPLE_RATE,
        "speechGapSeconds": (speech_resumes - speech_end) / SAMPLE_RATE,
        "speechEndToHoldCutSeconds": (end_sample - speech_end) / SAMPLE_RATE,
        "holdFrames": [begin, end], "holdFrameCount": end - begin,
        "keyFrames": points, "holdImageDelta": hold_difference,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="两段 MP4 和同名 SRT 的目录")
    parser.add_argument("evidence", type=Path, help="复验关键帧的临时目录")
    args = parser.parse_args()
    timing = json.loads((HERE / "sample-timing.json").read_text())
    if timing["fps"] != FPS:
        raise ValueError("当前样片时间线必须是 30 fps")
    result = {kind: verify(kind, sample, args.output, args.evidence) for kind, sample in timing["samples"].items()}
    report = json.dumps({"fps": FPS, "sampleRate": SAMPLE_RATE, "samples": result}, ensure_ascii=False, indent=2) + "\n"
    (HERE / "sample-verification.json").write_text(report)
    print(report, end="")
