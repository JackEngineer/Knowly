import {bundle} from '@remotion/bundler';
import {selectComposition, renderMedia, renderStill, openBrowser} from '@remotion/renderer';
import {execFileSync} from 'node:child_process';
import {readFileSync, mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {singleFrameGlitches} from '../../../.agents/skills/knowly-video-production/scripts/check-single-frame-glitches.mjs';
const here = import.meta.dirname;
const root = resolve(here, '../../..');
const work = resolve(root, '.knowly');
const browserExecutable =
  process.env.KNOWLY_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const read = (name) => JSON.parse(readFileSync(resolve(here, 'full-build', name + '.json')));
const timing = read('timing');
const events = read('animation-events');
const serveUrl = await bundle({
  entryPoint: resolve(here, 'full-entry.jsx'),
  rootDir: resolve(root, 'video'),
  outDir: resolve(work, 'bundle23'),
  enableCaching: false,
  publicDir: null,
});
const puppeteerInstance = await openBrowser('chrome', {browserExecutable});
try {
  const opts = {serveUrl, browserExecutable, puppeteerInstance};
  const composition = await selectComposition({...opts, id: 'TopK'});
  const options = {...opts, composition};
  if (process.argv.includes('--stills')) {
    mkdirSync(resolve(work, 'frames'), {recursive: true});
    for (const shot of timing.shots) {
      for (const [n, local] of Object.values(events[shot.id]).entries()) {
        await renderStill({
          ...options,
          frame: shot.start + local + 42,
          scale: 0.4,
          output: resolve(work, 'frames', shot.id + '-' + n + '.png'),
        });
      }
    }
  } else {
    const silent = resolve(work, '23.mp4');
    let last = 0;
    await renderMedia({
      ...options,
      outputLocation: silent,
      muted: true,
      codec: 'h264',
      crf: 17,
      concurrency: 6,
      onProgress: ({renderedFrames}) => {
        if (renderedFrames >= last + 300) console.log((last = renderedFrames));
      },
    });
    mkdirSync(resolve(root, 'dist'), {recursive: true});
    const target = resolve(root, 'dist/Knowly-第23课-TopK检索-独立重制-带声审片.mp4');
    execFileSync('ffmpeg', [
      '-v',
      'error',
      '-y',
      '-i',
      silent,
      '-i',
      resolve(work, '23.wav'),
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-movflags',
      '+faststart',
      target,
    ]);
    const glitches = singleFrameGlitches(target);
    if (glitches.length) throw Error('闪烁帧 ' + glitches);
    console.log(target, '无单帧闪烁');
  }
} finally {
  await puppeteerInstance.close({silent: true});
}
