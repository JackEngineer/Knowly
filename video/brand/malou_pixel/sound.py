"""吗喽小李像素片头片尾。默认采用刘飞 2.0，输出 48 kHz 双声道 s16le。"""

from pathlib import Path
import wave

import numpy as np

RATE = 48000
STEP = RATE // 24
FRAMES = {"intro": 144, "outro": 240, "sting": 48}
HERE = Path(__file__).resolve().parent
TAU = 2 * np.pi


def asset(kind, speaker="liufei"):
    """导出的独立包只带刘飞配音。旧课重导时显式选用 B2 的婷婷。"""
    if speaker == "tingting":
        folder = HERE.parent / "malou-b2" / "assets"
    elif speaker == "liufei":
        folder = HERE / ("assets" if (HERE / "assets").is_dir() else "liufei")
    else:
        raise ValueError("未知配音")
    return folder / (kind + ".wav")


def _voice(kind, speaker):
    stem = np.zeros((FRAMES[kind] * STEP, 2), dtype="<i2")
    if kind == "sting":
        return stem
    start = (30 if kind == "intro" else 24) * STEP
    with wave.open(str(asset(kind, speaker)), "rb") as wav:
        if (wav.getnchannels(), wav.getsampwidth(), wav.getframerate()) != (2, 2, RATE):
            raise ValueError("配音需要 48 kHz、16 位双声道 PCM WAV")
        data = np.frombuffer(wav.readframes(wav.getnframes()), dtype="<i2")
    stem[start : start + len(data) // 2] = data.reshape(-1, 2)
    return stem


def _effects(kind):
    stage = np.zeros((FRAMES[kind] * STEP, 2))
    rng = np.random.default_rng(8524)

    def put(frame, signal, peak, pan):
        offset = round(frame * STEP)
        sound = signal * (peak / np.max(np.abs(signal)))
        sound[-192:] *= np.linspace(1, 0, 192)
        stage[offset : offset + len(sound)] += sound[:, None] * [1 - pan, 1 + pan]

    def chip(frame, midi, duration, peak, pan=0, duty=0.25):
        # 限制脉冲波的高次谐波，叠入低一八度的阶梯三角波。
        t = np.arange(round(duration * RATE)) / RATE
        turns = t * 440 * 2 ** ((midi - 69) / 12)
        pulse = sum(
            np.sin(TAU * k * turns) * np.sin(np.pi * duty * k) / k for k in range(1, 7)
        )
        triangle = np.round((4 * np.abs((turns / 2) % 1 - 0.5) - 1) * 15) / 15
        env = (1 - np.exp(-450 * t)) * np.exp(-4.6 * t / duration)
        put(frame, (pulse * np.exp(-5 * t) + 0.62 * triangle) * env, peak, pan)

    def tap(frame, peak, pan=0, weight=1):
        # 键帽触底与回弹。短噪声模拟触点，弹簧和机箱分开衰减。
        t = np.arange(3840) / RATE
        for delay, gain, hz in [(0, 1, 425), (1.5, 0.32, 716)]:
            grit = np.repeat(rng.choice([-1, 1], len(t) // 8), 8)
            body = np.sin(TAU * hz * t / weight) * np.exp(-83 * t)
            contact = grit * np.exp(-260 * t) + 0.5 * np.sin(TAU * 1710 * t) * np.exp(
                -175 * t
            )
            put(
                frame + delay,
                (body + contact) * (1 - np.exp(-4200 * t)),
                peak * gain,
                pan,
            )

    if kind == "outro":
        # 开场复用通电动机，三次点击对齐“收、关、赞”。
        tap(1, 0.11, weight=1.6)
        chip(2, 52, 0.43, 0.087)
        chip(10, 59, 0.46, 0.068)
        for j, f in enumerate((136, 149, 158)):
            tap(f, 0.052, (j - 1) * 0.16)
            chip(f, (71, 73, 76)[j], 0.14, 0.026)
        for j, f in enumerate((212, 220, 228)):
            chip(f, (80, 78, 76)[j], 0.48, 0.124, (j - 1) * 0.09)
        chip(228, 52, 0.48, 0.085)
    else:
        short = kind == "sting"
        tap(0, 0.15, weight=1.75)
        chip(0, 52, 0.37 if short else 0.56, 0.112)
        if not short:
            chip(7, 59, 0.49, 0.089)
            chip(12, 64, 0.51, 0.079)
            for j, f in enumerate((15, 18.5, 21, 25, 28, 32, 36, 39.5, 43, 46)):
                tap(f, 0.095 if f < 30 else 0.041, (-1) ** j * 0.16)
        times = (4, 10, 16, 22) if short else (48, 55, 62, 69)
        for j, f in enumerate(times):
            pan = (j - 1.5) * 0.1
            tap(f, 0.091 if short else 0.043, pan)
            chip(
                f,
                (64, 71, 68, 73)[j],
                0.32 if short else 0.18,
                0.137 if short else 0.032,
                pan,
            )
        enter = 30 if short else 85
        tap(enter, 0.198, weight=1.65)
        chip(enter, 52, 0.62, 0.128)
        # B–C♯–E 三音由近到远，给下一镜留出干净的声音起点。
        stars = (31, 35, 39) if short else (90, 101, 112)
        for j, f in enumerate(stars):
            duration = (0.44 if j < 2 else 0.35) if short else (0.63 if j < 2 else 1.23)
            chip(
                f,
                (71, 73, 76)[j],
                duration,
                0.136 if short else 0.117,
                (j - 1) * 0.15,
                0.375,
            )

    # 只给芯片音效添加短反射。两端留出静音，原声保持逐样本一致。
    stage[943:] += stage[:-943, ::-1] * 0.095
    stage[-480:] *= np.linspace(1, 0, 480)[:, None]
    if kind == "sting":
        # 无人声的短标独立播出，主旋律比口播下的辅音轨提高约 6 dB。
        stage *= 1.95
    return np.rint(stage * 32768).astype("<i2")


def pcm(kind, layer="mix", *, speaker="liufei"):
    """kind 为 intro、outro 或 sting，layer 为 mix、voice 或 fx。"""
    if kind not in FRAMES or layer not in ("mix", "voice", "fx"):
        raise ValueError("片段或音轨名称无效")
    if layer == "voice":
        return _voice(kind, speaker).tobytes()
    effects = _effects(kind)
    if layer == "fx":
        return effects.tobytes()
    mixed = _voice(kind, speaker).astype(np.int32) + effects
    if np.max(np.abs(mixed)) > 32767:
        raise ValueError("音轨超出满幅，请检查输入电平")
    return mixed.astype("<i2").tobytes()
