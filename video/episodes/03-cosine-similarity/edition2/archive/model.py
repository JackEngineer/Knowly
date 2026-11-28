"""重建开场检索抽屉。Blender 后台 --python model.py -- <输出目录> [帧号 …]。
无帧号时渲染 72 帧。--blend 另外保存可编辑的 Blender 工程。
开场使用第 1、72 帧导出 closed.jpg 和 open.jpg（JPEG 质量 95、4:4:4）。
在帧输出目录内执行以下命令，可复现 24 fps 的动作片段。

ffmpeg -framerate 24 -i drawer-%03d.png -frames:v 72 -an \
  -vf scale=out_color_matrix=bt709:out_range=tv -c:v libx264 -pix_fmt yuv420p \
  -preset slow -crf 17 -g 24 -color_primaries bt709 -colorspace bt709 \
  -color_trc bt709 -movflags +faststart opening.mp4
"""
from pathlib import Path
from math import radians, pi
import sys
import bpy
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
out = Path(args[0]).resolve()
out.mkdir(exist_ok=True, parents=True)
frames = [int(v) for v in args[1:] if v.isdigit()] or range(1, 73)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 12
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 4
scene.cycles.diffuse_bounces = 2
scene.cycles.glossy_bounces = 2
scene.render.resolution_x = 952
scene.render.resolution_y = 748
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.threads_mode = 'FIXED'
scene.render.threads = 8
scene.render.fps = 24
scene.frame_start, scene.frame_end = 1, 72
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.world = bpy.data.worlds.new('Studio ambient')
scene.world.use_nodes = True
scene.world.node_tree.nodes['Background'].inputs[0].default_value = (.69, .73, .72, 1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value = .24


def material(name, color, rough=.5, metal=0):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    bs = m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = (*color, 1)
    bs.inputs['Roughness'].default_value = rough
    bs.inputs['Metallic'].default_value = metal
    return m


def grained(name, dark, light, scale, rough, relief):
    m = material(name, dark, rough)
    n, link = m.node_tree.nodes, m.node_tree.links
    tex = n.new('ShaderNodeTexCoord')
    mapping = n.new('ShaderNodeVectorMath')
    mapping.operation = 'MULTIPLY'
    link.new(tex.outputs['Generated'], mapping.inputs[0])
    mapping.inputs[1].default_value = scale
    noise = n.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 2.2
    noise.inputs['Detail'].default_value = 3.5
    noise.inputs['Roughness'].default_value = .66
    noise.inputs['Distortion'].default_value = .4
    link.new(mapping.outputs[0], noise.inputs[0])
    ramp = n.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = .25
    ramp.color_ramp.elements[0].color = (*dark, 1)
    ramp.color_ramp.elements[1].position = .8
    ramp.color_ramp.elements[1].color = (*light, 1)
    link.new(noise.outputs['Fac'], ramp.inputs[0])
    bs = n.get('Principled BSDF')
    link.new(ramp.outputs['Color'], bs.inputs['Base Color'])
    bump = n.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value, bump.inputs['Distance'].default_value = .13, relief
    link.new(noise.outputs['Fac'], bump.inputs['Height'])
    link.new(bump.outputs[0], bs.inputs['Normal'])
    return m


oak = grained('Quarter-sawn walnut', (.099,.037,.017), (.31,.152,.065), (1.9,23,45), .37,.019)
stile = grained('Walnut side grain', (.08,.036,.018), (.28,.142,.069), (25,19,1.9), .39,.019)
green = grained('Lacquer / viridian', (.016,.071,.055), (.027,.103,.081), (20,2,18), .29,.004)
tray = grained('Oiled mahogany', (.102,.042,.021), (.23,.118,.049), (18,2,24), .42,.014)
shadow = material('Shadow / rebate',(.019,.028,.022),.64)
brass = material('Brushed honey brass',(.56,.317,.116),.29,.78)
old_brass = material('Patinated brass',(.246,.13,.043),.38,.67)
cream = grained('Ivory index paper',(.73,.606,.421),(.92,.823,.623),(50,6,33),.85,.002)
sand = material('Cream label stock',(.93,.831,.631),.75)
ink = material('Ink',(.027,.07,.056),.72)
rule = material('Faded ruling',(.324,.405,.322),.75)
rust = material('Vermilion ink',(.46,.092,.041),.7)
felt = material('Rail felt',(.034,.063,.044),.94)
ground = material('Photographic sweep',(.768,.691,.558),.87)

def cube(name, pos, size, mat, bevel=0, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    o=bpy.context.object
    o.name=name
    o.dimensions=size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(mat)
    if bevel:
        b=o.modifiers.new('Hand-rounded edge','BEVEL'); b.width=bevel; b.segments=3
        b.harden_normals=True
        o.modifiers.new('Face normals','WEIGHTED_NORMAL')
    if parent: o.parent=parent
    return o


def line(name, coords, radius, mat, parent=None):
    data=bpy.data.curves.new(name,'CURVE')
    data.dimensions='3D'; data.resolution_u=8
    data.bevel_depth=radius; data.bevel_resolution=3
    spline=data.splines.new('POLY')
    spline.points.add(len(coords)-1)
    for p,co in zip(spline.points,coords): p.co=(*co,1)
    o=bpy.data.objects.new(name,data); scene.collection.objects.link(o); data.materials.append(mat)
    o.parent=parent
    return o


def group(name, parent=None):
    o=bpy.data.objects.new(name,None); scene.collection.objects.link(o); o.parent=parent
    return o


def disk(name,x,y,z,r,depth,mat,parent=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=r, depth=depth,
        location=(x,y,z),rotation=(pi/2,0,0))
    o=bpy.context.object; o.name=name; o.data.materials.append(mat); o.parent=parent
    for poly in o.data.polygons: poly.use_smooth=(len(poly.vertices)==4)
    return o


def screw(x,y,z,parent=None):
    disk('Slothead brass screw',x,y,z,.037,.015,brass,parent)
    line('Screw slot',[(x-.021,y-.009,z-.011),(x+.021,y-.009,z+.011)],.0038,shadow,parent)


def text(name, value, x,y,z,size,mat,parent=None):
    c=bpy.data.curves.new(name,'FONT'); c.body=value; c.size=size
    c.align_x='CENTER'; c.align_y='CENTER'
    c.extrude=.0004
    o=bpy.data.objects.new(name,c);scene.collection.objects.link(o)
    o.location=(x,y,z);o.rotation_euler.x=pi/2; c.materials.append(mat);o.parent=parent
    return o


def face_hardware(x,y,z,title,p):
    # 浅金属牌框、铆钉与立体弯杆拉手，各自独立投影。
    cube('Label frame',(x,y-.03,z+.22),(1.03,.062,.268),old_brass,.034,p)
    cube('Inset brass lip',(x,y-.067,z+.22),(.87,.025,.211),brass,.017,p)
    cube('Printed label',(x,y-.083,z+.22),(.79,.009,.159),sand,.007,p)
    text('Label lettering',title,x,y-.093,z+.218,.095,ink,p)
    for dx in (-.465,.465): screw(x+dx,y-.07,z+.22,p)
    for dx in (-.455,.455):
        disk('Escutcheon',x+dx,y-.035,z-.19,.112,.078,old_brass,p)
        disk('Handle boss',x+dx,y-.105,z-.19,.086,.09,brass,p)
    coords=[(x-.455,y-.1,z-.19),(x-.455,y-.23,z-.19),(x-.43,y-.30,z-.21),
            (x-.35,y-.34,z-.24),(x+.35,y-.34,z-.24),(x+.43,y-.30,z-.21),
            (x+.455,y-.23,z-.19),(x+.455,y-.1,z-.19)]
    line('Rounded handle',coords,.067,brass,p)


# 底座、榫接边框、暗色导轨和细黄铜嵌线。
cube('Paper sweep',(0,0,-.14),(200,200,.26),ground)
cube('Walnut foot',(0,0,.15),(4.43,3.13,.27),oak,.075)
cube('Plinth lip',(0,0,.32),(4.55,3.22,.13),oak,.043)
cube('Lower inlay',(0,0,.391),(4.39,3.1,.035),old_brass,.009)
for x in (-2.08,2.08):
    cube('Side stile',(x,.0,1.77),(.205,3.04,2.78),stile,.055)
    # 侧板凹槽与自然木面，保留光照下的边缘轮廓。
    cube('Side panel ground',(x*1.044,0,1.77),(.052,2.52,2.35),shadow,.027)
    cube('Raised side panel',(x*1.057,0,1.77),(.035,2.44,2.27),stile,.032)
cube('Cabinet back',(0,1.43,1.75),(4.03,.15,2.7),shadow,.015)
cube('Lower divider',(0,-.01,1.59),(4.03,3.01,.15),oak,.025)
cube('Cabinet top',(0,0,3.2),(4.52,3.20,.22),oak,.056)
cube('Crown band',(0,0,3.061),(4.42,3.12,.065),old_brass,.018)
for x,m in [(-1,'A – L'),(1,'M – Z')]:
    cube('Lower drawer',(x,-1.455,.98),(1.925,.19,1.10),green,.051)
    face_hardware(x,-1.55,.985,m,None)
cube('Center fillet',(0,-1.45,.994),(.075,.2,1.17),stile,.014)
for x in (-1.85,1.85):
    cube('Felted runner',(x,0,1.704),(.16,2.9,.08),felt,.014)

drawer=group('Upper sliding drawer')
cube('Tray bottom',(0,-.04,1.754),(3.84,2.88,.125),tray,.026,drawer)
cube('Tray back',(0,1.315,2.215),(3.83,.132,.96),tray,.026,drawer)
for x in (-1.85,1.85):
    cube('Dovetailed side',(x,-.035,2.18),(.145,2.84,.87),tray,.028,drawer)
    cube('Waxed side rim',(x,-.034,2.618),(.153,2.82,.039),oak,.013,drawer)
    cube('Brass running strip',(x*1.044,-.015,1.91),(.028,2.67,.074),old_brass,.01,drawer)
cube('Lacquered drawer face',(0,-1.468,2.362),(3.925,.20,1.33),green,.052,drawer)
cube('Front edge trim',(0,-1.47,3.04),(3.90,.225,.052),brass,.013,drawer)
face_hardware(0,-1.568,2.33,'ARCHIVE',drawer)

# 固定垫卡与三张索引卡，卡片底缘始终留在纸斗内。
for idx in range(9):
    cube('Blank card',(.02*(idx%2),-.07+idx*.11,2.32+.045*(idx%3)),
         (3.34,.032,1.04),cream,.020,drawer)
cards=[]
for idx,(pos,tabx) in enumerate([(-1.18,-1.08),(-.84,0),(-.50,1.08)]):
    card=group('Index '+'ABC'[idx],drawer)
    cube('Cotton card',(0,pos,2.38),(3.42,.075,1.32),cream,.045,card)
    cube('Index tab',(tabx,pos,3.055),(.76,.078,.28),cream,.065,card)
    text('Tab letter','ABC'[idx],tabx,pos-.042,3.081,.225,ink,card)
    line('Printed red rule',[(-1.52,pos-.041,2.81),(1.52,pos-.041,2.81)],.008,rust,card)
    for j in range(4):
        z=2.63-j*.173
        line('Printed rule',[(-1.49,pos-.041,z),(1.48-.10*(j%2),pos-.041,z)],.0045,rule,card)
    cards.append(card)


def look(obj, target):
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()


def light(name, pos, power, color, width, target):
    data=bpy.data.lights.new(name,'AREA');data.energy=power;data.color=color;data.shape='DISK';data.size=width
    o=bpy.data.objects.new(name,data);scene.collection.objects.link(o);o.location=pos;look(o,target)

light('Window / main softbox',(-5.6,-6.2,9.2),1250,(1,.86,.67),5,(0,-1,1.2))
light('Soft fill',(7.5,-2.8,4.8),590,(.74,.86,1),5.8,(0,0,1.8))
light('Rim strip',(1.6,5.3,8.8),1570,(1,.81,.59),3.2,(0,.2,2.3))
cam_dat=bpy.data.cameras.new('Product camera'); cam=bpy.data.objects.new('Product camera',cam_dat)
scene.collection.objects.link(cam);scene.camera=cam;cam_dat.type='ORTHO'
cam_dat.lens=48


def key_position(o, frame, xyz):
    o.location=xyz;o.keyframe_insert(data_path='location',frame=frame)


for f,y in [(1,0),(5,0),(36,-2.31),(41,-2.27),(72,-2.27)]:
    key_position(drawer,f,(0,y,0))
for i,c in enumerate(cards):
    start=23+i*6; peak=[.53,.70,.85][i]
    for f,z in [(1,0),(start,0),(start+20,peak+.035),(start+25,peak),(72,peak)]:
        key_position(c,f,(0,0,z))
for f,pos,target,scale in [
    (1,(6.15,-10.2,6.72),(0,-.14,1.64),7.70),
    (42,(6.17,-10.53,6.79),(0,-.84,1.67),8.12),
    (72,(5.93,-10.70,6.78),(0,-.96,1.76),8.02)]:
    cam.location=pos;look(cam,target);cam_dat.ortho_scale=scale
    cam.keyframe_insert(data_path='location',frame=f)
    cam.keyframe_insert(data_path='rotation_euler',frame=f)
    cam_dat.keyframe_insert(data_path='ortho_scale',frame=f)
if '--blend' in args:
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'index-drawer.blend'),compress=True)
for f in frames:
    scene.frame_set(f)
    scene.render.filepath=str(out/f'drawer-{f:03}.png')
    bpy.ops.render.render(write_still=True)
