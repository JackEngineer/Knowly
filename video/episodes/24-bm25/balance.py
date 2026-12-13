"""天平的正交投影。横梁绕中心旋转，托盘的两端按世界坐标平移。"""

from functools import lru_cache
from math import cos, sin, exp, hypot

import cv2
import numpy as np
from PIL import Image

from stage import asset, scale, paste, shade

px = 2160 / 11.2
rise = 1 / hypot(1, 0.25)
axle = (1080, 540 + 0.65 * px * rise)


def pans(a):
    return [(s * 3.46 * cos(a), -s * 3.46 * sin(a)) for s in [-1, 1]]


def swing(f, at):
    u = max(0, f - at) / 24
    return 0.147 * (
        1 - 2 * exp(-4.7 * u) * (cos(7.25 * u) + 4.7 / 7.25 * sin(7.25 * u))
    )


@lru_cache(5)
def part(name):
    im = asset("scale-" + name)
    l, u, r, b = im.getbbox()
    return im.crop((l, u, r, b)), (l + r) / 2 - axle[0], (u + b) / 2 - axle[1]


@lru_cache(18)
def moving_arm(a):
    im, x, y = part("arm")
    m = np.array([[cos(a), -sin(a) / rise], [sin(a) * rise, cos(a)]])
    offset = m @ np.array([x, y - 9])
    center = np.array(im.size) / 2
    dst = np.ceil(np.abs(m) @ np.array(im.size)).astype(int) + 2
    transform = np.c_[m, dst / 2 - m @ center]
    strip = cv2.warpAffine(np.asarray(im), transform, tuple(dst))
    return Image.fromarray(strip), offset[0], offset[1] + 9


def balance(im, x, y, z, a):
    def put(piece, dx=0, dy=0):
        layer, u, v = piece
        paste(im, scale(layer, z), x + (u + dx) * z, y + (v + dy) * z)

    paste(im, shade(1210, 135, 225), x, y + z * 303)
    paste(im, shade(570, 78, 255), x, y + z * 316)
    put(part("base"))
    centers = []
    for i, ((u, v), name) in enumerate(zip(pans(a), ["left", "right"])):
        put(part(name), (u - (-1 if i == 0 else 1) * 3.46) * px, -v * px * rise)
        centers.append((x + z * u * px, y - z * v * px * rise))
    put(moving_arm(a))
    put(part("hub"))
    return centers
