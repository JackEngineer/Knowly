import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {copyFile, mkdir, mkdtemp, readFile, rename, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler';
import {renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import {singleFrameGlitches} from '../../../.agents/skills/knowly-video-production/scripts/check-single-frame-glitches.mjs';

const source = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(source, '../..');
const repo = path.dirname(project);
const build = path.join(source, '.build');
const target = path.resolve(process.argv.slice(2).find(arg => arg !== '--stills')
  ?? path.join(build, 'Knowly-第11课-OCR文本识别-完整审片-v2.mp4'));
const stillsOnly = process.argv.includes('--stills');
const timeline = JSON.parse(await readFile(path.join(source, 'full-timing.json'), 'utf8'));
const {fps, shots, durationInFrames} = timeline;
const sampleDir = path.join(repo, 'dist/样片/第11课');
const samples = [
  {name: 'reversal', start: 4, end: 7, file: 'Knowly-第11课-OCR识别对照-带声样片.mp4',
    hash: '24e834166ecaef39e3cfa4c98d6dafce896ef05d5045a8b4219eb3dfa3187a4f'},
  {name: 'practice', start: 11, end: 11, file: 'Knowly-第11课-续费核对练习-带声样片.mp4',
    hash: 'fa7986d84612e6b1b1d9871fabace855bc9cc3304def6c7e102c6146a199a937'},
].map(sample => ({...sample, source: path.join(sampleDir, sample.file),
  from: shots[sample.start - 1].from, to: shots[sample.end - 1].to}));
const newShots = shots.filter(shot => !samples.some(sample => sample.start <= shot.id && shot.id <= sample.end))
  .map(shot => ({...shot, name: `shot-${shot.id}`}));
const parts = [...samples, ...newShots].sort((a, b) => a.from - b.from);
const browser = {
  browserExecutable: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  chromeMode: 'chrome-for-testing',
  onBrowserDownload: () => { throw new Error('渲染需要已安装的系统 Chrome'); },
};
const ffmpeg = args => execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...args]);
const probe = (file, args) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', ...args, '-of', 'json', file],
  {encoding: 'utf8', maxBuffer: 8 * 1024 * 1024}));
const stream = file => probe(file, ['-select_streams', 'v:0', '-show_streams', '-show_data_hash', 'sha256']).streams[0];
const packets = file => probe(file, ['-select_streams', 'v:0', '-show_packets',
  '-show_entries', 'packet=pts,dts,duration,data_hash', '-show_data_hash', 'sha256']).packets;
const sha256 = async file => createHash('sha256').update(await readFile(file)).digest('hex');

async function verify(full, parts, partFile) {
  const {streams} = probe(full, ['-show_streams']);
  const [picture, sound] = streams;
  const duration = durationInFrames / fps;
  if (streams.length !== 2 || picture.codec_name !== 'h264' || sound.codec_name !== 'aac'
    || picture.width !== 1080 || picture.height !== 1920 || picture.avg_frame_rate !== `${fps}/1`
    || picture.time_base !== '1/90000' || Number(picture.nb_frames) !== durationInFrames
    || Number(sound.sample_rate) !== 48000
    || Math.abs(Number(picture.duration) - duration) > 1 / 90000
    || Math.abs(Number(sound.duration) - duration) > 1 / fps) {
    throw new Error('全片帧数、画幅或声画时长与时间线不符');
  }
  const result = packets(full);
  const evidence = {};
  for (const part of parts) {
    const original = part.source
      ? packets(part.source).slice(0, part.to - part.from) : packets(partFile(part));
    const shift = part.from * 90000 / fps;
    if (original.length !== part.to - part.from || original.some((packet, index) => {
      const joined = result[part.from + index];
      return !joined || packet.data_hash !== joined.data_hash || packet.duration !== joined.duration
        || packet.pts + shift !== joined.pts || packet.dts + shift !== joined.dts;
    })) throw new Error(`${part.name} 视频包或时间戳变化`);
    if (part.source) evidence[part.name] = {fps, frames: original.length,
      frameOffset: part.from, timestampOffset: shift, sourceSha256: part.hash};
  }
  return {file: path.basename(target), sha256: await sha256(full), resolution: [1080, 1920],
    fps, frames: durationInFrames, duration, audioSampleRate: 48000, copiedVideo: evidence, singleFrameGlitches: []};
}

await mkdir(build, {recursive: true});
const work = await mkdtemp(path.join(build, 'full-render-'));
let succeeded = false;
try {
  for (const sample of samples) {
    if (await sha256(sample.source) !== sample.hash) throw new Error(`${sample.name} 样片与获审文件不同`);
  }
  const publicDir = path.join(work, 'public');
  await mkdir(publicDir);
  const serveUrl = await bundle({entryPoint: path.join(source, 'full-entry.jsx'), rootDir: project,
    outDir: path.join(work, 'bundle'), publicDir, enableCaching: false});
  const composition = await selectComposition({serveUrl, id: 'Knowly11OcrFull', ...browser});
  if (stillsOnly) {
    const directory = path.join(build, 'full-stills');
    await mkdir(directory, {recursive: true});
    for (const shot of newShots) {
      await renderStill({serveUrl, composition, ...browser, frame: shot.to - 1,
        output: path.join(directory, `${shot.id}.png`)});
    }
    const renewal = shots[11];
    for (const event of ['wrongAnswer', 'original', 'missingNot', 'correctedAnswer']) {
      await renderStill({serveUrl, composition, ...browser, frame: renewal.from + renewal.events[event] + 7,
        output: path.join(directory, `12-${event}.png`)});
    }
    console.log(directory);
  } else {
    const partFile = part => path.join(work, part.name + '.mp4');
    const base = stream(samples[0].source);
    const fields = ['codec_name', 'profile', 'width', 'height', 'pix_fmt', 'r_frame_rate', 'time_base',
      'color_range', 'color_space', 'extradata_hash'];
    const list = path.join(work, 'parts.txt');
    for (const sample of samples) {
      ffmpeg(['-i', sample.source, '-map', '0:v:0', '-c:v', 'copy', '-frames:v', String(sample.to - sample.from),
        '-video_track_timescale', '90000',
        partFile(sample)]);
    }
    await writeFile(list, parts.map(part => `file '${part.name}.mp4'\nduration ${((part.to - part.from) / fps).toFixed(9)}\n`).join(''));
    const joined = path.join(work, 'lesson.mp4');
    let pending = newShots;
    let port = 3420;
    for (let round = 1; pending.length; round++) {
      for (const shot of pending) {
        console.log(`渲染第 ${shot.id} 镜，${shot.length} 帧`);
        await renderMedia({serveUrl, composition, ...browser, port: port++, outputLocation: partFile(shot),
          codec: 'h264', crf: 17, concurrency: 4, pixelFormat: 'yuv420p', muted: true,
          frameRange: [shot.from, shot.to - 1]});
      }
      for (const part of parts) {
        const actual = stream(partFile(part));
        const differences = fields.filter(field => actual[field] !== base[field]);
        if (differences.length || Number(actual.nb_frames) !== part.to - part.from) {
          throw new Error(`${part.name} 视频规格与样片不同 ${differences.map(key => `${key}=${actual[key]}`).join(', ')}`);
        }
      }
      ffmpeg(['-f', 'concat', '-safe', '0', '-auto_convert', '0', '-i', list, '-i', path.join(build, 'full.wav'),
        '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-video_track_timescale', '90000',
        '-c:a', 'aac', '-aac_pns', '0', '-ar', '48000', '-b:a', '144k',
        '-movflags', '+faststart', '-movie_timescale', '48000', joined]);
      const glitches = singleFrameGlitches(joined);
      if (!glitches.length) break;
      pending = newShots.filter(shot => glitches.some(frame => shot.from - 1 <= frame && frame <= shot.to));
      if (!pending.length || round === 3) throw new Error(`全片发现单帧闪烁，帧号 ${glitches.join('、')}`);
      console.log(`单帧闪烁 ${glitches.join('、')}，重导第 ${pending.map(shot => shot.id).join('、')} 镜`);
    }
    const evidence = await verify(joined, parts, partFile);
    await mkdir(path.dirname(target), {recursive: true});
    const output = await mkdtemp(path.join(path.dirname(target), '.knowly11-'));
    try {
      const draft = path.join(output, 'lesson.mp4');
      await copyFile(joined, draft);
      await rename(draft, target);
    } finally {
      await rm(output, {recursive: true});
    }
    await writeFile(path.join(build, 'full-render-verification.json'), JSON.stringify(evidence, null, 2) + '\n');
    console.log(target);
  }
  succeeded = true;
} finally {
  if (succeeded) await rm(work, {recursive: true});
  else console.error(`渲染中间文件位于 ${work}`);
}
