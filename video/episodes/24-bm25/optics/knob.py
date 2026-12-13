"""Blender 5.2 Cycles · 从上方拍摄黑铝旋钮，输出透明 PNG。

在仓库根目录运行 blender -b --factory-startup -P video/episodes/24-bm25/optics/knob.py
可在命令后追加 -- <输出路径> <边长> <采样数>，试渲染不会覆盖正式素材。
"""

import sys
from math import cos, sin, tau
from pathlib import Path

import bpy
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
target = Path(args[0]).resolve() if args else Path(__file__).with_suffix(".png")
size = int(args[1]) if len(args) > 1 else 1200
samples = int(args[2]) if len(args) > 2 else 36
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = samples
scene.cycles.use_denoising = True
scene.cycles.denoiser = "OPENIMAGEDENOISE"
scene.cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"
scene.cycles.max_bounces = 4
scene.cycles.use_adaptive_sampling = False
scene.render.resolution_percentage = 100
scene.render.resolution_x = scene.render.resolution_y = size
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.filepath = str(target)
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.world = bpy.data.worlds.new("石墨灰影棚")
scene.world.color = (0.14, 0.155, 0.18)
bpy.ops.object.camera_add(location=(0, 0, 4))
camera = bpy.context.object
camera.data.type = "ORTHO"
camera.data.ortho_scale = 1200 / 550
scene.camera = camera


def finish(name, color, metallic, roughness, *, lathe=False, coat=0):
    mat = bpy.data.materials.new(name)
    nodes = mat.node_tree.nodes
    link = mat.node_tree.links.new
    shader = nodes["Principled BSDF"].inputs
    shader["Base Color"].default_value = (*color, 1)
    shader["Metallic"].default_value = metallic
    shader["Roughness"].default_value = roughness
    shader["Coat Weight"].default_value = coat
    shader["Coat Roughness"].default_value = 0.08
    if lathe:
        # 车削刀路和金属各向异性都以轴心为原点，方向沿圆周切线。
        tangent = nodes.new("ShaderNodeTangent")
        tangent.direction_type = "RADIAL"
        tangent.axis = "Z"
        link(tangent.outputs[0], shader["Tangent"])
        shader["Anisotropic"].default_value = 0.76
        rings = nodes.new("ShaderNodeTexWave")
        rings.wave_type = "RINGS"
        rings.rings_direction = "Z"
        rings.inputs["Scale"].default_value = 87
        rings.inputs["Distortion"].default_value = 0.14
        link(nodes.new("ShaderNodeTexCoord").outputs["Object"], rings.inputs["Vector"])
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.45
        bump.inputs["Distance"].default_value = 0.0003
        link(rings.outputs["Fac"], bump.inputs["Height"])
        link(bump.outputs[0], shader["Normal"])
        sheen = nodes.new("ShaderNodeValToRGB")
        for stop, scale in zip(sheen.color_ramp.elements, (0.78, 1.18)):
            stop.color = (*[v * scale for v in color], 1)
        link(rings.outputs["Fac"], sheen.inputs[0])
        link(sheen.outputs[0], shader["Base Color"])
    return mat


def turn(name, profile, material, *, flutes=0):
    """沿轴向截面依次旋转。滚花用周期槽深改变截面，每个齿有独立的倒角。"""
    facets = (0, 0.08, 0.63, 0.97, 1, 0.97, 0.63, 0.08)
    n = len(facets) * flutes if flutes else 768
    vertices = []
    faces = []
    for k, (radius, height, *depth) in enumerate(profile):
        for i in range(n):
            a = tau * i / n
            lowered = (depth[0] if depth else 0) * facets[i % len(facets)]
            r = radius - lowered
            vertices.append((r * cos(a), r * sin(a), height - lowered))
            if k:
                j = (k - 1) * n + i
                h = (k - 1) * n + (i + 1) % n
                faces.append((j, h, h + n, j + n))
    if profile[-1][0] < 0.01:
        faces.append(tuple(range(len(vertices) - n, len(vertices))))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    mesh.materials.append(material)
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    scene.collection.objects.link(bpy.data.objects.new(name, mesh))


def softbox(name, location, area, power, color, roll):
    light = bpy.data.lights.new(name, "AREA")
    light.energy, light.color = power, color
    light.shape = "RECTANGLE"
    light.size, light.size_y = area
    obj = bpy.data.objects.new(name, light)
    scene.collection.objects.link(obj)
    obj.location = location
    obj.rotation_euler = (-Vector(location)).to_track_quat("-Z", "Y").to_euler()
    obj.rotation_euler.rotate_axis("Z", roll)


aluminium = finish("喷砂铝", (0.33, 0.36, 0.38), 0.97, 0.28)
silver = finish("镜面切边", (0.47, 0.51, 0.55), 1, 0.19)
obsidian = finish("黑色玻璃釉", (0.004, 0.007, 0.009), 0.12, 0.105, coat=0.85)
charcoal = finish("阳极氧化铝", (0.038, 0.043, 0.047), 0.96, 0.4, lathe=True)
dark = finish("消光凹槽", (0.009, 0.011, 0.015), 0.72, 0.43)

turn(
    "外圈",
    [
        (1, 0),
        (1, 0.146),
        (0.998, 0.163),
        (0.991, 0.171),
        (0.972, 0.175),
        (0.001, 0.175),
    ],
    silver,
)
turn(
    "滚花",
    [
        (0.999, 0.145),
        (0.997, 0.168, 0.004),
        (0.992, 0.179, 0.006),
        (0.947, 0.215, 0.007),
        (0.934, 0.220, 0.006),
        (0.922, 0.222, 0.003),
        (0.917, 0.219),
        (0.914, 0.202),
    ],
    aluminium,
    flutes=192,
)
turn(
    "环形槽",
    [
        (0.923, 0.173),
        (0.919, 0.211),
        (0.912, 0.214),
        (0.899, 0.213),
        (0.88, 0.187),
        (0.002, 0.187),
    ],
    dark,
)
turn(
    "抛光窄边",
    [
        (0.906, 0.209),
        (0.904, 0.219),
        (0.899, 0.225),
        (0.89, 0.226),
        (0.888, 0.225),
        (0.883, 0.215),
        (0.882, 0.206),
    ],
    silver,
)
turn(
    "黑镜",
    [
        (0.888, 0.190),
        (0.884, 0.213),
        (0.874, 0.218),
        (0.845, 0.224),
        (0.824, 0.221),
        (0.813, 0.217),
        (0.802, 0.195),
        (0.79, 0.194),
    ],
    obsidian,
)
turn(
    "内圈",
    [
        (0.819, 0.183),
        (0.815, 0.225),
        (0.807, 0.231),
        (0.789, 0.24),
        (0.785, 0.244),
        (0.778, 0.243),
        (0.774, 0.238),
    ],
    silver,
)
turn(
    "顶盖",
    [
        (0.782, 0.216),
        (0.781, 0.242),
        (0.774, 0.249),
        (0.765, 0.251),
        (0.755, 0.251),
        (0.748, 0.251),
        (0.744, 0.25),
        (0.740, 0.251),
        (0.733, 0.251),
        (0.002, 0.251),
    ],
    charcoal,
)

softbox("左上冷光", (-1.52, 1.35, 2.3), (2.8, 1.5), 160, (0.76, 0.88, 1), -0.25)
softbox("上方长条灯", (0.16, 2.2, 0.95), (1.9, 0.46), 49, (0.94, 0.98, 1), 0.2)
softbox("冷白补光", (0.86, -1.26, 1.66), (1.68, 0.68), 68, (0.76, 0.87, 1), 0.3)
softbox("浅蓝边缘", (-2.25, -0.38, 0.66), (0.42, 0.93), 22, (0.45, 0.68, 1), 0.5)
softbox("橙色反光", (2.05, 0.5, 0.8), (0.84, 0.55), 54, (1, 0.31, 0.055), 0.25)
bpy.ops.render.render(write_still=True)
