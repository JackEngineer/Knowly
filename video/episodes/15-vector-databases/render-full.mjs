import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {copyFile, mkdir, mkdtemp, readFile, rename, rm, stat, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler';
import {renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import {freePort, renderWithRetry, verifyStreams} from '../../lesson/render.mjs';
import {singleFrameGlitches} from '../../../.agents/skills/knowly-video-production/scripts/check-single-frame-glitches.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const videoRoot = path.resolve(here, '../..');
const repoRoot = path.resolve(videoRoot, '..');
const browserExecutable = process.env.KNOWLY_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser = {
  browserExecutable,
  chromeMode: 'chrome-for-testing',
  onBrowserDownload: () => {
    throw new Error('请先安装 Chrome，或用 KNOWLY_CHROME 指定浏览器');
  },
};

const probe = file => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', file], {encoding: 'utf8'})).streams;
const ffmpeg = args => execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...args], {encoding: 'utf8'});

function parseArgs(argv) {
  let stillsDir = null;
  let shotsFilter = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--stills') {
      stillsDir = path.resolve(argv[++i]);
    } else if (argv[i] === '--shots') {
      shotsFilter = new Set(argv[++i].split(',').map(Number));
    } else {
      throw new Error(`未知参数：${argv[i]}`);
    }
  }
  return {stillsDir, shotsFilter};
}

async function main() {
  const {stillsDir, shotsFilter} = parseArgs(process.argv.slice(2));
  const began = performance.now();
  await stat(browserExecutable);
  const timing = JSON.parse(await readFile(path.join(here, 'full-build/timing.json'), 'utf8'));
  const audioFile = path.join(here, 'full-build/voice.wav');
  await stat(audioFile);

  const selectedShots = shotsFilter
    ? timing.shots.filter(s => shotsFilter.has(s.id))
    : timing.shots;

  const work = await mkdtemp(path.join(os.tmpdir(), 'knowly-15-full-'));
  try {
    const publicDir = path.join(work, 'public');
    await mkdir(publicDir);
    const serveUrl = await bundle({
      entryPoint: path.join(here, 'full-entry.jsx'),
      rootDir: videoRoot,
      outDir: path.join(work, 'bundle'),
      publicDir,
      enableCaching: false,
    });

    const usedPorts = new Set();

    if (stillsDir) {
      await mkdir(stillsDir, {recursive: true});
      for (const shot of selectedShots) {
        const lastFrame = shot.from + shot.length - 1;
        const outPng = path.join(stillsDir, `${String(shot.id).padStart(2, '0')}.png`);
        const composition = await selectComposition({
          serveUrl,
          id: 'Lesson15FullSilent',
          ...browser,
          port: await freePort(usedPorts),
        });
        await renderStill({
          serveUrl,
          composition,
          ...browser,
          port: await freePort(usedPorts),
          frame: lastFrame,
          imageFormat: 'png',
          output: outPng,
        });
        console.log(`第 ${shot.id} 镜末帧（第 ${lastFrame} 帧）：${outPng}`);
      }
      console.log(`末帧导出完成，共 ${selectedShots.length} 镜，耗时 ${((performance.now() - began) / 1000).toFixed(2)} 秒`);
      return;
    }

    const parts = [];
    for (const shot of timing.shots) {
      const start = shot.from;
      const end = shot.from + shot.length - 1;
      const partFile = path.join(work, `shot-${String(shot.id).padStart(2, '0')}.mp4`);

      await renderWithRetry(shot.id, async () => {
        const composition = await selectComposition({
          serveUrl,
          id: 'Lesson15FullSilent',
          ...browser,
          port: await freePort(usedPorts),
        });
        await renderMedia({
          serveUrl,
          composition,
          ...browser,
          port: await freePort(usedPorts),
          outputLocation: partFile,
          frameRange: [start, end],
          codec: 'h264',
          crf: 17,
          concurrency: 4,
          pixelFormat: 'yuv420p',
          muted: true,
        });
        verifyStreams(probe(partFile), shot.length, timing.fps, false);
        const glitches = singleFrameGlitches(partFile);
        if (glitches.length) throw new Error(`第 ${shot.id} 镜存在单帧闪烁：${glitches.join('、')}`);
      });

      console.log(`第 ${String(shot.id).padStart(2, '0')} 镜：已渲染并核验（${shot.length} 帧，0 闪烁）`);
      parts.push({shot, file: partFile});
    }

    const concatList = path.join(work, 'parts.txt');
    await writeFile(
      concatList,
      parts.map(p => `file '${path.basename(p.file)}'\nduration ${p.shot.length / timing.fps}\n`).join(''),
    );

    const joined = path.join(work, 'joined.mp4');
    ffmpeg([
      '-f', 'concat', '-safe', '0', '-auto_convert', '0', '-i', concatList,
      '-i', audioFile,
      '-map', '0:v:0', '-c:v', 'copy',
      '-map', '1:a:0', '-c:a', 'aac', '-aac_pns', '0', '-ar', '48000', '-b:a', '144k',
      '-video_track_timescale', String(timing.fps * 3000),
      '-movie_timescale', '48000',
      '-movflags', '+faststart',
      joined,
    ]);

    verifyStreams(probe(joined), timing.durationInFrames, timing.fps, true);
    const fullGlitches = singleFrameGlitches(joined);
    if (fullGlitches.length) throw new Error(`拼接后全片存在单帧闪烁：${fullGlitches.join('、')}`);

    const distDir = path.join(repoRoot, 'dist');
    await mkdir(distDir, {recursive: true});
    const target = path.join(distDir, 'Knowly-第15课-向量数据库-完整审片-v1.mp4');
    const staging = path.join(distDir, `.staging-15-${Date.now()}.mp4`);
    await copyFile(joined, staging);
    await rename(staging, target);

    const sha256 = createHash('sha256').update(await readFile(target)).digest('hex');
    console.log(`完成：${target}`);
    console.log(`SHA-256: ${sha256}`);
    console.log(`总耗时：${((performance.now() - began) / 1000).toFixed(2)} 秒`);
  } finally {
    await rm(work, {recursive: true, force: true});
  }
}

main().catch(error => {
  console.error(error.message);
  process.exit(1);
});
