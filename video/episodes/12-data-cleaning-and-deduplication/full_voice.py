"""用新镜原声和两段已审样片的原始 PCM 生成全片音轨、时标与独立中文字幕。"""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path
import subprocess
import tempfile

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('lesson12_samples', HERE / 'prepare-samples.py')
samples = importlib.util.module_from_spec(spec)
spec.loader.exec_module(samples)

FPS = samples.FPS
FRAME_BYTES = samples.FRAME_BYTES
NEW_PARTS = {scene: (f'{scene:02d}',) for scene in (1, 2, 3, 4, 8, 9, 10, 11, 14)}
ALL_PARTS = {**samples.PARTS, **NEW_PARTS}
EXTRA_ANCHORS = {
    1: {'generated': '昨天上午十点', 'opened': '今天中午十二点', 'excerpt': '导出链接的有效期为'},
    2: {'sources': '两个出处都记着'},
    4: {'extracted': '只从正文的栏目里取资料'},
    9: {'third': '二十四小时'},
    10: {'sources': '两个出处都记下', 'old': '旧版的二十四小时单独留着'},
    11: {'generated': '您昨天上午十点生成', 'opened': '中午十二点再打开', 'third': '两个小时'},
    14: {'number': '那个数字', 'negation': '那个“不能”'},
}


def prepare_new(scene, chunks, design):
    name = NEW_PARTS[scene][0]
    text = chunks[name]
    audio = HERE / 'voice' / (name + '.mp3')
    meta = samples.check_source(audio, name, scene, text)
    raw = subprocess.check_output(['ffmpeg', '-nostdin', '-v', 'error', '-xerror', '-i', str(audio),
                                   '-ac', '1', '-ar', str(samples.SAMPLE_RATE), '-f', 's16le', '-'])
    starts = samples.word_starts(meta, text, len(raw) / (2 * samples.SAMPLE_RATE))
    pcm = raw + bytes(-len(raw) % FRAME_BYTES)
    # 第 11 镜核对后的客服答复、片尾最后一句各多留 1 秒读屏。
    if scene in (11, 14):
        pcm += bytes(FPS * FRAME_BYTES)
    length = len(pcm) // FRAME_BYTES
    anchors = {name: state['at'] for name, state in zip(('first', 'second', 'third'), design['states'])}
    anchors.update(EXTRA_ANCHORS.get(scene, {}))
    if any(text.count(word) != 1 for word in anchors.values()):
        raise ValueError(f'第 {scene} 镜词锚有歧义')
    positions = {key: len(samples.letters(text[:text.index(word)])) for key, word in anchors.items()}
    if scene == 11:
        # 对这份原声的四次独立对齐将“两”的起音定位在 10.690–10.730 秒。
        # 取区间上界，让字幕与数字卡共同在不早于起音的第 322 帧揭晓。
        if meta['sha256'] != 'f4a5b804bb48ee661348396c408451c4f233ef68918f65ec5b17c9f2c488f4df':
            raise ValueError('第 11 镜已换音，请重新核对“两个小时”的起音')
        starts[positions['third']] = 10.730
    events = {key: samples.frame(starts[pos]) for key, pos in positions.items()}
    breaks = {positions['third']} if scene in (9, 11) else set()
    cues = samples.subtitle_cues(text, starts, length, FPS, breaks)
    return {'id': scene, 'length': length, 'events': events, 'cues': cues,
            'sources': [{'part': name, 'from': 0, 'sha256': meta['sha256']}]}, pcm


def read_approved(chunks, designs):
    timeline = json.loads((HERE / 'sample-timing.json').read_text())
    if timeline['fps'] != FPS:
        raise ValueError('样片与全片帧率不同')
    approved = {}
    for sample in timeline['samples'].values():
        if hashlib.sha256((HERE / sample['audio']).read_bytes()).hexdigest() != sample['audioSha256']:
            raise ValueError(f"已审音轨变更：{sample['audio']}")
        track = bytearray()
        for shot in sample['shots']:
            scene = shot['id']
            rebuilt, pcm = samples.prepare_shot(scene, chunks, designs[scene])
            if {**rebuilt, 'from': len(track) // FRAME_BYTES} != shot:
                raise ValueError(f'第 {scene} 镜与已审样片时标不符')
            approved[scene] = rebuilt, pcm
            track.extend(pcm)
        if hashlib.sha256(track).hexdigest() != sample['pcmSha256']:
            raise ValueError(f"编码前 PCM 与已审样片不符：{sample['audio']}")
    return approved


def timecode(frame):
    milliseconds = round(frame * 1000 / FPS)
    minutes, ms = divmod(milliseconds, 60_000)
    hours, minutes = divmod(minutes, 60)
    seconds, ms = divmod(ms, 1000)
    return f'{hours:02d}:{minutes:02d}:{seconds:02d},{ms:03d}'


def prepare(chunks, designs):
    approved = read_approved(chunks, designs)
    track, shots, subtitles = bytearray(), [], []
    for scene, design in designs.items():
        shot, pcm = approved[scene] if scene in approved else prepare_new(scene, chunks, design)
        at = len(track) // FRAME_BYTES
        shot['from'] = at
        for cue in shot['cues']:
            start, end = timecode(at + cue['from']), timecode(at + cue['to'])
            subtitles.append(f"{len(subtitles) + 1}\n{start} --> {end}\n{cue['text']}")
        shots.append(shot)
        track.extend(pcm)
    with tempfile.TemporaryDirectory(dir=HERE) as workdir:
        work = Path(workdir)
        audio = work / 'lesson-liufei.m4a'
        subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-f', 's16le', '-ar', str(samples.SAMPLE_RATE),
                        '-ac', '1', '-i', 'pipe:0', '-c:a', 'aac', '-aac_pns', '0', '-b:a', '128k',
                        '-movflags', '+faststart', '-movie_timescale', str(samples.SAMPLE_RATE), str(audio)],
                       input=track, check=True)
        timing = {'fps': FPS, 'frames': len(track) // FRAME_BYTES, 'audio': audio.name, 'shots': shots,
                  'pcmSha256': hashlib.sha256(track).hexdigest(), 'audioSha256': hashlib.sha256(audio.read_bytes()).hexdigest()}
        samples.write_json(work / 'full-timing.json', timing)
        srt = work / '中文字幕-完整审片.srt'
        srt.write_text('\n\n'.join(subtitles) + '\n', encoding='utf-8')
        srt.replace(samples.LESSON / srt.name)
        for path in work.iterdir():
            path.replace(HERE / path.name)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--record', action='store_true', help='调用既有计划录制九个补镜中缺少的音段')
    args = parser.parse_args()
    chunks, designs = samples.read_inputs(ALL_PARTS)
    if args.record:
        samples.record_missing(chunks, NEW_PARTS)
    prepare(chunks, designs)
