import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir, mkdtemp, readFile, rename, rm, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler';
import {renderMedia, selectComposition} from '@remotion/renderer';
import {subtitles} from '../../lesson/cli.mjs';
import {renderWithRetry} from '../../lesson/render.mjs';
import {singleFrameGlitches} from '../../../.agents/skills/knowly-video-production/scripts/check-single-frame-glitches.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(here, '../..');
const [kind, outputDirectory] = process.argv.slice(2);
if (!['restoration', 'practice'].includes(kind) || !outputDirectory || process.argv.length !== 4) throw Error('用法：node render-samples.mjs <restoration|practice> <输出目录>');
const dest = path.resolve(outputDirectory);
const names = {restoration: 'Knowly-第13课-恢复步骤与期限-带声样片', practice: 'Knowly-第13课-离线附件判断-带声样片'};
const timing = JSON.parse(await readFile(path.join(here, 'sample-timing.json'), 'utf8'));
const [, ...practice] = (await readFile(path.join(project, '../lessons/13-chunking-basics/实验/原件/离线附件说明.txt'), 'utf8')).trim().split(/\r?\n\s*\r?\n/);
if (practice.length !== 2 || JSON.stringify(practice) !== JSON.stringify(timing.practice)) {
  throw Error('离线附件说明与时标素材不一致，请重建时间线');
}
const browser = {browserExecutable: process.env.KNOWLY_CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  chromeMode: 'chrome-for-testing', onBrowserDownload: () => { throw Error('需要已安装的 Chrome'); }};
const ffmpeg = args => execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...args]);
const work = await mkdtemp(path.join(os.tmpdir(), 'knowly13-samples-'));
await mkdir(dest, {recursive: true});
try {
  const publicDir = path.join(work, 'public');
  await mkdir(publicDir);
  const serveUrl = await bundle({entryPoint: path.join(here, 'sample-entry.jsx'), rootDir: project,
    outDir: path.join(work, 'bundle'), publicDir});
  let port = 4120;
  for (const selectedKind of [kind]) {
    const sample = structuredClone(timing.samples[selectedKind]);
    if (timing.fps !== 30 || !Number.isInteger(sample?.frames) || sample.frames <= 0) throw Error('样片必须使用 30fps 正整数帧时间线');
    const expected = kind === 'restoration' ? [5, 6, 7, 8, 9] : [10, 11];
    if (JSON.stringify(sample.shots.map(shot => shot.id)) !== JSON.stringify(expected)) throw Error('样片镜号与分组不符');
    let cursor = 0;
    for (const shot of sample.shots) {
      if (shot.from !== cursor || !Number.isInteger(shot.length) || shot.length <= 0) throw Error('样片镜头必须连续');
      const events = ['first', 'second', 'third'].map(key => shot.events[key]);
      if (events.some((frame, i) => !Number.isInteger(frame) || frame < 0 || frame >= shot.length || (i > 0 && frame <= events[i - 1]))) throw Error('事件帧必须递增并位于镜内');
      if (shot.pause) {
        const {from, to} = shot.pause;
        if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to <= from || to > shot.length) throw Error('暂停区间越界');
        const question = shot.cues.findLast(cue => cue.from <= from);
        if (!question || shot.cues.some(cue => cue !== question && cue.from < to && cue.to > from)) throw Error('暂停期间题目字幕缺失或冲突');
        question.to = Math.max(question.to, to);
      }
      if (shot.id === 11 && shot.cues.some(cue =>
        cue.from < shot.events.first && (cue.text !== '看第二段，' || cue.to > shot.events.first))) {
        throw Error('离线附件条件不得在起音前进入字幕');
      }
      let previous = 0;
      for (const cue of shot.cues) {
        if (!Number.isInteger(cue.from) || !Number.isInteger(cue.to) || cue.from < previous || cue.to <= cue.from || cue.to > shot.length || !cue.text) throw Error('字幕时标越界或重叠');
        previous = cue.to;
      }
      cursor += shot.length;
    }
    if (cursor !== sample.frames) throw Error('样片总帧数与镜头不符');
    const inputProps = {sample, practice, audio: null};
    const audioPath = path.join(here, sample.audio);
    const audioHash = createHash('sha256').update(await readFile(audioPath)).digest('hex');
    if (sample.audioSha256 && audioHash !== sample.audioSha256) throw Error('样片音轨与留存时标不符：' + kind);
    const composition = await selectComposition({serveUrl, id: 'Knowly13-' + kind, inputProps, ...browser});
    const fps = timing.fps;
    if (sample.frames !== composition.durationInFrames || composition.fps !== 30) throw Error('样片规格与时间线不符');
    const list = [];
    for (const shot of sample.shots) {
      const output = path.join(work, kind + '-' + shot.id + '.mp4');
      console.log('渲染 ' + kind + ' 第 ' + shot.id + ' 镜，' + shot.length + ' 帧。');
      await renderWithRetry(shot.id, async () => {
        await renderMedia({serveUrl, composition, inputProps, ...browser, port: port++, codec: 'h264', crf: 17,
          pixelFormat: 'yuv420p', concurrency: 4, muted: true, outputLocation: output,
          frameRange: [shot.from, shot.from + shot.length - 1]});
        const glitches = singleFrameGlitches(output);
        if (glitches.length) throw Error('单帧闪烁：' + glitches.join('、'));
      });
      list.push("file '" + path.basename(output) + "'");
    }
    const shotList = path.join(work, kind + '.txt');
    await writeFile(shotList, list.join('\n') + '\n');
    const stem = names[kind];
    const stage = await mkdtemp(path.join(dest, '.sample-'));
    try {
      const mp4 = path.join(stage, stem + '.mp4');
      ffmpeg(['-f', 'concat', '-safe', '1', '-i', shotList, '-i', audioPath,
        '-map', '0:v:0', '-map', '1:a:0', '-c', 'copy', '-movflags', '+faststart', '-movie_timescale', '48000', mp4]);
      const {streams} = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', mp4]));
      const [v, a] = streams;
      if (streams.length !== 2 || v.codec_name !== 'h264' || v.width !== 1080 || v.height !== 1920 ||
        v.avg_frame_rate !== fps + '/1' || Number(v.nb_frames) !== sample.frames || a.codec_name !== 'aac' ||
        Number(a.sample_rate) !== 48000 || a.time_base !== '1/48000' || a.start_pts !== 0 ||
        a.duration_ts !== sample.frames * 48000 / fps ||
        singleFrameGlitches(mp4).length) throw Error('最终 MP4 声画规格或跨镜闪烁检查失败');
      const srt = path.join(stage, stem + '.srt');
      await writeFile(srt, subtitles(sample.shots.map(shot => ({shot, startFrame: shot.from})), fps));
      await rename(srt, path.join(dest, path.basename(srt)));
      await rename(mp4, path.join(dest, path.basename(mp4)));
      console.log(path.join(dest, path.basename(mp4)));
    } finally { await rm(stage, {recursive: true, force: true}); }
  }
} finally { await rm(work, {recursive: true, force: true}); }
