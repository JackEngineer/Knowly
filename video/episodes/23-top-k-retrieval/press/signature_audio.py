"""吗喽小李的开机、键帽与纸带声。原生 48 kHz，所有时点对齐 24 fps。"""

import numpy as np

RATE = 48_000
STEP = RATE // 24
TAU = 2 * np.pi


def signature_mix(pcm: bytes, cut: int, title: int) -> bytes:
    """片头、课名与尾声配乐，输入输出均为双声道 s16le。"""
    fade = RATE // 100
    first, last = cut * STEP - fade, (title + 80) * STEP
    if (
        len(pcm) % 4
        or first < 0
        or (last + 240 * STEP) * 4 > len(pcm)
        or title - cut != 144
    ):
        raise ValueError("需要双声道 PCM、144 帧片头、课名及 240 帧片尾")
    track = np.frombuffer(pcm, dtype="<i2").reshape(-1, 2)[first:last] / 32768
    track[:fade] *= np.cos(np.linspace(0, np.pi / 2, fade))[:, None] ** 2
    seam = fade + (title - cut) * STEP
    # 片名原有的低频敲击从非零样本起步，给它 1 ms 去掉切点脉冲。
    track[seam : seam + 48] *= np.sin(np.linspace(0, np.pi / 2, 48))[:, None] ** 2

    fx = np.zeros_like(track)
    rng = np.random.default_rng(2305)

    def time(seconds):
        return np.arange(round(seconds * RATE)) / RATE

    def put(frame, wave, level, pan=0):
        pos = fade + round(frame * STEP)
        wave = wave * (level / np.max(np.abs(wave)))
        wave[-96:] *= np.linspace(1, 0, 96)
        fx[pos : pos + len(wave)] += wave[:, None] * [1 - pan, 1 + pan]

    def noise(t, width):
        # 两个滑动均值之差滤掉直流和高频砂声。
        raw = rng.normal(size=len(t))

        def smooth(n):
            return np.convolve(raw, np.ones(n) / n, mode="same")

        band = smooth(width) - smooth(width * 4)
        return band / band.std()

    def key(f, gain, pan, pitch=1.0):
        # 触底时同时激起塑料键帽、金属定位板和桌面，弹簧回程轻一些。
        t = time(0.116)
        for release, delay in enumerate([0, rng.uniform(0.053, 0.088)]):
            s = t * pitch * (1 + 0.32 * release) * rng.uniform(0.96, 1.04)
            body = sum(
                vol * np.sin(TAU * hz * s) * np.exp(-decay * t)
                for hz, vol, decay in [
                    (286, 0.8, 62),
                    (578, 1, 104),
                    (1345, 0.58, 171),
                    (2870, 0.28, 260),
                ]
            )
            contact = noise(t, 5) * np.exp(-285 * t) * 0.85
            wave = (body + contact) * (1 - np.exp(-3800 * t))
            put(f + delay * 24, wave, gain * (0.38 if release else 1), pan)

    # 继电器合闸，电机起转，显像管亮起。问候前收住。
    key(1, 0.16, -0.09, 0.64)
    t = time(1.16)
    phase = TAU * (82.4 * t + 12 * (np.exp(-5 * t) - 1))
    motor = np.sin(phase) + 0.44 * np.sin(2 * phase) + 0.16 * noise(t, 63)
    put(1, motor * np.sin(np.pi * t / 1.16) ** 2, 0.080)
    t = time(0.59)
    lamp = np.sin(TAU * (659.26 * t - 3 * (1 - np.exp(-31 * t))))
    put(12, lamp * t * np.exp(-14 * t), 0.030, 0.12)

    # 对白下的打字留出呼吸，问候与姓名之间的停顿给回车键。
    for f in (31, 34.5, 38, 42, 45, 50, 55, 62, 69, 76):
        key(f, 0.095 if f == 50 else 0.042, rng.uniform(-0.22, 0.22))

    # 键帽按下时奏 E、升 G、B。低八度提供厚度，泛音比基音先消退。
    for f, hz, pan, level in [
        (85, 329.63, -0.18, 0.093),
        (95, 415.30, 0.14, 0.085),
        (106, 493.88, 0, 0.10),
    ]:
        key(f, 0.085, pan, 0.81)
        t = time(1.27)
        note = sum(
            gain * np.sin(TAU * hz * k * t) * np.exp(-d * t)
            for k, gain, d in [
                (0.5, 0.34, 6),
                (1, 1, 3.7),
                (2.004, 0.26, 9),
                (3.015, 0.08, 14),
            ]
        )
        put(f + 0.3, note * (1 - np.exp(-150 * t)), level, pan)

    # 光扫过去，纸面与滚轮摩擦；字轮由快到慢，落位前短暂停住。
    t = time(1.08)
    grain = noise(t, 11) + 0.55 * noise(t, 3)
    feed = 0.6 + 0.4 * np.cos(TAU * (13 * t + 8 * t**2)) ** 4
    put(119, grain * feed * np.sin(np.pi * t / 1.08) ** 2, 0.105, 0.09)
    for j, f in enumerate([1, 3, 5, 7.3, 10, 13, 16.4, 20, 24.2, 29, 35]):
        key(144 + f, 0.048, 0.18 * np.sin(j * 1.8), 0.75 + j * 0.027)

    # 第 39 帧位于句中气口，0.16 秒后恢复说话。低频下落，短促金属止动。
    t = time(1.12)
    phase = TAU * (82.4 * t + 1.45 * (1 - np.exp(-42 * t)))
    strike = np.sin(phase) + 0.50 * np.sin(2 * phase) + 0.21 * np.sin(3 * phase)
    strike *= np.exp(-13 * t) * (1 - np.exp(-900 * t))
    ring = np.sin(TAU * 659.26 * t) * np.exp(-3.6 * t) * 0.075
    put(144 + 39, strike + ring, 0.32)
    key(144 + 39, 0.13, 0, 0.52)

    # 短早期反射只作用于拟音，不扩大人声声像。
    fx[721:] += fx[:-721, ::-1] * 0.085
    fx[1537:] += fx[:-1537] * 0.045
    mixed = np.rint((track + fx) * 32768).clip(-32768, 32767).astype("<i2")
    result = pcm[: first * 4] + mixed.tobytes() + pcm[last * 4 :]
    # 片尾三枚按钮依次出现，句末原声结束后，三音反向收束。
    first = len(result) // 4 - 240 * STEP
    track = np.frombuffer(result, dtype="<i2").reshape(-1, 2)[first:] / 32768
    fx = np.zeros_like(track)
    fade = 0
    for f, hz in [
        (0, 329.63),
        (11, 415.30),
        (22, 493.88),
        (212, 493.88),
        (219, 415.30),
        (226, 329.63),
    ]:
        t = time(0.55)
        note = (
            np.sin(TAU * hz * t)
            + 0.35 * np.sin(0.5 * TAU * hz * t)
            + 0.17 * np.sin(TAU * 2.01 * hz * t)
        )
        wave = (
            note
            * (1 - np.exp(-200 * t))
            * np.exp(-7 * t)
            * np.minimum(1, (0.55 - t) * 10)
        )
        put(f, wave, 0.042 if f == 22 else 0.078, 0)
    for f in [136, 149, 158]:
        key(f, 0.036, (f - 149) * 0.015, 1.04)
    mixed = np.rint((track + fx) * 32768).clip(-32768, 32767).astype("<i2")
    return result[: first * 4] + mixed.tobytes()
