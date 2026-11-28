"""在仓库根目录使用工作室 Manim 导出 960×552、24 fps 的第 09 镜几何层。

/Users/liwangyang/work/AnimationStudio/tools/.venv-manim/bin/manim --renderer=cairo \
  --media_dir /private/tmp/knowly-geometry -r 960,552 --fps 24 \
  video/episodes/03-cosine-similarity/edition2/geometry_lab.py GeometryTable UnitNormalization
将输出的 GeometryTable.mp4、UnitNormalization.mp4 放在本脚本同目录，依次命名为
geometry-table.mp4、unit-normalization.mp4。
"""

import json
from pathlib import Path

import numpy as np
from manim import (
    AnimationGroup, Arc, Circle, Create, DashedLine, Dot, FadeIn, FadeOut, Line,
    Polygon, Scene, Text, Transform, VGroup, config, linear,
)

config.frame_width = 12.0
config.frame_height = 6.9
config.background_color = "#143e39"

CREAM = "#f8f2e6"
MINT = "#8bd7bb"
CORAL = "#ff9e7f"
BRASS = "#e4b37f"
GRID = "#2a5148"
SUBTLE = "#95b4a7"
FONT = "Hiragino Sans GB"
FPS = 24
ORIGIN = np.array([132.0, 449.0])
CUES = {c["id"]: c for c in json.loads(
    (Path(__file__).resolve().parents[1] / "assets" / "sample-cues.json").read_text()
)}


def point(xy):
    return np.array([(xy[0] - 480) / 80, (276 - xy[1]) / 80, 0])


def segment(start, end, color, width=2):
    return Line(point(start), point(end), stroke_color=color, stroke_width=width)


def label(content, position, px, color=CREAM):
    return Text(content, font=FONT, font_size=px, color=color).move_to(point(position))


def tip_arrow(start, end, color, width=5, tip=15):
    dx = (end - start) / np.linalg.norm(end - start)
    normal = np.array([-dx[1], dx[0]])
    base = end - tip * dx
    head = Polygon(point(end), point(base + tip * 0.44 * normal),
                   point(base - tip * 0.44 * normal), fill_color=color,
                   fill_opacity=1, stroke_width=0)
    return VGroup(segment(start, base, color, width), head)


def graph_point(x, y, unit):
    return ORIGIN + np.array([x * unit, -y * unit])


def grid_lines(unit):
    lines = VGroup()
    # Scale is equal on both axes, and axes retain their position during the zoom.
    for x in range(1, int((617 - ORIGIN[0]) / unit) + 1):
        vx = graph_point(x, 0, unit)[0]
        lines.add(segment((vx, 58), (vx, ORIGIN[1] + 7), GRID, 1.2))
    for y in range(1, int((ORIGIN[1] - 55) / unit) + 1):
        vy = graph_point(0, y, unit)[1]
        lines.add(segment((ORIGIN[0] - 7, vy), (617, vy), GRID, 1.2))
    return lines


def projection(unit):
    q, b = graph_point(3, 4, unit), graph_point(3, 0, unit)
    return VGroup(DashedLine(point(q), point(b), color=SUBTLE, stroke_width=2, dash_length=.095),
                  segment(b + [-14, 0], b + [-14, -14], SUBTLE, 2),
                  segment(b + [-14, -14], b + [0, -14], SUBTLE, 2))


def ruler(vector_end, offset, divisions):
    along = (vector_end - ORIGIN) / np.linalg.norm(vector_end - ORIGIN)
    normal = np.array([-along[1], along[0]])
    start = ORIGIN + normal * offset
    end = vector_end + normal * offset
    ticks = VGroup(segment(start, end, BRASS, 2.5))
    for index in range(divisions + 1):
        middle = start + (end - start) * (index / divisions)
        half_len = 7 if index in (0, divisions) else 4
        ticks.add(segment(middle - normal * half_len, middle + normal * half_len, BRASS, 2.5))
    return ticks


class GeometryTable(Scene):
    def construct(self):
        first = CUES["example"]["startFrame"]
        elapsed = 0

        def hold_to(absolute_frame):
            nonlocal elapsed
            target = absolute_frame - first
            if target > elapsed:
                self.wait((target - elapsed) / FPS)
                elapsed = target

        def play_at(event, frames, *animations, value=False, offset=0):
            nonlocal elapsed
            cue = CUES[event]
            hold_to(cue["valueFrame" if value else "startFrame"] + offset)
            # Cairo samples with arange; nudging the endpoint prevents an extra frame.
            self.play(*animations, run_time=(frames - 0.0001) / FPS)
            elapsed += frames

        u = 79
        q, b = graph_point(3, 4, u), graph_point(3, 0, u)
        axis = VGroup(
            tip_arrow(ORIGIN, np.array([625., ORIGIN[1]]), SUBTLE, 2, 11),
            tip_arrow(ORIGIN, np.array([ORIGIN[0], 38.]), SUBTLE, 2, 11),
            label("右", (610, 481), 21, SUBTLE), label("前", (98, 51), 21, SUBTLE),
            label("入口", (100, 486), 23), Dot(point(ORIGIN), radius=.055, color=CREAM),
        )
        sep = segment((652, 53), (652, 494), GRID, 2)
        scale = label("1 格 = 1 米", (270, 54), 23, SUBTLE)
        board_grid = grid_lines(u)
        coords_title = label("终点坐标", (789, 94), 28, SUBTLE)
        q_key = VGroup(label("问题", (742, 170), 26, CORAL),
                       label("(3, 4)", (804, 224), 44))
        b_key = VGroup(label("资料 B", (757, 300), 26, MINT),
                       label("(3, 0)", (804, 354), 44))
        red_arrow = tip_arrow(ORIGIN, q, CORAL, 6)
        green_arrow = tip_arrow(ORIGIN, b, MINT, 6)
        dotted = projection(u)
        self.add(board_grid, axis, sep, scale, coords_title)
        play_at("example", 24, AnimationGroup(Create(red_arrow), FadeIn(q_key),
                     Create(green_arrow), FadeIn(b_key), lag_ratio=.20))
        play_at("three", 12, Create(dotted))
        q_ruler, b_ruler = ruler(q, -20, 5), ruler(b, 30, 3)
        play_at("measure", 34, Create(q_ruler, rate_func=linear))
        q_length = label("5 米", (193, 238), 35, BRASS)
        play_at("five", 6, FadeIn(q_length), value=True)
        play_at("bthree", 18, Create(b_ruler, rate_func=linear))
        b_length = label("3 米", (257, 511), 35, BRASS)
        play_at("bthree", 6, FadeIn(b_length), value=True)

        # Zoom out on the same origin to make room for A at exactly (6, 8).
        small = 47
        new_q, new_b, a = (graph_point(*pair, small) for pair in [(3, 4), (3, 0), (6, 8)])
        zoom_grid = grid_lines(small)
        play_at("same", 22, FadeOut(VGroup(q_ruler, b_ruler, q_length, b_length)),
                FadeOut(board_grid), FadeIn(zoom_grid),
                Transform(red_arrow, tip_arrow(ORIGIN, new_q, CORAL, 6)),
                Transform(green_arrow, tip_arrow(ORIGIN, new_b, MINT, 6)),
                Transform(dotted, projection(small)))
        red_arrow.set_z_index(2)
        extension = tip_arrow(ORIGIN, a, BRASS, 10)
        a_key = VGroup(label("资料 A", (757, 425), 26, BRASS),
                       label("(6, 8)", (804, 479), 44))
        play_at("same", 25, Create(extension), FadeIn(a_key), offset=22)
        hold_to(CUES["rank"]["endFrame"] + 25)


class UnitNormalization(Scene):
    def construct(self):
        origin = np.array([203., 375.])
        unit = 76
        q = np.array([0.6, -0.8])
        b = np.array([1., 0.])
        q_end, b_end = origin + q * unit * 5, origin + b * unit * 3
        q_unit, b_unit = origin + q * unit, origin + b * unit
        grid = VGroup()
        for x in range(-1, 6):
            gx = origin[0] + x * unit
            grid.add(segment((gx, 48), (gx, 472), GRID, 1.3))
        for y in range(-1, 5):
            gy = origin[1] - y * unit
            grid.add(segment((91, gy), (593, gy), GRID, 1.3))
        q_vector = tip_arrow(origin, q_end, CORAL, 5.5)
        b_vector = tip_arrow(origin, b_end, MINT, 5.5)
        q_trace = DashedLine(point(q_unit), point(q_end), color=CORAL, stroke_width=2.2,
                             dash_length=.094)
        b_trace = DashedLine(point(b_unit), point(b_end), color=MINT, stroke_width=2.2,
                             dash_length=.094)
        circle = Circle(radius=unit / 80, color=BRASS, stroke_width=2.5).move_to(point(origin))
        self.add(grid, q_trace, b_trace, q_vector, b_vector, Dot(point(origin), radius=.06, color=CREAM),
                 label("问题 · 原长 5 米", (439, 39), 24, CORAL),
                 label("B · 原长 3 米", (489, 406), 24, MINT),
                 label("入口", (167, 412), 22, SUBTLE),
                 segment((626, 50), (626, 498), GRID, 2))
        self.wait(8 / FPS)
        self.play(Create(circle), run_time=(22 - .0001) / FPS)
        self.play(Transform(q_vector, tip_arrow(origin, q_unit, CORAL, 5.5, 11)),
                  Transform(b_vector, tip_arrow(origin, b_unit, MINT, 5.5, 11)),
                  run_time=(70 - .0001) / FPS)
        # The inset magnifies both axes by the same factor.
        inset = np.array([790., 265.])
        radius = 118
        inset_circle = Circle(radius=radius / 80, color=BRASS, stroke_width=3).move_to(point(inset))
        arrow_detail = VGroup(inset_circle,
                              tip_arrow(inset, inset + radius*q, CORAL, 5, 13),
                              tip_arrow(inset, inset + radius*b, MINT, 5, 13),
                              Dot(point(inset), radius=.055, color=CREAM),
                              label("单位圆", (790, 71), 29, CREAM),
                              label("问题  1 米", (791, 430), 25, CORAL),
                              label("资料 B  1 米", (790, 472), 25, MINT))
        self.play(FadeIn(arrow_detail), run_time=(18 - .0001) / FPS)
        angle = Arc(radius=.48, start_angle=0, angle=np.arctan2(4, 3),
                    arc_center=point(inset), color=BRASS, stroke_width=4)
        arc_at = CUES["direction"]["startFrame"] - CUES["unit"]["startFrame"]
        self.wait((arc_at - 118) / FPS)
        self.play(Create(angle), run_time=(17 - .0001) / FPS)
        length = CUES["example"]["startFrame"] - CUES["unit"]["startFrame"]
        self.wait((length - arc_at - 17) / FPS)
