import {execFileSync} from 'node:child_process';
import {mkdir, mkdtemp, readFile, rename, rm, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler';
import {renderMedia, selectComposition} from '@remotion/renderer';
import {singleFrameGlitches} from '../../../.agents/skills/knowly-video-production/scripts/check-single-frame-glitches.mjs';

const source = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(source, '../..');
const outputDir = path.resolve(process.argv[2] ?? path.join(source, '.build'));
const timing = JSON.parse(await readFile(path.join(source, 'timing.json'), 'utf8'));
const outputs = {
  reversal: ['Knowly11OcrReversalSample', 'Knowly-第11课-OCR识别对照-带声样片.mp4'],
  practice: ['Knowly11OcrPracticeSample', 'Knowly-第11课-续费核对练习-带声样片.mp4'],
};
const kinds = process.argv.slice(3);
if (kinds.some(kind => !Object.hasOwn(outputs, kind))) {
  throw new Error('可导出的样片为 reversal、practice');
}

const browser = {
  browserExecutable: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  chromeMode: 'chrome-for-testing',
  onBrowserDownload: () => { throw new Error('渲染需要已安装的系统 Chrome'); },
};
await mkdir(outputDir, {recursive: true});
const work = await mkdtemp(path.join(os.tmpdir(), 'knowly-11-sample-'));
try {
  const publicDir = path.join(work, 'public');
  await mkdir(publicDir);
  const serveUrl = await bundle({
    entryPoint: path.join(source, 'entry.jsx'), rootDir: project,
    outDir: path.join(work, 'bundle'), publicDir, enableCaching: false,
  });
  let port = 3310;
  for (const kind of kinds.length ? kinds : Object.keys(outputs)) {
    const [id, filename] = outputs[kind];
    const timeline = timing[kind];
    const composition = await selectComposition({serveUrl, id, ...browser});
    const shotFile = shot => path.join(work, `${kind}-${shot.id}.mp4`);
    const list = path.join(work, kind + '-shots.txt');
    const picture = path.join(work, kind + '-picture.mp4');
    await writeFile(list, timeline.shots.map(shot => `file '${shotFile(shot)}'\n`).join(''));
    let pending = timeline.shots;
    for (let round = 1; pending.length; round++) {
      for (const shot of pending) {
        console.log(`${kind} 第 ${shot.id} 镜，渲染 ${shot.length} 帧`);
        await renderMedia({
          serveUrl, composition, ...browser, port: port++, outputLocation: shotFile(shot),
          codec: 'h264', crf: 17, concurrency: 4, pixelFormat: 'yuv420p', muted: true,
          frameRange: [shot.from, shot.to - 1],
        });
      }
      execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-f', 'concat', '-safe', '0',
        '-i', list, '-c', 'copy', picture]);
      const glitches = singleFrameGlitches(picture);
      if (glitches.length && round === 3) {
        throw new Error(`${kind} 重导后仍有单帧闪烁，帧号 ${glitches.join('、')}`);
      }
      pending = timeline.shots.filter(shot => glitches.some(n => shot.from - 1 <= n && n <= shot.to));
      if (pending.length) console.log(`${kind} 单帧闪烁，重导第 ${pending.map(shot => shot.id).join('、')} 镜`);
    }

    const result = path.join(outputDir, '.' + filename);
    execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-i', picture,
      '-i', path.join(source, '.build', kind + '.wav'), '-map', '0:v:0', '-map', '1:a:0',
      '-c:v', 'copy', '-c:a', 'aac', '-aac_pns', '0', '-ar', '48000', '-b:a', '144k',
      '-movflags', '+faststart', '-movie_timescale', '48000', result]);
    const {streams} = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams',
      '-of', 'json', result], {encoding: 'utf8'}));
    const [video, audio] = streams;
    if (streams.length !== 2 || video.codec_name !== 'h264' || audio.codec_name !== 'aac'
      || video.width !== 1080 || video.height !== 1920 || video.avg_frame_rate !== `${timeline.fps}/1`
      || Number(video.nb_frames) !== timeline.durationInFrames || Number(audio.sample_rate) !== 48000
      || Math.abs(Number(audio.duration) - timeline.durationInFrames / timeline.fps) > 1 / timeline.fps) {
      throw new Error(`${kind} 声画时长、帧数或规格不符`);
    }
    const destination = path.join(outputDir, filename);
    await rename(result, destination);
    console.log(destination);
  }
} finally {
  await rm(work, {recursive: true, force: true});
}
