"""第 24 课的独立立体活字。Blender 5.2，Cycles，正交投影。

blender -b -t 4 --factory-startup -P video/episodes/24-bm25/optics/typeforge.py -- --preview
去掉末尾的 -- --preview 重导四个独立图层。建议画布按 22 像素间距拼排。
轮廓手绘，尺寸以字高千分之一为单位。
"""

import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector
from mathutils.geometry import tessellate_polygon


HERE = Path(__file__).resolve().parent
PREVIEW = "--preview" in sys.argv
DEST = HERE.parents[3] / ".knowly/prism/type" if PREVIEW else HERE
DEST.mkdir(parents=True, exist_ok=True)
# 二元组为直线终点，六元组含三次贝塞尔曲线的两个控制点与终点。
# fmt: off
GLYPHS = {
    "B": [
        [(0, 0), (420, 0), (639, 0, 757, 96, 757, 283),
         (757, 401, 699, 485, 593, 518), (679, 553, 725, 630, 725, 737),
         (725, 914, 609, 1000, 404, 1000), (0, 1000)],
        [(230, 187), (230, 427), (391, 427), (473, 427, 519, 389, 519, 308),
         (519, 227, 475, 187, 391, 187)],
        [(230, 601), (230, 813), (374, 813), (453, 813, 491, 780, 491, 707),
         (491, 636, 451, 601, 374, 601)],
    ],
    "M": [
        [(0, 0), (209, 0), (209, 649), (373, 0), (557, 0), (721, 649),
         (721, 0), (930, 0), (930, 1000), (620, 1000), (465, 400),
         (310, 1000), (0, 1000)],
    ],
    "2": [
        [(0, 0), (714, 0), (714, 199), (304, 199),
         (343, 245, 393, 281, 461, 330), (613, 440, 711, 532, 711, 704),
         (711, 900, 565, 1000, 364, 1000), (132, 1000, 9, 873, 9, 655),
         (231, 655), (231, 756, 277, 809, 359, 809),
         (431, 809, 478, 767, 478, 693), (478, 611, 430, 562, 318, 475),
         (113, 316, 0, 216, 0, 38)],
    ],
    "5": [
        [(0, 294), (11, 98, 154, 0, 353, 0), (571, 0, 716, 125, 716, 347),
         (716, 537, 596, 659, 421, 659), (338, 659, 283, 638, 243, 603),
         (260, 802), (663, 802), (663, 1000), (77, 1000), (24, 454),
         (223, 431), (252, 469, 292, 487, 350, 487),
         (435, 487, 484, 433, 484, 339), (484, 244, 434, 187, 350, 187),
         (276, 187, 229, 226, 217, 294)],
    ],
}
# fmt: on


def contour(commands):
    points = [Vector(commands[0])]
    for cmd in commands[1:]:
        if len(cmd) == 2:
            points.append(Vector(cmd))
        else:
            a, b, c, d = points[-1], Vector(cmd[:2]), Vector(cmd[2:4]), Vector(cmd[4:])
            for n in range(1, 33):
                t = n / 32
                u = 1 - t
                points.append(
                    a * u**3 + b * (3 * u * u * t) + c * (3 * u * t * t) + d * t**3
                )
    return points


# 从正面到背面。首道亮边、两道内凹分件缝、拉丝机身及尾部倒角。
# 每级依次为深度、相对外轮廓的内缩、由上一级连接至此的材质。
# fmt: off
PROFILE = [
    (0, 12, 0), (1, 8, 1), (6, 2, 1), (10, 0, 1), (54, 0, 2),
    (58, 3, 1), (61, 9, 3), (70, 9, 3), (74, 1, 1), (79, 0, 2),
    (257, 0, 2), (260, 2, 1), (263, 7, 3), (270, 7, 3), (274, 1, 1),
    (277, 0, 2), (300, 0, 2), (307, 3, 1), (312, 10, 1),
]
# fmt: on


def geometry(letter):
    loops = [contour(commands) for commands in GLYPHS[letter]]
    # 轮廓沿实体内法线收缩。内孔的绕序与外框相反。
    center = Vector((max(p.x for p in loops[0]) / 2, 500))
    edges, outline, offsets = [], [], []
    for loop in loops:
        base = len(outline)
        for i, p in enumerate(loop):
            left = (p - loop[i - 1]).normalized()
            right = (loop[(i + 1) % len(loop)] - p).normalized()
            n = left + right
            offsets.append(Vector((-n.y, n.x)) / (1 + left.dot(right)))
            outline.append(p - center)
            edges.append((base + i, base + (i + 1) % len(loop)))
    verts, faces, materials = [], [], []
    for depth, inset, mat in PROFILE:
        base = len(verts)
        for point, offset in zip(outline, offsets):
            p = point + inset * offset
            verts.append((p.x / 1000, p.y / 1000, (0.156 - depth / 1000)))
        if base:
            prev = base - len(outline)
            for i, j in edges:
                faces.append((prev + j, prev + i, base + i, base + j))
                materials.append(mat)
    for start, direction, mat in [(0, 1, 0), (base, -1, 2)]:
        points = [Vector(v[:2]) for v in verts[start : start + len(outline)]]
        rings, i = [], 0
        for loop in loops:
            rings.append(points[i : i + len(loop)])
            i += len(loop)
        for i, j, k in tessellate_polygon(rings):
            if (points[j] - points[i]).cross(points[k] - points[i]) * direction < 0:
                j, k = k, j
            faces.append((start + i, start + j, start + k))
            materials.append(mat)
    mesh = bpy.data.meshes.new(letter)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    mesh.set_sharp_from_angle(angle=math.radians(12))
    for face, mat in zip(mesh.polygons, materials):
        face.material_index = mat
        face.use_smooth = len(face.vertices) == 4
    return mesh


def linear(hex_value):
    rgb = (int(hex_value[i : i + 2], 16) / 255 for i in (0, 2, 4))
    return tuple(
        c / 12.92 if c < 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb
    ) + (1,)


def material(name, color, metal, rough, enamel=False, brush=False):
    mat = bpy.data.materials.new(name)
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    shader = nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = linear(color)
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Roughness"].default_value = rough
    if enamel:
        shader.inputs["Coat Weight"].default_value = 0.18
        shader.inputs["Specular IOR Level"].default_value = 0.27
        shader.inputs["Coat Roughness"].default_value = 0.15
    if brush:
        coord = nodes.new("ShaderNodeTexCoord")
        scale = nodes.new("ShaderNodeVectorMath")
        scale.operation = "MULTIPLY"
        scale.inputs[1].default_value = (6, 480, 16)
        link(coord.outputs["Object"], scale.inputs[0])
        noise = nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 1
        noise.inputs["Detail"].default_value = 1.2
        link(scale.outputs[0], noise.inputs["Vector"])
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.2
        bump.inputs["Distance"].default_value = 0.00082
        link(noise.outputs["Fac"], bump.inputs["Height"])
        link(bump.outputs["Normal"], shader.inputs["Normal"])
    return mat


def point_at(obj, position):
    obj.location = position
    obj.rotation_euler = Vector(position).to_track_quat("Z", "Y").to_euler()
    bpy.context.collection.objects.link(obj)


def softbox(name, position, size, power, color="ffffff"):
    data = bpy.data.lights.new(name, "AREA")
    data.shape = "RECTANGLE"
    data.size, data.size_y = size
    data.energy = power * 0.30
    data.color = linear(color)[:3]
    box = bpy.data.objects.new(name, data)
    point_at(box, position)
    if name.startswith("打亮"):
        box.rotation_euler = (0, 0, -0.33)


def build_set():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 8 if PREVIEW else 24
    scene.cycles.use_denoising = not PREVIEW
    scene.cycles.denoising_prefilter = "NONE"
    scene.cycles.denoising_quality = "FAST"
    scene.cycles.max_bounces = 4
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "Standard"
    scene.world = bpy.data.worlds.new("暗室")
    scene.world.color = (0.085, 0.095, 0.12)
    data = bpy.data.cameras.new("正交镜头")
    data.type = "ORTHO"
    data.sensor_fit = "VERTICAL"
    camera = bpy.data.objects.new("正交镜头", data)
    camera.rotation_euler = (-0.113, 0.286, 0)
    camera.location = camera.rotation_euler.to_matrix() @ Vector((0, 0, 3))
    bpy.context.collection.objects.link(camera)
    scene.camera = camera
    softbox("顶棚", (-0.85, 1.5, 1.7), (2.4, 1.2), 85, "fff6ee")
    softbox("柔光板", (-0.55, -0.32, 1.45), (2.6, 1.5), 17, "f0f4ff")
    softbox("打亮上部", (-0.29, 0.14, 1.12), (2, 0.34), 6.7, "fffaf6")
    softbox("打亮下部", (-0.40, -0.59, 1.35), (1.9, 0.18), 2.6, "f2f6ff")
    softbox("下轮廓", (0.35, -1.42, 0.8), (2, 0.19), 35, "d3e0fb")
    softbox("侧切光", (1.1, 0.65, -0.12), (0.24, 2), 52, "fffaf4")
    softbox("反射条", (-1.7, 0.28, -0.5), (0.21, 2.3), 55, "bfdcff")
    softbox("顶边", (0.4, 1.5, -0.68), (2.2, 0.29), 95)
    return scene


def render(scene, letter):
    silver = letter in "BM"
    if silver:
        finishes = [
            material("钛银", "e3eaf3", 0.94, 0.29, brush=True),
            material("镜面", "edf2ff", 1, 0.14),
            material("机身", "9ca8b8", 0.92, 0.31, brush=True),
        ]
    else:
        finishes = [
            material("朱砂", "ff562b", 0.09, 0.33, enamel=True),
            material("亮边", "ff8757", 0.36, 0.16, enamel=True),
            material("侧漆", "b63013", 0.52, 0.274, enamel=True),
        ]
    finishes.append(material("缝隙", "273040" if silver else "692211", 0.65, 0.29))
    mesh = geometry(letter)
    for finish in finishes:
        mesh.materials.append(finish)
    obj = bpy.data.objects.new(letter, mesh)
    bpy.context.collection.objects.link(obj)
    # 补偿正交镜头俯角在字面上造成的剪切，四个活字的横竖笔画始终平行。
    cam = scene.camera
    rotation = cam.rotation_euler.to_matrix().transposed()
    for vertex in mesh.vertices:
        vertex.co.y -= vertex.co.x * rotation[1][0] / rotation[1][1]
    mesh.update()
    projected = [rotation @ v.co for v in mesh.vertices]
    low = Vector([min(p[i] for p in projected) for i in range(2)])
    high = Vector([max(p[i] for p in projected) for i in range(2)])
    middle = (high + low) / 2
    obj.location = rotation.transposed() @ Vector((-middle.x, -middle.y, 0))
    pixels = 352 if PREVIEW else 800
    width = math.ceil((high.x - low.x) / (high.y - low.y) * pixels)
    margin = 5 if PREVIEW else 10
    scene.render.resolution_x = width + 2 * margin
    scene.render.resolution_y = pixels + 2 * margin
    cam.data.ortho_scale = (high.y - low.y) * scene.render.resolution_y / pixels
    scene.render.filepath = str(DEST / f"glyph-{letter}.png")
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(obj, do_unlink=True)


if __name__ == "__main__":
    stage = build_set()
    for char in "BM25":
        render(stage, char)
