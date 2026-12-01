import {execFileSync} from 'node:child_process';
import {access, mkdir, mkdtemp, readFile, rename, rm} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler';
import {renderMedia, selectComposition} from '@remotion/renderer';

const source = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(source, '../../..');
const outputDir = path.resolve(project, '../dist/样片/第08课');
const target = path.join(outputDir, 'Knowly-第08课-开场01至03镜-拆开图片PDF-v3.mp4');
const timing = JSON.parse(await readFile(path.join(source, 'timing.json'), 'utf8'));
const browser = {
  browserExecutable: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  chromeMode: 'chrome-for-testing',
  onBrowserDownload: () => { throw new Error('请安装本地 Chrome 后再导出'); },
};
await access(browser.browserExecutable);
await mkdir(outputDir, {recursive: true});
const work = await mkdtemp(path.join(outputDir, '.opening-'));
try {
  // 所有输入均由此样片直接导入，打包时无需复制共享工程的 public 素材。
  const publicDir = path.join(work, 'public');
  await mkdir(publicDir);
  const serveUrl = await bundle({
    entryPoint: path.join(source, 'entry.jsx'), rootDir: project,
    outDir: path.join(work, 'bundle'), publicDir, enableCaching: false,
  });
  const composition = await selectComposition({serveUrl, id: 'KnowlySourcesOpening', ...browser});
  const picture = path.join(work, 'picture.mp4');
  let lastQuarter = 0;
  await renderMedia({
    serveUrl, composition, ...browser, outputLocation: picture,
    codec: 'h264', crf: 17, concurrency: 4, pixelFormat: 'yuv420p', muted: true,
    onProgress: ({progress}) => {
      const quarter = Math.floor(progress * 4);
      if (quarter > lastQuarter) console.log(`画面渲染 ${quarter * 25}%`);
      lastQuarter = quarter;
    },
  });

  const sample = path.join(work, 'sample.mp4');
  execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-i', picture,
    '-i', path.join(source, 'narration.wav'), '-map', '0:v:0', '-map', '1:a:0',
    '-c:v', 'copy', '-c:a', 'aac', '-aac_pns', '0', '-ar', '48000', '-b:a', '144k',
    '-movflags', '+faststart', '-movie_timescale', '48000', sample]);
  const {streams} = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams',
    '-of', 'json', sample], {encoding: 'utf8'}));
  const [video, audio] = streams;
  const seconds = timing.durationInFrames / timing.fps;
  if (streams.length !== 2 || video.codec_name !== 'h264' || audio.codec_name !== 'aac'
    || video.width !== 1080 || video.height !== 1920 || video.avg_frame_rate !== '30/1'
    || Number(video.nb_frames) !== timing.durationInFrames || Number(audio.sample_rate) !== 48000
    || Math.abs(Number(audio.duration) - seconds) > 1 / timing.fps) {
    throw new Error('导出文件的画幅、帧数或声画时长与样片时间线不符');
  }
  await rename(sample, target);
  console.log(target);
} finally {
  await rm(work, {recursive: true, force: true});
}
