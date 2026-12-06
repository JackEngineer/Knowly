"""从 Doubao-Seed-Audio-1.5 原声和核对过的词时标编排第 14 课。"""

import argparse
from array import array
from bisect import bisect_left
from hashlib import sha256
import math
from pathlib import Path
import subprocess
import sys
import tempfile

import av

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE.parents[1] / "lesson"))
from prepare_voice import SAMPLE_RATE, letters, load_story, read_json, seconds, subtitle_cues, word_starts, write_json

MODEL = "doubao-seed-audio-1-5-261128"
SAMPLE_STEM = ROOT / "dist/样片/第14课/Knowly-第14课-WeKnora分块对照-带声样片"
SAMPLE_FRAMES = 3130
FPS = 30
FRAME_SAMPLES = SAMPLE_RATE // FPS
PEAK_WINDOW = SAMPLE_RATE // 100
AAC_SAMPLES = 1024
AAC_ALIGNMENT_FRAMES = AAC_SAMPLES // math.gcd(FRAME_SAMPLES, AAC_SAMPLES)
INTRO = (1, 2, 3)
OUTRO = tuple(range(12, 24))
PATCH_SHOT = 20
HOLDS = {1: 30, 2: 105, 3: 24, 12: 24, 13: 20, 14: 30, 15: 90, 16: 24,
         17: 150, 18: 90, 19: 30, 20: 45, 21: 90, 22: 35, 23: 45}
ANCHORS = {
    1: {"evidence": "说明书上", "split": "为什么按一百字符切"},
    2: {"size": "一块多长", "cut": "优先在哪儿断开", "overlap": "相邻两块要不要重复一点"},
    3: {"restore": "打开回收站", "limit": "下一句写", "answer": "二十五天还没到期"},
    12: {"long": "命中一个较长的块", "useful": "哪些有用"},
    13: {"size": "如果想留着一百", "overlap": "重叠就是"},
    14: {"change": "只把重叠设为四十", "upload": "再导入同一份原文"},
    15: {"repeated": "实际重复了三十六个字符", "restore": "正好是回收站标题和恢复步骤",
         "limit": "现在第六块往下接着读"},
    16: {"six": "这次从五块变成了六块", "repeated": "一些原文存了两次"},
    17: {},
    18: {"first": "第一块告诉你", "second": "第二块才说"},
    19: {"changed": "换了题"},
    20: {"evidence": "可以先在原文里圈出", "rule": "原文有清楚的标题", "verify": "每次只改一项"},
    21: {"first": "第四块", "second": "第五块"},
    22: {"returned": "恢复步骤和期限", "verify": "先看证据在哪一块"},
    23: {"vector": "这些片段变成向量以后", "store": "知识库把它们存在哪里"},
}
CAPTION_BREAKS = {15: ("repeated",), 21: ("first", "second")}


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def decode(path, gain_db=0):
    command = [
        "ffmpeg", "-nostdin", "-v", "error", "-xerror", "-i", str(path), "-map", "0:a:0",
    ]
    if gain_db:
        # 浮点域先衰减新旁白，立体声转单声道时留下余量。
        command.extend(("-af", f"volume={gain_db:g}dB:precision=float,aformat=sample_fmts=fltp:channel_layouts=mono"))
    pcm = subprocess.check_output(command + ["-ac", "1", "-ar", str(SAMPLE_RATE), "-f", "s16le", "pipe:1"])
    if len(pcm) % 2 or not pcm:
        raise ValueError(f"没有有效的 48 kHz 单声道 PCM：{path.name}")
    return pcm


def quiet_gaps(samples, peak_limit):
    """每 10 ms 查一次原声的 −40 dBFS 停顿。"""
    start = None
    gaps = []
    for position in range(0, len(samples), PEAK_WINDOW):
        quiet = max(abs(value) for value in samples[position:position + PEAK_WINDOW]) <= peak_limit
        if quiet and start is None:
            start = position
        elif not quiet and start is not None:
            if position - start >= 8 * PEAK_WINDOW:
                gaps.append((start, position))
            start = None
    if start is not None and len(samples) - start >= 8 * PEAK_WINDOW:
        gaps.append((start, len(samples)))
    return gaps


def choose_cut(scene, gaps, before, after, explicit):
    midpoint = round((before + after) * SAMPLE_RATE / 2)
    if explicit is not None and not seconds(explicit):
        raise ValueError(f"第 {scene:02d} 镜 sceneCuts 必须为原声绝对秒")
    if explicit is not None:
        target = round(explicit * SAMPLE_RATE)
        choices = [(target, left) for left, right in gaps if left + PEAK_WINDOW <= target <= right - PEAK_WINDOW]
    else:
        choices = [(max(left + PEAK_WINDOW, min(right - PEAK_WINDOW, midpoint)), left) for left, right in gaps
                   if left <= (after + .7) * SAMPLE_RATE and right >= (before - .3) * SAMPLE_RATE]
    if not choices:
        raise ValueError(f"第 {scene:02d} 镜在 ASR {before:.3f}–{after:.3f}s 附近缺可复核的静音切口")
    cut, voice_end = min(choices, key=lambda choice: abs(choice[0] - midpoint))
    if abs(cut - midpoint) > SAMPLE_RATE:
        raise ValueError(f"第 {scene:02d} 镜切口离词级时标超过 1 秒，请核对换镜位置")
    return cut, voice_end


def scene_starts(scene, narration, starts, measured, begin, end, gaps):
    if measured.keys() - ANCHORS[scene].keys():
        raise ValueError(f"第 {scene:02d} 镜 cameraOnsets 含未知锚点")
    ordered_offsets = sorted(starts)
    cue_starts = starts.copy()
    events = {}
    calibration = {}
    for name, phrase in ANCHORS[scene].items():
        index = narration.find(phrase)
        if index < 0 or narration.count(phrase) != 1:
            raise ValueError(f"第 {scene:02d} 镜缺少唯一锚点：{phrase}")
        offset = len(letters(narration[:index]))
        if offset in starts:
            base = starts[offset]
        elif name in measured:
            position = bisect_left(ordered_offsets, offset)
            base = starts[ordered_offsets[position - 1]]
        else:
            raise ValueError(f"第 {scene:02d} 镜 {name} 不在词级边界，请测原声 {phrase} 的起音填 cameraOnsets")
        if name in measured:
            if not seconds(measured[name]):
                raise ValueError(f"第 {scene:02d} 镜 {name} 的 cameraOnsets 必须为原声绝对秒")
            onset = round(measured[name] * SAMPLE_RATE)
            if abs(onset - base) > SAMPLE_RATE:
                raise ValueError(f"第 {scene:02d} 镜 {name} 的实测起音与词级时标相差超过 1 秒")
        else:
            onset = base
            # 识别器偶尔将停顿的前缘分给句首，只在已识别起点落入邻近静音时归位。
            if index == 0 or narration[index - 1] in "，。！？；：":
                onset = next((right for left, right in gaps
                              if left <= base < right and right - base <= .75 * SAMPLE_RATE), base)
        if not begin <= onset < end:
            raise ValueError(f"第 {scene:02d} 镜 {name} 的起音超出本镜")
        cue_starts[offset] = onset
        events[name] = math.ceil((onset - begin) / FRAME_SAMPLES)
        calibration[name] = {"phrase": phrase, "textOffset": offset,
                             "asrSample": base, "onsetSample": onset}
    if list(events.values()) != sorted(set(events.values())):
        raise ValueError(f"第 {scene:02d} 镜的画面事件重合或乱序，请校对原声")
    return {at: (value - begin) / SAMPLE_RATE for at, value in cue_starts.items()}, events, calibration


def prepare_source(shots, audio, timing, omit=()):
    info = read_json(timing)
    audio_hash = digest(audio)
    if info.get("model") != MODEL or info.get("sha256") != audio_hash:
        raise ValueError("新旁白必须为 Doubao-Seed-Audio-1.5，词时标须与送审原声的 SHA-256 对应")
    gain_db = info.get("gainDb", 0)
    if type(gain_db) not in {int, float} or not -24 <= gain_db <= 0:
        raise ValueError("新旁白音量微调须为 −24 至 0 dB")
    pcm = decode(audio, gain_db)
    samples = array("h", pcm)
    if sys.byteorder != "little":
        samples.byteswap()
    gaps = quiet_gaps(samples, round(327 * 10 ** (gain_db / 20)))
    replaced = info.get("replacedTranscript", {})
    if set(replaced) != {str(scene) for scene in omit} or any(not letters(line) for line in replaced.values()):
        raise ValueError("被补录镜头需单独提供首次录音的实际转写，仅用来确定不入片的区间")
    narration = "\n".join(replaced.get(str(design["id"]), line) for design, line in shots)
    raw_starts = word_starts(info, narration, len(samples) / SAMPLE_RATE)
    ends, count = {}, 0
    for word in info["words"]:
        if token := letters(word["word"]):
            count += len(token)
            ends[count] = word["endTime"]
    result, omitted = {}, []
    offset = begin = 0
    for design, line in shots:
        scene = design["id"]
        next_offset = offset + len(letters(replaced.get(str(scene), line)))
        if next_offset < count:
            if next_offset not in ends or next_offset not in raw_starts:
                raise ValueError(f"第 {scene:02d} 镜与下一镜共享同一个识别词，请核对并单独标词")
            end, last_voiced = choose_cut(scene, gaps, ends[next_offset], raw_starts[next_offset],
                                         info.get("sceneCuts", {}).get(str(scene)))
        else:
            end = len(samples)
            last_voiced = gaps[-1][0] if gaps and gaps[-1][1] == end else end
        if end <= begin:
            raise ValueError(f"第 {scene:02d} 镜的音频切口未按顺序出现")
        if scene in omit:
            omitted.append({"id": scene, "startSample": begin, "endSample": end})
            begin, offset = end, next_offset
            continue
        starts = {at - offset: max(begin, round(time * SAMPLE_RATE))
                  for at, time in raw_starts.items() if offset <= at < next_offset}
        cues_at, events, calibration = scene_starts(scene, line, starts,
                                                    info.get("cameraOnsets", {}).get(str(scene), {}),
                                                    begin, end, gaps)
        last_word_end = round(ends[next_offset] * SAMPLE_RATE)
        voice_end = min(end, max(last_voiced, last_word_end))
        speech_end = math.ceil((voice_end - begin) / FRAME_SAMPLES)
        audio_frames = math.ceil((end - begin) / FRAME_SAMPLES)
        length = audio_frames + HOLDS[scene]
        shift = 1 if scene == OUTRO[0] else 0
        if shift:
            cues_at = {at: value + shift / FPS for at, value in cues_at.items()}
            events = {name: frame + shift for name, frame in events.items()}
            speech_end += shift
            length += shift
        # 重叠数字与检索块号都随原声和画面出现。
        breaks = {calibration[name]["textOffset"] for name in CAPTION_BREAKS.get(scene, ())}
        cues = subtitle_cues(line, cues_at, length, FPS, breaks)
        if scene in {2, 17} and length - speech_end < HOLDS[scene]:
            raise ValueError(f"第 {scene:02d} 镜最后发声结束后留白不足")
        timing_shot = {"id": scene, "length": length, "speechEnd": speech_end,
                       "pauseFrames": length - speech_end, "cues": cues, "events": events,
                       "title": design["heading"],
                       "source": {"file": audio.name, "startSample": begin, "endSample": end,
                                  "lastVoicedSample": last_voiced, "anchors": calibration}}
        result[scene] = (timing_shot, (bytes(shift * FRAME_SAMPLES * 2) + pcm[begin * 2:end * 2])
                         .ljust(length * FRAME_SAMPLES * 2, b"\0"))
        begin, offset = end, next_offset
    source = {"file": audio.name, "model": MODEL, "sha256": audio_hash, "timingSha256": digest(timing),
              "gainDb": gain_db}
    if omitted:
        source["omittedScenes"] = omitted
    return result, source


def approved_sample(designs):
    movie, srt = (SAMPLE_STEM.with_suffix(suffix) for suffix in (".mp4", ".srt"))
    timing = read_json(HERE / "sample-timing.json")
    report = read_json(SAMPLE_STEM.with_name(SAMPLE_STEM.name + "-verification.json"))
    if (timing["fps"], timing["frames"], report["fps"], report["frames"]) != (FPS, SAMPLE_FRAMES, FPS, SAMPLE_FRAMES):
        raise ValueError("通过样片的时轴与审阅记录不符")
    if (digest(movie), digest(srt)) != (report["mp4Sha256"], report["srtSha256"]):
        raise ValueError("通过样片的 MP4 或 SRT 已更换")
    if [shot["id"] for shot in timing["shots"]] != list(range(4, 12)):
        raise ValueError("通过样片必须包含第 04 至 11 镜")
    cursor = 0
    for shot in timing["shots"]:
        if shot["from"] != cursor or "".join(cue["text"] for cue in shot["cues"]) != designs[shot["id"]][1]:
            raise ValueError("通过样片镜长或字幕与确认口播不符")
        cursor += shot["length"]
    if cursor != SAMPLE_FRAMES:
        raise ValueError("通过样片时轴总帧数不符")
    return timing["shots"], {"frames": SAMPLE_FRAMES, "movie": movie.relative_to(ROOT).as_posix(),
                             "srt": srt.relative_to(ROOT).as_posix(), "movieSha256": report["mp4Sha256"],
                             "srtSha256": report["srtSha256"]}


def packet_audio(pcm, clip, output, stage):
    """以原样片 AAC 包覆盖等长静音，逐采样复核样片区间。"""
    baseline = stage / "new-voice.m4a"
    subprocess.run([
        "ffmpeg", "-nostdin", "-v", "error", "-xerror", "-f", "s16le", "-ar", str(SAMPLE_RATE),
        "-ac", "1", "-i", "pipe:0", "-c:a", "aac", "-aac_pns", "0", "-b:a", "128k",
        "-movie_timescale", str(SAMPLE_RATE), str(baseline),
    ], input=pcm, check=True)
    offset = clip["from"] * FRAME_SAMPLES
    if offset % AAC_SAMPLES:
        raise ValueError("通过样片起点未对齐到 AAC 包边界")
    approved_movie = ROOT / clip["movie"]
    replacement = {}
    with av.open(str(baseline)) as original, av.open(str(approved_movie)) as sample, av.open(
        str(output), "w", options={"movie_timescale": str(SAMPLE_RATE), "movflags": "+faststart"},
    ) as mux:
        stream = original.streams.audio[0]
        old = sample.streams.audio[0]
        if (old.time_base, old.codec_context.extradata) != (stream.time_base, stream.codec_context.extradata):
            raise ValueError("通过样片 AAC 与新镜编码规格不一致")
        for packet in sample.demux(old):
            if packet.pts is not None:
                replacement[offset + packet.pts] = bytes(packet)
        target = mux.add_stream_from_template(stream)
        for packet in original.demux(stream):
            if packet.pts is None:
                continue
            if packet.pts in replacement:
                old_packet = packet
                packet = av.Packet(replacement.pop(packet.pts))
                packet.pts, packet.dts = old_packet.pts, old_packet.dts
                packet.time_base, packet.duration = old_packet.time_base, old_packet.duration
            packet.stream = target
            mux.mux(packet)
    if replacement:
        raise ValueError("有通过样片的 AAC 包未接入完整版")
    size = SAMPLE_FRAMES * FRAME_SAMPLES * 2
    sample_pcm = decode(approved_movie)[:size]
    full_pcm = decode(output)
    if len(sample_pcm) != size or full_pcm[2 * offset:2 * offset + size] != sample_pcm:
        raise ValueError("完整版样片区间的解码 PCM 与通过样片不一致")
    return [offset - AAC_SAMPLES]


def prepare(designs, audio, timing, out, patch=None):
    batches = (INTRO + OUTRO,) if len(audio) == 1 else (INTRO, OUTRO)
    prepared, sources = {}, []
    for batch, source, stamps in zip(batches, audio, timing, strict=True):
        omit = (PATCH_SHOT,) if patch and PATCH_SHOT in batch else ()
        rendered, metadata = prepare_source([designs[shot] for shot in batch], source, stamps, omit)
        prepared.update(rendered)
        sources.append(metadata)
    if patch:
        rendered, metadata = prepare_source([designs[PATCH_SHOT]], *patch)
        prepared.update(rendered)
        sources.append(metadata)
    sample, clip = approved_sample(designs)
    opening = sum(prepared[scene][0]["length"] for scene in INTRO)
    clip["from"] = math.ceil(opening / AAC_ALIGNMENT_FRAMES) * AAC_ALIGNMENT_FRAMES
    extra = clip["from"] - opening
    last_intro, intro_pcm = prepared[INTRO[-1]]
    last_intro["length"] += extra
    last_intro["cues"][-1]["to"] += extra
    last_intro["pauseFrames"] += extra
    if last_intro["pauseFrames"] < 2:
        raise ValueError("样片 AAC 预热前，第 03 镜要留至少两帧静音")
    prepared[INTRO[-1]] = (last_intro, intro_pcm + bytes(extra * FRAME_SAMPLES * 2))

    track, shots = bytearray(), []
    frame = 0
    for scene in range(1, 24):
        if scene in prepared:
            shot, pcm = prepared[scene]
        else:
            shot = {**sample[scene - 4], "title": designs[scene][0]["heading"]}
            pcm = bytes(shot["length"] * FRAME_SAMPLES * 2)
        shots.append({**shot, "from": frame, "gridFrom": frame - clip["from"]})
        frame += shot["length"]
        track.extend(pcm)

    out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out, prefix=".lesson14-full-") as directory:
        stage = Path(directory)
        audio_file = stage / "full-audio.m4a"
        overlaps = packet_audio(track, clip, audio_file, stage)
        timeline = {"fps": FPS, "frames": frame, "audio": audio_file.name, "audioSha256": digest(audio_file),
                    "shots": shots, "samples": [clip], "sources": sources, "aacPrerollOverlapSamples": overlaps}
        write_json(stage / "full-timing.json", timeline)
        audio_file.replace(out / audio_file.name)
        (stage / "full-timing.json").replace(out / "full-timing.json")
    print(f"已编排 {len(shots)} 镜，共 {frame} 帧，{frame / FPS:.3f} 秒")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--script", choices=("all", "intro", "outro"), nargs="?", const="all",
                        help="打印通过的新增口播，可选择开场或后段")
    parser.add_argument("--audio", action="append", type=Path, help="新增原声，一批或按开场、后段传两次")
    parser.add_argument("--timing", action="append", type=Path, help="与每份原声一一对应的秒级时标 JSON")
    parser.add_argument("--patch-audio", type=Path, help="第 20 镜补录原声")
    parser.add_argument("--patch-timing", type=Path, help="第 20 镜补录原声对应秒级时标 JSON")
    parser.add_argument("--out", type=Path, default=HERE, help="输出目录")
    args = parser.parse_args()
    fps, shots = load_story(HERE / "notes-story.json")
    designs = {shot["id"]: (shot, line) for shot, line in shots}
    if fps != FPS:
        raise ValueError("完整版与通过样片应同为 30 fps")
    if args.script:
        subsets = {"intro": INTRO, "outro": OUTRO, "all": INTRO + OUTRO}
        print("\n\n".join(designs[scene][1] for scene in subsets[args.script]))
    elif args.audio and args.timing and len(args.audio) == len(args.timing) and len(args.audio) in {1, 2}:
        if bool(args.patch_audio) != bool(args.patch_timing):
            parser.error("第 20 镜补录需同时给出 --patch-audio 和 --patch-timing")
        patch = (args.patch_audio, args.patch_timing) if args.patch_audio else None
        prepare(designs, args.audio, args.timing, args.out, patch)
    else:
        parser.error("请指定 --script，或给出一批或两批成对的 --audio 和 --timing")


if __name__ == "__main__":
    main()
