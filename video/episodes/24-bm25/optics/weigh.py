"""双盘秤的真实转轴、独立水平托盘和灯光。用 Blender 后台烘焙动作。"""

from math import cos, sin, pi
from pathlib import Path


import bpy
from mathutils import Vector

folder = Path(__file__).resolve().parent
folder.mkdir(exist_ok=True, parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 10
scene.cycles.max_bounces = 4
scene.cycles.use_denoising = True
scene.render.use_persistent_data = True
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.resolution_x = 2160
scene.render.resolution_y = 1080
scene.render.resolution_percentage = 100
scene.world = bpy.data.worlds.new("Studio")
scene.world.color = (0.14, 0.155, 0.18)
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"


def material(name, c, m=0.65, r=0.27, grain=False):
    obj = bpy.data.materials.new(name)
    obj.use_nodes = True
    tree = obj.node_tree
    p = tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = (*c, 1)
    p.inputs["Metallic"].default_value = m
    p.inputs["Roughness"].default_value = r
    if grain:
        noise = tree.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 230
        noise.inputs["Detail"].default_value = 2
        bump = tree.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.15
        bump.inputs["Distance"].default_value = 0.005
        tree.links.new(noise.outputs["Fac"], bump.inputs["Height"])
        tree.links.new(bump.outputs["Normal"], p.inputs["Normal"])
    return obj


alloy = material("Nickel", (0.6, 0.64, 0.69), 0.88, 0.24, True)
steel = material("Steel", (0.31, 0.36, 0.4), 0.94, 0.17)
onyx = material("Ceramic", (0.013, 0.016, 0.022), 0.45, 0.26, True)
graph = material("Graphite", (0.058, 0.067, 0.076), 0.86, 0.31, True)
white = material("Porcelain", (0.92, 0.905, 0.826), 0.21, 0.24, True)
fire = material("Orange", (0.97, 0.066, 0.008), 0.33, 0.245, True)
cyan = material("Glacial", (0.048, 0.46, 0.42), 0.52, 0.23, True)
black = material("Seal", (0.003, 0.004, 0.006), 0.07, 0.42)


def joint(x, y, z):
    a = bpy.data.objects.new("shaft", None)
    scene.collection.objects.link(a)
    a.location = x, y, z
    return a


def solid(m, b, parent):
    a = bpy.context.object
    a.data.materials.append(m)
    if b:
        mod = a.modifiers.new("milled edge", "BEVEL")
        mod.width = b
        mod.segments = 4
        mod.harden_normals = True
        a.modifiers.new("normal", "WEIGHTED_NORMAL")
    if parent is not None:
        a.parent = parent
    return a


def box(pos, size, m, b=0.016, parent=None):
    bpy.ops.mesh.primitive_cube_add(location=pos)
    a = bpy.context.object
    for v in a.data.vertices:
        v.co.x *= size[0] / 2
        v.co.y *= size[1] / 2
        v.co.z *= size[2] / 2
    return solid(m, b, parent)


def wheel(pos, r, h, m, b=0.008, parent=None, front=False, sides=128):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=sides,
        radius=r,
        depth=h,
        location=pos,
        rotation=(pi / 2 if front else 0, 0, 0),
    )
    return solid(m, b, parent)


def stack(parent, z, levels):
    for radius, h, m, b in levels:
        wheel((0, 0, z + h / 2), radius, h, m, b, parent)
        z += h
    return z


def bearing(parent, x, y, z, r):
    for frac, off, depth, m in [
        (1, 0, 0.14, graph),
        (0.87, 0.082, 0.05, alloy),
        (0.77, 0.115, 0.04, black),
        (0.69, 0.14, 0.046, steel),
        (0.61, 0.155, 0.05, onyx),
        (0.15, 0.195, 0.052, alloy),
    ]:
        wheel((x, y - off, z), frac * r, depth, m, 0.008, parent, True)
    wheel((x, y - 0.225, z), 0.09 * r, 0.015, black, 0, parent, True, 6)


# 台座、承力三角座、分度盘
stack(
    None,
    0,
    [
        (1.04, 0.087, black, 0.017),
        (1.13, 0.155, graph, 0.04),
        (1.128, 0.018, alloy, 0.005),
        (1.08, 0.067, onyx, 0.022),
        (0.85, 0.057, steel, 0.018),
    ],
)
for s in [-1, 1]:
    a = box((s * 0.32, 0, 0.885), (0.24, 0.68, 1.34), graph, 0.075)
    a.rotation_euler[1] = -s * 0.38
    a = box((s * 0.32, -0.346, 0.885), (0.068, 0.025, 1.31), steel, 0.009)
    a.rotation_euler[1] = -s * 0.38
wheel((0, 0.26, 1.5), 0.57, 0.44, graph, 0.042, front=True)
wheel((0, 0.34, 1.5), 0.66, 0.09, steel, 0.013, front=True)
wheel((0, 0.28, 1.5), 0.615, 0.056, black, 0.01, front=True)
for j in range(-18, 19):
    a = j * 0.056
    tick = box(
        (0.544 * sin(a), 0.231, 1.5 + 0.544 * cos(a)),
        (0.013, 0.015, 0.096 if j % 3 == 0 else 0.046),
        white if j else fire,
        0,
    )
    tick.rotation_euler.y = a
beam = joint(0, 0, 1.5)
L = 3.46
box((0, 0, 0), (L * 2 + 0.12, 0.43, 0.24), alloy, 0.065, beam)
box((0, -0.218, 0.001), (L * 2 - 0.14, 0.02, 0.107), graph, 0.009, beam)
box((0, -0.234, 0.002), (L * 2 - 0.26, 0.012, 0.013), steel, 0.003, beam)
for s in (-1, 1):
    box(
        (s * 2.93, -0.238, 0),
        (0.39, 0.011, 0.046),
        fire if s < 0 else cyan,
        0.004,
        beam,
    )
    for i in range(1, 41):
        box(
            (s * (0.46 + i * 0.052), -0.239, 0.02),
            (0.009, 0.011, 0.065 if i % 5 == 0 else 0.03),
            alloy,
            0,
            beam,
        )
    bearing(beam, s * L, -0.245, 0, 0.225)
box((0, 0.10, 0.33), (0.033, 0.064, 0.59), fire, 0.01, beam)
bearing(None, 0, -0.321, 1.5, 0.401)
pans = []
loads = []
for s in (-1, 1):
    a = joint(s * L, 0, 1.5)
    pans.append(a)
    top = stack(
        a,
        0.03,
        [
            (0.154, 0.19, graph, 0.03),
            (0.127, 0.12, steel, 0.012),
            (0.31, 0.055, alloy, 0.014),
            (0.76, 0.073, graph, 0.027),
            (1.08, 0.081, onyx, 0.024),
            (1.155, 0.047, alloy, 0.015),
            (1.145, 0.033, steel, 0.01),
            (1.07, 0.037, black, 0.009),
        ],
    )
    load = joint(0, 0, top)
    load.parent = a
    loads.append(load)
    z = 0
    for j in range(4 if s < 0 else 2):
        tint = fire if s < 0 else white
        h = 0.154 if s < 0 else 0.387
        z = stack(
            load,
            z,
            [
                (0.742, 0.016, black, 0.004),
                (0.814, h, tint, 0.032),
                (0.763, 0.012, steel if s < 0 else cyan, 0.004),
                (0.776, 0.022, tint, 0.009),
            ],
        )
    wheel((0, 0, z + 0.003), 0.671, 0.006, onyx, 0.002, load)
    wheel((0, 0, z + 0.008), 0.655, 0.009, tint, 0.003, load)
    for radius in [0.16, 0.194, 0.231]:
        bpy.ops.mesh.primitive_torus_add(
            major_radius=radius,
            minor_radius=0.005,
            major_segments=112,
            minor_segments=8,
            location=(0, 0, z + 0.014),
        )
        solid(steel, 0, load)


def area(pos, w, h, energy, color, target=(0, 0, 1.2)):
    bpy.ops.object.light_add(type="AREA", location=pos)
    light = bpy.context.object
    light.data.shape = "RECTANGLE"
    light.data.energy = energy
    light.data.color = color
    light.data.size = w
    light.data.size_y = h
    light.rotation_euler = (
        (Vector(target) - light.location).to_track_quat("-Z", "Y").to_euler()
    )


area((-4, -5, 7), 4.5, 5.0, 690, (1, 0.92, 0.81))
area((4.5, -3.5, 4.8), 2, 6, 460, (0.85, 0.94, 1))
area((0, 3, 5.5), 8, 0.75, 1080, (0.8, 0.89, 1))
area((-7, 0.6, 3), 1, 4, 340, (1, 0.33, 0.11))
area((7, 0.6, 3), 1.1, 4, 300, (0.34, 0.98, 0.96))
area((1, -8, 1.3), 2, 1, 140, (1, 0.97, 0.89))
bpy.ops.object.camera_add()
cam = scene.camera = bpy.context.object
cam.data.type = "ORTHO"
cam.data.ortho_scale = 11.2


def render(index, angle, az=0, el=0.2, dz=0):
    beam.rotation_euler.y = angle
    for s, a in zip((-1, 1), pans):
        a.location.x = s * L * cos(angle)
        a.location.z = 1.5 - s * L * sin(angle)
    loads[1].location.z = top + dz
    target = Vector((0, 0, 2.15))
    cam.location = target + Vector((18 * sin(az), -18 * cos(az), 18 * el))
    cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = str(folder / (str(index) + ".png"))
    bpy.ops.render.render(write_still=True)


# 各零件共用正交投影。枢轴、连杆与托盘独立出图，在同一坐标系中逐帧解算。
meshes = [a for a in scene.objects if a.type == "MESH"]


def group(a):
    if a.parent == beam:
        return "arm"
    for i, pan in enumerate(pans):
        if a.parent in (pan, loads[i]):
            return ("left", "right")[i]
    if a.location.y < -0.31 and a.location.z > 1.48:
        return "hub"
    return "base"


for part in ["base", "arm", "left", "right", "hub"]:
    for a in meshes:
        a.hide_render = group(a) != part
    render("scale-" + part, 0, el=0.25)
