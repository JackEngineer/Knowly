#!/usr/bin/env python3
"""只生成静态分镜；--first先查首镜，--verify无写入复验逐帧JPEG。"""
import argparse
import hashlib
import io
import json
import re
import sys
from pathlib import Path
from PIL import Image, ImageDraw

sys.dont_write_bytecode = True
from visual import Plate, BOARD, ROOT, PAPER, INK, MUTED, RUST, LINE, font, serif_font, original_grid
from opening_panels import draw as opening


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def load_json(path):
    return json.loads(path.read_text())


def clean(text):
    return re.sub(r'\s+', '', text)


def save_jpeg(image, path=None):
    stream = io.BytesIO()
    image.convert('RGB').save(stream, 'JPEG', quality=94, subsampling=0, optimize=True)
    data = stream.getvalue()
    if path is not None:
        path.write_bytes(data)
    return hashlib.sha256(data).hexdigest()


def validate_data(data):
    scenes = data['scenes']
    narration = (BOARD.parent/'口播稿.txt').read_text()
    assert [s['id'] for s in scenes] == list(range(1, 27))
    assert clean(''.join(s['narration'] for s in scenes)) == clean(narration), '完整旁白覆盖不一致'
    for s in scenes:
        assert s['caption'].replace('\n', '') in s['narration'], (s['id'], '字幕不是本镜旁白逐字原句')
        assert len(s['caption'].splitlines()) <= 2
        assert max(map(len, s['caption'].splitlines())) <= 21
        assert s['pause_after_narration_seconds'] == (4 if s['id']==9 else 0)
    return scenes


def background(verify=False):
    path = BOARD/'素材/网格底图.png'
    if path.exists():
        result = Image.open(path).convert('RGB')
    else:
        assert not verify, '缺少已审核网格'
        result = original_grid().convert('RGB')
        result.save(path)
    assert result.size == (1080,1920)
    return result


def assets():
    experiment = BOARD.parent/'实验'
    record = load_json(experiment/'实验输出.json')
    source = load_json(experiment/'来源记录.json')
    assert record['checks_passed'] is True
    assert source['source_id'] == 'B'
    assert record['records'][1]['raw_text'] is None
    for item in record['records']:
        assert item['sha256'] == sha(experiment/item['file']), 'PDF输入不再匹配实测记录'
        assert item['source_id'] == 'B'
    return {'record': record, 'source': source,
            'pdf_text': Image.open(BOARD/'素材/B-文字层.png').convert('RGB'),
            'pdf_image': Image.open(BOARD/'素材/B-纯图像.png').convert('RGB')}


def draw_scene(grid, scene, content):
    p = Plate(grid, scene, 26)
    n = scene['id']
    if n <= 6:
        opening(p,n,content)
    elif n <= 13:
        from pdf_panels import draw
        draw(p,n,content)
    else:
        from detail_panels import draw
        draw(p,n,content)
    assert not p.issues, json.dumps({'scene': n, 'issues': p.issues}, ensure_ascii=False)
    return p


def compare_first():
    before = Image.open(BOARD/'参照/第07课定稿-00m12s.png').convert('RGB')
    after = Image.open(BOARD/'01.jpg').convert('RGB')
    assert before.size == after.size == (1080,1920)
    sheet = Image.new('RGB', (2160,2040), '#EBE5D7')
    d = ImageDraw.Draw(sheet)
    d.text((42,40),'第07课定稿 · 00:12.000',font=font(41,True),fill=INK,anchor='lt')
    d.text((1122,40),'第08课首镜 · 分镜待审',font=font(41,True),fill=INK,anchor='lt')
    sheet.paste(before,(0,120))
    sheet.paste(after,(1080,120))
    save_jpeg(sheet,BOARD/'首镜网格对照.jpg')


def contact(group, scenes):
    first,last,name = group
    count = last-first+1
    short = count<=2
    tw,th = (660,1173) if short else (450,800)
    sheet = Image.new('RGB',(1492,1470 if short else 1870),'#EBE5D7')
    d=ImageDraw.Draw(sheet)
    d.text((42,40),'知识数据来源',font=serif_font(59),fill=INK,anchor='lt')
    d.text((1450,75),f'{first:02d}—{last:02d} / 26',font=font(30,True),fill=MUTED,anchor='rm')
    d.line((42,124,1450,124),fill=LINE,width=2)
    for j,n in enumerate(range(first,last+1)):
        x = (58+j*716) if short else (42+(j%3)*479)
        y = 153 if short else 153+(j//3)*852
        image=Image.open(BOARD/f'{n:02d}.jpg').convert('RGB').resize((tw,th),Image.Resampling.LANCZOS)
        sheet.paste(image,(x,y))
        d.text((x,y+th+9),f'{n:02d}',font=font(24,True),fill=RUST,anchor='lt')
        d.text((x+49,y+th+8),scenes[n-1]['title'],font=font(25,True),fill=INK,anchor='lt')
    path=BOARD/f'总览-{first:02d}-{last:02d}.jpg'
    save_jpeg(sheet,path)
    return {'file':path.name,'sha256':sha(path),'group':name}


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--first',action='store_true')
    parser.add_argument('--verify',action='store_true')
    args=parser.parse_args()
    data=load_json(BOARD/'镜头数据.json')
    scenes=validate_data(data)
    grid=background(args.verify)
    content=assets()
    outputs=[]
    for scene in scenes[:1] if args.first else scenes:
        p=draw_scene(grid,scene,content)
        path=BOARD/f"{scene['id']:02d}.jpg"
        digest=save_jpeg(p.im,None if args.verify else path)
        if args.verify:
            assert digest==sha(path), (scene['id'],'源文件重绘与交付JPEG不一致')
        outputs.append({'scene':scene['id'],'file':path.name,'sha256':digest,
                        'dimensions':[1080,1920],'text_runs':len(p.runs),'text_boundary_issues':p.issues})
    if args.verify:
        print('reproducible: 26/26 JPEG hashes match; narration, captions, PDF provenance and text bounds passed')
        return
    if args.first:
        compare_first()
        print('首镜已导出：先人工检查首镜网格对照.jpg，再运行全套生成。')
        return
    sheets=[contact(g,scenes) for g in data['groups']]
    images=[Image.open(BOARD/f'{n:02d}.jpg').convert('RGB') for n in range(1,27)]
    images[0].save(BOARD/'分镜审阅.pdf','PDF',save_all=True,append_images=images[1:],
                   resolution=144.0,title='Knowly 第08课 知识数据来源 · 分镜待审',
                   author='Knowly',subject='26张静态关键分镜；非带声样片',quality=94)
    report={'status':'静态分镜待主公确认；无配音和视频',
            'narration_sha256':sha(BOARD.parent/'口播稿.txt'),
            'source_data_sha256':sha(BOARD/'镜头数据.json'),
            'narration_coverage':'26段去空白后与确认口播逐字一致',
            'caption_validation':'26条字幕均逐字出自对应口播，最多2行，每行不超过21字符',
            'prediction_pause':{'scene':9,'planned_seconds':4,'starts_after':'问句实际收音之后；尚未配音或听审'},
            'pdf_method':content['record']['method'],'pdf_inputs_match_recorded_sha256':True,
            'pdf_text_count':content['record']['records'][0]['non_whitespace_character_count'],
            'pdf_image_count':content['record']['records'][1]['non_whitespace_character_count'],
            'count_unit':'去空白字符数（含标点）；不是Token数',
            'image_pdf_raw_text_is_null':True,'ocr_run':False,
            'reference_frame':'参照/第07课定稿-00m12s.png',
            'reference_video_sha256':'7140f91a3afbdd59a2b35ac812dc034f0d224df06200d60b36fe9b0729d59e6b',
            'grid_source':'编译第07课原版DepthGrid固定相位SVG；Pillow/NumPy以2倍采样直接光栅化，不启动浏览器；不声称与Chrome逐像素相同',
            'frames':outputs,'contact_sheets':sheets,'pdf_review_pages':26}
    (BOARD/'校验记录.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    print('静态分镜完成：26帧 / 5总览 / 26页PDF；自动校验通过。')
    print('请继续逐张审图与独立复核；本命令不生成音频或视频。')


if __name__=='__main__':
    main()
