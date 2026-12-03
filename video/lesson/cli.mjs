import {mkdir, mkdtemp, rename, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readLesson} from './manifest.mjs';
import {main as render, parseOptions, selectShots} from './render.mjs';
import {initDesign} from './script.mjs';
import {digest, fileHash} from './cache.mjs';

const help = `从仓库根目录运行
  node video/lesson/cli.mjs init <两位课号> <已审口播.txt> <镜头设计.json>
  node video/lesson/cli.mjs boards <镜头设计或配音配置.json> <输出目录> [--shots 1,2]
  node video/lesson/cli.mjs sample <配音配置.json> <输出目录> --shots 4,5
  node video/lesson/cli.mjs render <配音配置.json> <输出目录>
导出可加 --fresh 忽略镜头缓存。`;

function srtTime(frame, fps) {
  const ms = Math.round(frame * 1000 / fps);
  return [Math.floor(ms / 3600000), Math.floor(ms / 60000) % 60, Math.floor(ms / 1000) % 60]
    .map(n => String(n).padStart(2, '0')).join(':') + ',' + String(ms % 1000).padStart(3, '0');
}

export function subtitles(selected, fps) {
  let sequence = 0;
  const start = selected[0].startFrame;
  return selected.flatMap(({shot, startFrame}) => shot.cues.map(cue => {
    const from = srtTime(startFrame - start + cue.from, fps);
    const to = srtTime(startFrame - start + cue.to, fps);
    return `${++sequence}\n${from} --> ${to}\n${cue.text}\n`;
  })).join('\n');
}

export function boardIndex(lesson, selected, images) {
  const sections = selected.map(({shot}, index) => {
    const i = lesson.shots.findIndex(s => s.id === shot.id);
    const script = lesson.narration?.[i] ?? shot.cues.map(cue => cue.text).join('');
    const cards = shot.cards.map(card => `- ${card.label}　${card.text.replaceAll('\n', ' ')}`).join('\n');
    return `## 第 ${shot.id} 镜　${shot.heading}\n\n${script ? script + '\n\n' : ''}${cards}\n\n![第 ${shot.id} 镜](${encodeURIComponent(path.basename(images[index]))})\n`;
  });
  return `# 第 ${lesson.lessonNumber} 课分镜审阅\n\n${sections.join('\n')}`;
}

export async function publishEdition(staging, names, prefix) {
  const fingerprint = directory => Promise.all(names.map(async name => [name, await fileHash(path.join(directory, name))]));
  const id = digest(await fingerprint(staging));
  const target = path.join(path.dirname(staging), prefix + '-' + id.slice(0, 16));
  try {
    await rename(staging, target);
  } catch (error) {
    if (!['EEXIST', 'ENOTEMPTY'].includes(error.code)) throw error;
    const existing = await fingerprint(target).catch(error => {
      if (error.code !== 'ENOENT') throw error;
      return [];
    });
    if (digest(existing) !== id) {
      const recovered = target + '-' + path.basename(staging).slice(-6);
      await rename(staging, recovered);
      return recovered;
    }
  }
  return target;
}

async function run(args) {
  if (!args.length || args[0] === '--help') return console.log(help);
  if (args[0] === 'init') {
    if (args.length !== 4) throw new Error(help);
    return initDesign(...args.slice(1));
  }
  const options = parseOptions(args);
  const lesson = await readLesson(options.manifest, options);
  const {selected} = selectShots(lesson, options);
  await mkdir(options.outputDir, {recursive: true});
  const staging = await mkdtemp(path.join(options.outputDir, '.export-'));
  try {
    const result = await render([args[0], args[1], staging, ...args.slice(3)], lesson);
    const ids = options.ids ? '-' + options.ids.join('-') : '';
    const isBoards = options.mode === 'boards';
    const name = isBoards ? `第${lesson.lessonNumber}课-分镜审阅${ids}.md` : path.parse(result.outputs[0]).name + '.srt';
    const content = isBoards ? boardIndex(lesson, selected, result.outputs) : subtitles(selected, lesson.fps);
    await writeFile(path.join(staging, name), content);
    const names = [...result.outputs.map(file => path.basename(file)), name];
    const target = await publishEdition(staging, names, options.mode);
    for (const file of names) console.log(path.join(target, file));
  } finally { await rm(staging, {recursive: true, force: true}); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run(process.argv.slice(2)).catch(error => {console.error(error.message); process.exit(1);});
}
