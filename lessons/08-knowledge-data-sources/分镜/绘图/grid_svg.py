"""原版DepthGrid SVG的受限本地光栅化，不启动浏览器或访问其配置。
仅实现此SVG实际使用的rect/line/三角path和轴向线性渐变；未知图元直接报错。
不改DepthGrid参数或JSX；2倍采样用于抗锯齿，不声称与Chrome逐像素一致。
"""
import re
import subprocess
import tempfile
import xml.etree.ElementTree as ET
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageChops, ImageColor

SCALE=2
SIZE=(1080*SCALE,1920*SCALE)


def tag(node):
    return node.tag.rsplit('}',1)[-1]


def rgba(color):
    return ImageColor.getcolor(color,'RGBA')


def render_original_grid():
    board=Path(__file__).resolve().parents[1]
    root=board.parents[2]
    video=root/'video'
    jsx=root/'lessons/07-rag-basics/分镜/绘图/grid.jsx'
    with tempfile.TemporaryDirectory() as folder:
        js=Path(folder)/'depth-grid.cjs'
        subprocess.run([video/'node_modules/.bin/esbuild','--loader=jsx','--platform=node',
                        '--bundle','--log-level=warning',f'--outfile={js}'],cwd=video,
                       input=jsx.read_bytes(),check=True)
        svg=subprocess.check_output(['node',js],cwd=video)
    (board/'素材/原版DepthGrid.svg').write_bytes(svg)
    root_svg=ET.fromstring(svg)
    gradients={}
    for node in root_svg.iter():
        if tag(node)!='linearGradient':
            continue
        a=node.attrib
        x1,y1,x2,y2=[float(a.get(k,'0')) for k in ('x1','y1','x2','y2')]
        assert (x1==x2) != (y1==y2), '仅支持本源SVG的轴向渐变'
        vertical=x1==x2
        positions=np.arange(SIZE[1] if vertical else SIZE[0],dtype=np.float32)/SCALE
        t=(positions-(y1 if vertical else x1))/((y2-y1) if vertical else (x2-x1))
        stops=[]
        for stop in node:
            raw=stop.attrib['offset']
            offset=float(raw.rstrip('%'))/(100 if raw.endswith('%') else 1)
            color=list(rgba(stop.attrib['stop-color']))
            color[3]=round(255*float(stop.attrib.get('stop-opacity','1')))
            stops.append((offset,color))
        offsets=[s[0] for s in stops]
        channels=[np.interp(t,offsets,[s[1][c] for s in stops]) for c in range(4)]
        pixels=np.rint(np.stack(channels,axis=1)).astype(np.uint8)
        strip=pixels[:,None,:] if vertical else pixels[None,:,:]
        gradients[a['id']]=Image.fromarray(strip).resize(SIZE,Image.Resampling.NEAREST)

    def paint(canvas,mask,color,opacity):
        bounds=mask.getbbox()
        if not bounds or color=='none':
            return
        source=gradients[color[5:-1]].crop(bounds) if color.startswith('url(#') else Image.new('RGBA',(bounds[2]-bounds[0],bounds[3]-bounds[1]),color)
        alpha=ImageChops.multiply(source.getchannel('A'),mask.crop(bounds))
        if opacity!=1:
            alpha=alpha.point(lambda v:round(v*opacity))
        source.putalpha(alpha)
        canvas.alpha_composite(source,bounds[:2])

    def visit(node,canvas):
        kind=tag(node)
        a=node.attrib
        assert 'transform' not in a, '源SVG出现新的变换，请先审核渲染器'
        if kind in ('defs','linearGradient','stop'):
            return
        if kind in ('svg','g'):
            match=re.search(r'(?:^|;)opacity:([.\d]+)',a.get('style',''))
            opacity=float(a.get('opacity',match.group(1) if match else '1'))
            target=canvas if opacity==1 else Image.new('RGBA',SIZE)
            for child in node:
                visit(child,target)
            if opacity!=1:
                target.putalpha(target.getchannel('A').point(lambda v:round(v*opacity)))
                canvas.alpha_composite(target)
            return
        assert kind in ('line','rect','path'), f'未审核图元：{kind}'
        mask=Image.new('L',SIZE)
        d=ImageDraw.Draw(mask)
        opacity=float(a.get('opacity','1'))
        if kind=='line':
            points=tuple(float(a[k])*SCALE for k in ('x1','y1','x2','y2'))
            d.line(points,fill=255,width=max(1,round(float(a.get('stroke-width','1'))*SCALE)))
            paint(canvas,mask,a.get('stroke','none'),opacity*float(a.get('stroke-opacity','1')))
        elif kind=='path':
            assert re.fullmatch(r'[MLZmlz\d., +eE-]+',a['d']), '仅支持本源三角形路径'
            numbers=list(map(float,re.findall(r'[-+]?(?:\d*\.)?\d+(?:[eE][-+]?\d+)?',a['d'])))
            assert len(numbers)==6
            d.polygon([(numbers[i]*SCALE,numbers[i+1]*SCALE) for i in range(0,6,2)],fill=255)
            paint(canvas,mask,a.get('fill','#000000'),opacity)
        else:
            x,y=float(a.get('x','0'))*SCALE,float(a.get('y','0'))*SCALE
            w,h=float(a['width'])*SCALE,float(a['height'])*SCALE
            bounds=(x,y,x+w,y+h)
            if a.get('fill','#000000')!='none':
                d.rectangle(bounds,fill=255)
                paint(canvas,mask,a.get('fill','#000000'),opacity*float(a.get('fill-opacity','1')))
            if a.get('stroke','none')!='none':
                mask=Image.new('L',SIZE)
                ImageDraw.Draw(mask).rectangle(bounds,outline=255,width=max(1,round(float(a.get('stroke-width','1'))*SCALE)))
                paint(canvas,mask,a['stroke'],opacity*float(a.get('stroke-opacity','1')))
    canvas=Image.new('RGBA',SIZE)
    visit(root_svg,canvas)
    return canvas.convert('RGB').resize((1080,1920),Image.Resampling.LANCZOS)
