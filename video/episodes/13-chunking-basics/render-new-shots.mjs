import {execFileSync} from 'node:child_process';
import {mkdir, mkdtemp, readFile, rename, rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler';
import {renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import {freePort, renderWithRetry} from '../../lesson/render.mjs';
import {singleFrameGlitches} from '../../../.agents/skills/knowly-video-production/scripts/check-single-frame-glitches.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(here, '../..');
const args = process.argv.slice(2);
const stills = args[0] === '--stills';
const [directory, ...requested] = stills ? args.slice(1) : args;
const newShots = [1, 2, 3, 4, 12];
const selected = requested.length ? requested.map(Number) : newShots;
if (!directory || selected.some(id => !newShots.includes(id))) {
  throw Error('用法：node render-new-shots.mjs [--stills] <输出目录> [1 2 3 4 12 中的镜号]');
}
const dest = path.resolve(directory);
const timing = JSON.parse(await readFile(path.join(here, 'full-timing.json'), 'utf8'));
if (timing.fps !== 30 || timing.shots.length !== 12 || !Number.isInteger(timing.frames)) throw Error('需要完整 12 镜、30fps 时间线');
let cursor = 0;
for (const [index, shot] of timing.shots.entries()) {
  const events = ['first', 'second', 'third'].map(key => shot.events[key]);
  if (shot.id !== index + 1 || shot.from !== cursor || !Number.isInteger(shot.length) || shot.length <= 0 ||
    !Number.isInteger(shot.gridFrom) || events.some((frame, i) => !Number.isInteger(frame) || frame < 0 || frame >= shot.length || (i > 0 && frame <= events[i - 1]))) throw Error('镜头时标不连续或事件帧无效');
  cursor += shot.length;
}
if (cursor !== timing.frames || timing.practice?.length !== 2) throw Error('总帧数或练习原文不符');
const inputProps = {timing, approvedClips: [], audio: null};
const browser = {browserExecutable: process.env.KNOWLY_CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  chromeMode: 'chrome-for-testing', onBrowserDownload: () => {throw Error('需要已安装的 Chrome');}};
const work = await mkdtemp(path.join(os.tmpdir(), 'knowly13-new-shots-'));
await mkdir(dest, {recursive: true});
try {
  const publicDir = path.join(work, 'public');
  await mkdir(publicDir);
  const serveUrl = await bundle({entryPoint: path.join(here, 'full-entry.jsx'), rootDir: project,
    outDir: path.join(work, 'bundle'), publicDir});
  const composition = await selectComposition({serveUrl, id: 'Knowly13Full', inputProps, ...browser});
  if (composition.width !== 1080 || composition.height !== 1920 || composition.fps !== 30 || composition.durationInFrames !== timing.frames) throw Error('合成规格不符');
  const usedPorts = new Set();
  for (const shot of timing.shots.filter(shot => selected.includes(shot.id))) {
    const name = String(shot.id).padStart(2, '0') + (stills ? '.png' : '.mp4');
    const output = path.join(work, name);
    const params = {serveUrl, composition, inputProps, ...browser};
    if (stills) {
      await renderStill({...params, frame: shot.from + shot.length - 1, imageFormat: 'png', output});
    } else {
      const encoded = path.join(work, 'rendered-' + name);
      await renderWithRetry(shot.id, async () => {
        await renderMedia({...params, codec: 'h264', crf: 17, pixelFormat: 'yuv420p', concurrency: 4,
          port: await freePort(usedPorts),
          muted: true, outputLocation: encoded, frameRange: [shot.from, shot.from + shot.length - 1]});
        execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-i', encoded, '-map', '0:v:0',
          '-c:v', 'copy', '-video_track_timescale', '90000', output]);
        const {streams} = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', output]));
        const video = streams[0];
        if (streams.length !== 1 || video.codec_name !== 'h264' ||
          !['yuv420p', 'yuvj420p'].includes(video.pix_fmt) || video.color_range !== 'pc' ||
          video.width !== 1080 || video.height !== 1920 || video.avg_frame_rate !== '30/1' || Number(video.nb_frames) !== shot.length) {
          throw Error(`第 ${shot.id} 镜规格错误，预期 ${shot.length} 帧：${JSON.stringify(video)}`);
        }
        const glitches = singleFrameGlitches(output);
        if (glitches.length) throw Error('单帧闪烁：' + glitches.join('、'));
      });
    }
    await rename(output, path.join(dest, name));
    console.log(path.join(dest, name));
  }
} finally {await rm(work, {recursive: true, force: true});}
