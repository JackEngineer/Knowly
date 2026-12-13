"""精装《知笺使用说明》的空白布面封壳，供镜头按投影坐标贴字。

blender -b -t 4 --factory-startup --python-exit-code 1 -P book.py
命令尾部加 -- --preview 试渲染。
PNG 的原点是左上角，cover 顺序为左上起顺时针。
"""

import json
from math import cos, exp, pi, sin
from pathlib import Path
from random import Random
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
PREVIEW = "--preview" in sys.argv
W, H = (675, 800) if PREVIEW else (1350, 1600)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.render.resolution_x = W
scene.render.resolution_y = H
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.color_depth = "8"
scene.render.image_settings.compression = 80
scene.cycles.samples = 10 if PREVIEW else 16
scene.cycles.device = "CPU"
scene.cycles.denoiser = "OPENIMAGEDENOISE"
scene.cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"
scene.cycles.max_bounces = 5
scene.cycles.diffuse_bounces = 3
scene.cycles.adaptive_threshold = 0.012
scene.cycles.use_denoising = True
scene.cycles.seed = 24
scene.view_settings.view_transform = "Khronos PBR Neutral"
scene.world = bpy.data.worlds.new("柔光室")
scene.world.color = (0.33, 0.33, 0.33)
rng = Random(24)


def material(name, tint, rough=0.7, weave=False, sheen=0.0):
    m = bpy.data.materials.new(name)
    nodes, links = m.node_tree.nodes, m.node_tree.links
    shader = nodes["Principled BSDF"]
    shader.inputs["Roughness"].default_value = rough
    shader.inputs["Sheen Weight"].default_value = sheen
    shader.inputs["Base Color"].default_value = (*tint, 1)
    if not weave:
        return m

    coord = nodes.new("ShaderNodeTexCoord").outputs["Object"]
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 167
    noise.inputs["Detail"].default_value = 2
    links.new(coord, noise.inputs["Vector"])
    fabric = nodes.new("ShaderNodeMath")
    fabric.operation = "MULTIPLY"
    for i, direction in enumerate(("X", "Y")):
        thread = nodes.new("ShaderNodeTexWave")
        thread.bands_direction = direction
        thread.inputs["Scale"].default_value = 38 + 3 * i
        thread.inputs["Distortion"].default_value = 1.1
        thread.inputs["Detail Scale"].default_value = 1.7
        links.new(coord, thread.inputs["Vector"])
        links.new(thread.outputs["Fac"], fabric.inputs[i])
    threads = nodes.new("ShaderNodeMath")
    threads.operation = "ADD"
    links.new(fabric.outputs[0], threads.inputs[0])
    links.new(noise.outputs["Fac"], threads.inputs[1])
    dye = nodes.new("ShaderNodeMixRGB")
    dye.inputs[1].default_value = (*(v * 0.85 for v in tint), 1)
    dye.inputs[2].default_value = (*tint, 1)
    links.new(threads.outputs[0], dye.inputs[0])
    links.new(dye.outputs[0], shader.inputs["Base Color"])
    relief = nodes.new("ShaderNodeBump")
    relief.inputs["Strength"].default_value = 0.34
    relief.inputs["Distance"].default_value = 0.0027
    links.new(threads.outputs[0], relief.inputs["Height"])
    links.new(relief.outputs["Normal"], shader.inputs["Normal"])
    return m


ivory = material("本白亚麻", (0.995, 0.963, 0.882), weave=True, sheen=0.1)
spine = material("朱橙装帧布", (0.862, 0.071, 0.015), 0.54, True, 0.1)
tape = material("织带", (0.966, 0.09, 0.008), 0.42, True, 0.22)
border = material("织带锁边", (0.996, 0.245, 0.035), 0.49)
gold = material("烫金细线", (0.951, 0.497, 0.116), 0.32)
gold.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.72
papers = [
    material(f"纸 {j}", (v, v * 0.974, v * 0.907), 0.88)
    for j, v in enumerate((0.754, 0.84, 0.93, 0.965, 1.0))
]
lining = material("环衬", (0.83, 0.774, 0.658))


def soften(obj, radius, steps=4):
    bevel = obj.modifiers.new("倒圆", "BEVEL")
    bevel.width = radius
    bevel.segments = steps
    bevel.harden_normals = True
    obj.modifiers.new("平整封面", "WEIGHTED_NORMAL")


def block(name, loc, size, mat, radius):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    soften(obj, radius)
    return obj


def mesh(name, verts, faces, mat):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    data.materials.append(mat)
    return obj


# 一单位相当于十厘米。封板边缘挑出书芯约三毫米。
for sign in (-1, 1):
    block("封板", (0.032, 0, 0.163 * sign), (1.736, 2.4, 0.044), ivory, 0.014)
    block("环衬", (0.004, 0, 0.1385 * sign), (1.756, 2.372, 0.006), lining, 0.0025)
for j in range(30):
    z = -0.135 + (j + 0.5) * 0.009
    edge = 0.864 - 0.013 * (1 - (z / 0.135) ** 2) + rng.uniform(-0.002, 0.002)
    bottom = -1.167 + rng.uniform(-0.003, 0.003)
    block(
        "书帖",
        ((edge - 0.836) / 2, (bottom + 1.167) / 2, z),
        (edge + 0.836, 1.167 - bottom, 0.009),
        rng.choice(papers),
        0.00088,
    )

# 橙色封布包住左侧书背。压槽和书背外弧均由横截面形成。
rim = -0.667
profile = [
    (
        rim - 0.205 * j / 70,
        0.197 - 0.010 * exp(-(((rim - 0.205 * j / 70 + 0.746) / 0.017) ** 2)),
    )
    for j in range(71)
]
profile.extend(
    [
        (-0.872 - 0.038 * sin(j * pi / 24), 0.159 + 0.038 * cos(j * pi / 24))
        for j in range(1, 13)
    ]
)
profile.extend(
    [(-0.91 - 0.018 * sin(j * pi / 34), 0.159 * (1 - j / 17)) for j in range(1, 18)]
)
profile.extend([(x, -z) for x, z in profile[-2::-1]])
profile.extend([(rim, -0.166), (-0.84, -0.166), (-0.84, 0.166), (rim, 0.166)])
count = len(profile)
verts = [(x, y, z) for y in (-1.201, 1.201) for x, z in profile]
faces = [(i, i + count, (i + 1) % count + count, (i + 1) % count) for i in range(count)]
faces += [tuple(range(count)), tuple(reversed(range(count, count * 2)))]
binding = mesh("圆背与书沟", verts, faces, spine)
soften(binding, 0.004)
block("烫金", (-0.693, 0, 0.1972), (0.003, 2.398, 0.00065), gold, 0.00026)

# 书签从书帖之间伸出，逐渐下垂和扭转，末端剪出燕尾。
verts, faces = [], []
across = [-1, -0.94, -0.885, -0.65, -0.38, -0.18, 0, 0.18, 0.38, 0.65, 0.885, 0.94, 1]
for j in range(39):
    for k, u in enumerate(across):
        p = j / 38
        x = 0.366 + 0.056 * u - 0.079 * p * p + 0.02 * sin(pi * p)
        y = -1.151 - 0.312 * p + 0.047 * (1 - abs(u)) * p**3
        z = (
            0.021
            - 0.123 * p * p
            + 0.017 * sin(2 * pi * p)
            + 0.024 * p * u
            + 0.006 * cos(pi * u)
        )
        verts.append((x, y, z))
        if j and k:
            a = len(verts) - 1
            faces.append((a - 1, a, a - len(across), a - len(across) - 1))
ribbon = mesh("飘带", verts, faces, tape)
ribbon.data.materials.append(border)
for i, face in enumerate(ribbon.data.polygons):
    face.use_smooth = True
    face.material_index = int(i % (len(across) - 1) in (1, len(across) - 3))
ribbon.modifiers.new("带厚", "SOLIDIFY").thickness = 0.003


def softbox(name, pos, size, power, tint):
    light = bpy.data.lights.new(name, "AREA")
    light.energy = power
    light.shape = "DISK"
    light.size = size
    light.color = tint
    source = bpy.data.objects.new(name, light)
    scene.collection.objects.link(source)
    source.location = pos
    source.rotation_euler = (-Vector(pos)).to_track_quat("-Z", "Y").to_euler()


softbox("左上主光", (-3.4, 1.4, 4.9), 4.3, 373, (1, 0.977, 0.934))
softbox("右页补光", (4.3, -0.8, 2.1), 3.5, 132, (0.916, 0.953, 1))
softbox("下沿柔光", (-2, -3.7, 1.1), 2.4, 57, (1, 0.954, 0.889))

# 将书沿的投影锁在水平线下六度，按整本书和织带的包围盒留出透明边。
bpy.ops.object.camera_add()
camera = scene.camera = bpy.context.object
camera.data.type = "ORTHO"
eye = Vector((0.31, -0.24, 0.92)).normalized()
u = Vector((1, 0, 0))
u = (u - u.dot(eye) * eye).normalized()
v = eye.cross(u)
a = pi / 30
right, up = cos(a) * u + sin(a) * v, -sin(a) * u + cos(a) * v
camera.rotation_euler = Matrix((right, up, eye)).transposed().to_euler()
bpy.context.view_layer.update()
points = [
    obj.matrix_world @ pt.co
    for obj in scene.objects
    if obj.type == "MESH"
    for pt in obj.data.vertices
]
xs, ys = [[p.dot(axis) for p in points] for axis in (right, up)]
camera.location = (
    8 * eye + right * (max(xs) + min(xs)) / 2 + up * (max(ys) + min(ys)) / 2
)
camera.data.ortho_scale = max((max(xs) - min(xs)) * H / W, max(ys) - min(ys)) / 0.945
bpy.context.view_layer.update()


def project(pt):
    x, y, _ = world_to_camera_view(scene, camera, Vector(pt))
    return [round(x * W, 4), round((1 - y) * H, 4)]


cover = [
    project((x, y, 0.185))
    for x, y in ((-0.65, 1.182), (0.882, 1.182), (0.882, -1.182), (-0.65, -1.182))
]
path = HERE / ("preview" if PREVIEW else "book")
scene.render.filepath = str(path.with_suffix(".png"))
bpy.ops.render.render(write_still=True)
path.with_suffix(".json").write_text(
    json.dumps({"width": W, "height": H, "cover": cover}, indent=2) + "\n"
)
