import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir, mkdtemp, readFile, rename, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler';
import {renderMedia, selectComposition} from '@remotion/renderer';

const source = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(source, '../../..');
const dist = path.resolve(project, '../dist');
const build = path.join(source, '.build');
const timeline = JSON.parse(await readFile(path.join(source, 'timing.json'), 'utf8'));
const finalName = 'Knowly-第09课-PDF与Word解析-完整审片-v1.mp4';
const sampleDir = path.join(dist, '样片/第09课');
const {approved} = timeline;
const browser = {
  browserExecutable: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  chromeMode: 'chrome-for-testing',
  onBrowserDownload: () => { throw new Error('请使用已安装的系统 Chrome'); },
};

function run(cmd, args) {
  return execFileSync(cmd, args, {encoding: 'utf8', maxBuffer: 8 * 1024 * 1024});
}

const probe = (args, file) => JSON.parse(run('ffprobe', ['-v', 'error', ...args, '-of', 'json', file]));
const videoStreams = (file) => probe(['-select_streams', 'v:0', '-show_streams', '-show_data_hash', 'sha256'], file).streams[0];
const videoPackets = (file) => probe(['-select_streams', 'v:0', '-show_packets',
  '-show_entries', 'packet=pts,dts,duration,data_hash', '-show_data_hash', 'sha256'], file).packets;
const sha256 = async (file) => createHash('sha256').update(await readFile(file)).digest('hex');
const formats = ['codec_name', 'profile', 'width', 'height', 'pix_fmt', 'r_frame_rate', 'time_base', 'extradata_hash'];

const work = await mkdtemp(path.join(build, 'render-'));
try {
  const publicDir = path.join(work, 'public');
  await mkdir(publicDir);

  for (const [part, [name, hash]] of Object.entries(approved)) {
    const clip = path.join(sampleDir, name);
    if (await sha256(clip) !== hash) throw new Error(`${part} 样片与获审文件不同`);
    run('ffmpeg', ['-nostdin', '-v', 'error', '-i', clip, '-map', '0:v:0',
      '-c:v', 'copy', '-video_track_timescale', '90000', path.join(work, part + '.mp4')]);
  }
  const serveUrl = await bundle({
    entryPoint: path.join(source, 'entry.jsx'), rootDir: project,
    outDir: path.join(work, 'bundle'), publicDir, enableCaching: false,
  });
  for (const [part, id] of [['opening', 'Knowly09Opening'], ['bridge', 'Knowly09Bridge']]) {
    const composition = await selectComposition({serveUrl, id, ...browser});
    let lastQuarter = -1;
    await renderMedia({
      serveUrl, composition, ...browser, outputLocation: path.join(work, part + '.mp4'),
      codec: 'h264', crf: 17, concurrency: 6, pixelFormat: 'yuv420p', muted: true,
      onProgress: ({progress}) => {
        const quarter = Math.floor(progress * 4);
        if (quarter > lastQuarter) {
          lastQuarter = quarter;
          console.log(`${part} ${quarter * 25}%`);
        }
      },
    });
  }

  const base = videoStreams(path.join(work, 'word.mp4'));
  const manifest = Object.entries(timeline.parts).map(([key, part]) => {
    const file = path.join(work, key + '.mp4');
    const stream = videoStreams(file);
    if (formats.some((field) => stream[field] !== base[field])
      || Number(stream.nb_frames) !== part.length) {
      const comparison = Object.fromEntries(formats.map((field) => [field, [stream[field], base[field]]]));
      throw new Error(`${key} 视频与样片编码参数或长度不符：${JSON.stringify(comparison)}`);
    }
    return `file '${key}.mp4'\nduration ${(part.length / timeline.fps).toFixed(9)}`;
  });
  await writeFile(path.join(work, 'parts.txt'), manifest.join('\n') + '\n');

  const local = path.join(work, 'lesson.mp4');
  run('ffmpeg', ['-nostdin', '-v', 'error', '-f', 'concat', '-safe', '0', '-auto_convert', '0',
    '-i', path.join(work, 'parts.txt'), '-i', path.join(build, 'narration.wav'),
    '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-video_track_timescale', '90000',
    '-c:a', 'aac', '-aac_pns', '0', '-ar', '48000', '-b:a', '144k',
    '-movflags', '+faststart', '-movie_timescale', '48000', local]);

  const {streams} = probe(['-show_streams'], local);
  const [video, audio] = streams;
  const length = timeline.durationInFrames / timeline.fps;
  if (streams.length !== 2 || video.codec_name !== 'h264' || audio.codec_name !== 'aac'
    || video.width !== 1080 || video.height !== 1920 || video.avg_frame_rate !== '30/1'
    || Number(video.nb_frames) !== timeline.durationInFrames || Number(audio.sample_rate) !== 48000
    || Math.abs(Number(video.duration) - length) > 1 / 90000
    || Math.abs(Number(audio.duration) - length) > 1 / timeline.fps) {
    throw new Error('全片画幅、帧数或声画时长与时间线不符');
  }

  const packets = videoPackets(local);
  const evidence = {};
  for (const key of Object.keys(approved)) {
    const part = timeline.parts[key];
    const original = videoPackets(path.join(work, key + '.mp4'));
    const shift = part.from * 90000 / timeline.fps;
    const equal = original.length === part.length && original.every((packet, i) => {
      const joined = packets[part.from + i];
      return joined?.data_hash === packet.data_hash && joined.pts === packet.pts + shift
        && joined.dts === packet.dts + shift && joined.duration === packet.duration;
    });
    if (!equal) throw new Error(`${key} 样片视频包数据或时间戳变化`);
    evidence[key] = {frames: original.length, frameOffset: part.from, timestampOffset: shift,
      sourceSha256: approved[key][1]};
  }
  const target = path.join(dist, finalName);
  await writeFile(path.join(source, 'render-verification.json'), JSON.stringify({
    file: finalName, sha256: await sha256(local), frames: timeline.durationInFrames, duration: length,
    resolution: [video.width, video.height], fps: timeline.fps, audioSampleRate: Number(audio.sample_rate),
    copiedVideo: evidence,
  }, null, 2) + '\n');
  await rename(local, target);
  console.log(target);
} finally {
  await rm(work, {recursive: true, force: true});
}
