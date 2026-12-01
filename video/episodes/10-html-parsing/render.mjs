import {execFileSync} from 'node:child_process';
import {mkdir, mkdtemp, readFile, rename, rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler';
import {renderMedia, selectComposition} from '@remotion/renderer';

const source = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(source, '../..');
const outputDir = path.resolve(process.argv[2] ?? path.join(source, '.build'));
const timing = JSON.parse(await readFile(path.join(source, 'timing.json'), 'utf8'));
const outputs = {
  reversal: ['Knowly10ReversalSample', 'Knowly-第10课-网页去标签反转-带声样片.mp4'],
  full: ['Knowly10Full', 'Knowly-第10课-HTML网页解析-完整审片-v1.mp4'],
};
const kinds = process.argv.slice(3);
if (kinds.some(kind => !outputs[kind])) throw new Error('可导出 ' + Object.keys(outputs).join('、'));
const browser = {
  browserExecutable: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  chromeMode: 'chrome-for-testing',
  onBrowserDownload: () => { throw new Error('请使用已安装的系统 Chrome'); },
};
await mkdir(outputDir, {recursive: true});
const work = await mkdtemp(path.join(os.tmpdir(), 'knowly-10-sample-'));
try {
  const publicDir = path.join(work, 'public');
  await mkdir(publicDir);
  const serveUrl = await bundle({
    entryPoint: path.join(source, 'entry.jsx'), rootDir: project,
    outDir: path.join(work, 'bundle'), publicDir, enableCaching: false,
  });
  for (const kind of kinds.length ? kinds : Object.keys(outputs)) {
    const [id, filename] = outputs[kind];
    const timeline = timing[kind];
    const composition = await selectComposition({serveUrl, id, ...browser});
    const picture = path.join(work, kind + '-picture.mp4');
    let last = -1;
    await renderMedia({
      serveUrl, composition, ...browser, outputLocation: picture,
      codec: 'h264', crf: 17, concurrency: 4, pixelFormat: 'yuv420p', muted: true,
      onProgress: ({progress}) => {
        const quarter = Math.floor(progress * 4);
        if (quarter > last) {
          last = quarter;
          console.log(kind + ' ' + quarter * 25 + '%');
        }
      },
    });
    const result = path.join(outputDir, '.' + filename);
    execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-i', picture,
      '-i', path.join(source, '.build', kind + '.wav'), '-map', '0:v:0', '-map', '1:a:0',
      '-c:v', 'copy', '-c:a', 'aac', '-aac_pns', '0', '-ar', '48000', '-b:a', '144k',
      '-movflags', '+faststart', '-movie_timescale', '48000', result]);
    const {streams} = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams',
      '-of', 'json', result], {encoding: 'utf8'}));
    const [video, audio] = streams;
    if (streams.length !== 2 || video.codec_name !== 'h264' || audio.codec_name !== 'aac'
      || video.width !== 1080 || video.height !== 1920 || video.avg_frame_rate !== '30/1'
      || Number(video.nb_frames) !== timeline.durationInFrames || Number(audio.sample_rate) !== 48000
      || Math.abs(Number(audio.duration) - timeline.durationInFrames / timeline.fps) > 1 / timeline.fps) {
      throw new Error(kind + ' 声画时长、帧数或规格不符');
    }
    const destination = path.join(outputDir, filename);
    await rename(result, destination);
    console.log(destination);
  }
} finally {
  await rm(work, {recursive: true, force: true});
}
