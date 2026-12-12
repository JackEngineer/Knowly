"""固定消失点和远景，只让上下两面的横线缓慢向外移动。"""

import cv2
import numpy as np

# 半分辨率绘制。中央留给主体，透视线不穿过阅读区。
y, x = np.ogrid[:540, :960]
vignette = np.exp(-(((x - 480) / 495) ** 2) - ((y - 258) / 307) ** 2)
base = np.uint8(np.array([1, 2, 4]) + vignette[..., None] * [2, 6, 10])
for x0 in range(30, 960, 60):
    cv2.line(base, (x0, 0), (x0, 539), (7, 15, 22), 1, cv2.LINE_AA)
for y0 in range(30, 540, 60):
    cv2.line(base, (0, y0), (959, y0), (7, 15, 22), 1, cv2.LINE_AA)

for sign in (-1, 1):
    for j in range(-10, 11):
        cv2.line(
            base,
            (480 + 48 * j, 250 + sign * 105),
            (480 + 144 * j, 250 + sign * 315),
            (9, 20, 28),
            1,
            cv2.LINE_AA,
        )


def field(frame):
    stage = base.copy()
    # 每十秒走一格。亚像素定位避免慢速移动时出现逐像素跳动。
    phase = (frame % 240) / 240
    for j in range(8):
        distance = 215 / (0.66 + 0.24 * (j - phase))
        if not 105 < distance < 300:
            continue
        v = min(1, (distance - 105) / 125)
        color = (int(4 + 7 * v), int(10 + 14 * v), int(15 + 17 * v))
        for sign in (-1, 1):
            row = round((250 + sign * distance) * 256)
            cv2.line(stage, (0, row), (959 * 256, row), color, 1, cv2.LINE_AA, shift=8)
    return cv2.resize(stage, (1920, 1080))


def composite(im, frame):
    src = np.asarray(im)
    background = field(frame)
    # 仅替换舞台底色，纸带、字形、导轨不参与背景投影。
    mask = cv2.inRange(src, (16, 24, 27), (16, 24, 27))
    return cv2.copyTo(background, mask, src.copy())
