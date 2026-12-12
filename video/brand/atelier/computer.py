"""Blender 5 · 为像素头像制作独立的桌面终端。帧号从零开始。"""

import bpy
import math
import sys
from pathlib import Path
from mathutils import Vector

root = Path(__file__).resolve().parents[3]
out = root / ".knowly/atelier/final"
out.mkdir(exist_ok=True, parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.render.engine = "CYCLES"
s.cycles.samples = 7
s.cycles.max_bounces = 4
s.cycles.use_denoising = True
s.render.use_persistent_data = True
prefs = bpy.context.preferences.addons["cycles"].preferences
if "--metal" in sys.argv and "METAL" in {
    x[0] for x in prefs.get_device_types(bpy.context)
}:
    prefs.compute_device_type = "METAL"
    prefs.refresh_devices()
    for device in prefs.devices:
        device.use = device.type == "METAL"
    s.cycles.device = "GPU"
s.render.resolution_x = s.render.resolution_y = 900
s.render.resolution_percentage = 100
s.render.film_transparent = True
s.render.image_settings.color_mode = "RGBA"
s.render.image_settings.file_format = "PNG"
s.world = bpy.data.worlds.new("Studio")
s.world.color = (0.14, 0.15, 0.18)
s.view_settings.view_transform = "AgX"
s.view_settings.look = "AgX - Medium High Contrast"


def mat(name, col, metal=0, rough=0.34, light=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = (*col, 1)
    p.inputs["Metallic"].default_value = metal
    p.inputs["Roughness"].default_value = rough
    if light:
        p.inputs["Emission Color"].default_value = (*col, 1)
        p.inputs["Emission Strength"].default_value = light
    return m


cream = mat("Ivory enamel", (0.72, 0.60, 0.41), 0.18, 0.31)
edge = mat("Champagne", (0.94, 0.56, 0.22), 0.83, 0.23)
ink = mat("Graphite", (0.015, 0.024, 0.031), 0.32)
jade = mat("Petrol", (0.016, 0.095, 0.096), 0.37)
mint = mat("Mint", (0.08, 0.66, 0.45), 0.15)
glass = mat("Glass", (0.006, 0.014, 0.02), 0.42, 0.15)
amber = mat("Return", (0.98, 0.13, 0.025), 0.14)
power = mat("Power", (0.12, 0.99, 0.67), 0.12, 0.24, 3)
keys = mat("PBT", (0.87, 0.74, 0.51), 0, 0.43)


def box(name, xyz, dims, r, material):
    bpy.ops.mesh.primitive_cube_add(size=1, location=xyz)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(material)
    if r:
        bev = obj.modifiers.new("Milled rim", "BEVEL")
        bev.width = r
        bev.segments = 6 if r > 0.07 else 3
        bev.harden_normals = True
        obj.modifiers.new("Normals", "WEIGHTED_NORMAL")
    return obj


def knob(x, y, z, r, depth, material):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=48,
        radius=r,
        depth=depth,
        location=(x, y, z),
        rotation=(math.pi / 2, 0, 0),
    )
    obj = bpy.context.object
    obj.data.materials.append(material)
    mod = obj.modifiers.new("Edge", "BEVEL")
    mod.width = min(0.018, r * 0.22)
    mod.segments = 3
    obj.modifiers.new("Normals", "WEIGHTED_NORMAL")
    return obj


box("Foot", (0, 0, 0.19), (3.86, 2.64, 0.38), 0.14, ink)
box("Trim", (0, 0, 0.39), (3.95, 2.77, 0.10), 0.03, edge)
box("Shell", (0, 0.53, 2.57), (4.13, 2.55, 4.44), 0.32, jade)
box("Seam", (0, -0.48, 2.57), (4.23, 0.65, 4.48), 0.24, ink)
box("Gasket", (0, -0.63, 2.57), (4.27, 0.63, 4.52), 0.25, edge)
box("Chassis", (0, -1.04, 2.57), (4.31, 1.02, 4.55), 0.30, cream)
for side in (-1, 1):
    for i in range(11):
        box(
            "Cooling",
            (2.06 * side, -0.07 + i * 0.131, 3.61),
            (0.04, 0.067, 1.15),
            0.018,
            ink,
        )
    for i in range(7):
        box(
            "Side",
            (2.06 * side, 0.01 + i * 0.117, 1.06),
            (0.033, 0.054, 0.49),
            0.014,
            ink,
        )
for i in range(16):
    box("Grill", (-1.32 + 0.176 * i, 0.99, 4.79), (0.085, 0.80, 0.02), 0.009, ink)
box("Liner", (0, -1.536, 2.96), (3.83, 0.20, 3.31), 0.099, edge)
box("Bezel", (0, -1.57, 2.96), (3.74, 0.32, 3.23), 0.156, ink)
box("Tube", (0, -1.657, 2.96), (3.54, 0.29, 3.03), 0.144, glass)
for i in range(9):
    box("Speaker", (-1.14 + i * 0.081, -1.56, 0.908), (0.043, 0.04, 0.32), 0.019, ink)
knob(-1.59, -1.585, 0.91, 0.209, 0.11, jade)
knob(-1.59, -1.66, 0.91, 0.147, 0.058, edge)
box("Dial", (-1.59, -1.693, 0.99), (0.028, 0.012, 0.093), 0.005, ink)
box("Drive", (0.91, -1.559, 0.967), (1.65, 0.08, 0.135), 0.036, ink)
box("Lip", (0.91, -1.604, 0.94), (1.48, 0.01, 0.023), 0.004, edge)
box("Light", (0.27, -1.56, 0.732), (0.25, 0.07, 0.068), 0.03, power)
box("Switch", (1.46, -1.59, 0.725), (0.44, 0.118, 0.107), 0.028, amber)
# 玻璃表面略微弯曲。使用原 16 格敲键贴图，避免平面图覆盖玻璃轮廓。
screen = mat("Phosphor", (0.016, 0.016, 0.016), 0, 0.29)
nodes = screen.node_tree.nodes
tex = nodes.new("ShaderNodeTexImage")
tex.image = bpy.data.images.load(
    str(root / "video/brand/malou-b2/assets/typing-avatar-frames.png")
)
tex.interpolation = "Closest"
bs = nodes.get("Principled BSDF")
screen.node_tree.links.new(tex.outputs["Color"], bs.inputs["Emission Color"])
bs.inputs["Emission Strength"].default_value = 1.14
verts = []
faces = []
uv = []
n = 36
for j in range(n + 1):
    for i in range(n + 1):
        u, v = i / n, j / n
        x, z = 2 * u - 1, 2 * v - 1
        verts.append(
            (
                1.62 * x * (1 - 0.036 * z * z),
                -1.81 - 0.082 * (1 - x * x) * (1 - z * z),
                2.96 + 1.386 * z * (1 - 0.041 * x * x),
            )
        )
        uv.append((0.007 + u * 0.986, 0.032 + v * 0.935))
        a = j * (n + 1) + i
        if i and j:
            faces.append((a - n - 2, a - n - 1, a, a - 1))
mesh = bpy.data.meshes.new("CRT")
mesh.from_pydata(verts, [], faces)
display = bpy.data.objects.new("CRT", mesh)
s.collection.objects.link(display)
mesh.materials.append(screen)
layer = mesh.uv_layers.new()
for f in mesh.polygons:
    f.use_smooth = True
box("Keyboard base", (0, -2.52, 0.15), (4.77, 1.60, 0.285), 0.12, jade)
box("Keyboard rim", (0, -2.52, 0.28), (4.74, 1.59, 0.14), 0.06, edge)
box("Plate", (0, -2.52, 0.333), (4.65, 1.49, 0.128), 0.056, ink)
caps = []
for j in range(4):
    for i in range(13):
        if j == 3 and 3 < i < 9:
            continue
        space = j == 3 and i == 3
        color = (
            amber if (i, j) in [(0, 0), (12, 2)] else mint if i == 12 or space else keys
        )
        cap = box(
            "Key",
            (
                (6 if space else i) * 0.346 - 2.076,
                -2.015 - 0.34 * j,
                0.448 + 0.02 * (3 - j),
            ),
            (2.04 if space else 0.313, 0.30, 0.18),
            0.049,
            color,
        )
        caps.append((cap, cap.location.z, (i + j * 9) % 16))


# 三点布光，冷轮廓与暖主光分开。
def light(pos, color, watts, size):
    bpy.ops.object.light_add(type="AREA", location=pos)
    obj = bpy.context.object
    obj.data.energy = watts
    obj.data.color = color
    obj.data.shape = "DISK"
    obj.data.size = size
    obj.rotation_euler = (
        (Vector((0, 0, 2)) - obj.location).to_track_quat("-Z", "Y").to_euler()
    )


light((4, -6, 9), (1, 0.84, 0.66), 890, 5)
light((-5, 2, 6), (0.24, 1, 0.81), 1030, 4)
light((3, 5, 7), (1, 0.5, 0.16), 1250, 3)
light((-2, -7, 3), (0.48, 0.7, 1), 220, 3)
bpy.ops.object.camera_add()
cam = bpy.context.object
s.camera = cam
cam.data.lens = 51


def draw(frame):
    t = min(1, frame / 32)
    a = math.radians(23 + 61 * (1 - t) ** 3)
    cam.location = (-12.4 * math.sin(a), -12.4 * math.cos(a), 5.35 + 2.8 * (1 - t) ** 2)
    cam.rotation_euler = (
        (Vector((0, -0.625, 1.95)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    )
    cell = frame % 16
    for loop in mesh.loops:
        u, v = uv[loop.vertex_index]
        layer.data[loop.index].uv = ((u + cell) / 16, v)
    for obj, z, k in caps:
        obj.location.z = z - (0.068 if k == cell else 0)
    s.render.filepath = str(out / f"crt{frame:02d}.png")
    bpy.ops.render.render(write_still=True)


if "--" in sys.argv and any(f.isdigit() for f in sys.argv[sys.argv.index("--") + 1 :]):
    for f in sys.argv[sys.argv.index("--") + 1 :]:
        if f.isdigit():
            draw(int(f))
else:
    for f in range(48):
        draw(f)
