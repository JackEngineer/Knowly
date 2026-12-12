import {bundle} from '@remotion/bundler';
import {selectComposition, renderMedia} from '@remotion/renderer';
import {resolve} from 'node:path';

const here = import.meta.dirname;
const serveUrl = await bundle({
  entryPoint: resolve(here, 'full-entry.jsx'),
  rootDir: resolve(here, '../..'),
  publicDir: resolve(here, 'assets'),
  enableCaching: false,
});
const browserExecutable =
  process.env.KNOWLY_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
for (const id of ['IntroWide', 'OutroWide']) {
  const composition = await selectComposition({serveUrl, browserExecutable, id});
  await renderMedia({
    serveUrl,
    browserExecutable,
    composition,
    codec: 'h264',
    crf: 15,
    concurrency: 5,
    audioCodec: 'aac',
    audioBitrate: '192k',
    outputLocation: resolve(here, id === 'IntroWide' ? 'intro.mp4' : 'outro.mp4'),
  });
  console.log(id);
}
