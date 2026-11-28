"""从第一课 OpenMotion 工程准备整片素材和原声字幕时间线。"""

import json
import shutil
import subprocess
import wave
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "openmotion"
PUBLIC = ROOT.parents[1] / "public" / ROOT.name
TIMELINE = ROOT / "scenes" / "full-timeline.json"

# 首镜包含配音开始前的空白。其余镜头在本段第一句口播时切入。
SCENE_CUES = [
    ("meaning", "想想我们平时怎么找资料"),
    ("numbering", "假设我给"),
    ("training", "为了让数字能帮助我们找资料"),
    ("encode", "刚才说的是一些检索模型的训练方法"),
    ("vector", "我用的是 Mac"),
    ("guess", "现在把三段资料交给同一个模型"),
    ("retrieval", "现在运行程序"),
    ("compare", "我把问题改成"),
    ("next", "做完实验，我会这样解释"),
]


class LessonTimeline(HTMLParser):
    def __init__(self):
        super().__init__()
        self.cues = []
        self.duration = 0
        self.fps = 0
        self.voice = None

    def handle_starttag(self, tag, attrs):
        item = dict(attrs)
        if item.get("data-composition-id") == "main":
            self.fps = int(item["data-fps"])
            # 源文件用小数秒记录总时长，取整到共用帧边界。
            self.duration = round(float(item["data-duration"]) * self.fps) / self.fps
        if item.get("data-timeline-role") == "caption":
            start = float(item["data-start"])
            end = round(start + float(item["data-duration"]), 6)
            self.cues.append({"start": start, "end": end, "text": item["data-label"]})
        if item.get("id") == "mandarin-voice":
            self.voice = SOURCE / item["src"]

    def to_manifest(self):
        cuts = [("definition", 0)]
        for scene_id, prefix in SCENE_CUES:
            matches = [cue["start"] for cue in self.cues if cue["text"].startswith(prefix)]
            if len(matches) != 1:
                raise ValueError(f"{scene_id} 应当唯一匹配一条原声字幕，实际匹配 {matches}")
            cuts.append((scene_id, matches[0]))
        ends = [start for _, start in cuts[1:]] + [self.duration]
        scenes = [{"id": scene_id, "start": start, "end": end}
                  for (scene_id, start), end in zip(cuts, ends)]
        previous_end = 0
        for cue in self.cues:
            if not previous_end <= cue["start"] < cue["end"] <= self.duration:
                raise ValueError(f"字幕重叠或超出总时长：{cue}")
            previous_end = cue["end"]
        if any(scene["end"] <= scene["start"] for scene in scenes):
            raise ValueError("镜头切点必须严格递增")
        return {"duration": self.duration, "fps": self.fps, "scenes": scenes, "cues": self.cues}


def prepare():
    timeline = LessonTimeline()
    timeline.feed((SOURCE / "index.html").read_text(encoding="utf-8"))
    manifest = timeline.to_manifest()
    if timeline.voice is None:
        raise ValueError("总时间线缺少原声配音")
    with wave.open(str(timeline.voice)) as voice:
        voice_seconds = voice.getnframes() / voice.getframerate()
    if voice_seconds > timeline.duration:
        raise ValueError("总时长不足以容纳完整旁白")

    assets = json.loads((SOURCE / "motion-assets.json").read_text(encoding="utf-8"))
    shots = {row["itemId"]: SOURCE / row["path"] for row in assets}
    full = PUBLIC / "full"
    full.mkdir(parents=True, exist_ok=True)
    # 第一、二镜从分镜原图取插画，其余画面由 React 组件绘制。
    for shot in ("shot-01", "shot-02"):
        shutil.copyfile(shots[shot], full / f"{shot}.png")
    shutil.copyfile(timeline.voice, full / "voice.wav")
    # 排名样片使用原声的第 303 至 319 秒和第九镜的笔记本插图。
    ffmpeg = ["ffmpeg", "-nostdin", "-loglevel", "error", "-y"]
    subprocess.run([*ffmpeg, "-ss", "303", "-i", timeline.voice, "-t", "16",
                    "-c:a", "pcm_s16le", PUBLIC / "voice.wav"], check=True)
    subprocess.run([*ffmpeg, "-i", shots["shot-09"], "-vf", "crop=354:282:24:1068",
                    "-frames:v", "1", PUBLIC / "offline.png"], check=True)
    text = json.dumps(manifest, ensure_ascii=False, indent=2) + "\n"
    if not TIMELINE.exists() or TIMELINE.read_text(encoding="utf-8") != text:
        TIMELINE.write_text(text, encoding="utf-8")
    print(f"{len(manifest['scenes'])} 个镜头，{len(timeline.cues)} 条字幕，"
          f"{round(timeline.duration * timeline.fps)} 帧，配音 {voice_seconds:.4f} 秒")


if __name__ == "__main__":
    prepare()
