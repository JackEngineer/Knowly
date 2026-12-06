"""用已归档的刘飞 2.0 逐镜原声编排第 04–11 镜样片 v2。"""

import argparse
from pathlib import Path
import tempfile

from voice_timing import (
    FPS, HERE, MODEL, SAMPLE_AUDIO, SAMPLE_SCENES, SAMPLE_TIMING, SPEAKER, VOICE,
    digest, encode_aac, prepare_shot, story, write_json,
)

ANCHORS = {
    4: {"document": "我们用的是", "split": "系统会按这个库"},
    5: {"size100": "一百、", "size300": "三百、", "size512": "五百一十二字符",
        "strategy": "三组都选", "overlap": "重叠设为零"},
    6: {"blank": "切分器优先找", "line": "再试换行和句号", "fixed": "其他设置和向量模型都一样"},
    7: {"view": "查看分块", "stored": "屏幕上的编号"},
    8: {"fourth": "第四块末尾", "fifth": "第五块才写"},
    9: {"search": "上一章的一段搜索说明", "capacity": "放不下下一段", "limit": "就把三十天"},
    10: {"boundary": "换看三百字符", "evidence": "恢复步骤和三十天期限", "preceding": "开头还带了"},
    11: {"whole": "整篇只有一块", "chapters": "关于创建", "restore": "全跟着回收站"},
}
HOLDS = {4: 12, 5: 24, 6: 15, 7: 24, 8: 75, 9: 48, 10: 90, 11: 135}


def join_size_cues(cues):
    # 三个数连续展示，单个数字的高亮仍跟各自的起音。
    joined = []
    for cue in cues:
        if joined and joined[-1]["text"].endswith(("一百、", "三百、")):
            joined[-1] = {**joined[-1], "text": joined[-1]["text"] + cue["text"], "to": cue["to"]}
        else:
            joined.append(cue)
    return joined


def prepare(designs, voice_dir, out):
    timeline = {"fps": FPS, "frames": 0, "audio": SAMPLE_AUDIO, "model": MODEL,
                "speaker": SPEAKER, "shots": [], "sources": []}
    track = bytearray()
    for scene in SAMPLE_SCENES:
        shot, pcm, source = prepare_shot(*designs[scene], voice_dir, ANCHORS[scene], HOLDS[scene])
        if scene == 5:
            shot["cues"] = join_size_cues(shot["cues"])
        shot["from"] = timeline["frames"]
        timeline["frames"] += shot["length"]
        timeline["shots"].append(shot)
        timeline["sources"].append(source)
        track.extend(pcm)

    out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out, prefix=".lesson14-sample-v2-") as directory:
        stage = Path(directory)
        audio = stage / SAMPLE_AUDIO
        encode_aac(track, audio)
        timeline["audioSha256"] = digest(audio)
        timing = stage / SAMPLE_TIMING
        write_json(timing, timeline)
        audio.replace(out / audio.name)
        timing.replace(out / timing.name)
    print(f"已编排 {len(SAMPLE_SCENES)} 镜，共 {timeline['frames']} 帧，{timeline['frames'] / FPS:.3f} 秒")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--voice", type=Path, default=VOICE, help="刘飞 2.0 逐镜 MP3 与 JSON 目录")
    parser.add_argument("--out", type=Path, default=HERE, help="输出目录")
    args = parser.parse_args()
    prepare(story(), args.voice, args.out)


if __name__ == "__main__":
    main()
