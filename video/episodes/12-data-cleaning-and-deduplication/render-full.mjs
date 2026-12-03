import {execFileSync} from 'node:child_process';
import {mkdir, mkdtemp, readFile, rename, rm, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler';
import {openBrowser, renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import {cachedArtifact, digest, fileHash, treeHash} from '../../lesson/cache.mjs';
import {subtitles} from '../../lesson/cli.mjs';
import {environmentFingerprint, freePort, renderWithRetry, verifyStreams} from '../../lesson/render.mjs';
import {singleFrameGlitches} from '../../../.agents/skills/knowly-video-production/scripts/check-single-frame-glitches.mjs';

const source = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(source, '../..');
const dist = path.resolve(project, '../dist');
const readJson = async name => JSON.parse(await readFile(path.join(source, name), 'utf8'));
const timing = await readJson('full-timing.json');
const {shots, fps, frames} = timing;
const audio = path.join(source, timing.audio);
const lessonDir = path.resolve(project, '../lessons', path.basename(source));
const srt = await readFile(path.join(lessonDir, '中文字幕-完整审片.srt'), 'utf8');
if (srt !== subtitles(shots.map(shot => ({shot, startFrame: shot.from})), fps)) {
  throw Error('独立 SRT 与画内字幕的文字或时间不同');
}
const clips = await readJson('approved-samples.json');
const parts = [];
for (const shot of shots) {
  const clip = clips.find(item => item.first <= shot.id && shot.id <= item.last);
  if (!clip) {
    parts.push({from: shot.from, length: shot.length, name: 'shot-' + shot.id, shot});
  } else if (shot.id === clip.first) {
    const last = shots[clip.last - 1];
    const file = path.join(dist, '样片/第12课', clip.file);
    if (await fileHash(file) !== clip.sha256) throw Error('样片与获审文件不同：' + clip.file);
    parts.push({from: shot.from, length: last.from + last.length - shot.from, name: clip.kind, file, clip});
  }
}
let expected = 0;
for (const part of parts) {
  if (part.from !== expected || part.length <= 0) throw Error('镜头拼接区间异常：' + part.name);
  expected += part.length;
}
if (expected !== frames || fps !== 30 || await fileHash(audio) !== timing.audioSha256) {
  throw Error('完整时轴或配音与归档不符');
}

const ffmpeg = args => execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...args]);
const probe = (file, args) => JSON.parse(execFileSync('ffprobe',
  ['-v', 'error', ...args, '-of', 'json', file], {maxBuffer: 32 * 1024 * 1024}));
const streams = file => probe(file, ['-show_streams']).streams;
const packets = (file, channel) => probe(file, ['-select_streams', channel, '-show_packets',
  '-show_entries', 'packet=pts,dts,duration,data_hash', '-show_data_hash', 'sha256']).packets;
const samePacket = (a, b, offset) => b && a.pts + offset === b.pts && a.dts + offset === b.dts
  && a.duration === b.duration && a.data_hash === b.data_hash;
const microseconds = frame => Math.round(frame * 1000000 / fps);

function verify(file) {
  const streamList = streams(file);
  verifyStreams(streamList, frames, fps, true);
  const [v, a] = streamList;
  if (v.time_base !== '1/90000' || v.start_pts !== 0 || v.duration_ts !== frames * 3000 ||
    a.time_base !== '1/48000' || a.start_pts !== 0 || a.duration_ts !== frames * 1600) {
    throw Error('全片声画起点或时长不符');
  }
  const video = packets(file, 'v:0');
  const timestamps = video.map(packet => packet.pts).sort((x, y) => x - y);
  if (video.length !== frames || timestamps.some((pts, i) => pts !== i * 3000)) throw Error('画面时间戳不连续');
  const copiedVideo = {};
  for (const part of parts.filter(part => part.clip)) {
    const original = packets(part.file, 'v:0');
    if (original.length !== part.length || original.some((p, i) => !samePacket(p, video[part.from + i], part.from * 3000))) {
      throw Error('接入的样片视频包、帧数或显示时刻与原件不同：' + part.name);
    }
    copiedVideo[part.name] = {from: part.from, frames: original.length, sourceSha256: part.clip.sha256};
  }
  const encoded = packets(file, 'a:0');
  const original = packets(audio, 'a:0');
  if (original.length !== encoded.length || original.some((p, i) => !samePacket(p, encoded[i], 0))) {
    throw Error('封装后的配音与整课 M4A 不同');
  }
  const glitches = singleFrameGlitches(file);
  if (glitches.length) throw Error('全片出现单帧闪烁：' + glitches.join('、'));
  return {frames, fps, copiedVideo, audioPackets: original.length, audioSha256: timing.audioSha256, singleFrameGlitches: glitches};
}

const args = process.argv.slice(2);
const mode = args[0]?.startsWith('--') ? args.shift() : 'render';
if (!['render', '--stills', '--verify'].includes(mode) || args.length > 1 || (mode === '--stills' && !args[0])) {
  throw Error('用法：node render-full.mjs [输出.mp4] | --stills 目录 | --verify 成片.mp4');
}
const target = path.resolve(args[0] ?? path.join(dist, 'Knowly-第12课-数据清洗与去重-完整审片-v1.mp4'));
const browser = {browserExecutable: process.env.KNOWLY_CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  chromeMode: 'chrome-for-testing', onBrowserDownload: () => { throw Error('需要本机 Chrome'); }};
async function lastFrames(options, composition) {
  await mkdir(target, {recursive: true});
  const instance = await openBrowser('chrome', browser);
  try {
    for (const shot of shots) {
      const last = shot.from + shot.length - 1;
      const output = path.join(target, String(shot.id).padStart(2, '0') + '.png');
      const clip = parts.find(part => part.clip && part.from <= last && last < part.from + part.length);
      if (clip) {
        ffmpeg(['-i', clip.file, '-vf', 'select=eq(n\\,' + (last - clip.from) + ')', '-frames:v', '1', output]);
      } else {
        await renderStill({...options, composition, puppeteerInstance: instance, frame: last, output});
      }
    }
  } finally { await instance.close({silent: true}); }
  console.log(target);
}

async function render() {
  const work = await mkdtemp(path.join(os.tmpdir(), 'knowly12-full-'));
  try {
    const publicDir = path.join(work, 'public');
    await mkdir(publicDir);
    const serveUrl = await bundle({entryPoint: path.join(source, 'full-entry.jsx'), rootDir: project,
      publicDir, outDir: path.join(work, 'bundle')});
    const options = {serveUrl, ...browser};
    const composition = await selectComposition({...options, id: 'Knowly12Full'});
    if (composition.durationInFrames !== frames) throw Error('合成与配音帧数不符');
    if (mode === '--stills') return await lastFrames(options, composition);
    const list = [];
    const usedPorts = new Set();
    const cacheDir = process.env.KNOWLY_RENDER_CACHE ?? path.join(os.tmpdir(), 'knowly12-shot-cache');
    const settings = {codec: 'h264', crf: 17, concurrency: 4, pixelFormat: 'yuv420p', muted: true};
    const common = {bundle: await treeHash(serveUrl), environment: await environmentFingerprint(browser.browserExecutable),
      settings, runner: await fileHash(fileURLToPath(import.meta.url))};
    for (const part of parts) {
      const output = path.join(work, part.name + '.mp4');
      if (part.clip) {
        ffmpeg(['-i', part.file, '-map', '0:v:0', '-c:v', 'copy', '-video_track_timescale', '90000', output]);
      } else {
        console.log('渲染第 ' + part.shot.id + ' 镜，' + part.length + ' 帧');
        const frameRange = [part.from, part.from + part.length - 1];
        await cachedArtifact({cacheDir, key: digest({common, frameRange}), extension: 'mp4', destination: output,
          produce: () => renderWithRetry(part.shot.id, async () => {
            await renderMedia({...options, composition, ...settings, port: await freePort(usedPorts),
              outputLocation: output, frameRange});
            const glitches = singleFrameGlitches(output);
            if (glitches.length) throw Error('单帧闪烁：' + glitches.join('、'));
          }),
          validate: file => verifyStreams(streams(file), part.length, fps, false),
        });
      }
      verifyStreams(streams(output), part.length, fps, false);
      // concat 的时长按微秒累计。每一段对齐到全片时钟，避免多次取整带来漂移。
      const duration = microseconds(part.from + part.length) - microseconds(part.from);
      list.push("file '" + path.basename(output) + "'\nduration " + (duration / 1000000).toFixed(6));
    }
    const concat = path.join(work, 'parts.txt');
    await writeFile(concat, list.join('\n') + '\n');
    await mkdir(path.dirname(target), {recursive: true});
    const staging = await mkdtemp(path.join(path.dirname(target), '.knowly12-'));
    try {
      const joined = path.join(staging, 'full.mp4');
      ffmpeg(['-f', 'concat', '-safe', '1', '-auto_convert', '0', '-i', concat, '-i', audio,
        '-map', '0:v:0', '-map', '1:a:0', '-c', 'copy', '-video_track_timescale', '90000',
        '-movie_timescale', '48000', '-movflags', '+faststart', joined]);
      const evidence = verify(joined);
      await rename(joined, target);
      console.log(target, JSON.stringify(evidence));
    } finally { await rm(staging, {recursive: true, force: true}); }
  } finally { await rm(work, {recursive: true, force: true}); }
}

if (mode === '--verify') console.log(JSON.stringify({...verify(target), sha256: await fileHash(target)}, null, 2));
else await render();
