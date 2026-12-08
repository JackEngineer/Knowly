import {execFileSync} from 'node:child_process';
import {copyFile, mkdir, mkdtemp, readFile, rename, rm, stat, writeFile} from 'node:fs/promises';
import {createServer} from 'node:net';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {cachedArtifact, digest, fileHash, treeHash} from './cache.mjs';
import {readLesson} from './manifest.mjs';
import {singleFrameGlitches} from '../../.agents/skills/knowly-video-production/scripts/check-single-frame-glitches.mjs';

const source = path.dirname(fileURLToPath(import.meta.url));
const project = path.dirname(source);
const usage = '用法：node video/lesson/render.mjs boards|sample|render <manifest.json> <output_directory> [--shots 1,2] [--fresh]';
const mediaSettings = {codec: 'h264', crf: 17, concurrency: 4, pixelFormat: 'yuv420p', muted: true};
const run = (command, args) => execFileSync(command, args, {encoding: 'utf8', maxBuffer: 16 * 1024 * 1024});
const probe = file => JSON.parse(run('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', file])).streams;
const ffmpeg = args => run('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...args]);

export function parseOptions(args) {
  const [mode, manifest, outputDir, ...flags] = args;
  if (!['boards', 'sample', 'render'].includes(mode) || !manifest || !outputDir
    || manifest.startsWith('--') || outputDir.startsWith('--')) throw new Error(usage);
  let ids, fresh = false;
  for (let i = 0; i < flags.length; i++) {
    if (flags[i] === '--fresh' && !fresh) fresh = true;
    else if (flags[i] === '--shots' && !ids) {
      const value = flags[++i];
      if (!value || !/^\d+(,\d+)*$/.test(value)) throw new Error('--shots 需要用逗号分隔的镜号');
      ids = value.split(',').map(Number);
      if (new Set(ids).size !== ids.length) throw new Error('--shots 不可重复镜号');
    } else throw new Error('未知或重复参数：' + flags[i]);
  }
  if (mode === 'render' && ids) throw new Error('render 必须导出全片，不接受 --shots');
  if (mode === 'sample' && !ids) throw new Error('sample 必须用 --shots 显式选择连续镜头');
  return {mode, manifest: path.resolve(manifest), outputDir: path.resolve(outputDir), ids, fresh};
}

export function selectShots(lesson, {mode, ids}) {
  let startFrame = 0;
  const timeline = lesson.shots.map(shot => {
    const item = {shot, startFrame};
    startFrame += shot.frames;
    return item;
  });
  const selected = ids ? ids.map(id => {
    const item = timeline.find(item => item.shot.id === id);
    if (!item) throw new Error('不存在镜号 ' + id);
    return item;
  }) : timeline;
  if (mode === 'sample' && selected.some((item, i) => i > 0
    && (item.shot.id !== selected[i - 1].shot.id + 1
      || item.startFrame !== selected[i - 1].startFrame + selected[i - 1].shot.frames))) {
    throw new Error('样片镜号必须递增连续，且在原时间线上相邻');
  }
  return {selected, totalFrames: startFrame};
}

export function verifyStreams(streams, frames, fps, withAudio, expectedWidth = 1080, expectedHeight = 1920) {
  const video = streams.find(stream => stream.codec_type === 'video');
  const audio = streams.find(stream => stream.codec_type === 'audio');
  const rate = video?.avg_frame_rate?.split('/').map(Number);
  const duration = frames / fps;
  if (streams.length !== (withAudio ? 2 : 1) || video?.codec_name !== 'h264'
    || video.width !== expectedWidth || video.height !== expectedHeight || !['yuv420p', 'yuvj420p'].includes(video.pix_fmt)
    || !rate || Math.abs(rate[0] / rate[1] - fps) > 1e-6 || Number(video.nb_frames) !== frames
    || !Number.isFinite(Number(video.duration)) || Math.abs(Number(video.duration) - duration) > 1 / fps
    || (withAudio && (audio?.codec_name !== 'aac' || Number(audio.sample_rate) !== 48000
      || !Number.isFinite(Number(audio.duration)) || Math.abs(Number(audio.duration) - duration) > 1 / fps))) {
    const actual = streams.map(stream => Object.fromEntries(['codec_type', 'codec_name', 'width', 'height',
      'pix_fmt', 'avg_frame_rate', 'nb_frames', 'duration', 'sample_rate'].filter(key => stream[key] !== undefined)
      .map(key => [key, stream[key]])));
    throw new Error(`导出的视频帧数、画幅、帧率或声画时长与时间线不符；预期 ${JSON.stringify({frames, fps,
      width: expectedWidth, height: expectedHeight, duration, withAudio})}；实际 ${JSON.stringify(actual)}`);
  }
}

export async function environmentFingerprint(browserExecutable) {
  const fonts = [];
  for (const folder of ['/System/Library/Fonts', '/Library/Fonts', path.join(os.homedir(), 'Library/Fonts')]) {
    try { fonts.push([folder, await treeHash(folder)]); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  return {platform: process.platform, arch: process.arch, os: os.release(), node: process.version,
    cpu: os.cpus()[0]?.model, browserExecutable, browser: run(browserExecutable, ['--version']).trim(),
    browserSha256: await fileHash(browserExecutable), fonts,
    ffmpeg: run('ffmpeg', ['-version']), ffprobe: run('ffprobe', ['-version']),
    packages: await fileHash(path.join(project, 'package-lock.json'))};
}

export async function freePort(used) {
  for (;;) {
    const server = createServer();
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
    const port = server.address().port;
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    if (!used.has(port)) { used.add(port); return port; }
  }
}

export async function renderWithRetry(id, render) {
  for (let attempt = 1; ; attempt++) {
    try { return await render(); }
    catch (error) {
      if (attempt >= 3 || !/Visited .*but got no response|Target closed|单帧闪烁/u.test(error.message)) throw error;
      console.warn(`第 ${id} 镜将重新导出（${attempt + 1}/3）：${error.message}`);
    }
  }
}

async function publish(file, destination) {
  const staging = await mkdtemp(path.join(path.dirname(destination), '.knowly-output-'));
  try {
    const draft = path.join(staging, path.basename(destination));
    await copyFile(file, draft);
    await rename(draft, destination);
  } finally { await rm(staging, {recursive: true, force: true}); }
}

export async function main(args = process.argv.slice(2), preparedLesson) {
  const began = performance.now();
  const options = parseOptions(args);
  const lesson = preparedLesson ?? await readLesson(options.manifest, {mode: options.mode});
  const {selected, totalFrames} = selectShots(lesson, options);
  const {mode, outputDir, fresh} = options;
  const {fps, lessonNumber} = lesson;
  const browserExecutable = process.env.KNOWLY_CHROME
    || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  await stat(browserExecutable);
  const cacheDir = path.resolve(process.env.KNOWLY_RENDER_CACHE || path.join(project, '.cache/lesson-render'));
  await mkdir(outputDir, {recursive: true});
  const work = await mkdtemp(path.join(os.tmpdir(), 'knowly-lesson-'));
  let rendered = 0, hits = 0;
  const outputs = [];
  const browser = {browserExecutable, chromeMode: 'chrome-for-testing',
    onBrowserDownload: () => { throw new Error('请先安装 Chrome，或用 KNOWLY_CHROME 指定浏览器'); }};
  try {
    let audio;
    const audioFile = path.join(work, 'voice');
    if (mode !== 'boards') {
      if (!lesson.audio) throw new Error('带声样片和全片需要 manifest.audio 指向已锁定的完整配音');
      await copyFile(lesson.audio, audioFile);
      if (lesson.audioSha256 && await fileHash(audioFile) !== lesson.audioSha256) {
        throw new Error('录音已变更，请使用与时间线同一版的音轨');
      }
      audio = probe(audioFile).find(stream => stream.codec_type === 'audio');
      if (!audio || !Number.isFinite(Number(audio.duration))
        || Math.abs(Number(audio.duration) - totalFrames / fps) > 1 / fps + 1e-6) {
        throw new Error('已锁定配音时长必须与全课时间线一致（允许一帧误差）');
      }
    }
    const {bundle} = await import('@remotion/bundler');
    const {renderMedia, renderStill, selectComposition} = await import('@remotion/renderer');
    const publicDir = path.join(work, 'public');
    await mkdir(publicDir);
    const [serveUrl, environment] = await Promise.all([
      bundle({entryPoint: path.join(source, 'entry.jsx'), rootDir: project,
        outDir: path.join(work, 'bundle'), publicDir, enableCaching: !fresh}),
      environmentFingerprint(browserExecutable),
    ]);
    const common = {version: 1, bundle: await treeHash(serveUrl), environment,
      runner: await fileHash(fileURLToPath(import.meta.url)), helper: await fileHash(path.join(source, 'cache.mjs')),
      glitchCheck: await fileHash(path.resolve(source, '../../.agents/skills/knowly-video-production/scripts/check-single-frame-glitches.mjs')),
      settings: mode === 'boards' ? {imageFormat: 'png'} : mediaSettings, width: 1080, height: 1920};
    const usedPorts = new Set();
    const parts = [];
    for (const [index, item] of selected.entries()) {
      const {shot, startFrame} = item;
      const inputProps = {shot, lessonNumber, fps, totalShots: lesson.totalShots ?? lesson.shots.length,
        startFrame: startFrame + lesson.gridOffset};
      const extension = mode === 'boards' ? 'png' : 'mp4';
      const key = digest({common, inputProps, kind: extension, frame: mode === 'boards' ? shot.boardFrame : null});
      const destination = path.join(work, `shot-${index}.${extension}`);
      const result = await renderWithRetry(shot.id, () => cachedArtifact({cacheDir, key, extension, destination, fresh,
        produce: async output => {
          const composition = await selectComposition({serveUrl, id: 'KnowlyShot', inputProps, ...browser,
            port: await freePort(usedPorts)});
          if (composition.width !== 1080 || composition.height !== 1920 || composition.fps !== fps
            || composition.durationInFrames !== shot.frames) throw new Error('KnowlyShot 合成规格与分镜不符');
          const base = {serveUrl, composition, inputProps, ...browser, port: await freePort(usedPorts)};
          if (mode === 'boards') await renderStill({...base, imageFormat: 'png', frame: shot.boardFrame, output});
          else await renderMedia({...base, ...mediaSettings, outputLocation: output});
        },
        validate: async output => {
          if (mode === 'boards') {
            const png = await readFile(output);
            if (png.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a'
              || png.readUInt32BE(16) !== 1080 || png.readUInt32BE(20) !== 1920) throw new Error('分镜 PNG 画幅不符');
          } else {
            verifyStreams(probe(output), shot.frames, fps, false);
            const glitches = singleFrameGlitches(output);
            if (glitches.length) throw new Error(`第 ${shot.id} 镜有单帧闪烁 ${glitches.join('、')}，未写入缓存`);
          }
        }}));
      if (result.hit) hits++; else rendered++;
      console.log(`第 ${shot.id} 镜：${result.hit ? '缓存命中' : '已渲染'}（${mode === 'boards' ? '分镜帧 ' + shot.boardFrame : shot.frames + ' 帧'}）`);
      parts.push({...item, key, file: destination});
      if (mode === 'boards') {
        const target = path.join(outputDir, `Knowly-${String(lessonNumber).padStart(2, '0')}-分镜-${String(shot.id).padStart(2, '0')}.png`);
        await publish(destination, target);
        outputs.push(target);
      }
    }
    if (mode !== 'boards') {
      const frames = selected.reduce((sum, item) => sum + item.shot.frames, 0);
      const result = path.join(work, 'result.mp4');
      const key = digest({common, kind: 'joined', fps, frames, offset: selected[0].startFrame,
        parts: await Promise.all(parts.map(part => fileHash(part.file))),
        voice: await fileHash(audioFile), totalFrames});
      const film = await cachedArtifact({cacheDir, key, extension: 'mp4', destination: result, fresh,
        produce: async result => {
          const list = path.join(work, 'parts.txt');
          await writeFile(list, parts.map(part => `file '${path.basename(part.file)}'\nduration ${part.shot.frames / fps}\n`).join(''));
          const offset = selected[0].startFrame / fps;
          const duration = frames / fps;
          const wholeAudio = offset === 0 && frames === totalFrames && audio.codec_name === 'aac'
            && audio.sample_rate === '48000' && Number(audio.start_time) === 0
            && Math.abs(Number(audio.duration) - duration) <= 1 / 48000;
          const voice = wholeAudio ? ['-map', '1:a:0', '-c:a', 'copy'] : [
            '-filter_complex', `[1:a:0]atrim=start=${offset}:end=${offset + duration},asetpts=PTS-STARTPTS,apad,atrim=duration=${duration}[voice]`,
            '-map', '[voice]', '-c:a', 'aac', '-aac_pns', '0', '-ar', '48000', '-b:a', '144k',
          ];
          ffmpeg(['-f', 'concat', '-safe', '0', '-auto_convert', '0', '-i', list, '-i', audioFile,
            '-map', '0:v:0', '-c:v', 'copy', ...voice, '-video_track_timescale', String(fps * 3000),
            '-movie_timescale', '48000', '-movflags', '+faststart', result]);
        },
        validate: async result => {
          verifyStreams(probe(result), frames, fps, true);
          const glitches = singleFrameGlitches(result);
          if (glitches.length) {
            let from = 0;
            for (const part of parts) {
              if (glitches.some(frame => from - 1 <= frame && frame <= from + part.shot.frames)) {
                await rm(path.join(cacheDir, part.key), {recursive: true, force: true});
              }
              from += part.shot.frames;
            }
            throw new Error(`拼接成片有单帧闪烁 ${glitches.join('、')}，相关镜头缓存已失效，未更新输出`);
          }
        }});
      console.log(film.hit ? '复用已核验的成片，SHA-256 一致' : '已拼接并核验成片');
      const label = mode === 'render' ? '流水线重导审片' : `流水线样片-${selected.map(item => item.shot.id).join('-')}`;
      const target = path.join(outputDir, `Knowly-第${String(lessonNumber).padStart(2, '0')}课-${label}.mp4`);
      await publish(result, target);
      outputs.push(target);
    }
    if (!preparedLesson) for (const output of outputs) console.log(output);
    console.log(`完成：渲染 ${rendered} 镜，缓存命中 ${hits} 镜，总耗时 ${((performance.now() - began) / 1000).toFixed(2)} 秒`);
    return {rendered, hits, outputs};
  } finally { await rm(work, {recursive: true, force: true}); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exit(1); });
}
