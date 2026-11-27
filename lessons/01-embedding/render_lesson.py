"""Render the illustrated lesson from its OpenMotion assets (macOS, Pillow, FFmpeg)."""
import json
import math
from html.parser import HTMLParser
from pathlib import Path
import subprocess
import tempfile

from PIL import Image, ImageDraw, ImageFont

LESSON = Path(__file__).resolve().parent
PROJECT = LESSON / "openmotion"
OUTPUT = LESSON.parents[1] / "dist" / "Knowly-第01课-文字如何变成向量-图解讲解版.mp4"
FPS = 24
SIZE = (1080, 1920)
FONT = "/System/Library/Fonts/Hiragino Sans GB.ttc"


class Timeline(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scenes = {}
        self.cues = []

    def handle_starttag(self, tag, attrs):
        item = dict(attrs)
        if item.get("data-composition-id") == "main" and "data-duration" in item:
            self.duration = float(item["data-duration"])
        if "data-composition-src" in item:
            self.scenes[item["id"]] = float(item["data-start"])
        if item.get("data-timeline-role") == "caption":
            start = float(item["data-start"])
            self.cues.append((start, start + float(item["data-duration"]), item["data-label"]))
        if item.get("id") == "mandarin-voice":
            self.audio = PROJECT / item["src"]


def lines(text, font):
    result = [""]
    for char in text:
        if result[-1] and font.getlength(result[-1] + char) > 908:
            result.append("")
        result[-1] += char
    return result


def render():
    timeline = Timeline()
    timeline.feed((PROJECT / "index.html").read_text())
    assets = json.loads((PROJECT / "motion-assets.json").read_text())
    cards = [Image.open(PROJECT / row["path"]).convert("RGB").resize(SIZE, Image.Resampling.LANCZOS)
             for row in sorted(assets, key=lambda row: row["itemId"]) if row["itemId"].startswith("shot-")]
    starts = [timeline.scenes[key] for key in ("definition", "meaning", "numbering", "training", "encode", "vector", "experiment")]
    for prefix in ("现在运行程序", "我把问题改成"):
        starts.append(next(start for start, _, text in timeline.cues if text.startswith(prefix)))
    starts.append(timeline.scenes["next"])
    assert len(cards) == len(starts) == 10 and starts == sorted(starts)
    font = ImageFont.truetype(FONT, 47)
    credit = ImageFont.truetype(FONT, 25)
    # Quantize every boundary on the same clock so gaps never accumulate.
    cue_frames = [(round(a * FPS), round(b * FPS), text) for a, b, text in timeline.cues]
    scene_frames = [round(start * FPS) for start in starts]
    total = math.ceil(timeline.duration * FPS)
    boundaries = sorted({0, total, *scene_frames, *(n for a, b, _ in cue_frames for n in (a, b))})
    OUTPUT.parent.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=OUTPUT.parent) as tmp:
        work = Path(tmp)
        script = ["ffconcat version 1.0"]
        for frame, end in zip(boundaries, boundaries[1:]):
            scene = max(i for i, start in enumerate(scene_frames) if start <= frame)
            image = cards[scene].copy()
            draw = ImageDraw.Draw(image)
            caption = next((text for a, b, text in cue_frames if a <= frame < b), "")
            wrapped = lines(caption, font)
            for j, line in enumerate(wrapped):
                draw.text((540, 1640 + (j - (len(wrapped)-1)/2) * 66), line,
                          font=font, fill="#173b32", anchor="mm")
            draw.line((80, 1815, 1000, 1815), fill="#a9ada0", width=2)
            draw.text((80, 1860), "第 01 课   /   中文句向量", font=credit, fill="#40594e", anchor="lm")
            draw.text((1000, 1860), "AI 配音 · Tina老师 2.0", font=credit, fill="#40594e", anchor="rm")
            name = f"{frame:05}.jpg"
            image.save(work / name, quality=93, subsampling=0)
            script.extend([f"file '{name}'", f"option framerate {FPS}", f"duration {(end-frame)/FPS:.9f}"])
        script.extend([f"file '{name}'", f"option framerate {FPS}"])
        (work / "frames.txt").write_text("\n".join(script) + "\n")
        movie = work / "lesson.mp4"
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-f", "concat", "-safe", "0",
                        "-i", str(work / "frames.txt"), "-i", str(timeline.audio), "-vf", f"fps={FPS}",
                        "-t", str(total / FPS), "-c:v", "libx264", "-preset", "veryfast", "-tune", "stillimage",
                        "-crf", "19", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k",
                        "-movflags", "+faststart", str(movie)], check=True)
        movie.replace(OUTPUT)


if __name__ == "__main__":
    render()
