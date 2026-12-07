import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {validateTiming} from './render-liufei-paced.mjs';

const original = JSON.parse(await readFile(new URL('./liufei-paced-timing.json', import.meta.url), 'utf8'));
function fixture() {
  return structuredClone(original);
}

test('仅接受 Seed Audio 1.5 和刘飞 2.0 的干声时轴', () => {
  assert.equal(validateTiming(fixture()).shots.length, 23);
  for (const [field, value] of [['model', 'doubao-seed-tts-2.0'], ['speaker', 'other'],
    ['audio', 'liufei-paced-mix.m4a']]) {
    const timing = fixture();
    timing[field] = value;
    assert.throws(() => validateTiming(timing));
  }
});

test('拒绝损失 POV 事件、原文先展示或练习全文的时轴', () => {
  for (const change of [timing => delete timing.shots[0].events.restore,
    timing => delete timing.shots[0].events.evidence,
    timing => delete timing.shots[2].showSourceOnEntry, timing => delete timing.shots[16].reading]) {
    const timing = fixture();
    change(timing);
    assert.throws(() => validateTiming(timing));
  }
});

test('拒绝字幕与镜头重叠、越界及总长不符', () => {
  for (const change of [timing => timing.shots[1].from++, timing => timing.frames++,
    timing => timing.shots[0].cues[0].to = timing.shots[0].length + 1]) {
    const timing = fixture();
    change(timing);
    assert.throws(() => validateTiming(timing));
  }
});
