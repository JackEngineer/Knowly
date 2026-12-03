import {mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler';
import {openBrowser, renderStill, selectComposition} from '@remotion/renderer';

const here = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(here, '../..');
const [outputDirectory, ...only] = process.argv.slice(2);
if (!outputDirectory) throw Error('用法：node render-boards.mjs <临时静帧目录> [镜号…]');
const out = path.resolve(outputDirectory);
const shots = JSON.parse(await readFile(path.join(here, 'story.json'), 'utf8'));
const lesson = path.join(project, '../lessons', path.basename(here));
const script = (await readFile(path.join(lesson, '口播稿.txt'), 'utf8')).trim();
const starts = shots.map(shot => script.indexOf(shot.start));
if (starts[0] !== 0 || starts.some((start, i) => i > 0 && start <= starts[i - 1])) {
  throw Error('拆镜起句与已确认口播顺序不符');
}
const review = shots.map((shot, i) => {
  const narration = script.slice(starts[i], starts[i + 1] ?? script.length).trim();
  let previous = -1;
  for (const {at, caption} of shot.states) {
    const anchor = narration.indexOf(at);
    if (anchor <= previous || anchor !== narration.lastIndexOf(at) || !narration.includes(caption)) {
      throw Error('第 ' + shot.id + ' 镜的旁白锚点或字幕摘句与口播不符：' + at + ' / ' + caption);
    }
    previous = anchor;
  }
  return {...shot, narration};
});
const ids = only.map(Number);
if (ids.some(id => !shots.some(shot => shot.id === id))) throw Error('镜号超出范围');
await mkdir(out, {recursive: true});
await writeFile(path.join(out, 'review.json'), JSON.stringify(review, null, 2));
const temp = await mkdtemp(path.join(os.tmpdir(), 'knowly-12-boards-'));
const options = {
  browserExecutable: process.env.KNOWLY_CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  chromeMode: 'chrome-for-testing',
};
let browser;
try {
  const publicDir = path.join(temp, 'public');
  await mkdir(publicDir);
  const serveUrl = await bundle({entryPoint: path.join(here, 'entry.jsx'), rootDir: project,
    outDir: path.join(temp, 'bundle'), publicDir});
  browser = await openBrowser('chrome', options);
  const params = {...options, puppeteerInstance: browser, serveUrl};
  const composition = await selectComposition({...params, id: 'CleaningBoard'});
  for (const shot of shots.filter(s => !ids.length || ids.includes(s.id))) {
    for (const [step] of shot.states.entries()) {
      const name = String(shot.id).padStart(2, '0') + '-' + (step + 1) + '.png';
      await renderStill({...params, composition, frame: (shot.id - 1) * 3 + step,
        imageFormat: 'png', output: path.join(out, name)});
    }
    console.log('已导出第 ' + shot.id + ' 镜三态');
  }
} finally {
  try { if (browser) await browser.close({silent: true}); }
  finally { await rm(temp, {recursive: true, force: true}); }
}
