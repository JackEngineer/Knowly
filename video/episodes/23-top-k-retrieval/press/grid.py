"""以透视投影绘制两层网格。焦距随远近变化，前后层的运动互相独立。"""

import math
import cv2
import numpy as np

# 先按半分辨率绘制光晕和抗锯齿细线，前景始终保持原尺寸。
y, x = np.ogrid[:540, :960]
vignette = np.exp(-(((x - 480) / 495) ** 2) - ((y - 258) / 307) ** 2)
base = np.uint8(np.array([1, 2, 4]) + vignette[..., None] * [2, 7, 12])
dust = np.random.default_rng(23).uniform(-1, 1, (90, 3))


def field(frame):
    t = frame / 24
    stage = base.copy()
    cx = 480 + 62 * math.sin(0.31 * t)
    cy = 240 + 23 * math.cos(0.36 * t)
    # 远端立面。光标在交点亮起。
    step = 37 + 2 * math.sin(0.44 * t)
    dx, dy = (cx - 6 * t) % step, (cy + 4 * t) % step
    for j in range(-1, 28):
        a = round(j * step + dx)
        cv2.line(stage, (a, 0), (a, 539), (12, 26, 34), 1, cv2.LINE_AA)
    for j in range(-1, 17):
        a = round(j * step + dy)
        cv2.line(stage, (0, a), (959, a), (11, 24, 32), 1, cv2.LINE_AA)
    for j in range(-12, 43, 3):
        for k in range(-27, 10, 3):
            a = round(cx - 6 * t + j * step)
            b = round(cy + 4 * t + k * step)
            v = int(50 + 36 * math.sin(j + k * 2 + t * 1.8))
            cv2.drawMarker(stage, (a, b), (v // 2, v, v + 8), cv2.MARKER_CROSS, 5)
    # 地面和顶面向消失点收束。沿景深移动，远处线条在雾中消失。
    for sign, height in [(1, 1), (-1, 0.82)]:
        far = 78

        def project(col, depth):
            return round(cx + (col * 107 + 38 * math.sin(t * 0.4)) / depth), round(
                cy + sign * height * 215 / depth
            )

        for j in range(-19, 20):
            cv2.line(
                stage,
                project(j, 215 / far),
                project(j, 0.48),
                (15, 41, 52),
                1,
                cv2.LINE_AA,
            )
        for j in range(12):
            z = 0.48 + 0.23 * (j - (t * 0.62) % 1)
            if z < 0.4:
                continue
            v = min(1, max(0, (215 / z - far) / 148))
            c = (int(6 + 13 * v), int(15 + 36 * v), int(20 + 42 * v))
            cv2.line(stage, project(-19, z), project(19, z), c, 1, cv2.LINE_AA)
            if (j + int(t * 0.62)) % 3 == 0:
                for col in range(-12, 13, 4):
                    a, b = project(col, z)
                    cv2.circle(stage, (a, b), 1, (26, 86, 97), -1, cv2.LINE_AA)
    for i, (u, v, z) in enumerate(dust):
        depth = 0.6 + ((z - 0.057 * t) % 1.9)
        a, b = round(cx + u * 640 / depth), round(cy + v * 350 / depth)
        lum = int((0.5 + 0.5 * math.sin(t * 1.6 + i)) * 85 / depth)
        cv2.circle(stage, (a, b), 1, (lum // 2, lum, lum), -1, cv2.LINE_AA)
    glow = cv2.GaussianBlur(stage, (11, 11), 3)
    return cv2.resize(cv2.addWeighted(stage, 0.91, glow, 0.24, 0), (1920, 1080))


def composite(im, frame):
    src = np.asarray(im)
    background = field(frame)
    # 仅替换舞台底色，纸带、字形、导轨不参与背景投影。
    mask = cv2.inRange(src, (16, 24, 27), (16, 24, 27))
    return cv2.copyTo(background, mask, src.copy())
