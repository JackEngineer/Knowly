"""用刘飞 2.0 原始配音和已审 11–14 镜样片重建整课音轨、字幕和逐镜时间线。"""

import argparse
import array
import wave
import hashlib
import json
import math
import re
import subprocess
import tempfile
import unicodedata
from pathlib import Path

import av

HERE = Path(__file__).resolve().parent
ASSETS = HERE / "assets"
COURSE = HERE.parents[2] / "lessons" / HERE.name
SOURCE = ASSETS / "full-voice/source"
FPS = 24
RATE = 48_000
SAMPLES_PER_FRAME = RATE // FPS
BYTES_PER_FRAME = 2 * SAMPLES_PER_FRAME
AAC_SAMPLES = 1024

# 竖线右侧为动效起点。短语在对应口播里须能唯一定位。
ANCHORS = {
    1: {
        "lesson": "第七课",
        "seven": "第|七课",
        "lessonEnd": "第七|课",
        "title": "RAG工作原理",
        "letterA": "R|AG",
        "letterG": "RA|G",
    },
    2: {"name": "检索增强生成", "external": "外部资料", "answer": "回答问题"},
    3: {
        "search": "找可能相关的原文",
        "retrieve": "叫|检索",
        "select": "挑出",
        "together": "和你的问题一起",
        "augment": "这里的|增强",
        "generate": "叫|生成",
    },
    4: {"flip": "翻书", "open": "摊开", "answer": "答题"},
    5: {"version": "我用的是新版", "question": "没网时能打开", "old": "拿|旧版说明"},
    6: {
        "old": "A是旧版",
        "newer": "B是新版",
        "tag": "C是标签",
        "choose": "你会拿哪一段",
    },
    7: {
        "query": "当前问句",
        "version": "上一轮说的|新版",
        "vector": "变成|向量",
        "sort": "相似度排序",
        "rankA": "A|第一",
        "rankB": "B|第二",
        "rankC": "C|第三",
        "topTwo": "先取前两段",
    },
    8: {
        "why": "为什么选",
        "questionB": "排第二的|B",
        "version": "自己用的是|新版",
        "rule": "设了一条规则",
        "title": "标题叫|新版说明",
        "onlyB": "只有|B",
    },
    9: {
        "doc": "应用把|B",
        "version": "用户说过的版本",
        "question": "这次的问题",
        "rule": "一条答题要求",
        "cite": "标出资料编号",
        "insufficient": "资料不够",
    },
    10: {
        "answer": "回答是|不能",
        "heading": "离线时只能看到笔记标题",
        "network": "打开正文需要联网句末",
        "citeB": "句末标的是|B",
        "source": "读一下|B的原文",
        "quote": "B的原文|打开正文需要联网",
    },
    15: {
        "search": "新版说明有没有被搜到",
        "input": "有没有放进实际",
        "compare": "再拿模型的回答",
        "support": "能不能支持",
    },
    16: {
        "assume": "假设",
        "foundB": "搜到了|B",
        "sentB": "也是|B",
        "wrongAnswer": "却回答|没网",
        "citeB": "还标了|B",
        "which": "你会去查哪一步",
        "evidence": "原文里哪几个字",
    },
    17: {
        "week": "第一周",
        "answer": "接到了|问答",
        "source": "资料的源头",
        "document": "文档",
        "web": "网页",
        "scan": "扫描件",
    },
}

# 全角竖线分行，半角竖线分步显示同一句，揭晓之前仍保留已念出的前缀。
LINES = {
    1: "大家好，我是吗喽小李。｜今天是《知识库实战学习》|第七课｜《RAG 工作原理》。",
    2: "RAG 的中文名是|检索增强生成。｜它是一种让大模型参考外部资料｜来回答问题的方法。",
    3: "拿知识库问答来说，｜你问一个问题，｜应用先去库里找可能相关的原文。｜这个找资料的过程叫|检索。｜然后，应用从找回的原文里｜挑出这次用得上的，｜和你的问题一起交给模型。｜给这一次回答补上参考资料，｜就是这里的“|增强”。｜最后，模型参考这些资料写出回答，｜这一步叫|生成。",
    4: "这就像开卷考试。｜你先翻书找相关的几页，｜再把要用的那一页摊开，｜读着原文答题。",
    5: "用上一课的问题试一下。｜你先说“我用的是新版笔记应用”，｜接着问｜“没网时能打开笔记正文吗？”｜新版说明明明在知识库里，｜为什么 AI 还是可能｜拿旧版说明来回答你？",
    6: "库里有三段资料。｜A 是旧版说明，｜写着“离线时可以查看已下载的笔记”。｜B 是新版说明，｜写着“离线时只能看到笔记标题，｜打开正文需要联网”。｜C 是标签说明，｜讲的是怎么按主题整理笔记。｜你会拿哪一段来回答｜这位用新版的用户？",
    7: "我们先让程序搜一遍。｜这次搜索只用当前问句。｜上一轮说的“新版”，｜留到下一步挑资料时再用。｜沿用前几课的方法，｜把问题和三段原文变成向量，｜再按相似度排序。｜实际排出来，｜旧版说明 A |第一，｜新版说明 B |第二，｜标签说明 C |第三。｜先取前两段，｜A 和 B 都进了候选。",
    8: "旧版说明排第一，｜为什么选排第二的 |B？｜因为用户说过自己用的是新版，｜我们在这次实验里｜给程序设了一条规则，｜只留下标题叫“新版说明”的资料。｜A 和 B 都搜到了，｜只有 |B 的标题符合。",
    9: "应用把 B 的原文、｜用户说过的版本和这次的问题｜一起发给模型，｜还附上一条答题要求。｜有依据就标出资料编号，｜资料不够就说无法确认。",
    10: "本地模型给出的回答是｜“不能。｜离线时只能看到笔记标题，｜打开正文需要联网。”｜句末标的是 |B。｜我们回头读一下 B 的原文，｜“打开正文需要联网”。｜这几个字，｜直接回答了用户问的那件事。",
    15: "如果你的知识库也答错了，｜可以顺着这道题查三件事。｜新版说明有没有被搜到？｜搜到了，｜有没有放进实际发给模型的那份输入？｜放进去了，｜再拿模型的回答跟原文对一对，｜看原文能不能支持这句话。",
    16: "留一道题。｜假设这次搜到了 |B，｜发给模型的也是 |B，｜模型却回答|“没网也能打开正文”，｜还标了 |B。｜你会去查哪一步？｜原文里哪几个字能看出它答反了？",
    17: "到这里，｜我们把第一周的检索实验｜接到了问答上。｜下一课，我们从资料的源头开始，｜看看文档、网页和扫描件里的内容，｜怎样进入知识库。",
}


def canonical(text):
    return "".join(
        c for c in unicodedata.normalize("NFKC", text).lower() if c.isalnum()
    )


def frame_at(seconds):
    return math.ceil(seconds * FPS - 1e-7)


def timestamp(frame):
    minutes, ms = divmod(round(frame * 1000 / FPS), 60_000)
    hours, minutes = divmod(minutes, 60)
    seconds, ms = divmod(ms, 1000)
    return f"{hours:02}:{minutes:02}:{seconds:02},{ms:03}"


def script_and_titles():
    rows = re.findall(
        r"^\| \[(\d+) · (.+?)\]\(\d+\.jpg\) \| (.+?) \|",
        (COURSE / "分镜/分镜表.md").read_text(),
        re.M,
    )
    if [int(n) for n, _, _ in rows] != list(range(1, 18)):
        raise ValueError("分镜号不连续")
    text = {int(n): script for n, _, script in rows}
    if "".join(text.values()) != "".join(
        (COURSE / "口播稿.txt").read_text().splitlines()
    ):
        raise ValueError("确认稿与分镜表不匹配")
    return text, {int(n): title for n, title, _ in rows}


def positions_for(shot, plain):
    result = {}
    for name, marker in ANCHORS[shot].items():
        left, _, right = marker.rpartition("|")
        phrase = canonical(left + right)
        if plain.count(phrase) != 1:
            raise ValueError(f"第{shot}镜 {name} 锚点不能唯一定位")
        result[name] = plain.index(phrase) + len(canonical(left))
    return result


def read_take(shot, script, manifest, calibration):
    source = SOURCE / manifest["audio"]
    if hashlib.sha256(source.read_bytes()).hexdigest() != calibration["sha256"]:
        raise ValueError(f"第{shot}镜原声变更，需重校起音")
    if (
        manifest["text"] != script
        or LINES[shot].replace("｜", "").replace("|", "") != script
    ):
        raise ValueError(f"第{shot}镜字幕与确认稿不符")
    content, starts = [], []
    segments = json.loads((SOURCE / manifest["subtitles"]).read_text())
    for segment in segments:
        for word in segment["words"]:
            token = canonical(word["word"])
            start, end = word["startTime"], word["endTime"]
            for i, c in enumerate(token):
                content.append(c)
                starts.append(start + (end - start) * i / len(token))
    text = "".join(content)
    if text != canonical(script):
        raise ValueError(f"第{shot}镜词表内容与口播不符")
    positions = positions_for(shot, text)
    for name, onset in calibration.get("onsets", {}).items():
        starts[positions[name]] = onset
    wav = subprocess.check_output(
        [
            "ffmpeg",
            "-v",
            "error",
            "-i",
            str(source),
            "-ac",
            "1",
            "-ar",
            str(RATE),
            "-f",
            "s16le",
            "-",
        ]
    )
    if "approvedIntro" in manifest:
        intro = manifest["approvedIntro"]
        path = SOURCE / intro["audio"]
        if hashlib.sha256(path.read_bytes()).hexdigest() != intro["sha256"]:
            raise ValueError("已审开场的音源发生变化")
        with wave.open(str(path), "rb") as fp:
            if (fp.getnchannels(), fp.getsampwidth(), fp.getframerate()) != (
                1,
                2,
                RATE,
            ):
                raise ValueError("已审开场 PCM 格式不匹配")
            prefix = fp.readframes(fp.getnframes())
        original = canonical(intro["text"])
        if (
            not text.startswith(original)
            or "".join(canonical(w["word"]) for w in intro["words"]) != original
        ):
            raise ValueError("已审开场第一句与本课不符")
        trim = round(intro["resumeSourceSeconds"] * RATE)
        fade = round(intro["fadeSeconds"] * RATE)
        ramp = array.array("h", wav[2 * trim : 2 * (trim + fade)])
        for i, value in enumerate(ramp):
            ramp[i] = round(value * i / (fade - 1))
        wav = prefix + ramp.tobytes() + wav[2 * (trim + fade) :]
        offset = (len(prefix) // 2 - trim) / RATE
        starts = [w["startTime"] for w in intro["words"]] + [
            t + offset for t in starts[len(original) :]
        ]
    # 已审片最后一个 AAC 包延伸到下一镜开头约 10 毫秒。下一镜第一个视频帧留给音频过渡。
    lead = 1 if shot == 15 else 0
    frames = [lead + frame_at(t) for t in starts]
    if frames != sorted(frames):
        raise ValueError(f"第{shot}镜校正后词时标倒序")
    cues = {name: frames[pos] for name, pos in positions.items()}
    pcm = bytes(lead * BYTES_PER_FRAME) + wav
    if shot in (6, 16):
        pause = frame_at(calibration["speechEnd"])
        cues["pause"] = pause
        duration = pause + (4 if shot == 6 else 6) * FPS
    else:
        duration = math.ceil(len(pcm) / BYTES_PER_FRAME) + (18 if shot == 17 else 8)
    return pcm, {
        "shot": shot,
        "spokenText": text,
        "charFrames": frames,
        "cues": cues,
        "durationInFrames": duration,
    }


def shot_captions(shot, char_frames, offset, end):
    result, i = [], 0
    for line in LINES[shot].split("｜"):
        prefix = ""
        for part in line.split("|"):
            prefix += part
            result.append(
                {"startFrame": offset + char_frames[i], "text": prefix.rstrip()}
            )
            i += len(canonical(part))
    assert i == len(char_frames)
    for cap, end_frame in zip(result, [c["startFrame"] for c in result[1:]] + [end]):
        cap["endFrame"] = end_frame
    return result


def sample_block(offset, scripts, titles):
    sample = json.loads((ASSETS / "sample.json").read_text())
    if sample["fps"] != FPS:
        raise ValueError("样片帧率不同")
    result = []
    for s in sample["shots"]:
        n = s["shot"]
        start = s["from"]
        end = start + s["durationInFrames"]
        caps = [c for c in sample["captions"] if start <= c["startFrame"] < end]
        complete = [
            c["text"]
            for i, c in enumerate(caps)
            if i + 1 == len(caps) or not caps[i + 1]["text"].startswith(c["text"])
        ]
        if "".join(complete) != scripts[n] or any(c["endFrame"] > end for c in caps):
            raise ValueError(f"第{n}镜样片字幕与确认稿不符")
        result.append(
            {
                "shot": n,
                "title": titles[n],
                "from": offset + start,
                "durationInFrames": end - start,
                "cues": {
                    k: v - start for k, v in sample["cues"].items() if start <= v < end
                },
            }
        )
    caps = [
        {
            "startFrame": offset + c["startFrame"],
            "endFrame": offset + c["endFrame"],
            "text": c["text"],
        }
        for c in sample["captions"]
    ]
    return result, caps, sample["durationInFrames"]


def encode_voice(pcm, sample_from, target, workdir):
    base = sample_from * SAMPLES_PER_FRAME
    if base % AAC_SAMPLES:
        raise ValueError("样片起点须对齐 AAC 包边界")
    merged = workdir / "new-voice.m4a"
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-f",
            "s16le",
            "-ar",
            str(RATE),
            "-ac",
            "1",
            "-i",
            "pipe:0",
            "-c:a",
            "aac",
            "-b:a",
            "144k",
            # 新段禁用感知噪声替代，解码到已审样片时保留其原始随机序列。
            "-aac_pns",
            "0",
            "-movie_timescale",
            str(RATE),
            str(merged),
        ],
        input=pcm,
        check=True,
    )
    with av.open(str(ASSETS / "sample.m4a")) as sample, av.open(
        str(merged)
    ) as fresh, av.open(
        str(target), "w", options={"movie_timescale": str(RATE)}
    ) as out:
        old, new = sample.streams.audio[0], fresh.streams.audio[0]
        if (old.time_base, old.codec_context.extradata) != (
            new.time_base,
            new.codec_context.extradata,
        ):
            raise ValueError("两条 AAC 音轨不兼容")
        out_stream = out.add_stream_from_template(new)
        # 负时标的解码预热包也需保留。前一镜的静音结尾容纳了该包。
        packets = {
            base + p.pts: bytes(p) for p in sample.demux(old) if p.pts is not None
        }
        count = len(packets)
        for packet in fresh.demux(new):
            if packet.pts is None:
                continue
            payload = packets.pop(packet.pts, None)
            if payload is not None:
                original = av.Packet(payload)
                original.pts, original.dts = packet.pts, packet.dts
                original.time_base, original.duration = (
                    packet.time_base,
                    packet.duration,
                )
                packet = original
            packet.stream = out_stream
            out.mux(packet)
        if packets:
            raise ValueError("有样片 AAC 包未复制到整轨")
        return count


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--assets", type=Path, default=ASSETS)
    parser.add_argument("--srt", type=Path, default=COURSE / "中文字幕.srt")
    args = parser.parse_args()
    scripts, titles = script_and_titles()
    calibration = json.loads((HERE / "full-cue-calibration.json").read_text())
    manifest = json.loads((SOURCE / "manifest.json").read_text())
    tracks, info = {}, {}
    for n in ANCHORS:
        key = f"{n:02}"
        tracks[n], info[n] = read_take(n, scripts[n], manifest[key], calibration[key])
    # 每 64 个视频帧对应整 AAC 包数。均分镜尾微调，第 06 镜固定留足 4 秒。
    prefix = sum(info[n]["durationInFrames"] for n in range(1, 11))
    delta = 64 * round(prefix / 64) - prefix
    adjustable = [1, 2, 3, 4, 5, 7, 8, 9, 10]
    for i in range(abs(delta)):
        info[adjustable[i % len(adjustable)]]["durationInFrames"] += (
            1 if delta > 0 else -1
        )
    audio = bytearray()
    shots, segments, captions = [], [], []
    for n in range(1, 18):
        offset = len(audio) // BYTES_PER_FRAME
        if n == 11:
            sample_from = offset
            approved, subs, length = sample_block(offset, scripts, titles)
            shots.extend(approved)
            captions.extend(subs)
            segments.append(
                {
                    "id": "11-14",
                    "kind": "sample",
                    "from": offset,
                    "durationInFrames": length,
                }
            )
            audio.extend(bytes(length * BYTES_PER_FRAME))
        elif n in info:
            current = info[n]
            duration = current["durationInFrames"]
            if len(tracks[n]) > duration * BYTES_PER_FRAME:
                raise ValueError(f"第{n}镜超出时间线")
            current.update(title=titles[n], **{"from": offset})
            shots.append(current)
            segments.append(
                {
                    "id": f"{n:02}",
                    "kind": "shot",
                    "from": offset,
                    "durationInFrames": duration,
                }
            )
            captions.extend(
                shot_captions(n, current["charFrames"], offset, offset + duration)
            )
            audio.extend(tracks[n])
            audio.extend(bytes(duration * BYTES_PER_FRAME - len(tracks[n])))
    frames = len(audio) // BYTES_PER_FRAME
    srt, last = [], 0
    for i, c in enumerate(captions, 1):
        start, end = c["startFrame"], c["endFrame"]
        if not last <= start < end <= frames:
            raise ValueError(f"字幕越界或重叠 {i}")
        srt.append(f"{i}\n{timestamp(start)} --> {timestamp(end)}\n{c['text']}\n")
        last = end
    result = {
        "fps": FPS,
        "durationInFrames": frames,
        "shots": shots,
        "segments": segments,
        "captions": captions,
    }
    args.assets.mkdir(parents=True, exist_ok=True)
    args.srt.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=args.assets) as temp:
        stage = Path(temp)
        count = encode_voice(audio, sample_from, stage / "lesson-liufei.m4a", stage)
        (stage / "full-timing.json").write_text(
            json.dumps(result, ensure_ascii=False, indent=2) + "\n"
        )
        (stage / "中文字幕.srt").write_text("\n".join(srt))
        (stage / "lesson-liufei.m4a").replace(args.assets / "lesson-liufei.m4a")
        (stage / "full-timing.json").replace(args.assets / "full-timing.json")
        (stage / "中文字幕.srt").replace(args.srt)
    print(
        f"整课 {frames} 帧，17 镜，{len(srt)} 条字幕，样片 {count} 个 AAC 包从第 {sample_from} 帧起原样接入。"
    )


if __name__ == "__main__":
    main()
