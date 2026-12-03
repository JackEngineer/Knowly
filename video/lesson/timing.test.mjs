import assert from 'node:assert/strict';
import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {applyTiming} from './timing.mjs';

const episodes = fileURLToPath(new URL('../episodes/', import.meta.url));
const sampleTimeline = () => ({fps: 30, durationInFrames: 30, shots: [
  {id: 1, from: 0, to: 30, length: 30, cues: [{from: 2, to: 29, text: '旁白'}], events: {reveal: 12}},
]});
const sampleManifest = () => ({lessonNumber: '12', fps: 30, audio: 'voice.m4a',
  timing: {file: 'timing.json'}, shots: [{id: 1, heading: '标题', boardFrame: 'reveal',
    cards: [{at: 'reveal', label: '结果', text: '正文'}]}]});

async function fixture(t, timeline = sampleTimeline()) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'knowly-timing-'));
  t.after(() => rm(directory, {recursive: true, force: true}));
  await writeFile(path.join(directory, 'timing.json'), JSON.stringify(timeline));
  return directory;
}

test('未引用时间线时原样保留手工时标，并且不读取目录', async () => {
  const manifest = {fps: 30, shots: [{frames: 20, cues: []}]};
  assert.equal(await applyTiming(manifest, '/不存在'), manifest);
});

test('补齐字幕、帧数和局部事件，保留课程及卡片信息且不修改输入', async t => {
  const timeline = sampleTimeline();
  const directory = await fixture(t, timeline);
  const manifest = sampleManifest();
  const before = structuredClone(manifest);
  const result = await applyTiming(manifest, directory);
  assert.equal(result.lessonNumber, '12');
  assert.equal(result.audio, 'voice.m4a');
  assert.equal(result.durationInFrames, 30);
  assert.deepEqual(result.shots[0], {...before.shots[0], frames: 30, boardFrame: 12,
    cues: timeline.shots[0].cues, cards: [{at: 12, label: '结果', text: '正文'}]});
  assert.deepEqual(manifest, before);
  assert.deepEqual(JSON.parse(await readFile(path.join(directory, 'timing.json'))), timeline);
});

test('整数落点与省略 boardFrame 保持原样', async t => {
  const directory = await fixture(t);
  const manifest = sampleManifest();
  delete manifest.shots[0].boardFrame;
  manifest.shots[0].cards[0].at = 0;
  const result = await applyTiming(manifest, directory);
  assert.equal(result.shots[0].cards[0].at, 0);
  assert.equal(Object.hasOwn(result.shots[0], 'boardFrame'), false);
});

for (const [lesson, filename, track, count, duration] of [
  ['10-html-parsing', 'timing.json', undefined, 13, 8250],
  ['10-html-parsing', 'timing.json', 'full', 13, 8250],
  ['11-ocr-text-recognition', 'full-timing.json', undefined, 12, 6534],
  ['11-ocr-text-recognition', 'full-timing.json', 'full', 12, 6534],
  ['11-ocr-text-recognition', 'timing.json', 'reversal', 4, 2031],
]) {
  test(`读取实际课程 ${lesson}/${filename} ${track ?? '默认轨道'}`, async () => {
    const directory = path.join(episodes, lesson);
    const source = JSON.parse(await readFile(path.join(directory, filename)));
    const timeline = source.shots ? source : source[track ?? 'full'];
    const manifest = {lessonNumber: lesson.slice(0, 2), fps: 30, timing: {file: filename, ...(track ? {track} : {})},
      shots: timeline.shots.map(s => ({id: s.id, cards: [{at: Object.keys(s.events)[0]}]}))};
    const result = await applyTiming(manifest, directory);
    assert.equal(result.shots.length, count);
    assert.equal(result.durationInFrames, duration);
    for (const [i, shot] of result.shots.entries()) {
      assert.equal(shot.frames, timeline.shots[i].length);
      assert.deepEqual(shot.cues, timeline.shots[i].cues);
      assert.equal(shot.cards[0].at, Object.values(timeline.shots[i].events)[0]);
    }
  });
}

const invalidCases = [
  ['帧率不同', (m, s) => {s.fps = 24;}, /fps/],
  ['缺失轨道', m => {m.timing.track = 'missing';}, /轨道/],
  ['绝对路径', m => {m.timing.file = '/tmp/timing.json';}, /本地路径/],
  ['网络路径', m => {m.timing.file = 'https://example.com/timing.json';}, /本地路径/],
  ['空镜头', (m, s) => {s.shots = [];}, /完整同序/],
  ['缺镜', m => {m.shots = [];}, /完整同序/],
  ['镜头不匹配', m => {m.shots[0].id = 2;}, /id/],
  ['镜头乱序', (m, s) => {
    s.shots.push({...structuredClone(s.shots[0]), id: 2, from: 30, to: 60});
    s.durationInFrames = 60;
    m.shots.push({...structuredClone(m.shots[0]), id: 2});
    m.shots.reverse();
  }, /id/],
  ['重复镜头', (m, s) => {
    s.shots.push({...structuredClone(s.shots[0]), from: 30, to: 60});
    s.durationInFrames = 60;
    m.shots.push(structuredClone(m.shots[0]));
  }, /id/],
  ['冗余帧数', m => {m.shots[0].frames = 30;}, /不能手写/],
  ['冲突帧数', m => {m.shots[0].frames = 99;}, /不能手写/],
  ['冗余字幕', (m, s) => {m.shots[0].cues = s.shots[0].cues;}, /不能手写/],
  ['字幕为空也拒绝', m => {m.shots[0].cues = [];}, /不能手写/],
  ['起点缺口', (m, s) => {s.shots[0].from = 1;}, /连续/],
  ['镜间缺口', (m, s) => {
    s.shots.push({...structuredClone(s.shots[0]), id: 2, from: 31, to: 61});
    s.durationInFrames = 61;
    m.shots.push({...structuredClone(m.shots[0]), id: 2});
  }, /连续/],
  ['镜间重叠', (m, s) => {
    s.shots.push({...structuredClone(s.shots[0]), id: 2, from: 29, to: 59});
    s.durationInFrames = 59;
    m.shots.push({...structuredClone(m.shots[0]), id: 2});
  }, /连续/],
  ['长度不一致', (m, s) => {s.shots[0].length = 31;}, /连续/],
  ['总时长不一致', (m, s) => {s.durationInFrames = 31;}, /总长/],
  ['课程总时长冲突', m => {m.durationInFrames = 31;}, /冲突/],
  ['字幕重叠', (m, s) => {s.shots[0].cues.push({from: 20, to: 30, text: '重叠'});}, /重叠/],
  ['字幕越界', (m, s) => {s.shots[0].cues[0].to = 31;}, /越界/],
  ['字幕缺失', (m, s) => {delete s.shots[0].cues;}, /cues/],
  ['事件越界', (m, s) => {s.shots[0].events.reveal = 30;}, /局部帧/],
  ['未知卡片事件', m => {m.shots[0].cards[0].at = 'unknown';}, /不存在的事件/],
  ['未知分镜事件', m => {m.shots[0].boardFrame = 'unknown';}, /不存在的事件/],
  ['原型属性不是事件', m => {m.shots[0].boardFrame = 'toString';}, /不存在的事件/],
  ['卡片落点非整数', m => {m.shots[0].cards[0].at = 1.5;}, /局部帧/],
  ['分镜落点越界', m => {m.shots[0].boardFrame = 30;}, /局部帧/],
];

for (const [label, mutate, message] of invalidCases) {
  test(`拒绝${label}`, async t => {
    const manifest = sampleManifest();
    const timeline = sampleTimeline();
    mutate(manifest, timeline);
    const directory = await fixture(t, timeline);
    await assert.rejects(applyTiming(manifest, directory), message);
  });
}

test('文件缺失与 JSON 损坏时不静默回退', async t => {
  const directory = await fixture(t);
  const manifest = sampleManifest();
  manifest.timing.file = 'missing.json';
  await assert.rejects(applyTiming(manifest, directory), /ENOENT/);
  manifest.timing.file = 'timing.json';
  await writeFile(path.join(directory, 'timing.json'), '{');
  await assert.rejects(applyTiming(manifest, directory), SyntaxError);
});
