"""从刘飞 2.0 逐镜原声和第 04–11 镜新版样片编排第 14 课完整审片 v2。"""

import argparse
import math
from pathlib import Path
import tempfile

import av

from voice_timing import (
    FPS, FRAME_BYTES, FRAME_SAMPLES, FULL_AUDIO, FULL_TIMING, HERE, MODEL, SAMPLE_AUDIO,
    SAMPLE_RATE, SAMPLE_SCENES, SAMPLE_TIMING, SPEAKER, VOICE, decode, digest, encode_aac,
    prepare_shot, read_json, story, voice_source, write_json,
)

ROOT = HERE.parents[2]
SAMPLE_STEM = ROOT / "dist/样片/第14课/Knowly-第14课-WeKnora分块对照-带声样片-v2"
AAC_SAMPLES = 1024
AAC_ALIGNMENT_FRAMES = AAC_SAMPLES // math.gcd(FRAME_SAMPLES, AAC_SAMPLES)
INTRO = (1, 2, 3)
OUTRO = tuple(range(12, 24))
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


def read_sample(designs, voice_dir, sample_input, sample_stem):
    movie, srt = (sample_stem.with_suffix(suffix) for suffix in (".mp4", ".srt"))
    timing_path = sample_input / SAMPLE_TIMING
    timing = read_json(timing_path)
    report = read_json(sample_stem.with_name(sample_stem.name + "-verification.json"))
    frames = timing["frames"]
    if type(frames) is not int or frames <= 0 or (timing["fps"], report["fps"], report["frames"]) != (FPS, FPS, frames):
        raise ValueError("新版样片的时轴与验证记录不符")
    if ((timing["model"], timing["speaker"], report["model"], report["speaker"])
            != (MODEL, SPEAKER, MODEL, SPEAKER)):
        raise ValueError("新版样片须使用刘飞 2.0 模型和音色")
    if (digest(timing_path), digest(movie), digest(srt), digest(sample_input / SAMPLE_AUDIO)) != (
        report["timingSha256"], report["mp4Sha256"], report["srtSha256"], report["audioSha256"],
    ) or timing["audio"] != SAMPLE_AUDIO or timing["audioSha256"] != report["audioSha256"]:
        raise ValueError("新版样片的时轴、原声、MP4 或 SRT 与验证记录不符")
    if tuple(shot["id"] for shot in timing["shots"]) != SAMPLE_SCENES:
        raise ValueError("新版样片必须包含第 04 至 11 镜")
    sources = [voice_source(voice_dir, scene, designs[scene][1])[2] for scene in SAMPLE_SCENES]
    if timing["sources"] != sources:
        raise ValueError("新版样片的原声或配音元数据已更换")
    cursor = 0
    for shot, source in zip(timing["shots"], sources, strict=True):
        if (shot["from"] != cursor or shot["sourceSha256"] != source["sha256"]
                or "".join(cue["text"] for cue in shot["cues"]) != designs[shot["id"]][1]):
            raise ValueError("新版样片镜长、原声或字幕与确认口播不符")
        cursor += shot["length"]
    if cursor != frames:
        raise ValueError("新版样片时轴总帧数不符")
    media = {"frames": frames, "movie": project_path(movie), "srt": project_path(srt),
             "movieSha256": report["mp4Sha256"], "srtSha256": report["srtSha256"]}
    return timing["shots"], sources, media


def project_path(path):
    path = path.resolve()
    return (path.relative_to(ROOT) if path.is_relative_to(ROOT) else path).as_posix()


def packet_audio(pcm, clip, output, stage):
    """以原样片 AAC 包覆盖等长静音，逐采样复核样片区间。"""
    baseline = stage / "new-voice.m4a"
    encode_aac(pcm, baseline)
    offset = clip["from"] * FRAME_SAMPLES
    if offset % AAC_SAMPLES:
        raise ValueError("新版样片起点未对齐到 AAC 包边界")
    sample_movie = ROOT / clip["movie"]
    replacement = {}
    with av.open(str(baseline)) as original, av.open(str(sample_movie)) as sample, av.open(
        str(output), "w", options={"movie_timescale": str(SAMPLE_RATE), "movflags": "+faststart"},
    ) as mux:
        stream = original.streams.audio[0]
        old = sample.streams.audio[0]
        if (old.time_base, old.codec_context.extradata) != (stream.time_base, stream.codec_context.extradata):
            raise ValueError("新版样片 AAC 与新镜编码规格不一致")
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
        raise ValueError("有新版样片的 AAC 包未接入完整版")
    size = clip["frames"] * FRAME_BYTES
    sample_pcm = decode(sample_movie)[:size]
    full_pcm = decode(output)
    if len(sample_pcm) != size or full_pcm[2 * offset:2 * offset + size] != sample_pcm:
        raise ValueError("完整版样片区间的解码 PCM 与新版样片不一致")
    return [offset - AAC_SAMPLES]


def prepare(designs, voice_dir, sample_input, sample_stem, out):
    sample, sample_sources, clip = read_sample(designs, voice_dir, sample_input, sample_stem)
    prepared = {
        scene: prepare_shot(*designs[scene], voice_dir, ANCHORS[scene], HOLDS[scene],
                            CAPTION_BREAKS.get(scene, ()), lead=int(scene == OUTRO[0]))
        for scene in INTRO + OUTRO
    }
    opening = sum(prepared[scene][0]["length"] for scene in INTRO)
    clip["from"] = opening + (-opening % AAC_ALIGNMENT_FRAMES)
    extra = clip["from"] - opening
    last_intro, intro_pcm, intro_source = prepared[INTRO[-1]]
    last_intro["length"] += extra
    last_intro["cues"][-1]["to"] += extra
    last_intro["pauseFrames"] += extra
    prepared[INTRO[-1]] = (last_intro, intro_pcm + bytes(extra * FRAME_BYTES), intro_source)

    track, shots, sources = bytearray(), [], []
    frame = 0
    for scene in range(1, 24):
        if scene in prepared:
            shot, pcm, source = prepared[scene]
        else:
            index = scene - SAMPLE_SCENES[0]
            shot, source = sample[index], sample_sources[index]
            pcm = bytes(shot["length"] * FRAME_BYTES)
        shots.append({**shot, "from": frame, "gridFrom": frame - clip["from"]})
        sources.append(source)
        frame += shot["length"]
        track.extend(pcm)

    out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out, prefix=".lesson14-full-v2-") as directory:
        stage = Path(directory)
        audio = stage / FULL_AUDIO
        overlaps = packet_audio(track, clip, audio, stage)
        timeline = {"fps": FPS, "frames": frame, "audio": audio.name, "audioSha256": digest(audio),
                    "model": MODEL, "speaker": SPEAKER, "shots": shots, "samples": [clip],
                    "sources": sources, "aacPrerollOverlapSamples": overlaps}
        timing = stage / FULL_TIMING
        write_json(timing, timeline)
        audio.replace(out / audio.name)
        timing.replace(out / timing.name)
    print(f"已编排 {len(shots)} 镜，共 {frame} 帧，{frame / FPS:.3f} 秒")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--voice", type=Path, default=VOICE, help="刘飞 2.0 逐镜 MP3 与 JSON 目录")
    parser.add_argument("--sample-input", type=Path, default=HERE, help="新版样片音轨和时轴目录")
    parser.add_argument("--sample-stem", type=Path, default=SAMPLE_STEM, help="新版样片交付路径（省略扩展名）")
    parser.add_argument("--out", type=Path, default=HERE, help="输出目录")
    args = parser.parse_args()
    prepare(story(), args.voice, args.sample_input, args.sample_stem, args.out)


if __name__ == "__main__":
    main()
