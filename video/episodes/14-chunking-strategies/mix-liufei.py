#!/usr/bin/env python3
"""第14课本地原创配乐、纸声与人声混音；不联网，不调用付费接口。

python3 mix-liufei.py          # 用 Seed Audio 1.5 生成的刘飞 2.0 干声制作整课混音
python3 mix-liufei.py --assets # 独立音乐试听稿与五种纸声，不使用任何旁白
python3 mix-liufei.py --test   # 合成、音轨绑定和读屏/作答保护测试
"""
from __future__ import annotations

import argparse
from hashlib import sha256
import importlib.util
import json
from pathlib import Path
import subprocess
import tempfile
import unittest

import numpy as np

HERE = Path(__file__).resolve().parent
RATE = 48000
MODEL = "doubao-seed-audio-1-5-261128"
SPEAKER = "zh_male_liufei_uranus_bigtts"
SEED = 14076
DB_FLOOR = -120


def db(value):
    return float(20 * np.log10(max(float(value), 1e-6)))


def file_sha(path):
    return sha256(Path(path).read_bytes()).hexdigest()


def beep_module():
    # 从生产脚本的真实路径加载，使直接运行和父进程动态加载均能找到检查器。
    path = Path(__file__).with_name("check_beeps.py")
    specification = importlib.util.spec_from_file_location("knowly14_beep_check", path)
    module = importlib.util.module_from_spec(specification)
    specification.loader.exec_module(module)
    return module


def ffmpeg(*args, pcm=None):
    return subprocess.run(["ffmpeg", "-nostdin", "-hide_banner", "-v", "error", "-y",
                           *map(str, args)], input=pcm, stdout=subprocess.PIPE,
                          stderr=subprocess.PIPE, check=True).stdout


def decode(path, channels=2):
    raw = ffmpeg("-i", path, "-map", "0:a:0", "-ar", RATE, "-ac", channels,
                 "-f", "f32le", "pipe:1")
    return np.frombuffer(raw, dtype="<f4").reshape(-1, channels).copy()


def loudness(path):
    command = ["ffmpeg", "-nostdin", "-hide_banner", "-i", str(path), "-af",
               "loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"]
    result = subprocess.run(command, capture_output=True, check=True)
    log = result.stderr.decode()
    values, _ = json.JSONDecoder().raw_decode(log[log.rfind("{"):])
    return {"integratedLufs": float(values["input_i"]),
            "truePeakDbtp": float(values["input_tp"]),
            "loudnessRangeLu": float(values["input_lra"])}


def write_audio(path, pcm, codec="flac"):
    arguments = ["-f", "f32le", "-ar", RATE, "-ac", pcm.shape[1], "-i", "pipe:0"]
    if codec == "flac":
        arguments += ["-c:a", "flac", "-sample_fmt", "s16", "-compression_level", "8"]
    else:
        arguments += ["-c:a", "aac", "-b:a", "192k", "-aac_pns", "0",
                      "-movie_timescale", RATE, "-movflags", "+faststart"]
    ffmpeg(*arguments, path, pcm=np.asarray(pcm, dtype="<f4").tobytes())


def validate_inputs(timing, voice_file):
    if timing.get("model") != MODEL or timing.get("speaker") != SPEAKER:
        raise ValueError("混音需要 Seed Audio 1.5 配刘飞 2.0 音色的逐镜时轴")
    actual = file_sha(voice_file)
    hashes = [timing.get("audioSha256")]
    if "voiceSha256" in timing:
        hashes.append(timing["voiceSha256"])
    if timing.get("audio") != voice_file.name or any(value != actual for value in hashes):
        raise ValueError("干声文件名或 SHA-256 不匹配时轴")
    fps = timing.get("fps")
    if fps != 30 or not isinstance(timing.get("frames"), int):
        raise ValueError("仅接受30fps完整帧时间线")
    cursor = 0
    for shot in timing["shots"]:
        if shot["from"] != cursor or shot["length"] <= 0:
            raise ValueError("镜头时间线不连续")
        cursor += shot["length"]
    if cursor != timing["frames"]:
        raise ValueError("镜头长度不匹配总帧数")
    return timing


def pluck(midi, seconds, rng, soft=False):
    """分频指数衰减模拟木质弦体，短噪声模拟拨弦；无警报单频振荡器。"""
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    f = 440 * 2 ** ((midi - 69) / 12)
    value = np.zeros(n)
    for partial in range(1, 11 if not soft else 7):
        phase = rng.uniform(-.06, .06)
        detune = 1 + .0003 * partial * partial
        decay = (1.45 if soft else .85) / partial ** .55
        value += (np.cos(2 * np.pi * f * partial * detune * t + phase)
                  * np.exp(-t / decay) / partial ** (1.9 if soft else 1.5))
    pick = rng.normal(0, .025, n) * np.exp(-t / .012)
    value = (value + pick) * (1 - np.exp(-t / (.015 if soft else .004)))
    value *= np.clip((seconds - t) / .05, 0, 1)
    return value.astype(np.float32) * .13


def wood(rng):
    t = np.arange(int(.16 * RATE)) / RATE
    noise = rng.normal(0, 1, len(t))
    # 宽带刷木与不等距木板模态，故意避开纯音提示器的长音。
    out = noise * np.exp(-t / .009) * .3
    for f, level in [(173, .3), (287, .2), (463, .13)]:
        out += level * np.sin(2 * np.pi * f * t) * np.exp(-t / .024)
    return (out * .055 * np.minimum(t / .001, 1)).astype(np.float32)


def paper(kind, rng):
    duration = {"erase": .72, "turn": .82, "cut": .34, "overlap": .65, "reveal": .44}[kind]
    n = int(duration * RATE)
    t = np.arange(n) / RATE
    white = rng.normal(0, 1, n)
    freq = np.fft.rfftfreq(n, 1 / RATE)
    spectrum = np.fft.rfft(white)
    # 纸纤维噪声以700Hz以上的宽频摩擦为主，无持续窄带音。
    shape = np.minimum(freq / 1000, 1) ** 1.8 / (1 + (freq / 5200) ** 4)
    noise = np.fft.irfft(spectrum * shape, n)
    x = t / duration
    envelope = np.sin(np.pi * x) ** 1.8
    if kind == "erase":
        envelope *= .45 + .55 * np.sin(2 * np.pi * 4.5 * t) ** 2
    elif kind == "turn":
        envelope *= .25 + 1.2 * np.exp(-((x - .64) / .13) ** 2)
    elif kind == "cut":
        envelope = np.exp(-t / .065) * np.minimum(t / .007, 1)
    elif kind == "overlap":
        envelope *= .35 + .65 * np.sin(2 * np.pi * 2.2 * t) ** 2
    else:
        envelope *= .45 + .55 * np.exp(-((x - .32) / .13) ** 2)
    value = noise * envelope
    return (value / max(np.max(np.abs(value)), 1e-8) * .043).astype(np.float32)


def place(target, sample, seconds, pan=0, gain=1):
    start = int(round(seconds * RATE))
    if start >= len(target) or start < 0:
        return
    count = min(len(sample), len(target) - start)
    angle = (pan + 1) * np.pi / 4
    target[start:start + count, 0] += sample[:count] * gain * np.cos(angle)
    target[start:start + count, 1] += sample[:count] * gain * np.sin(angle)


def compose(timing):
    duration = timing["frames"] / timing["fps"]
    target = np.zeros((round(duration * RATE), 2), dtype=np.float32)
    rng = np.random.default_rng(SEED)
    beat = 60 / 76
    bar = beat * 4
    # 原创旋律，Gadd9 → D/F# → Em7 → Cmaj9，段落依叙述功能改变配器与密度。
    chords = [[43, 55, 59, 62, 69], [42, 57, 62, 66, 69],
              [40, 55, 59, 62, 67], [36, 55, 59, 62, 64]]
    melody = [[74, 71, 69, 67], [69, 66, 64, 62],
              [67, 71, 74, 71], [76, 74, 71, 67]]
    shot_starts = {shot["id"]: shot["from"] / timing["fps"] for shot in timing.get("shots", [])}
    divisions = [0, shot_starts.get(4, .22 * duration), shot_starts.get(12, .52 * duration),
                 shot_starts.get(19, .77 * duration), duration]
    sections = []
    for number, (start, end) in enumerate(zip(divisions, divisions[1:])):
        sections.append({"fromSeconds": round(start, 3), "toSeconds": round(end, 3),
                         "arrangement": ["温暖拨弦与柔和低弦", "拨弦分解和弦与稀疏木击",
                                         "延音和弦与两音回答", "收束旋律与末尾留白"][number]})
    for b in range(int(np.ceil(duration / bar))):
        start = b * bar
        section = next(i for i in range(4) if start < divisions[i + 1])
        chord = chords[b % 4]
        place(target, pluck(chord[0], 2.8, rng, soft=True), start, -.08, .75)
        for j, note in enumerate(chord[1:]):
            delay = j * (beat / 2 if section != 2 else .055)
            place(target, pluck(note, 2.3, rng, soft=section == 2), start + delay,
                  -.32 if j % 2 == 0 else .32, .42 if section == 2 else .55)
        if section in (0, 1, 3) and b % 2 == 0:
            phrase = melody[(b // 2) % 4]
            for j, note in enumerate(phrase):
                place(target, pluck(note, 1.6, rng, soft=True), start + beat * (j + .5),
                      .12, .30 if section == 0 else .38)
        if section == 1 or (section == 3 and b % 2 == 0):
            for j in (1, 3):
                place(target, wood(rng), start + j * beat, -.23 if j == 1 else .23)
    # 极短房间反射，保留拨弦的自然空间，不做长尾铺底。
    for delay, gain in [(.037, .11), (.071, .07)]:
        samples = round(delay * RATE)
        target[samples:] += target[:-samples, ::-1].copy() * gain
    fade = np.minimum(np.arange(len(target)) / RATE / 1.8, 1)
    fade *= np.minimum((len(target) - 1 - np.arange(len(target))) / RATE / 3.5, 1)
    target *= fade[:, None]
    return target, sections


def event_plan(timing):
    selections = [(1, "split", "cut"), (3, "restore", "turn"),
                  (8, "fifth", "cut"), (10, "boundary", "turn"), (13, "overlap", "overlap"),
                  (15, "repeated", "overlap"), (18, "first", "reveal"),
                  (22, "returned", "reveal")]
    by_id = {s["id"]: s for s in timing["shots"]}
    result = []
    if 1 in by_id:
        opening = by_id[1]
        result.append({"shot": 1, "event": "visualDelete", "kind": "erase",
                       "frame": opening["from"], "fromSeconds": opening["from"] / timing["fps"],
                       "timingBasis": "PovOpening.jsx Desk：删除动画从本镜首帧持续0.65秒；remember标记为25天后的回想，不用于误删音效"})
    for shot_id, key, kind in selections:
        shot = by_id.get(shot_id)
        if shot is None or key not in shot.get("events", {}):
            continue
        frame = shot["from"] + shot["events"][key]
        result.append({"shot": shot_id, "event": key, "kind": kind,
                       "frame": frame, "fromSeconds": frame / timing["fps"]})
    return result


def quiet_regions(timing):
    """保护原文读屏与作答，不把句尾静音一概当音乐空档。"""
    fps = timing["fps"]
    result = []
    for shot in timing["shots"]:
        base, end = shot["from"] / fps, (shot["from"] + shot["length"]) / fps
        if shot["id"] in [3, 8, 9, 10, 11, 15, 17, 18, 21]:
            result.append({"shot": shot["id"], "kind": "原文读屏", "fromSeconds": base,
                           "toSeconds": end, "musicGainDb": -8})
        if shot["id"] in [2, 17]:
            speech_end = shot.get("speechEnd", max((c["to"] for c in shot["cues"]), default=0))
            result.append({"shot": shot["id"], "kind": "自主作答", "fromSeconds": base + speech_end / fps,
                           "toSeconds": end, "musicGainDb": -20})
    return result


def duck_envelope(voice, regions):
    # 20ms窗口侦测真干声，短静音保持衰减，避免音乐随字抖动。
    block = 960
    mono = np.mean(voice, axis=1)
    count = int(np.ceil(len(mono) / block))
    padded = np.pad(mono, (0, count * block - len(mono))).reshape(count, block)
    rms = np.sqrt(np.mean(padded ** 2, axis=1))
    active = rms > 10 ** (-43 / 20)
    hold = np.convolve(active.astype(float), np.ones(25), mode="same") > 0
    gains = np.where(hold, 10 ** (-5 / 20), 1.0)
    # 180ms渐变，读屏区间起止额外预留过渡。
    for region in regions:
        first = max(0, int(region["fromSeconds"] * 50) - 9)
        last = min(count, int(np.ceil(region["toSeconds"] * 50)) + 9)
        gains[first:last] = np.minimum(gains[first:last], 10 ** (region["musicGainDb"] / 20))
    smooth = np.convolve(np.pad(gains, (4, 4), mode="edge"), np.ones(9) / 9, mode="valid")
    envelope = np.interp(np.arange(len(mono)) / block, np.arange(count), smooth).astype(np.float32)
    return envelope, active, rms


def main():
    timing_path = HERE / "liufei-paced-timing.json"
    voice_path = HERE / "liufei-paced-voice.m4a"
    timing = validate_inputs(json.loads(timing_path.read_text()), voice_path)
    total = timing["frames"] * (RATE // timing["fps"])
    voice = decode(voice_path)
    if not total <= len(voice) < total + 2048:
        raise ValueError("干声解码长度与真实帧时间线不匹配")
    voice = voice[:total]
    voice_loudness = loudness(voice_path)
    # 单一线性增益保留原干声语气、停顿与每个词的起音。
    voice_gain_db = min(-16.5 - voice_loudness["integratedLufs"], -2.8 - voice_loudness["truePeakDbtp"])
    voice *= 10 ** (voice_gain_db / 20)
    music, sections = compose(timing)
    music_path = HERE / "liufei-music-stem.flac"
    write_audio(music_path, music)
    initial_music_loudness = loudness(music_path)
    music_gain_db = -33 - initial_music_loudness["integratedLufs"]
    music *= 10 ** (music_gain_db / 20)
    write_audio(music_path, music)
    music = decode(music_path)
    regions = quiet_regions(timing)
    envelope, active, voice_rms = duck_envelope(voice, regions)
    music *= envelope[:, None]
    foley = np.zeros_like(voice)
    events = event_plan(timing)
    rng = np.random.default_rng(SEED + 1)
    for event in events:
        sample = paper(event["kind"], rng)
        place(foley, sample, event["fromSeconds"], -.12 if event["shot"] % 2 else .12)
        event.update(durationSeconds=len(sample) / RATE,
                     toSeconds=event["fromSeconds"] + len(sample) / RATE,
                     monoSourcePeakDbfs=db(np.max(np.abs(sample))))
    foley_path = HERE / "liufei-paper-stem.flac"
    write_audio(foley_path, foley)
    foley = decode(foley_path)
    combined = voice + music + foley
    mix_path = HERE / "liufei-paced-mix.m4a"
    mix_peak = np.max(np.abs(combined))
    if db(mix_peak) > -1.5:
        raise ValueError("混音样本峰值超过-1.5dBFS；须降低伴奏，不能压缩或裁切干声")
    # 先从同一PCM量出AAC实际响度，利用已有峰值余量整轨等比提升。
    # 最终仍从PCM编码一次；不重编码这条测量用AAC，不压缩、不移动词句。
    with tempfile.TemporaryDirectory(prefix="knowly14-mix-level-") as directory:
        reference = Path(directory) / "level-reference.m4a"
        write_audio(reference, combined, "aac")
        reference_loudness = loudness(reference)
    master_gain_db = min(-21 - reference_loudness["integratedLufs"],
                         -1.4 - reference_loudness["truePeakDbtp"])
    master_gain = 10 ** (master_gain_db / 20)
    combined *= master_gain
    write_audio(mix_path, combined, "aac")
    output_loudness = loudness(mix_path)
    if output_loudness["truePeakDbtp"] > -1.3:
        raise ValueError("最终AAC真峰值超过-1.3dBTP")
    # 最终文件也必须没有旧四声蜂鸣；扫描本次真实文件而非合成占位。
    beep_result = beep_module().scan(mix_path)
    if beep_result["marks"]:
        raise ValueError("最终音轨检测到旧蜂鸣")
    decoded = decode(mix_path)
    block = 960
    n = min(len(music) // block, len(active))
    music_rms = np.sqrt(np.mean(music[:n * block].reshape(n, block, 2) ** 2, axis=(1, 2)))
    voiced = active[:n] & (voice_rms[:n] > 10 ** (-38 / 20))
    separation = 20 * np.log10(np.maximum(voice_rms[:n][voiced], 1e-8) /
                               np.maximum(music_rms[voiced], 1e-8))
    for region in regions:
        a, b = (int(region[k] * RATE) for k in ("fromSeconds", "toSeconds"))
        region["actualMusicRmsDbfs"] = db(np.sqrt(np.mean(music[a:b] ** 2))) + master_gain_db
        region["actualEnvelopeMaxDb"] = db(np.max(envelope[a:b]))
    metadata = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-show_streams",
                                                  "-of", "json", str(mix_path)]))["streams"][0]
    assert int(metadata["sample_rate"]) == RATE
    assert int(metadata["duration_ts"]) == total
    voice_metadata = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-show_streams",
                                                        "-of", "json", str(voice_path)]))["streams"][0]
    stereo_peak_adjustment = -10 * np.log10(2) if voice_metadata["channels"] == 1 else 0
    report = {"model": MODEL, "speaker": SPEAKER, "mix": mix_path.name,
              "mixSha256": file_sha(mix_path), "voice": voice_path.name,
              "voiceSha256": file_sha(voice_path), "timingSha256": file_sha(timing_path),
              "scriptSha256": file_sha(__file__), "sampleRate": RATE, "channels": 2,
              "fps": timing["fps"], "frames": timing["frames"], "samples": total,
              "durationSeconds": total / RATE, "decodedSamples": len(decoded),
              "voiceBefore": voice_loudness, "voiceLinearGainDb": voice_gain_db + master_gain_db,
              "voiceInitialGainDb": voice_gain_db, "masterLinearGainDb": master_gain_db,
              "masterReference": reference_loudness,
              "voiceAfter": {"integratedLufs": voice_loudness["integratedLufs"] + voice_gain_db + master_gain_db,
                             "truePeakDbtp": voice_loudness["truePeakDbtp"] + stereo_peak_adjustment + voice_gain_db + master_gain_db,
                             "monoToStereoPeakAdjustmentDb": stereo_peak_adjustment,
                             "samplePeakDbfs": db(np.max(np.abs(voice))) + master_gain_db},
              "final": output_loudness,
              "music": {"originalComposition": True, "externalSources": [], "paidCalls": 0,
                        "seed": SEED, "bpm": 76, "chords": "Gadd9 D/F# Em7 Cmaj9",
                        "instruments": ["木质拨弦", "柔和延音和弦", "低弦", "稀疏木击"],
                        "sections": sections, "stem": music_path.name, "stemSha256": file_sha(music_path),
                        "unduckedIntegratedLufs": loudness(music_path)["integratedLufs"],
                        "duckedRmsDbfs": db(np.sqrt(np.mean(music ** 2))) + master_gain_db},
              "ducking": {"voiceWindowMs": 20, "voiceThresholdDbfs": -43, "holdMs": 500,
                          "speechReductionDb": -5, "transitionMs": 180,
                          "voiceMinusMusicMedianDb": float(np.median(separation)),
                          "voiceMinusMusic10thPercentileDb": float(np.percentile(separation, 10)),
                          "quietRegions": regions},
              "foley": {"stem": foley_path.name, "stemSha256": file_sha(foley_path),
                        "source": "固定随机种子的宽带纸纤维噪声与包络拟音，无系统提示音",
                        "events": events}, "oldBeeps": beep_result,
              "voiceSampleAlignment": "干声线性增益加整轨线性增益，未压缩、未剪词、未移时、未变速；伴奏与干声按48k采样点相加",
              "listeningStatus": "客观音频检查完成；混音整体听感留待主公随成片试听"}
    destination = HERE / "liufei-mix-verification.json"
    destination.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n")
    print(json.dumps({"mix": str(mix_path), "mixSha256": report["mixSha256"],
                      "final": report["final"], "foleyEvents": len(events)}, ensure_ascii=False))


def build_assets():
    """可独立试听的原创素材；此处的64秒安排不冒充最终课程时间线。"""
    folder = HERE / "liufei-score"
    folder.mkdir(exist_ok=True)
    preview_timing = {"fps": 30, "frames": 64 * 30}
    music, sections = compose(preview_timing)
    output = folder / "原创配乐-试听.flac"
    write_audio(output, music)
    gain = 10 ** ((-22 - loudness(output)["integratedLufs"]) / 20)
    write_audio(output, music * gain)
    names = {"erase": "误删-纸面摩擦", "turn": "原文-轻翻页", "cut": "切口-短纸擦",
             "overlap": "重叠-双层纸擦", "reveal": "揭晓-落纸"}
    rng = np.random.default_rng(SEED + 1)
    files = [{"file": output.name, "sha256": file_sha(output), "durationSeconds": 64,
              "loudness": loudness(output)}]
    for kind, name in names.items():
        sample = paper(kind, rng)
        # 单声试听前留120ms、后留250ms，便于播放器听清起尾。
        preview = np.pad(sample, (round(.12 * RATE), round(.25 * RATE)))
        destination = folder / (name + ".flac")
        write_audio(destination, np.column_stack([preview, preview]))
        files.append({"file": destination.name, "sha256": file_sha(destination),
                      "effect": kind, "soundStartsSeconds": .12,
                      "soundDurationSeconds": len(sample) / RATE})
    manifest = {"purpose": "独立素材试听；无旁白；不是课程最终混音",
                "originalComposition": True, "externalSources": [], "paidCalls": 0,
                "script": "../mix-liufei.py", "command": "python3 -B mix-liufei.py --assets",
                "scriptSha256": file_sha(__file__), "sampleRate": RATE,
                "seed": SEED, "bpm": 76, "previewTiming": preview_timing,
                "sections": sections, "editable": "配器、和弦、旋律、节奏、拟音包络均在生产脚本中",
                "oldBeeps": beep_module().scan(output), "files": files}
    (folder / "素材清单.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
    print(json.dumps({"folder": str(folder), "files": [entry["file"] for entry in files]}, ensure_ascii=False))


class Tests(unittest.TestCase):
    def test_rejects_wrong_model_or_voice_hash(self):
        with tempfile.TemporaryDirectory() as d:
            voice = Path(d) / "liufei-paced-voice.m4a"
            voice.write_bytes(b"test-not-a-real-final-voice")
            timeline = {"model": MODEL, "speaker": SPEAKER, "audio": voice.name,
                        "audioSha256": file_sha(voice), "fps": 30, "frames": 30,
                        "shots": [{"from": 0, "length": 30}]}
            self.assertEqual(validate_inputs(timeline, voice), timeline)
            with self.assertRaises(ValueError):
                validate_inputs({**timeline, "model": "speech-2.0"}, voice)
            with self.assertRaises(ValueError):
                validate_inputs({**timeline, "audioSha256": "0" * 64}, voice)

    def test_foley_is_broadband_and_deterministic(self):
        for kind in ("erase", "turn", "cut", "overlap", "reveal"):
            x = paper(kind, np.random.default_rng(SEED))
            np.testing.assert_array_equal(x, paper(kind, np.random.default_rng(SEED)))
            self.assertLess(db(np.max(np.abs(x))), -27)
            self.assertEqual(beep_module().find_marks(x[::6]), [])

    def test_music_contains_multiple_pitches_and_section_changes(self):
        music, sections = compose({"frames": 30 * 18, "fps": 30})
        self.assertEqual(music.shape, (18 * RATE, 2))
        self.assertEqual(len(sections), 4)
        self.assertGreater(np.std(music), .001)
        spectrum = np.abs(np.fft.rfft(music[:RATE * 3, 0]))
        freq = np.fft.rfftfreq(RATE * 3, 1 / RATE)
        loud_bins = freq[spectrum > spectrum.max() * .4]
        self.assertGreater(len(loud_bins), 5)
        self.assertLess(np.abs(music[-1]).max(), 1e-5)

    def test_question_silence_is_quieter_than_voice_duck(self):
        voice = np.full((RATE * 4, 2), .05, np.float32)
        quiet = [{"fromSeconds": 1, "toSeconds": 3, "musicGainDb": -20}]
        envelope, active, _ = duck_envelope(voice, quiet)
        self.assertTrue(active.all())
        self.assertLessEqual(db(np.max(envelope[RATE:RATE * 3])), -19.99)
        self.assertGreater(np.mean(envelope[:RATE // 2]), .5)

    def test_events_follow_real_frame_timing(self):
        timeline = {"fps": 30, "shots": [{"id": 1, "from": 60, "length": 100,
                     "events": {"remember": 5, "split": 70}}]}
        events = event_plan(timeline)
        self.assertEqual([e["frame"] for e in events], [60, 130])
        self.assertEqual(events[0]["fromSeconds"], 60 / 30)
        self.assertIn("PovOpening", events[0]["timingBasis"])

    def test_full_pipeline_only_in_temporary_fixture(self):
        # 测试声音只存在临时目录，绝不写进课程干声或最终交付。
        global HERE
        original_here = HERE
        with tempfile.TemporaryDirectory(prefix="knowly14-mix-unit-") as directory:
            try:
                HERE = Path(directory)
                seconds = 6
                t = np.arange(RATE * seconds) / RATE
                source = (.035 * np.sin(2 * np.pi * 137 * t)
                          + .018 * np.sin(2 * np.pi * 274 * t))
                source *= (np.sin(2 * np.pi * 1.1 * t) > -.3)
                voice = HERE / "liufei-paced-voice.m4a"
                write_audio(voice, np.column_stack([source, source]), "aac")
                timeline = {"model": MODEL, "speaker": SPEAKER, "audio": voice.name,
                            "audioSha256": file_sha(voice), "fps": 30, "frames": 180,
                            "shots": [{"id": 17, "from": 0, "length": 180,
                                       "speechEnd": 120, "cues": [], "events": {}}]}
                (HERE / "liufei-paced-timing.json").write_text(json.dumps(timeline))
                main()
                proof = json.loads((HERE / "liufei-mix-verification.json").read_text())
                self.assertEqual(proof["samples"], seconds * RATE)
                self.assertEqual(proof["voiceSha256"], timeline["audioSha256"])
                self.assertEqual(proof["mixSha256"], file_sha(HERE / "liufei-paced-mix.m4a"))
                self.assertEqual(proof["oldBeeps"]["marks"], [])
                self.assertLessEqual(proof["final"]["truePeakDbtp"], -1)
            finally:
                HERE = original_here


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--test", action="store_true")
    parser.add_argument("--assets", action="store_true")
    args = parser.parse_args()
    if args.test:
        unittest.main(argv=[__file__])
    elif args.assets:
        build_assets()
    else:
        main()
