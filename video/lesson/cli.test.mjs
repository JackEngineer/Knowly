import assert from 'node:assert/strict';
import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {boardIndex, publishEdition, subtitles} from './cli.mjs';
import {readLesson} from './manifest.mjs';
import {selectShots} from './render.mjs';
import {initDesign} from './script.mjs';

const examples = fileURLToPath(new URL('./examples/', import.meta.url));
test('原稿和画面设计只写一次，分镜无须配音，样片可单独绑定自己的音轨', async () => {
  const board = await readLesson(path.join(examples, 'ocr-story.json'), {mode: 'boards'});
  assert.equal(board.shots.length, 12);
  await assert.rejects(readLesson(path.join(examples, 'ocr-story.json'), {mode: 'sample'}), /只可用于分镜/);
  const sample = await readLesson(path.join(examples, 'ocr-sample.json'), {mode: 'sample'});
  assert.deepEqual(sample.shots.map(s => s.id), [4, 5, 6, 7]);
  assert.equal(sample.totalShots, 12);
  assert.equal(sample.narration[0], board.narration[3]);
  assert.equal(sample.shots[0].cards[0].image, board.shots[3].cards[0].image);
  assert.equal(sample.shots[3].cards[2].at, 423);
  await assert.rejects(readLesson(path.join(examples, 'ocr-sample.json'), {mode: 'render'}), /全片/);
  const full = await readLesson(path.join(examples, 'ocr.json'), {mode:'render'});
  const inFull = selectShots(full, {mode:'sample', ids:[4, 5, 6, 7]}).selected;
  const inSample = selectShots(sample, {mode:'sample'}).selected;
  for (let i = 0; i < inSample.length; i++) {
    assert.deepEqual(inFull[i].shot, inSample[i].shot);
    assert.equal(inFull[i].startFrame + full.gridOffset, inSample[i].startFrame + sample.gridOffset);
  }
  const fragment = selectShots(sample, {mode: 'sample', ids: [7]}).selected;
  const srt = subtitles(fragment, sample.fps);
  assert.match(srt, /00:00:14,100 --> .*\nB。/u);
  const index = boardIndex(board, [{shot: board.shots[4]}], ['镜05.png']);
  assert.ok(index.includes(board.narration[4]));
  assert.ok(index.includes(encodeURIComponent('镜05.png')));
});
test('初始化保护已有设计，修改口播后旧字幕须重新核对', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'knowly-script-'));
  t.after(() => rm(dir, {recursive: true, force: true}));
  const speech = path.join(dir, '口播.txt');
  const story = path.join(dir, '镜头.json');
  await writeFile(speech, '先看原图。\n\n再读原文。\n');
  await initDesign('12', speech, story);
  await assert.rejects(initDesign('12', speech, story), {code:'EEXIST'});
  const plan = JSON.parse(await readFile(story, 'utf8'));
  assert.equal(plan.shots.length, 2);
  for (const [index, shot] of plan.shots.entries()) {
    Object.assign(shot, {section:'实验',heading:'原文',cards:[{at:0,label:'原图',text:'对照原文。'}],
      frames:30, cues:[{from:0,to:30,text:index ? '再读原文。' : '先看原图。'}]});
  }
  await writeFile(story, JSON.stringify(plan));
  assert.equal((await readLesson(story, {mode:'render'})).narration[0], '先看原图。');
  await writeFile(speech, '先看副本。\n\n再读原文。\n');
  await assert.rejects(readLesson(story, {mode:'render'}), /字幕与口播原稿不一致/);
});

test('已生成的配音版本可改卡片文字，改起音、停顿或替换音轨需重新准备', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'knowly-prepared-'));
  t.after(() => rm(dir, {recursive:true, force:true}));
  const file = path.join(dir, 'plan.json');
  const audio = path.join(dir, 'voice.wav');
  const one = {id:1, section:'核对', heading:'先读原图', anchors:{open:'原图'}, pauseFrames:120,
    cards:[{at:'open',label:'原句',text:'先读原图。'}]};
  const plan = {lessonNumber:'12',fps:30,shots:[one],timing:{file:'timing.json'},audio:'voice.wav'};
  await writeFile(audio, 'archived-bytes');
  const {fileHash} = await import('./cache.mjs');
  const timing = {fps:30,durationInFrames:150,audioSha256:await fileHash(audio),shots:[
    {id:1,from:0,to:150,length:150,cues:[],events:{open:10},
      voiceSettings:{anchors:one.anchors,pauseFrames:120,calibration:null}}]};
  await writeFile(path.join(dir, 'timing.json'), JSON.stringify(timing));
  one.cards[0].text = '打开原图。';
  await writeFile(file, JSON.stringify(plan));
  assert.equal((await readLesson(file, {mode:'render'})).shots[0].cards[0].text, '打开原图。');
  one.pauseFrames = 0;
  await writeFile(file, JSON.stringify(plan));
  await assert.rejects(readLesson(file, {mode:'render'}), /重新生成配音时间线/);
  one.pauseFrames = 120;
  one.anchors = {open:'先读'};
  await writeFile(file, JSON.stringify(plan));
  await assert.rejects(readLesson(file, {mode:'render'}), /重新生成配音时间线/);
  one.anchors = {open:'原图'};
  await writeFile(file, JSON.stringify(plan));
  await writeFile(audio, 'replaced-audio');
  await assert.rejects(readLesson(file, {mode:'render'}), /SHA-256 不一致/);
});


test('同一目录可并发交付视频与配套字幕，重导复用完整版本', async t => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'knowly-edition-'));
  t.after(() => rm(root, {recursive:true, force:true}));
  const files = ['审片.mp4', '字幕.srt'];
  async function publish(version) {
    const work = await mkdtemp(path.join(root, '.export-'));
    try {
      for (const name of files) await writeFile(path.join(work, name), name + version);
      return await publishEdition(work, files, 'render');
    } finally { await rm(work, {recursive: true, force: true}); }
  }
  const [first, same, edited] = await Promise.all([publish('一'), publish('一'), publish('二')]);
  assert.equal(first, same);
  assert.notEqual(first, edited);
  for (const name of files) assert.equal(await readFile(path.join(edited, name), 'utf8'), name + '二');
  await writeFile(path.join(first, files[0]), '手工修改');
  const repaired = await publish('一');
  assert.notEqual(repaired, first);
  assert.equal(await readFile(path.join(first, files[0]), 'utf8'), '手工修改');
});
