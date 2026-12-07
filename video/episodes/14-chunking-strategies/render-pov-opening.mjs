import {execFileSync} from 'node:child_process';
import {copyFile, mkdir, mkdtemp, readFile, rename, rm, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import {fileHash} from '../../lesson/cache.mjs';
import {subtitles} from '../../lesson/cli.mjs';
import {freePort, renderWithRetry, verifyStreams} from '../../lesson/render.mjs';
import {singleFrameGlitches} from '../../../.agents/skills/knowly-video-production/scripts/check-single-frame-glitches.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(here, '../..');
const root = path.dirname(project);
const sourceMovie = path.join(root, 'dist/Knowly-第14课-Chunking策略-完整审片-v1.mp4');
const sourceSrt = path.join(root, 'lessons/14-chunking-strategies/中文字幕-完整审片.srt');
const cutImage = path.join(here, 'capture/notes/stills/boundary-100.png');
const destination = path.join(root, 'dist/样片/第14课/Knowly-第14课-误删笔记25天-开头带声样片');
const fps = 30;
const rate = 48000;
const frameSamples = rate / fps;
const frameTicks = 90000 / fps;

const run = (command, args) => execFileSync(command, args, {maxBuffer: 32 * 1024 * 1024});
const ffmpeg = (...args) => run('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...args]);
const probe = (file, ...args) => JSON.parse(run('ffprobe', ['-v', 'error', ...args, '-of', 'json', file]));
const streams = file => probe(file, '-show_streams', '-show_data_hash', 'sha256').streams;
const packets = (file, stream) => probe(file, '-select_streams', stream, '-show_packets',
  '-show_entries', 'packet=pts,dts,duration,data_hash', '-show_data_hash', 'sha256').packets;
const json = async file => JSON.parse(await readFile(file, 'utf8'));

function require(condition, message) {
  if (!condition) throw new Error(message);
}

async function inputs() {
  const [clock, proof, originalSrt, png] = await Promise.all([
    json(path.join(here, 'full-timing.json')), json(path.join(here, 'full-render-verification.json')),
    readFile(sourceSrt, 'utf8'), readFile(cutImage),
  ]);
  require(clock.fps === fps && clock.frames === proof.frames && await fileHash(sourceMovie) === proof.movieSha256
    && await fileHash(sourceSrt) === proof.srtSha256, '完整审片 v1 或字幕和过审片段的记录不符');
  const [intro, continuation] = clock.shots;
  require(intro.id === 1 && intro.from === 0 && continuation.id === 2 && continuation.from === intro.length,
    '开场和下一镜的时轴接缝不连续');
  const srt = subtitles([intro, continuation].map(shot => ({shot, startFrame: shot.from})), fps);
  require(originalSrt.startsWith(srt.trimEnd() + '\n\n'), '样片字幕与完整审片 v1 的开头不一致');
  const inputProps = {
    fps, frames: intro.length, cues: intro.cues,
    // 原声锚点来自完整审片 v1 的字幕分句和留存词时标。
    events: {remember: 12, restore: 114, limit: 168, under: 278, split: 411},
    images: {boundary100: 'data:image/png;base64,' + png.toString('base64')},
  };
  return {inputProps, srt, split: continuation.from, end: continuation.from + continuation.length, proof};
}

async function render(inputProps, work, stills) {
  const publicDir = path.join(work, 'public');
  await mkdir(publicDir);
  const {bundle} = await import('@remotion/bundler');
  const {renderMedia, renderStill, selectComposition} = await import('@remotion/renderer');
  const serveUrl = await bundle({entryPoint: path.join(here, 'pov-entry.jsx'), rootDir: project,
    outDir: path.join(work, 'bundle'), publicDir, enableCaching: false});
  const browser = {
    browserExecutable: process.env.KNOWLY_CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    chromeMode: 'chrome-for-testing', onBrowserDownload: () => { throw new Error('需要已安装的 Chrome'); },
  };
  const ports = new Set();
  const composition = await selectComposition({serveUrl, id: 'Knowly14-PovOpening', inputProps, ...browser,
    port: await freePort(ports)});
  require(composition.width === 1080 && composition.height === 1920 && composition.fps === fps
    && composition.durationInFrames === inputProps.frames, '开头合成的画幅、帧率或帧数与原片不符');
  const options = {serveUrl, composition, inputProps, ...browser};
  if (stills) {
    await mkdir(stills, {recursive: true});
    const {remember, restore, limit, under, split} = inputProps.events;
    for (const [name, frame] of Object.entries({start: 0, remember: remember + 18, restore: restore + 12,
      limit: limit + 24, under: under + 18, split: split + 30, end: inputProps.frames - 1})) {
      const output = path.join(stills, `${name}-${String(frame).padStart(3, '0')}.png`);
      await renderWithRetry(1, async () => renderStill({...options, output, frame, imageFormat: 'png',
        port: await freePort(ports)}));
    }
    return;
  }
  const encoded = path.join(work, 'intro-encoded.mp4');
  await renderWithRetry(1, async () => renderMedia({...options, codec: 'h264', crf: 17, pixelFormat: 'yuv420p',
    concurrency: 4, muted: true, outputLocation: encoded, port: await freePort(ports)}));
  const silent = path.join(work, 'intro.mp4');
  ffmpeg('-i', encoded, '-map', '0:v:0', '-c', 'copy', '-video_track_timescale', '90000', silent);
  verifyStreams(streams(silent), inputProps.frames, fps, false);
  return silent;
}

function verify(movie, split, end) {
  const current = streams(movie);
  const reference = streams(sourceMovie);
  verifyStreams(current, end, fps, true);
  const [video, audio] = current;
  require(video.start_pts === 0 && video.duration_ts === end * frameTicks && video.time_base === '1/90000'
    && audio.start_pts === 0 && audio.duration_ts === end * frameSamples && audio.time_base === '1/48000'
    && current.every((stream, index) => stream.extradata_hash === reference[index].extradata_hash),
  '样片输出改变了原片时钟或解码配置');
  const retained = packets(movie, 'v:0').slice(split);
  require(retained.length === end - split && isDeepStrictEqual(retained, packets(sourceMovie, 'v:0').slice(split, end)),
    '接回的原片镜头画面包或帧时标出现变化');
  const heard = packets(movie, 'a:0');
  const originalAudio = packets(sourceMovie, 'a:0').slice(0, heard.length);
  require(heard[0].pts < 0 && heard.every((packet, index) => packet.pts === originalAudio[index].pts
    && packet.dts === originalAudio[index].dts && packet.data_hash === originalAudio[index].data_hash
    && (packet.duration === originalAudio[index].duration || (index === heard.length - 1
      && packet.pts + packet.duration === end * frameSamples))), '样片 AAC 包或时标与完整审片 v1 不同');
  for (const type of ['s16le', 's32le']) {
    const decode = file => ffmpeg('-xerror', '-i', file, '-map', '0:a:0', '-af', `atrim=end_sample=${end * frameSamples}`,
      '-c:a', `pcm_${type}`, '-f', type, 'pipe:1');
    const after = decode(movie);
    require(after.length === end * frameSamples * Number(type.slice(1, 3)) / 8 && decode(sourceMovie).equals(after),
      '样片解码音频与原片不一致');
  }
  ffmpeg('-xerror', '-i', movie, '-map', '0:v:0', '-map', '0:a:0', '-f', 'null', 'pipe:1');
  const glitches = singleFrameGlitches(movie);
  require(!glitches.length, '样片存在单帧闪烁：' + glitches.join('、'));
  return {retainedVideoPackets: retained.length, audioPackets: heard.length, audioSamples: end * frameSamples,
    pcmFormatsCompared: ['s16le', 's32le'], fullDecode: true, singleFrameGlitches: glitches};
}

async function main(args) {
  require(args.length === 0 || (args.length === 2 && args[0] === '--stills'),
    '用法：node video/episodes/14-chunking-strategies/render-pov-opening.mjs [--stills <目录>]');
  const {inputProps, srt, split, end, proof} = await inputs();
  const work = await mkdtemp(path.join(os.tmpdir(), 'knowly14-pov-'));
  try {
    const silent = await render(inputProps, work, args[1]);
    if (!silent) return;
    const movie = path.join(work, 'sample.mp4');
    run('python3', ['-B', path.join(here, 'splice-pov-opening.py'), silent, sourceMovie, String(split), String(end), movie]);
    const verification = verify(movie, split, end);
    const files = [[movie, '.mp4'], [path.join(work, 'sample.srt'), '.srt'],
      [path.join(work, 'proof.json'), '-verification.json']];
    await writeFile(files[1][0], srt);
    await writeFile(files[2][0], JSON.stringify({fps, frames: end, newOpeningFrames: split, retainedFromFrame: split,
      narration: 'Doubao-Seed-Audio-1.5', events: inputProps.events, sourceMovieSha256: proof.movieSha256,
      sourceSrtSha256: proof.srtSha256, evidenceSha256: await fileHash(cutImage), ...verification,
      movieSha256: await fileHash(movie), srtSha256: await fileHash(files[1][0])}, null, 2) + '\n');
    await mkdir(path.dirname(destination), {recursive: true});
    const staging = await mkdtemp(path.join(path.dirname(destination), '.knowly14-pov-'));
    try {
      await Promise.all(files.map(([file, suffix]) => copyFile(file, path.join(staging, suffix))));
      for (const [, suffix] of files) {
        await rename(path.join(staging, suffix), destination + suffix);
        console.log(destination + suffix);
      }
    } finally { await rm(staging, {recursive: true, force: true}); }
  } finally { await rm(work, {recursive: true, force: true}); }
}

await main(process.argv.slice(2));
