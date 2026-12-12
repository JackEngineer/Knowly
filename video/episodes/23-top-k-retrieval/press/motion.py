"""机械纸带版。舞台坐标以像素为单位，动作时间以秒为单位。"""

import math
import cv2
import numpy as np
from PIL import Image, ImageDraw
from film import render, starts, end, fps, out, base, B, G, P, D, R, M, PRINT_RED, ease

cv2.setNumThreads(2)


def smooth(x):
    x = min(1, max(0, x))
    return x * x * (3 - 2 * x)


def spring(x):
    x = max(0, x)
    return 1 - math.exp(-6 * x) * (math.cos(10 * x) + 0.6 * math.sin(10 * x))


def mix(a, b, v):
    return a + (b - a) * v


# 各句末的视点、焦距比例和滚转角。换机位时从独立的入镜构图开始。
wide = (960, 480, 0.94, 0)
shots = [
    (1020, 486, 1.01, 0),
    (890, 488, 1.11, -2),
    (1020, 480, 1.02, 1),
    wide,
    (960, 510, 1.04, 0),
    wide,
    (993, 490, 0.93, 1),
    wide,
    (960, 463, 1.02, -1),
    (963, 495, 0.95, 0),
    (960, 468, 0.96, 0),
    (963, 442, 1.01, -1),
    (1030, 460, 1.08, 0),
    (974, 471, 1.02, 1),
    (983, 495, 0.99, -1),
    (960, 480, 0.96, 0),
    (960, 500, 0.93, -1),
    (961, 494, 0.95, 0),
    (951, 504, 0.975, 1),
    (1000, 521, 1.02, 0),
    (973, 504, 0.99, -1),
    (960, 475, 1.04, 0),
    (1050, 500, 1.07, -1),
    (980, 468, 1, 0),
    wide,
    (960, 477, 0.97, 0),
    (875, 470, 1.04, -1),
    wide,
    (987, 487, 1, 1),
    wide,
    (1030, 481, 1.13, 0),
    (960, 465, 0.95, 1),
    (918, 490, 1.03, -1),
    (1030, 507, 1.04, 0),
    wide,
    (918, 484, 0.96, 0),
    (908, 478, 0.97, -1),
    (930, 481, 0.97, 0),
    wide,
    (980, 480, 0.95, 0),
    wide,
    (960, 480, 1.02, 1),
    wide,
]
entry = {
    1: (1000, 502, 1.68, -9),
    5: (970, 514, 1.7, 6),
    6: (810, 520, 1.19, -5),
    8: (960, 490, 1.1, 3),
    11: (695, 390, 1.47, -4),
    22: (960, 415, 1.22, 2),
    25: (1000, 529, 1.34, -5),
    31: (907, 493, 1.55, -6),
    32: (1000, 500, 1.19, 4),
    35: (710, 487, 1.26, -4),
    42: (960, 490, 1.25, -4),
}


class Rig:
    def begin(self, i, t, p, im, d):
        self.i, self.t, self.p, self.im, self.d = i, t, p, im, d
        self.feed = int((530 * ease(t * 0.67) + 90 * p) % 36)
        self.drop = 0

    def type_motion(self, x, y, n, s):
        i, t, p = self.i, self.t, self.p
        if i == 2 and n == 450:
            y += int(12 * math.sin(100 * p) * (1 - smooth(p * 1.5)))
        if i in (1, 2, 3, 4, 5, 22, 24, 31) and n >= 180:
            y += int((1 - spring(t * 1.25)) * (-56 if i in (22, 24, 31) else -165))
            n = int(n * (1 + 0.12 * (1 - spring(t))))
        if i in (13, 14, 15, 16) and n == 99:
            x += int(220 * (1 - spring(t)))
        if i in (25, 26, 27, 28, 29, 30) and n == 300:
            y -= 100 * (1 - spring(t))
        return x, y, n

    def printing(self, m, y):
        i, p = self.i, self.p
        if (
            (i == 20 and y > 550 and m.width > 500)
            or (i == 21 and y > 680 and m.width > 500)
            or (i == 33 and y > 508 and m.width > 500)
            or (i == 34 and y > 600 and m.width > 500)
        ):
            u = min(1, max(0, p / (0.46 if i == 21 else 0.56)))
            if u < 1:
                m = m.copy()
                x = int(u * m.width)
                m.paste(0, (x, 0, m.width, m.height))
        return m

    def ticket(self, j):
        i, t = self.i, self.t
        if i in (6, 8):
            # 中间四张不能从上方穿过标题，落稳前的回弹也留出字距。
            from_top = i == 6 and j in (0, 5)
            travel = 1 - spring((t - 0.235 * j) * 0.83)
            return 317 + int(-800 * travel if from_top else max(-76, 710 * travel))
        if i == 10:
            return 317 - 54 * math.exp(-(((self.p - 0.13 - 0.138 * j) / 0.087) ** 2))
        return 317

    def segment(self, j):
        if self.i == 25:
            return 55 * (1 - spring(self.t - j * 0.23))
        if self.i == 28 and j >= 2:
            return 55 * (1 - spring((self.p * 5 - (j - 1)) * 1.5))
        if self.i == 30 and j >= 2:
            return -43 * math.exp(-(((self.p - 0.14 * j) / 0.1) ** 2))
        return 0

    def attachment(self):
        return 810 * (1 - spring(self.t * 0.63)) if self.i == 32 else 0

    def slot(self, j, h):
        y = 274 + 248 * j
        if self.i == 35:
            y += 45 * (1 - spring((self.t - 0.28 * h - 0.45 * j) * 0.86))
        if self.i == 36 and h == 1 - j:
            y -= 45 * math.exp(-(((self.p - 0.21 - 0.48 * j) / 0.11) ** 2))
        return y

    def guide(self, x, y, h):
        i, p = self.i, self.p
        if i == 7:
            x = 112 + 280 * (
                1
                + sum(smooth((p - k) * 10 + 0.5) for k in (0.125, 0.375, 0.625, 0.875))
            )
        if i == 28:
            x = 144 + 3.68 * (
                101
                + sum(
                    l * smooth((p * 5 - k) * 2)
                    for k, l in enumerate([90, 99, 92, 61], 1)
                )
            )
        if i in (37, 38):
            x -= 211 * (1 - spring(self.t * 1.2))
        if i == 40:
            x = 500 + 211 * (
                1 + sum(smooth((p - k / 6) * 10 + 0.5) for k in range(1, 6))
            )
        if i == 41:
            x = 500 + 211 * (
                6 - sum(smooth((p - k / 5) * 10 + 0.5) for k in range(1, 5))
            )
        if i == 43:
            x = 390 + 1360 * smooth(p * 1.38)
        if i in (1, 2, 3, 4, 7, 25, 26, 27, 28, 29, 30, 37, 38, 39, 40, 41, 42, 43):
            self.carriage(x, y - 49)
        return x

    def carriage(self, x, y):
        d = self.d
        d.rounded_rectangle(
            (x - 58, y - 26, x + 58, y + 23), 10, fill="#071215", outline=M, width=3
        )
        d.rectangle((x - 43, y - 13, x + 43, y + 9), fill=R)
        for k in range(-35, 40, 17):
            d.line((x + k, y + 8, x + k + 9, y - 12), fill=B, width=7)

    def tail(self):
        i, t, p = self.i, self.t, self.p
        if not 12 <= i <= 17:
            return
        u = (
            min(1, max(0, (t - 0.23) / 1.25))
            if i == 12
            else 1 - smooth((t - 0.27) / 1.8) if i == 17 else 1
        )
        self.drop = u
        im = self.im
        tail = im.crop((185, 516, 1750, 880))
        im.paste(base.crop((185, 516, 1750, 880)), (185, 516))
        if u >= 1:
            return
        fall = 820 * u * u
        if i == 17:
            fall += (
                34 * math.sin(max(t - 2.07, 0) * 17) * math.exp(-5 * max(t - 2.07, 0))
            )
        # 各截面绕纸的长边弯曲，落下时右端滞后。
        for x in range(0, 1565, 5):
            a = x / 1565
            wave = math.sin(u * math.pi)
            z = wave * math.sin(a * 7 - u * 6)
            dy = fall + wave * (0.14 * x - 80) + z * 40
            h = round(364 * (1 - 0.32 * wave + 0.07 * z))
            strip = tail.crop((x, 0, x + 5, 364)).resize((5, h))
            im.paste(strip, (185 + x + int(101 * u * u), 516 + int(dy)))

    def scissors(self, cut):
        t, i, p, d = self.t, self.i, self.p, self.d
        if i == 12:
            x = 184 + 1560 * smooth(t / 0.39)
            self.carriage(x, cut)
            for j in range(56):
                u = t - j * 0.006
                if 0 < u < 0.88:
                    a = 190 + j * 27 + u * 180 * math.cos(j)
                    b = cut + u * (1000 * u - 180 - 135 * math.sin(8 * j))
                    d.line(
                        (
                            a,
                            b,
                            a + 14 * math.cos(12 * u + j),
                            b + 11 * math.sin(12 * u + j),
                        ),
                        fill=P if j % 4 else R,
                        width=4,
                    )
        elif i in (11, 18):
            self.carriage(184 + 1560 * smooth(p * 1.45), cut)
        elif i == 15:
            # 扫读指针沿文字上下边缘走，不给汉字额外添一竖。
            x = 559 + 819 * smooth(p)
            d.polygon([(x - 16, 205), (x + 16, 205), (x, 227)], fill=PRINT_RED)
            d.line((x - 34, 328, x + 34, 328), fill=PRINT_RED, width=7)
            d.polygon([(x - 16, 482), (x + 16, 482), (x, 460)], fill=PRINT_RED)
        elif i == 20:
            d.rectangle((895, 663, 895 + 420 * smooth((p - 0.38) * 3), 671), fill=R)

    def camera(self):
        i, p, t = self.i, self.p, self.t
        start = entry.get(i, shots[i - 2])
        x, y, z, roll = [
            mix(a, b, smooth(p * 1.15) if i not in entry else ease(p * 1.16))
            for a, b in zip(start, shots[i - 1])
        ]
        pulse = math.sin(math.pi * p) ** 2
        if i in (7, 10, 28, 40):
            x += 265 * pulse * math.sin((p - 0.5) * 5)
            z += 0.105 * pulse
        if i in (12, 17):
            v = math.sin(self.drop * math.pi)
            y += 210 * v
            roll += 4 * v
            z += 0.1 * v
        if i == 12:
            x += 8 * math.sin(19 * t) * math.exp(-7 * t)
        if i in (13, 14, 15, 16, 19, 20, 21, 23, 27, 30, 33, 34, 36, 37, 38):
            tx, ty = {
                13: (1020, 360),
                14: (1030, 430),
                15: (960, 460),
                16: (985, 591),
                19: (947, 596),
                20: (1050, 602),
                21: (1040, 635),
                23: (1160, 571),
                27: (717, 530),
                30: (1090, 533),
                33: (845, 463),
                34: (1103, 540),
                36: (864, 475),
                37: (750, 462),
                38: (815, 481),
            }[i]
            x = mix(x, tx, pulse)
            y = mix(y, ty, pulse)
            z += pulse * (0.23 if i in (13, 14, 19, 20, 21, 23, 34) else 0.11)
        if i in (13, 14, 15, 16):
            y = max(y, 468)
            z = min(z, 1.14)
        if i in (19, 20, 21):
            y = min(y, 534)
            z = min(z, 1.12)
        if i in (27, 30):
            y = min(y, 490)
            z = min(z, 1.035)
        if i in (23, 34):
            y = min(y, 462)
            z = min(z, 1.16)
        if i == 43:
            x += 270 * pulse * (p - 0.33)
        # 跟拍时保持首尾两列、行名和 K 标记在投影范围内。
        if 6 <= i <= 43:
            x = 960 + (x - 960) * 0.21
            y = 480 + (y - 480) * 0.19
            z = max(0.93, min(1, z))
            roll *= 0.35
        if i in (
            1,
            2,
            3,
            4,
            11,
            12,
            13,
            14,
            15,
            16,
            17,
            18,
            19,
            20,
            21,
            32,
            33,
            34,
            42,
            43,
        ):
            self.rollers()
        src = np.float32([[0, 0], [1920, 0], [1920, 1080], [0, 1080]])
        # 工作平面经俯仰、滚转和透视投影到摄像机。
        a = math.radians(roll)
        tilt = math.radians(7 + roll)
        u, v = (src - [x, y]).T
        k = z * 2400 / (2400 + v * math.sin(tilt))
        v = v * math.cos(tilt)
        dst = np.float32(
            [
                960 + k * (u * math.cos(a) - v * math.sin(a)),
                475 + k * (u * math.sin(a) + v * math.cos(a)),
            ]
        ).T.copy()
        arr = cv2.warpPerspective(
            np.asarray(self.im),
            cv2.getPerspectiveTransform(src, dst),
            (1920, 1080),
            flags=cv2.INTER_CUBIC,
            borderValue=(16, 24, 27),
        )
        return Image.fromarray(arr)

    def rollers(self):
        i, t, d = self.i, self.t, self.d
        v = self.drop * 820 if 11 <= i <= 21 else 530 * ease(t * 0.67) + 90 * self.p
        if 32 <= i <= 34:
            v = self.attachment()
        for cx in (98, 1822):
            cy = 487 if not 11 <= i <= 21 else 582
            d.rounded_rectangle(
                (cx - 54, cy - 155, cx + 54, cy + 155),
                24,
                fill="#080e10",
                outline=D,
                width=4,
            )
            for dy in (-127, 127):
                d.ellipse((cx - 10, cy + dy - 10, cx + 10, cy + dy + 10), fill=M)
                d.line((cx - 6, cy + dy + 5, cx + 6, cy + dy - 5), fill=B, width=4)
            for j in range(-95, 96):
                phase = math.asin(j / 96)
                l = int(
                    36
                    + 116 * math.cos(phase + 0.36) ** 3
                    + 28 * math.cos(phase * 16 - v * 0.07)
                )
                l = max(8, l)
                d.line((cx - 41, cy + j, cx + 41, cy + j), fill=(l, l + 9, l + 10))
            for dx in (-32, 29):
                d.line((cx + dx, cy - 95, cx + dx, cy + 95), fill=B, width=6)


def sound():
    import soundfile as sf

    a, r = sf.read(out / "mix.wav")
    rng = np.random.default_rng(23)

    def foley(beat, delay, duration, vol, high):
        o = round((starts[beat - 1] / fps + delay) * r)
        t = np.arange(round(duration * r)) / r
        noise = rng.normal(size=len(t))
        pulse = np.maximum(0, np.cos(2 * np.pi * (18 * t + high * t * t))) ** 6
        a[o : o + len(t)] += (
            vol
            * np.sin(np.pi * t / duration) ** 0.6
            * (
                noise * (0.2 + pulse)
                + 0.36 * np.sin(2 * np.pi * (136 * t + high * 5 * t * t))
            )
        )

    for beat, dur in [
        (1, 0.68),
        (8, 1.8),
        (12, 0.39),
        (17, 2.15),
        (18, 0.62),
        (28, 4.1),
        (32, 1.25),
        (35, 2.4),
        (41, 1.4),
        (46, 2.6),
    ]:
        foley(beat, 0, dur, 0.038 if beat == 12 else 0.013, 6 if beat == 17 else -2)
    for beat in (6, 8, 25, 35):
        for j in range(6):
            foley(beat, 0.28 + j * 0.23, 0.087, 0.035, 20)
    sf.write(out / "mix2.wav", np.clip(a, -0.99, 0.99), r)
