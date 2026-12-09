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

async function main() {
  const stillsOnly = process.argv.includes('--stills-only');
  const began = performance.now();
  await stat(browserExecutable);
  const timing = JSON.parse(await readFile(path.join(here, 'full-build/timing.json'), 'utf8'));
  const audioFile = path.join(here, 'full-build/voice-full.wav');
  await stat(audioFile);

  const work = await mkdtemp(path.join(os.tmpdir(), 'knowly-22-full-'));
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

    if (stillsOnly) {
      const stillDir = path.join(repoRoot, 'lessons/22-query-embedding/分镜');
      await mkdir(stillDir, {recursive: true});
      const events = JSON.parse(await readFile(path.join(here, 'full-build/animation-events.json'), 'utf8'));
      const composition = await selectComposition({
        serveUrl,
        id: 'Lesson22FullSilent',
        ...browser,
        port: await freePort(usedPorts),
      });
      // 按多幕关键状态抽帧（不再只看每镜末帧）
      const actOffsets = {
        1: [events['1'].rankWin + 30, events['1'].collapse021 + 30, timing.shots[0].length - 1],
        2: [events['2'].wrongNav + 20, events['2'].drop021 + 45, timing.shots[1].length - 1],
        3: [events['3'].ollamaEnc + 15, events['3'].ch4Del + 20, timing.shots[2].length - 1],
        4: [events['4'].queryColon + 25, timing.shots[3].length - 35],
        5: [events['5'].full54Jump + 20, timing.shots[4].length - 1],
        6: [events['6'].notAbsolute + 20, timing.shots[5].length - 1],
        7: [events['7'].cantPatch + 15, timing.shots[6].length - 1],
        8: [events['8'].noSingleAbs + 15, events['8'].saveCopy + 15, timing.shots[7].length - 1],
      };
      for (const shot of timing.shots) {
        const list = actOffsets[shot.id] || [shot.length - 1];
        for (let idx = 0; idx < list.length; idx++) {
          const localFrame = Math.min(shot.length - 1, Math.max(0, list[idx]));
          const globalFrame = shot.from + localFrame;
          const out = path.join(stillDir, `${String(shot.id).padStart(2, '0')}-act${idx + 1}.png`);
          await renderStill({
            serveUrl,
            composition,
            ...browser,
            port: await freePort(usedPorts),
            output: out,
            frame: globalFrame,
          });
          console.log(`已渲染多幕关键帧：${path.basename(out)} (frame ${globalFrame})`);
        }
      }
      return;
    }

    const outDir = path.join(repoRoot, 'dist');
    await mkdir(outDir, {recursive: true});
    const target = path.join(outDir, 'Knowly-第22课-QueryEmbedding-完整审片.mp4');

    const parts = [];
    for (const shot of timing.shots) {
      const start = shot.from;
      const end = shot.to - 1;
      const part = path.join(work, `shot-${String(shot.id).padStart(2, '0')}.mp4`);
      await renderWithRetry(shot.id, async () => {
        const composition = await selectComposition({
          serveUrl,
          id: 'Lesson22FullSilent',
          ...browser,
          port: await freePort(usedPorts),
        });
        let reportedQuarter = 0;
        await renderMedia({
          serveUrl,
          composition,
          ...browser,
          port: await freePort(usedPorts),
          outputLocation: part,
          frameRange: [start, end],
          codec: 'h264',
          crf: 17,
          concurrency: [1, 2].includes(shot.id) ? 2 : 6,
          pixelFormat: 'yuv420p',
          muted: true,
          onProgress: ({renderedFrames}) => {
            const quarter = Math.floor(4 * renderedFrames / shot.length);
            if (quarter > reportedQuarter) {
              reportedQuarter = quarter;
              console.log(`第 ${shot.id} 镜：已绘制 ${renderedFrames}/${shot.length} 帧`);
            }
          },
        });
        verifyStreams(probe(part), shot.length, timing.fps, false, 1920, 1080);
        const glitches = singleFrameGlitches(part);
        if (glitches.length) throw new Error(`第 ${shot.id} 镜存在单帧闪烁：${glitches.join('、')}`);
      });
      console.log(`第 ${String(shot.id).padStart(2, '0')} 镜：已渲染并核验（${shot.length} 帧，0 闪烁）`);
      parts.push(part);
    }

    const listFile = path.join(work, 'concat.txt');
    await writeFile(listFile, parts.map(p => `file '${p.replaceAll("'", "'\\''")}'`).join('\n'));
    const silent = path.join(work, 'silent.mp4');
    ffmpeg(['-f', 'concat', '-safe', '0', '-i', listFile, '-c', 'copy', silent]);

    const assembled = path.join(work, 'assembled.mp4');
    ffmpeg([
      '-i', silent,
      '-i', audioFile,
      '-map', '0:v:0',
      '-map', '1:a:0',
      '-c:v', 'copy',
      '-c:a', 'aac',
      '-b:a', '192k',
      '-ar', '48000',
      '-ac', '1',
      '-movflags', '+faststart',
      assembled,
    ]);

    const streams = probe(assembled);
    verifyStreams(streams, timing.durationInFrames, timing.fps, true, 1920, 1080);

    const glitches = singleFrameGlitches(assembled);
    if (glitches.length > 0) {
      throw new Error(`检测到单帧闪烁：${JSON.stringify(glitches)}`);
    }

    const staged = `${target}.tmp-${process.pid}`;
    await copyFile(assembled, staged);
    await rename(staged, target);

    const bytes = await readFile(target);
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    console.log(`导出完成：${target}`);
    console.log(`时长：${(timing.durationInFrames / timing.fps).toFixed(2)}s | 大小：${(bytes.length / (1024 * 1024)).toFixed(2)} MB | SHA-256：${sha256}`);
    console.log(`单帧闪烁检查：0 处异常 | 耗时：${((performance.now() - began) / 1000).toFixed(1)}s`);
  } finally {
    await rm(work, {recursive: true, force: true});
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
