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
const dest = path.resolve(process.argv[2] ?? path.join(project, '../dist/样片/第12课'));
const names = {merge: 'Knowly-第12课-版本遮挡与误合并-带声样片', practice: 'Knowly-第12课-导出规定判断-带声样片'};
const kinds = process.argv.slice(3);
if (kinds.some(kind => !Object.hasOwn(names, kind))) throw Error('样片可选 merge 或 practice');
const timing = JSON.parse(await readFile(path.join(here, 'sample-timing.json'), 'utf8'));
const browser = {browserExecutable: process.env.KNOWLY_CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  chromeMode: 'chrome-for-testing', onBrowserDownload: () => { throw Error('需要已安装的 Chrome'); }};
const ffmpeg = args => execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...args]);
const work = await mkdtemp(path.join(os.tmpdir(), 'knowly12-samples-'));
await mkdir(dest, {recursive: true});
try {
  const publicDir = path.join(work, 'public');
  await mkdir(publicDir);
  const serveUrl = await bundle({entryPoint: path.join(here, 'sample-entry.jsx'), rootDir: project,
    outDir: path.join(work, 'bundle'), publicDir});
  let port = 4120;
  for (const kind of kinds.length ? kinds : Object.keys(names)) {
    const sample = timing.samples[kind];
    const audioPath = path.join(here, sample.audio);
    const audioHash = createHash('sha256').update(await readFile(audioPath)).digest('hex');
    if (audioHash !== sample.audioSha256) throw Error('样片音轨与留存时标不符：' + kind);
    const composition = await selectComposition({serveUrl, id: 'Knowly12-' + kind, ...browser});
    const fps = timing.fps;
    if (sample.frames !== composition.durationInFrames || composition.fps !== 30) throw Error('样片规格与时间线不符');
    const list = [];
    for (const shot of sample.shots) {
      const output = path.join(work, kind + '-' + shot.id + '.mp4');
      console.log('渲染 ' + kind + ' 第 ' + shot.id + ' 镜，' + shot.length + ' 帧。');
      await renderWithRetry(shot.id, async () => {
        await renderMedia({serveUrl, composition, ...browser, port: port++, codec: 'h264', crf: 17,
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
