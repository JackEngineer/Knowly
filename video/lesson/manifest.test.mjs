import assert from 'node:assert/strict';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {readLesson} from './manifest.mjs';

const lesson = () => ({lessonNumber: '11', fps: 30, shots: [{id: 1, section: '认识 OCR',
  heading: '图片里的文字', frames: 60, cards: [{at: 0, label: '原件', text: '打开原件，核对关键内容。'}]}]});

async function fixture(t, input) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'knowly-manifest-'));
  t.after(() => rm(dir, {recursive: true, force: true}));
  const file = path.join(dir, 'lesson.json');
  await writeFile(file, JSON.stringify(input));
  return {dir, file};
}

test('没有音频也能读取镜头，补齐分镜帧与空字幕', async t => {
  const {file} = await fixture(t, lesson());
  const result = await readLesson(file);
  assert.equal(result.lessonNumber, '11');
  assert.equal(result.fps, 30);
  assert.equal(result.shots[0].boardFrame, 59);
  assert.deepEqual(result.shots[0].cues, []);
  assert.equal(result.audio, undefined);
  assert.equal(Object.hasOwn(result.shots[0].cards[0], 'imageLayout'), false);
});

test('分镜可以指定揭晓前一帧，保留后续卡片与字幕区间', async t => {
  const input = lesson();
  Object.assign(input.shots[0], {boardFrame: 5, cues: [{from: 0, to: 60, text: '先猜一猜'}]});
  input.shots[0].cards.push({at: 20, label: '结果', text: '核对后再回答。'});
  const {file} = await fixture(t, input);
  const result = await readLesson(file);
  assert.equal(result.shots[0].boardFrame, 5);
  assert.equal(result.shots[0].cards[1].at, 20);
  assert.equal(result.shots[0].cues[0].to, 60);
});

test('本地图片内联，未生成的音频路径由渲染阶段检查', async t => {
  const input = lesson();
  input.audio = 'voice.wav';
  input.shots[0].cards[0].image = 'page.png';
  const {file, dir} = await fixture(t, input);
  const bytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2nXQAAAAASUVORK5CYII=', 'base64');
  await writeFile(path.join(dir, 'page.png'), bytes);
  const result = await readLesson(file);
  assert.equal(result.audio, path.join(dir, 'voice.wav'));
  assert.equal(result.shots[0].cards[0].image, `data:image/png;base64,${bytes.toString('base64')}`);
});

test('引用设计的分镜保留宽幅图片布局、事件时标与图片相对路径', async t => {
  const input = lesson();
  const shot = input.shots[0];
  delete shot.frames;
  shot.cards[0] = {...shot.cards[0], at: 'evidence', image: 'page.png', imageLayout: 'wide'};
  shot.boardFrame = 'evidence';
  const {file, dir} = await fixture(t, {design: 'design/story.json'});
  const bytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2nXQAAAAASUVORK5CYII=', 'base64');
  await mkdir(path.join(dir, 'design'));
  await writeFile(path.join(dir, 'design/story.json'), JSON.stringify(input));
  await writeFile(path.join(dir, 'design/page.png'), bytes);
  const result = await readLesson(file, {mode: 'boards'});
  assert.equal(result.shots[0].cards[0].imageLayout, 'wide');
  assert.equal(result.shots[0].cards[0].at, 29);
  assert.equal(result.shots[0].boardFrame, 29);
  assert.equal(result.shots[0].cards[0].image, `data:image/png;base64,${bytes.toString('base64')}`);
});

for (const [name, change, expected] of [
  ['缺少镜号', value => delete value.shots[0].id, /id/],
  ['重复镜号', value => value.shots.push(structuredClone(value.shots[0])), /id/],
  ['空镜头', value => value.shots = [], /shots/],
  ['非对象镜头', value => value.shots = [null], /镜头对象/],
  ['非整数帧率', value => value.fps = 29.97, /fps/],
  ['零时长', value => value.shots[0].frames = 0, /frames/],
  ['越界分镜帧', value => value.shots[0].boardFrame = 60, /boardFrame/],
  ['负分镜帧', value => value.shots[0].boardFrame = -1, /boardFrame/],
  ['空分镜帧', value => value.shots[0].boardFrame = null, /boardFrame/],
  ['越界出现帧', value => value.shots[0].cards[0].at = 60, /\.at/],
  ['卡片同时出现', value => value.shots[0].cards.push({...value.shots[0].cards[0]}), /逐一出现/],
  ['超过三张卡片', value => value.shots[0].cards = Array(4).fill(value.shots[0].cards[0]), /1 到 3/],
  ['空卡片', value => value.shots[0].cards = [], /1 到 3/],
  ['超长标题', value => value.shots[0].heading = '字'.repeat(19), /heading/],
  ['空文字', value => value.shots[0].cards[0].text = ' ', /非空文字/],
  ['过多换行', value => value.shots[0].cards[0].text = '字\n'.repeat(9), /换行/],
  ['越界字幕', value => value.shots[0].cues = [{from: 0, to: 61, text: '字幕'}], /越界/],
  ['重叠字幕', value => value.shots[0].cues = [{from: 0, to: 30, text: '甲'}, {from: 29, to: 60, text: '乙'}], /重叠/],
  ['负字幕起点', value => value.shots[0].cues = [{from: -1, to: 30, text: '甲'}], /from/],
  ['远程图片', value => value.shots[0].cards[0].image = 'https://example.com/page.png', /本地路径/],
  ['内联图片输入', value => value.shots[0].cards[0].image = 'data:image/png;base64,abc', /本地路径/],
  ['未知图片布局', value => value.shots[0].cards[0].imageLayout = 'full', /imageLayout/],
  ['无图宽幅卡片', value => value.shots[0].cards[0].imageLayout = 'wide', /需要图片/],
  ['多卡宽幅布局', value => {
    Object.assign(value.shots[0].cards[0], {image: 'page.png', imageLayout: 'wide'});
    value.shots[0].cards.push({at: 20, label: '结果', text: '核对后再回答。'});
  }, /只支持单张卡片/],
  ['远程音频', value => value.audio = 'https://example.com/voice.wav', /本地路径/],
]) {
  test(`拒绝${name}`, async t => {
    const input = lesson();
    change(input);
    const {file} = await fixture(t, input);
    await assert.rejects(readLesson(file), expected);
  });
}

test('拒绝把文本文件冒充为图片', async t => {
  const input = lesson();
  input.shots[0].cards[0].image = 'fake.png';
  const {file, dir} = await fixture(t, input);
  await writeFile(path.join(dir, 'fake.png'), '<svg><image href="https://example.com/a.png"/></svg>');
  await assert.rejects(readLesson(file), /需要本地 PNG 或 JPEG/);
});
