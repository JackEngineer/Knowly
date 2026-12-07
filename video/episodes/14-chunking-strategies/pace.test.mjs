import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {subtitles} from '../../lesson/cli.mjs';
import {makePacedTimeline} from './render-paced.mjs';

const read = url => readFile(new URL(url, import.meta.url), 'utf8');
const original = JSON.parse(await read('./full-timing.json'));
const opening = '../../../dist/样片/第14课/Knowly-第14课-误删笔记25天-开头带声样片';
const comparison = '../../../dist/样片/第14课/Knowly-第14课-WeKnora分块对照-带声样片';
const hook = JSON.parse(await read(opening + '-verification.json'));
const {frames, shots} = makePacedTimeline(original, hook.events, '搜索原文');
const localSrt = selection => subtitles(selection.map(shot => ({shot, startFrame: shot.from})), 30);

test('整片接入两段已审样片，字幕只平移', async () => {
  assert.equal(frames, 8726);
  assert.deepEqual(shots.map(s => s.cues.map(c => c.text)), original.shots.map(s => s.cues.map(c => c.text)));
  assert.equal(localSrt(shots.slice(0, 2)), await read(opening + '.srt'));
  assert.equal(shots[3].from, 1728);
  assert.equal(localSrt(shots.slice(3, 11)), await read(comparison + '.srt'));
});

test('重叠和练习留足读屏时间，提速后的恢复步骤按实测起音同帧显示', () => {
  assert.equal(shots[14].length - shots[14].events.limit, 200);
  assert.equal(shots[16].length - shots[16].speechEnd, 158);
  assert.equal(shots[17].events.second, original.shots[17].events.second);
  assert.equal(shots[21].events.returned, 10);
  assert.equal(shots[21].cues[0].from, shots[21].events.returned);
});

test('裁尾会吞掉最后一个词时拒绝导出', () => {
  const changed = structuredClone(original);
  changed.shots[2].speechEnd = changed.shots[2].length - 5;
  assert.throws(() => makePacedTimeline(changed, hook.events, ''), /裁到旁白/);
});
