import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';

export async function paragraphs(file) {
  const text = (await readFile(file, 'utf8')).trim();
  if (!text) throw new Error('口播稿为空');
  return text.split(/\r?\n\s*\r?\n/u).map(part => part.trim());
}

export async function initDesign(number, scriptFile, destination) {
  if (!/^\d{2}$/u.test(number)) throw new Error('请输入两位课号');
  const script = await paragraphs(scriptFile);
  const directory = path.dirname(path.resolve(destination));
  const design = {lessonNumber: number, fps: 30, script: path.relative(directory, path.resolve(scriptFile)),
    shots: script.map((_, i) => ({id: i + 1, section: '', heading: '', cards: [{at: 0, label: '', text: ''}]}))};
  await mkdir(directory, {recursive: true});
  await writeFile(destination, JSON.stringify(design, null, 2) + '\n', {flag: 'wx'});
  console.log(`已依口播稿的 ${script.length} 段创建 ${destination}。填写各镜的小节、标题和画面卡片即可出分镜。`);
}
