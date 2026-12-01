import assert from 'node:assert/strict';
import test from 'node:test';
import {imageInsertion, magnification, markerProgress, pageFold} from '../revised-opening/motion-effects.mjs';
import timing from '../revised-opening/timing.json' with {type: 'json'};

test('整张图片移进第二份 PDF 后，观众才听到猜题', () => {
  const shot = timing.shots.find(s => s.id === 2);
  const atFrame = frame => imageInsertion((frame - shot.from) / timing.fps);
  assert.equal(atFrame(shot.from), 0);
  assert.equal(imageInsertion(1.75), 0);
  assert.ok(imageInsertion(2.6) > 0 && imageInsertion(2.6) < 1);
  const prompt = timing.cues.find(c => c.text === '同一个程序，');
  assert.equal(atFrame(prompt.from - 1), 1);
  assert.equal(atFrame(timing.events.pauseEnd), 1);
});

test('荧光笔在原句起音之前不出现，0.8 秒内画满后停留', () => {
  assert.deepEqual([-1, 0, 0.4, 0.8, 2].map(markerProgress), [0, 0, 0.875, 1, 1]);
});

test('翻页中途保留真实原页与下一页的明确分界', () => {
  assert.equal(pageFold(0.35).phase, 'before');
  const midway = pageFold(1.05);
  assert.equal(midway.phase, 'turn');
  assert.ok(midway.rest.length >= 3 && midway.corner.length >= 3);
  assert.equal(midway.flap.length, midway.corner.length);
  for (const [x, y] of [...midway.rest, ...midway.corner]) {
    assert.ok(x >= 0 && x <= 539 && y >= 0 && y <= 208);
  }
  assert.equal(pageFold(1.75).phase, 'after');
  assert.equal(pageFold(5).phase, 'after');
});

test('笔画取样保持同心变焦，按指数曲线推近后定格', () => {
  const last = 8 / 2.2;
  assert.equal(magnification(0.5), 1);
  assert.ok(Math.abs(magnification(1.95) - Math.sqrt(last)) < 1e-8);
  assert.equal(magnification(3.4), last);
  assert.equal(magnification(7), last);
});
