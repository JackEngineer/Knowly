import {mkdir, readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler';
import {renderMedia, selectComposition} from '@remotion/renderer';

const source = path.dirname(fileURLToPath(import.meta.url));
const work = process.argv[2];
if (!work) throw new Error('请传入本次渲染的临时目录');
const timing = JSON.parse(await readFile(path.join(source, 'timing.json'), 'utf8'));
const publicDir = path.join(work, 'public');
await mkdir(publicDir);
const serveUrl = await bundle({entryPoint: path.join(source, 'entry.jsx'),
  rootDir: path.resolve(source, '../../..'), outDir: path.join(work, 'bundle'), publicDir, enableCaching: false});
const browser = {
  browserExecutable: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  chromeMode: 'chrome-for-testing',
  onBrowserDownload: () => { throw new Error('请安装系统 Chrome 后重导'); },
};
const composition = await selectComposition({serveUrl, id: 'KnowledgeDataSourcesLesson', ...browser});
let reported = 0;
await renderMedia({serveUrl, composition, ...browser, muted: true, codec: 'h264', crf: 17,
  concurrency: 8, pixelFormat: 'yuv420p', outputLocation: path.join(work, 'tail.mp4'),
  frameRange: [timing.shots[0].from, composition.durationInFrames - 1],
  onProgress: ({progress}) => {
    const percent = Math.floor(progress * 10) * 10;
    if (percent > reported) console.log('第 04–12 镜渲染 ' + percent + '%');
    reported = percent;
  }});
