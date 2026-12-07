import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir, mkdtemp, readFile, realpath, rename, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import {cachedArtifact, digest, fileHash, treeHash} from '../../lesson/cache.mjs';
import {subtitles} from '../../lesson/cli.mjs';
import {environmentFingerprint, freePort, renderWithRetry, verifyStreams} from '../../lesson/render.mjs';
import {singleFrameGlitches} from '../../../.agents/skills/knowly-video-production/scripts/check-single-frame-glitches.mjs';

const filename = fileURLToPath(import.meta.url);
const here = path.dirname(filename);
const project = path.resolve(here, '../..');
const root = path.dirname(project);
const lesson = path.join(root, 'lessons', path.basename(here));
const sampleStem = path.join(root, 'dist/样片/第14课/Knowly-第14课-WeKnora分块对照-带声样片-v2');
const output = path.join(root, 'dist/Knowly-第14课-Chunking策略-完整审片-v2.mp4');
const outputSrt = path.join(lesson, '中文字幕-完整审片-v2.srt');
const outputReport = path.join(here, 'full-render-verification-v2.json');
const newShots = [1, 2, 3, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];
const imageFiles = {
  boundary100: 'capture/notes/stills/boundary-100.png',
  boundary300: 'capture/notes/stills/boundary-300.png',
  entire512: 'capture/notes/stills/entire-512.png',
  overlap100: 'capture/notes/stills/overlap-100.png',
};
const fps = 30;
const frameTicks = 90000 / fps;
const frameSamples = 48000 / fps;
const encoding = {codec: 'h264', crf: 17, pixelFormat: 'yuv420p', concurrency: 4, muted: true};
const usage = '用法：node video/episodes/14-chunking-strategies/render-full.mjs [--input <时轴目录>] [--stills <目录>] [--shots 2,15,17] [--cache <目录>] [--check-audio]';

function require(condition, message) {
  if (!condition) throw new Error(message);
}

function options(args) {
  const result = {input: here, cache: path.join(project, '.cache/lesson-render/14-full-v2')};
  for (let i = 0; i < args.length; i++) {
    const flag = args[i];
    if (flag === '--check-audio') {
      result.checkAudio = true;
      continue;
    }
    require(['--input', '--stills', '--cache', '--shots'].includes(flag) && args[i + 1] &&
      !args[i + 1].startsWith('--'), usage);
    const value = args[++i];
    if (flag === '--shots') {
      require(/^\d+(,\d+)*$/.test(value), usage);
      result.shots = value.split(',').map(Number);
      require(new Set(result.shots).size === result.shots.length && result.shots.every(id => newShots.includes(id)), usage);
    } else result[flag.slice(2)] = path.resolve(value);
  }
  return result;
}

const run = (command, args, options = {}) => execFileSync(command, args, {
  maxBuffer: 96 * 1024 * 1024, ...options,
});
const ffmpeg = args => run('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...args]);
const json = async file => JSON.parse(await readFile(file, 'utf8'));
const probe = (file, ...args) => JSON.parse(run('ffprobe', ['-v', 'error', ...args, '-of', 'json', file]));
const metadata = (file, count = false) => probe(file, ...(count ? ['-count_frames'] : []),
  '-show_streams', '-show_chapters', '-show_data_hash', 'sha256');
const packets = (file, stream) => probe(file, '-select_streams', stream, '-show_packets',
  '-show_entries', 'packet=pts,dts,duration,data_hash', '-show_data_hash', 'sha256').packets;
const textHash = data => createHash('sha256').update(data).digest('hex');
const videoStream = media => media.streams.find(stream => stream.codec_type === 'video');
const audioStream = media => media.streams.find(stream => stream.codec_type === 'audio');
const localSrt = timing => subtitles(timing.shots.map(shot => ({shot, startFrame: shot.from})), fps);

async function loadInputs(directory) {
  const sampleTiming = path.join(here, 'sample-timing-v2.json');
  const fullTiming = path.join(directory, 'full-timing-v2.json');
  const [timingBytes, referenceBytes, report, approvedScript] = await Promise.all([
    readFile(fullTiming), readFile(sampleTiming),
    json(sampleStem + '-verification.json'),
    readFile(path.join(lesson, '分镜/知笺版/口播分镜映射.txt'), 'utf8'),
  ]);
  const timing = JSON.parse(timingBytes);
  const reference = JSON.parse(referenceBytes);
  require(timing.fps === fps && timing.shots?.length === 23 && timing.samples?.length === 1
    && reference.fps === fps && Number.isInteger(reference.frames) && reference.frames > 0
    && isDeepStrictEqual(reference.shots?.map(shot => shot.id), [4, 5, 6, 7, 8, 9, 10, 11])
    && report.fps === fps && report.frames === reference.frames
    && report.timingSha256 === textHash(referenceBytes) && report.audioSha256 === reference.audioSha256,
  '需要完整的 23 镜时间线和已核验的 v2 第 04–11 镜');
  require(timing.model && timing.speaker && timing.model === reference.model && timing.speaker === reference.speaker
    && reference.model === report.model && reference.speaker === report.speaker, '全片与 v2 样片配音型号或音色不同');
  require(timing.sources?.length === 23
    && isDeepStrictEqual(timing.sources.slice(3, 11), reference.sources), '全片与 v2 样片原声来源不同');
  const narration = approvedScript.trim().split(/\n\s*\n/u);
  require(narration.length === 23, '确认口播不是 23 段');
  let cursor = 0;
  for (const [index, shot] of timing.shots.entries()) {
    require(shot.id === index + 1 && shot.from === cursor && Number.isInteger(shot.length) && shot.length > 0
      && Number.isInteger(shot.gridFrom)
      && typeof shot.title === 'string' && shot.title.trim(),
    '第 ' + (index + 1) + ' 镜编号、标题或起止帧无效');
    let cueEnd = 0;
    for (const cue of shot.cues) {
      require(Number.isInteger(cue.from) && Number.isInteger(cue.to)
        && cue.from >= cueEnd && cue.to > cue.from && cue.to <= shot.length
        && typeof cue.text === 'string' && cue.text.trim(),
      '第 ' + shot.id + ' 镜字幕重叠、为空或越界');
      cueEnd = cue.to;
    }
    require(shot.cues.map(cue => cue.text).join('') === narration[index],
      '第 ' + shot.id + ' 镜字幕与确认口播不同');
    require(shot.events && Object.values(shot.events).every(frame => Number.isInteger(frame)
      && frame >= 0 && frame < shot.length), '第 ' + shot.id + ' 镜画面时标越界');
    const source = timing.sources[index];
    require(source.scene === shot.id && source.model === timing.model && source.speaker === timing.speaker
      && source.sha256 === shot.sourceSha256 && /^[a-f0-9]{64}$/.test(source.sha256)
      && typeof source.logId === 'string' && source.logId.trim(),
    '第 ' + shot.id + ' 镜原声与时间线不符');
    cursor += shot.length;
  }
  require(cursor === timing.frames, '完整时轴总长与镜头相加不同');
  const sample = timing.samples[0];
  const sampleMovie = path.resolve(root, sample.movie);
  const sampleSrt = path.resolve(root, sample.srt);
  const audio = path.join(directory, 'full-audio-v2.m4a');
  require(timing.audio === path.basename(audio) && sampleMovie === sampleStem + '.mp4'
    && sampleSrt === sampleStem + '.srt' && sample.from === timing.shots[3].from
    && sample.from % 16 === 0 && sample.frames === reference.frames,
  'v2 样片来源、接入帧或音轨不符');
  const [sampleHash, referenceSrtHash, audioHash, originalSrt] = await Promise.all([
    fileHash(sampleMovie), fileHash(sampleSrt), fileHash(audio), readFile(sampleSrt, 'utf8'),
  ]);
  require(sampleHash === sample.movieSha256 && sampleHash === report.mp4Sha256 &&
    referenceSrtHash === sample.srtSha256 && referenceSrtHash === report.srtSha256 &&
    audioHash === timing.audioSha256 && originalSrt === localSrt(reference),
  'v2 样片、字幕或配音与记录的 SHA-256 不同');
  for (const shot of reference.shots) {
    const matched = timing.shots[shot.id - 1];
    const unchanged = ['length', 'speechEnd', 'pauseFrames', 'events', 'cues', 'sourceSha256'];
    require(matched.id === shot.id && matched.from === sample.from + shot.from
      && matched.gridFrom === shot.from && unchanged.every(key => isDeepStrictEqual(matched[key], shot[key])),
    '样片第 ' + shot.id + ' 镜的画面、停顿或字幕时标有变化');
  }
  require(timing.shots[11].from === sample.from + sample.frames, '第12镜必须紧接样片');
  const sampleMedia = metadata(sampleMovie);
  verifyStreams(sampleMedia.streams, reference.frames, fps, true);
  return {timing, sample, sampleMedia, sampleMovie, audio, audioHash,
    timingSha256: textHash(timingBytes), referenceSrtHash, sampleHash,
    sampleSubtitles: reference.shots.flatMap(shot => shot.cues).length};
}

function assertAudio(stream, samples) {
  require(stream?.codec_name === 'aac' && stream.sample_rate === '48000' && stream.channels === 1
    && stream.time_base === '1/48000' && stream.start_pts === 0 && stream.duration_ts === samples,
  'AAC 必须从零起点开始，精确覆盖时钟，且为 48 kHz 单声道');
}

function decodeSamples(file, offset, count, format) {
  return ffmpeg(['-xerror', '-i', file, '-map', '0:a:0',
    '-af', 'atrim=start_sample=' + offset + ':end_sample=' + (offset + count),
    '-c:a', 'pcm_' + format, '-f', format, 'pipe:1']);
}

export function verifySampleAudio(movie, master, from, frames, totalFrames) {
  const reference = audioStream(metadata(movie));
  const outputAudio = audioStream(metadata(master));
  const offset = from * frameSamples;
  const count = frames * frameSamples;
  assertAudio(reference, count);
  assertAudio(outputAudio, totalFrames * frameSamples);
  require(reference.extradata_hash === outputAudio.extradata_hash, '样片 AAC 解码配置出现变化');
  const before = packets(movie, 'a:0');
  const after = new Map(packets(master, 'a:0').map(packet => [packet.pts, packet]));
  const changes = [];
  for (const [index, packet] of before.entries()) {
    const moved = after.get(packet.pts + offset);
    require(moved?.data_hash === packet.data_hash && moved.dts === packet.dts + offset,
      '样片 AAC 第 ' + index + ' 包的内容或 PTS/DTS 有变化');
    if (moved.duration !== packet.duration) {
      require(index === before.length - 1 && moved.duration === 1024 && packet.duration < 1024,
        '样片 AAC 非末包时长有变化');
      changes.push({sourceSamples: packet.duration, fullSamples: moved.duration});
    }
  }
  const pcm = {};
  for (const [format, bytes] of [['s16le', 2], ['s32le', 4]]) {
    const original = decodeSamples(movie, 0, count, format);
    const shifted = decodeSamples(master, offset, count, format);
    require(original.length === count * bytes && shifted.length === original.length,
      '样片原声或接入后实际解码样本数量不符');
    pcm[format] = {
      samplesCompared: count, identical: original.equals(shifted),
      referenceSha256: textHash(original), shiftedSha256: textHash(shifted),
    };
  }
  require(pcm.s16le.identical, '整课中实际听到的样片 16 位 PCM 与 v2 样片不同');
  return {packetsCompared: before.length, includesPreroll: before[0].pts < 0,
    ptsDtsOffsetSamples: offset, terminalContainerDuration: changes, pcm};
}

export async function renderNewShots(inputs, settings, work) {
  const {timing, sampleMedia} = inputs;
  const available = settings.shots ?? newShots;
  const sample = {...timing, shots: timing.shots.filter(shot => newShots.includes(shot.id))};
  const images = Object.fromEntries(await Promise.all(Object.entries(imageFiles).map(async ([key, file]) => {
    const bytes = await readFile(path.join(here, file));
    require(bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a', '截图不是 PNG：' + file);
    return [key, 'data:image/png;base64,' + bytes.toString('base64')];
  })));
  const browser = {
    browserExecutable: process.env.KNOWLY_CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    chromeMode: 'chrome-for-testing', onBrowserDownload: () => { throw new Error('需要已安装的 Chrome'); },
  };
  const [{bundle}, {renderMedia, renderStill, selectComposition}] = await Promise.all([
    import('@remotion/bundler'), import('@remotion/renderer'),
  ]);
  const publicDir = path.join(work, 'public');
  await mkdir(publicDir);
  const [serveUrl, environment] = await Promise.all([
    bundle({entryPoint: path.join(here, 'full-entry.jsx'), rootDir: project,
      outDir: path.join(work, 'bundle'), publicDir, enableCaching: false}),
    environmentFingerprint(browser.browserExecutable),
  ]);
  const common = digest({encoding, environment, bundle: await treeHash(serveUrl), images,
    runner: await fileHash(filename)});
  const inputProps = {sample, images};
  const ports = new Set();
  const composition = await selectComposition({serveUrl, id: 'Knowly14-FullNewShots', inputProps,
    ...browser, port: await freePort(ports)});
  require(composition.width === 1080 && composition.height === 1920 &&
    composition.fps === fps && composition.durationInFrames === timing.frames, '新镜合成规格与时间线不符');
  const files = new Map();
  for (const shot of sample.shots.filter(shot => available.includes(shot.id))) {
    const label = String(shot.id).padStart(2, '0');
    const renderArgs = {serveUrl, composition, inputProps, ...browser};
    if (settings.stills) {
      const still = path.join(settings.stills, label + '.png');
      await renderWithRetry(shot.id, async () => renderStill({...renderArgs, frame: shot.from+shot.length-1,
        imageFormat: 'png', output: still, port: await freePort(ports)}));
      console.log('第 ' + label + ' 镜末帧：' + still);
      continue;
    }
    const file = path.join(work, 'shot-' + label + '.mp4');
    const encoded = path.join(work, 'encoded-' + label + '.mp4');
    const key = digest({common, shot});
    const result = await renderWithRetry(shot.id, () => cachedArtifact({
      cacheDir: settings.cache, key, extension: 'mp4', destination: file,
      produce: async outputFile => {
        console.log('渲染第 ' + label + ' 镜，' + shot.length + ' 帧。');
        await renderMedia({...renderArgs, ...encoding, outputLocation: encoded,
          frameRange: [shot.from, shot.from + shot.length - 1], port: await freePort(ports)});
        ffmpeg(['-i', encoded, '-map', '0:v:0', '-c:v', 'copy', '-video_track_timescale', '90000', outputFile]);
        await rm(encoded, {force: true});
      },
      validate: async outputFile => {
        const meta = metadata(outputFile);
        verifyStreams(meta.streams, shot.length, fps, false);
        require(videoStream(meta).extradata_hash === videoStream(sampleMedia).extradata_hash,
          '第 ' + label + ' 镜与样片的 H.264 解码参数不同');
        const glitches = singleFrameGlitches(outputFile);
        if (glitches.length) throw new Error('单帧闪烁：' + glitches.join('、'));
      },
    }));
    if (result.hit) console.log('第 ' + label + ' 镜沿用缓存。');
    files.set(shot.id, file);
  }
  return files;
}

const ffmetadata = timing => [';FFMETADATA1', 'title=知识库实战学习 · 第 14 课《Chunking 策略》',
  ...timing.shots.flatMap(shot => ['[CHAPTER]', 'TIMEBASE=1/90000', 'START=' + shot.from*frameTicks,
    'END=' + (shot.from + shot.length)*frameTicks, 'title=' + shot.title.replace(/[\\=;#\n]/gu, '\\$&')]),
].join('\n') + '\n';

export function verifySampleVideo(movie, full, from, frames, totalFrames) {
  const reference = videoStream(metadata(movie));
  const encoded = videoStream(metadata(full, true));
  require(reference.extradata_hash === encoded.extradata_hash &&
    reference.time_base === '1/90000' && encoded.time_base === '1/90000'
    && encoded.start_pts === 0 && encoded.duration_ts === totalFrames * frameTicks
    && Number(encoded.nb_read_frames) === totalFrames,
  '全片的解码参数、起止时钟或解码帧数有变化');
  const before = packets(movie, 'v:0');
  const all = packets(full, 'v:0');
  const after = all.slice(from, from + frames);
  const offset = from * frameTicks;
  require(before.length === frames && after.length === frames && all.length === totalFrames
    && all.map(packet => packet.pts).sort((a, b) => a - b).every((pts, index) => pts === index * frameTicks),
  '全片显示时间戳有重复、空档或缺少样片包');
  for (let index = 0; index < before.length; index++) {
    const [first, last] = [before[index], after[index]];
    require(first.data_hash === last.data_hash && first.pts + offset === last.pts
      && first.dts + offset === last.dts && first.duration === last.duration,
    '样片 H.264 第 ' + index + ' 包的内容、PTS/DTS 或时长有变化');
  }
  return {packetsCompared: before.length, ptsDtsOffsetFrames: from, decodedFrames: Number(encoded.nb_read_frames)};
}

async function assemble(inputs, files, work) {
  const {timing, sample, audio, sampleMovie} = inputs;
  const sampledVideo = path.join(work, 'sample-v2-video.mp4');
  ffmpeg(['-i', sampleMovie, '-map', '0:v:0', '-c:v', 'copy', '-video_track_timescale', '90000', sampledVideo]);
  const parts = [];
  for (const shot of timing.shots) {
    if (shot.id === 4) parts.push({from: shot.from, length: sample.frames, file: sampledVideo});
    if (files.has(shot.id)) parts.push({...shot, file: files.get(shot.id)});
  }
  let cursor = 0;
  const list = ['ffconcat version 1.0'];
  for (const part of parts) {
    require(part.from === cursor, '完整视频拼接区间不连续');
    const next = cursor + part.length;
    const micros = Math.round(next*1_000_000/fps) - Math.round(cursor*1_000_000/fps);
    list.push("file '" + path.basename(part.file) + "'", 'duration ' + (micros/1_000_000).toFixed(6));
    cursor = next;
  }
  require(cursor === timing.frames, '拼接区间与整片长度不同');
  const manifest = path.join(work, 'parts.txt');
  const chapters = path.join(work, 'chapters.txt');
  const movie = path.join(work, 'full.mp4');
  await Promise.all([writeFile(manifest, list.join('\n') + '\n'), writeFile(chapters, ffmetadata(timing))]);
  console.log('封装整片并核对 v2 样片。');
  ffmpeg(['-f', 'concat', '-safe', '1', '-auto_convert', '0', '-i', manifest, '-i', audio,
    '-f', 'ffmetadata', '-i', chapters, '-map', '0:v:0', '-map', '1:a:0', '-map_metadata', '2', '-map_chapters', '2',
    '-c', 'copy', '-video_track_timescale', '90000', '-movie_timescale', '48000', '-movflags', '+faststart', movie]);
  const meta = metadata(movie);
  verifyStreams(meta.streams.filter(stream => ['video', 'audio'].includes(stream.codec_type)), timing.frames, fps, true);
  require(meta.chapters?.length === timing.shots.length && meta.chapters.every((chapter, index) => {
    const shot = timing.shots[index];
    return chapter.tags?.title === shot.title && Math.abs(Number(chapter.start_time)-shot.from/fps) <= 0.001001
      && Math.abs(Number(chapter.end_time)-(shot.from+shot.length)/fps) <= 0.001001;
  }), '完整审片的章节名称或起止时刻与时轴不符');
  const sound = packets(movie, 'a:0');
  require(isDeepStrictEqual(sound, packets(audio, 'a:0')), '封装改变了整课 AAC 包或时钟');
  const sampleAudio = verifySampleAudio(sampleMovie, movie, sample.from, sample.frames, timing.frames);
  const sampleVideo = verifySampleVideo(sampleMovie, movie, sample.from, sample.frames, timing.frames);
  ffmpeg(['-xerror', '-i', movie, '-map', '0:v:0', '-map', '0:a:0', '-f', 'null', 'pipe:1']);
  const glitches = singleFrameGlitches(movie);
  require(!glitches.length, '完整审片存在单帧闪烁：' + glitches.join('、'));
  const srt = path.join(work, 'full.srt');
  const report = path.join(work, 'verification.json');
  await writeFile(srt, localSrt(timing));
  await writeFile(report, JSON.stringify({
    fps, frames: timing.frames, duration: timing.frames/fps, chapters: meta.chapters.length,
    model: timing.model, speaker: timing.speaker, timingSha256: inputs.timingSha256,
    subtitles: timing.shots.flatMap(shot => shot.cues).length, decodedVideoFrames: sampleVideo.decodedFrames,
    fullDecode: true, singleFrameGlitches: glitches, audioMasterPacketsCompared: sound.length,
    audioMasterSha256: inputs.audioHash, movieSha256: await fileHash(movie), srtSha256: await fileHash(srt),
    sample: {
      fromFrame: sample.from, frameCount: sample.frames, mp4Sha256: inputs.sampleHash,
      srtSha256: inputs.referenceSrtHash, subtitlesShiftedByFrames: sample.from,
      subtitleCues: inputs.sampleSubtitles, video: sampleVideo, audio: sampleAudio,
    },
  }, null, 2) + '\n');
  for (const [file, destination] of [[movie, output], [srt, outputSrt], [report, outputReport]]) {
    await rename(file, destination);
    console.log(destination);
  }
}

async function main(args) {
  const settings = options(args);
  const inputs = await loadInputs(settings.input);
  if (!settings.stills) {
    const proof = verifySampleAudio(inputs.sampleMovie, inputs.audio, inputs.sample.from,
      inputs.sample.frames, inputs.timing.frames);
    if (settings.checkAudio) {
      console.log(JSON.stringify(proof, null, 2));
      return;
    }
  }
  if (settings.stills) await mkdir(settings.stills, {recursive: true});
  const work = await mkdtemp(path.join(root, 'dist/.knowly14-full-'));
  try {
    const files = await renderNewShots(inputs, settings, work);
    if (!settings.stills && !settings.shots) await assemble(inputs, files, work);
  } finally {
    await rm(work, {recursive: true, force: true});
  }
}

const invokedPath = process.argv[1] && await realpath(process.argv[1]).catch(() => null);
if (invokedPath === filename) await main(process.argv.slice(2));
