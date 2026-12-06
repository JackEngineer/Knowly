"""准备 Doubao-Seed-Audio-1.5 的请求，或用保存的原声和时标编排第 04–11 镜。"""

import argparse
import hashlib
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "lesson"))
from prepare_voice import (
    SAMPLE_RATE, letters, load_story, phrase_position, subtitle_cues, word_starts, write_json,
)

MODEL = "doubao-seed-audio-1-5-261128"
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
HOLD_FRAMES = {4: 12, 5: 24, 6: 15, 7: 24, 8: 75, 9: 48, 10: 90, 11: 135}


def request(shots, speaker):
    lines = "\n".join(f"旁白：『{narration}』" for _, narration in shots)
    prompt = ("普通话知识库实战课单人旁白。成年男声，平稳清楚，正常讲话速度，约90秒。"
              "只朗读下列台词，按原文顺序逐字朗读，每段之间自然换气。"
              "读清三个分块大小和块号。纯人声，背景安静。\n" + lines)
    content = [{"type": "text", "text": prompt}]
    if speaker:
        content.append({"type": "audio_url", "audio_url": {"url": f"speaker://{speaker}"},
                        "role": "reference_audio"})
    return {"model": MODEL, "content": content, "output_format": "wav",
            "audio_config": {"sample_rate": SAMPLE_RATE}, "include": ["subtitles.jsonl", "subtitles.srt"]}


def prepare(fps, shots, audio_source, timing_source):
    source = audio_source.read_bytes()
    info = json.loads(timing_source.read_text())
    digest = hashlib.sha256(source).hexdigest()
    if info["model"] != MODEL or info["sha256"] != digest:
        raise ValueError("时标必须绑定本次 Doubao-Seed-Audio-1.5 音频和 SHA-256")
    pcm = subprocess.run([
        "ffmpeg", "-nostdin", "-v", "error", "-xerror", "-i", "pipe:0",
        "-ac", "1", "-ar", str(SAMPLE_RATE), "-f", "s16le", "pipe:1",
    ], input=source, capture_output=True, check=True).stdout
    if not pcm or len(pcm) % 2:
        raise ValueError("原声需要能解码为单声道 PCM")
    narration = "\n".join(line for _, line in shots)
    starts = word_starts(info, narration, len(pcm) / (SAMPLE_RATE * 2))
    ends, count = {}, 0
    for word in info["words"]:
        if word_text := letters(word["word"]):
            count += len(word_text)
            ends[count] = word["endTime"]

    timeline = {"fps": fps, "frames": 0, "audio": "sample.m4a", "shots": []}
    timeline["source"] = {"model": MODEL, "sha256": digest,
                          "timingSha256": hashlib.sha256(timing_source.read_bytes()).hexdigest()}
    track = bytearray()
    offset = 0
    begin = 0
    frame_bytes = SAMPLE_RATE // fps * 2
    for shot, narration in shots:
        scene = shot["id"]
        next_offset = offset + len(letters(narration))
        if next_offset < count:
            if next_offset not in ends or next_offset not in starts:
                raise ValueError(f"第 {scene:02d} 镜句末跨越一个原声时标单元")
            # 在相邻两个有声字之间分轨，保留停顿两侧的字音。
            end = round((ends[next_offset] + starts[next_offset]) * SAMPLE_RATE / 2)
        else:
            end = len(pcm) // 2
        local_starts = {pos - offset: max(0, at - begin / SAMPLE_RATE)
                        for pos, at in starts.items() if offset <= pos < next_offset}
        positions = {name: phrase_position(name, phrase, narration, local_starts)
                     for name, phrase in ANCHORS[scene].items()}
        cue_starts = local_starts.copy()
        for name, onset in info.get("cameraOnsets", {}).get(str(scene), {}).items():
            position = positions[name]
            at = onset - begin / SAMPLE_RATE
            if not 0 <= at < (end - begin) / SAMPLE_RATE or abs(at - local_starts[position]) > 1:
                raise ValueError(f"第 {scene:02d} 镜的起音复核超出本镜或原始识别附近：{name}")
            cue_starts[position] = at
        events = {name: math.ceil(cue_starts[pos] * fps) for name, pos in positions.items()}
        if list(events.values()) != sorted(set(events.values())):
            raise ValueError(f"第 {scene:02d} 镜的画面事件需要依次出现")
        speech_frames = math.ceil((end - begin) * 2 / frame_bytes)
        length = speech_frames + HOLD_FRAMES[scene]
        cues = subtitle_cues(narration, cue_starts, length, fps)
        timing = {"id": scene, "from": timeline["frames"], "length": length,
                  "speechEnd": speech_frames, "pauseFrames": HOLD_FRAMES[scene],
                  "events": events, "cues": cues}
        timeline["frames"] += length
        timeline["shots"].append(timing)
        track.extend(pcm[begin * 2:end * 2].ljust(length * frame_bytes, b"\0"))
        begin, offset = end, next_offset

    with tempfile.TemporaryDirectory(dir=HERE) as temporary:
        directory = Path(temporary)
        audio = directory / timeline["audio"]
        subprocess.run([
            "ffmpeg", "-nostdin", "-v", "error", "-xerror", "-f", "s16le",
            "-ar", "48000", "-ac", "1", "-i", "pipe:0", "-c:a", "aac",
            "-aac_pns", "0", "-b:a", "128k", "-movflags", "+faststart",
            "-movie_timescale", "48000", str(audio),
        ], input=bytes(track), check=True)
        timeline["audioSha256"] = hashlib.sha256(audio.read_bytes()).hexdigest()
        timing = directory / "sample-timing.json"
        write_json(timing, timeline)
        audio.replace(HERE / audio.name)
        timing.replace(HERE / timing.name)
    print(f"已编排 {len(shots)} 镜，{timeline['frames'] / fps:.2f} 秒")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--request", action="store_true", help="打印请求 JSON，本地执行")
    parser.add_argument("--speaker", help="可选的方舟预置音色 ID")
    parser.add_argument("--audio", type=Path, help="方舟返回的原声")
    parser.add_argument("--timing", type=Path, help="含 model、sha256、words 的字级时标 JSON，时间单位为秒")
    args = parser.parse_args()
    fps, shots = load_story(HERE / "notes-story.json", list(ANCHORS))
    if args.request:
        print(json.dumps(request(shots, args.speaker), ensure_ascii=False, indent=2))
    elif args.audio and args.timing:
        prepare(fps, shots, args.audio, args.timing)
    else:
        parser.error("请指定 --request，或同时指定 --audio 和 --timing")


if __name__ == "__main__":
    main()
