import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {copyFile, mkdir, mkdtemp, readFile, rename, rm, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {cachedArtifact, digest, fileHash, treeHash} from '../../lesson/cache.mjs';
import {subtitles} from '../../lesson/cli.mjs';
import {freePort, renderWithRetry, verifyStreams} from '../../lesson/render.mjs';
import {singleFrameGlitches} from '../../../.agents/skills/knowly-video-production/scripts/check-single-frame-glitches.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(here, '../..');
const root = path.dirname(project);
const lesson = path.join(root, 'lessons', path.basename(here));
const voiceFile = path.join(here, 'liufei-paced-voice.m4a');
const audioFile = path.join(here, 'liufei-paced-mix.m4a');
const mixProofFile = path.join(here, 'liufei-mix-verification.json');
const timingFile = path.join(here, 'liufei-paced-timing.json');
const output = path.join(root, 'dist/Knowly-第14课-刘飞2.0-紧凑版审片.mp4');
const outputSrt = path.join(lesson, '中文字幕-刘飞2.0紧凑版.srt');
const outputReport = path.join(here, 'liufei-paced-render-verification.json');
const cache = path.join(project, '.cache/lesson-render/14-liufei-paced');
const fps = 30;
const run = (cmd, args) => execFileSync(cmd, args, {maxBuffer: 256 * 1024 * 1024});
const ffmpeg = args => run('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...args]);
const probe = (file, ...args) => JSON.parse(run('ffprobe', ['-v', 'error', ...args, '-of', 'json', file]));
const jsonText = value => JSON.stringify(value, null, 2) + '\n';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const packets = (file, stream) => probe(file, '-select_streams', stream, '-show_packets',
  '-show_entries', 'packet=pts,dts,duration,size,data_hash', '-show_data_hash', 'sha256').packets;
const imagesByName = {document: 'document', settings: 'settings', viewBefore: 'view-before',
  viewChunks: 'view-chunks', boundary100: 'boundary-100', boundary300: 'boundary-300',
  entire512: 'entire-512', overlap100: 'overlap-100'};

export function validateTiming(timing) {
  assert.equal(timing.fps, fps);
  assert.equal(timing.model, 'doubao-seed-audio-1-5-261128');
  assert.equal(timing.speaker, 'zh_male_liufei_uranus_bigtts');
  assert.equal(timing.audio, path.basename(voiceFile));
  assert.match(timing.audioSha256, /^[a-f0-9]{64}$/);
  assert.equal(timing.shots.length, 23);
  let cursor = 0;
  for (const [index, shot] of timing.shots.entries()) {
    assert.equal(shot.id, index + 1);
    assert.equal(shot.from, cursor);
    assert.ok(Number.isInteger(shot.length) && shot.length > 0);
    assert.ok(typeof shot.title === 'string' && shot.title.trim());
    assert.ok(Number.isInteger(shot.gridFrom));
    let end = 0;
    for (const cue of shot.cues) {
      assert.ok(Number.isInteger(cue.from) && Number.isInteger(cue.to) && cue.from >= end
        && cue.to > cue.from && cue.to <= shot.length && typeof cue.text === 'string' && cue.text.trim(),
      '字幕重叠或越界：' + shot.id);
      end = cue.to;
    }
    assert.ok(shot.events && Object.values(shot.events).every(n => Number.isInteger(n) && n >= 0 && n < shot.length));
    cursor += shot.length;
  }
  assert.equal(cursor, timing.frames);
  assert.ok(['remember', 'evidence', 'restore', 'limit', 'under', 'split']
    .every(key => Number.isInteger(timing.shots[0].events[key])));
  assert.equal(timing.shots[2].showSourceOnEntry, true);
  assert.ok(timing.shots[16].reading?.includes('只查当前文件夹'));
  return timing;
}

const chapters = timing => [';FFMETADATA1', 'title=知识库实战学习 · 第 14 课《Chunking 策略》',
  ...timing.shots.flatMap(s => ['[CHAPTER]', 'TIMEBASE=1/90000', 'START=' + s.from * 3000,
    'END=' + (s.from + s.length) * 3000, 'title=' + s.title.replace(/[\\=;#\n]/gu, '\\$&')]),
].join('\n') + '\n';

async function inputs(withMix = true) {
  const bytes = await readFile(timingFile);
  const timing = validateTiming(JSON.parse(bytes));
  const approvedScript = (await readFile(path.join(lesson, '分镜/知笺版/口播分镜映射.txt'), 'utf8'))
    .trim().split(/\n\s*\n/u);
  assert.deepEqual(timing.shots.map(shot => shot.cues.map(cue => cue.text).join('')), approvedScript,
    '字幕原句偏离确认口播');
  assert.equal(await fileHash(voiceFile), timing.audioSha256, '干声和时轴不是同一版');
  const mixProof = withMix ? JSON.parse(await readFile(mixProofFile, 'utf8')) : null;
  if (withMix) {
    assert.equal(mixProof.voiceSha256, timing.audioSha256, '混音使用的干声与时轴不是同一版');
    assert.equal(await fileHash(audioFile), mixProof.mixSha256, '混音与混音核验记录不是同一版');
  }
  const streams = probe(withMix ? audioFile : voiceFile, '-show_streams').streams;
  assert.equal(streams.length, 1);
  const [audio] = streams;
  assert.equal(audio.codec_name, 'aac');
  assert.equal(audio.sample_rate, '48000');
  assert.equal(audio.start_pts, 0);
  assert.equal(audio.time_base, '1/48000');
  assert.equal(audio.duration_ts, timing.frames * 1600);
  const images = Object.fromEntries(await Promise.all(Object.entries(imagesByName).map(async ([key, name]) => {
    const png = await readFile(path.join(here, 'capture/notes/stills', name + '.png'));
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    return [key, 'data:image/png;base64,' + png.toString('base64')];
  })));
  return {timing, images, mixProof, mixProofSha256: withMix ? await fileHash(mixProofFile) : null,
    timingSha256: hash(bytes)};
}

async function render(input, work, stills) {
  const [{bundle}, {renderMedia, renderStill, selectComposition}] = await Promise.all([
    import('@remotion/bundler'), import('@remotion/renderer'),
  ]);
  const publicDir = path.join(work, 'public');
  await mkdir(publicDir);
  const serveUrl = await bundle({entryPoint: path.join(here, 'liufei-paced-entry.jsx'), rootDir: project,
    publicDir, outDir: path.join(work, 'bundle'), enableCaching: false});
  const browser = {browserExecutable: process.env.KNOWLY_CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    chromeMode: 'chrome-for-testing', onBrowserDownload: () => { throw new Error('需要本机 Chrome'); }};
  const ports = new Set();
  const inputProps = {sample: input.timing, images: input.images};
  const composition = await selectComposition({serveUrl, id: 'Knowly14-LiufeiPaced', inputProps,
    ...browser, port: await freePort(ports)});
  const options = {serveUrl, composition, inputProps, ...browser};
  const encoding = {codec: 'h264', crf: 17, pixelFormat: 'yuv420p', concurrency: 4, muted: true};
  const common = digest({bundle: await treeHash(serveUrl), images: input.images, encoding,
    browser: await fileHash(browser.browserExecutable)});
  const files = [];
  if (stills) await mkdir(stills, {recursive: true});
  for (const shot of input.timing.shots) {
    const label = String(shot.id).padStart(2, '0');
    if (stills) {
      await renderWithRetry(shot.id, async () => renderStill({...options, frame: shot.from + shot.length - 1,
        imageFormat: 'png', output: path.join(stills, label + '.png'), port: await freePort(ports)}));
      console.log('末帧 ' + label);
      continue;
    }
    const file = path.join(work, 'shot-' + label + '.mp4');
    const result = await renderWithRetry(shot.id, () => cachedArtifact({cacheDir: cache,
      key: digest({common, shot, frames: input.timing.frames}), extension: 'mp4', destination: file,
      produce: async destination => {
        console.log('渲染第 ' + label + ' 镜：' + shot.length + ' 帧。');
        const encoded = path.join(work, 'encoded-' + label + '.mp4');
        await renderMedia({...options, ...encoding, outputLocation: encoded,
          frameRange: [shot.from, shot.from + shot.length - 1], port: await freePort(ports)});
        ffmpeg(['-i', encoded, '-map', '0:v:0', '-c:v', 'copy', '-video_track_timescale', '90000', destination]);
        await rm(encoded, {force: true});
      },
      validate: async destination => {
        verifyStreams(probe(destination, '-show_streams').streams, shot.length, fps, false);
        const glitches = singleFrameGlitches(destination);
        assert.deepEqual(glitches, [], '单帧闪烁：' + glitches.join('、'));
      },
    }));
    if (result.hit) console.log('沿用第 ' + label + ' 镜无声缓存。');
    files.push(file);
  }
  return files;
}

async function verify(movie, input, srt, keyDir) {
  const {timing} = input;
  assert.equal(await fileHash(timingFile), input.timingSha256, '导出期间时轴变更');
  assert.equal(await fileHash(voiceFile), timing.audioSha256, '导出期间干声变更');
  assert.equal(await fileHash(audioFile), input.mixProof.mixSha256, '导出期间混音变更');
  assert.equal(await fileHash(mixProofFile), input.mixProofSha256, '导出期间混音核验记录变更');
  const meta = probe(movie, '-count_frames', '-show_streams', '-show_chapters');
  const media = meta.streams.filter(s => s.codec_type === 'video' || s.codec_type === 'audio');
  verifyStreams(media, timing.frames, fps, true);
  assert.equal(media.filter(s => s.codec_type === 'audio').length, 1);
  assert.equal(Number(media.find(s => s.codec_type === 'video').nb_read_frames), timing.frames);
  assert.equal(meta.chapters.length, 23);
  meta.chapters.forEach((chapter, index) => {
    const shot = timing.shots[index];
    assert.equal(chapter.tags.title, shot.title);
    assert.ok(Math.abs(Number(chapter.start_time) - shot.from / fps) <= .001);
    assert.ok(Math.abs(Number(chapter.end_time) - (shot.from + shot.length) / fps) <= .001);
  });
  const videoPackets = packets(movie, 'v:0');
  assert.deepEqual(videoPackets.map(p => p.pts).sort((a, b) => a - b),
    Array.from({length: timing.frames}, (_, index) => index * 3000));
  const sourcePackets = packets(audioFile, 'a:0');
  assert.deepEqual(packets(movie, 'a:0'), sourcePackets, 'AAC 包与时钟发生变化');
  const pcm = {};
  for (const type of ['s16le', 's32le']) {
    const decode = file => ffmpeg(['-xerror', '-i', file, '-map', '0:a:0', '-c:a', 'pcm_' + type, '-f', type, '-']);
    const before = decode(audioFile);
    const after = decode(movie);
    assert.ok(before.equals(after), type + ' 完整解码音频不同');
    pcm[type] = {identical: true, bytes: after.length, sha256: hash(after)};
  }
  ffmpeg(['-xerror', '-i', movie, '-map', '0:v:0', '-map', '0:a:0', '-f', 'null', '-']);
  const glitches = singleFrameGlitches(movie);
  assert.deepEqual(glitches, [], '最终 MP4 单帧闪烁：' + glitches.join('、'));
  const beepCheck = JSON.parse(run('python3', ['-B', path.join(here, 'check_beeps.py'), movie]));
  assert.equal(await readFile(srt, 'utf8'), subtitles(timing.shots.map(shot => ({shot, startFrame: shot.from})), fps));
  await mkdir(keyDir, {recursive: true});
  const requested = timing.shots.flatMap(shot => [
    {name: String(shot.id).padStart(2, '0') + '-end', frame: shot.from + shot.length - 1},
    ...Object.entries(shot.events).filter(([event]) => [1, 3, 8, 10, 15, 17, 18, 21, 22].includes(shot.id))
      .flatMap(([event, at]) => [at - 1, at, Math.min(shot.length - 1, at + 24)]
        .filter(frame => frame >= 0).map(frame => ({name: `${shot.id}-${event}-${frame}`, frame: shot.from + frame}))),
  ]);
  const keyframes = [];
  for (const request of requested) {
    const destination = path.join(keyDir, request.name + '.jpg');
    ffmpeg(['-ss', (request.frame / fps).toFixed(8), '-i', movie, '-frames:v', '1', '-q:v', '2', destination]);
    keyframes.push({...request, file: path.relative(root, destination), sha256: await fileHash(destination)});
  }
  return {model: timing.model, speaker: timing.speaker, fps, frames: timing.frames,
    duration: timing.frames / fps, chapters: 23, captions: timing.shots.flatMap(s => s.cues).length,
    decodedVideoFrames: timing.frames, audioStreamCount: 1, audioSource: path.relative(root, audioFile),
    voiceSource: path.relative(root, voiceFile), voiceSha256: timing.audioSha256,
    mixSha256: input.mixProof.mixSha256, mixVerificationSha256: input.mixProofSha256,
    mixVerification: input.mixProof, audioPackets: sourcePackets.length, audioPacketsUnchanged: true, pcm,
    timingSha256: input.timingSha256, movieSha256: await fileHash(movie), srtSha256: await fileHash(srt),
    fullDecode: true, singleFrameGlitches: glitches, beepCheck,
    visualSource: '本地源组件和真实 WeKnora 截图，逐镜无声重绘',
    keyframes};
}

async function main(args) {
  const stills = args[0] === '--stills' && args.length === 2 ? path.resolve(args[1]) : null;
  const visuals = args.length === 1 && args[0] === '--visuals';
  assert.ok(args.length === 0 || stills || visuals,
    '用法：node render-liufei-paced.mjs [--stills <目录> | --visuals]');
  const input = await inputs(!stills && !visuals);
  const work = await mkdtemp(path.join(os.tmpdir(), 'knowly14-liufei-paced-'));
  console.log('工作目录：' + work);
  try {
    // 所有正式重导都先打包真实依赖；逐镜缓存键绑定完整 bundle 和所有 PNG。
    // 本次临时拼镜路径已移除，避免跳过平台回读、共用底板或图片的变更。
    const files = await render(input, work, stills);
    if (stills || visuals) return;
    const manifest = path.join(work, 'parts.txt');
    const metadata = path.join(work, 'chapters.txt');
    await writeFile(manifest, ['ffconcat version 1.0', ...files.flatMap((file, index) => {
      const shot = input.timing.shots[index];
      const micros = frame => Math.round(frame * 1_000_000 / fps);
      return ["file '" + path.basename(file) + "'", 'duration ' +
        ((micros(shot.from + shot.length) - micros(shot.from)) / 1_000_000).toFixed(6)];
    })].join('\n') + '\n');
    await writeFile(metadata, chapters(input.timing));
    const movie = path.join(work, 'full.mp4');
    ffmpeg(['-f', 'concat', '-safe', '1', '-auto_convert', '0', '-i', manifest, '-i', audioFile,
      '-i', metadata, '-map', '0:v:0', '-map', '1:a:0', '-map_metadata', '2', '-map_chapters', '2',
      '-c', 'copy', '-video_track_timescale', '90000', '-movie_timescale', '48000', '-movflags', '+faststart', movie]);
    const srt = path.join(work, 'full.srt');
    await writeFile(srt, subtitles(input.timing.shots.map(shot => ({shot, startFrame: shot.from})), fps));
    console.log('核验最终 MP4，抽取关键帧。');
    const report = await verify(movie, input, srt, path.join(cache, 'final-keyframes'));
    const proof = path.join(work, 'verification.json');
    await writeFile(proof, jsonText(report));
    for (const [source, target] of [[movie, output], [srt, outputSrt], [proof, outputReport]]) {
      const staged = target + '.pending';
      await copyFile(source, staged);
      await rename(staged, target);
      console.log(target);
    }
  } finally { await rm(work, {recursive: true, force: true}); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
