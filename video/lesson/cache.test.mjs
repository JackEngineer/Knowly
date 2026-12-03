import assert from 'node:assert/strict';
import {mkdtemp, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {cachedArtifact, digest} from './cache.mjs';
import {parseOptions, renderWithRetry, selectShots, verifyStreams} from './render.mjs';

const lesson = {shots: [{id: 1, frames: 60}, {id: 2, frames: 90}, {id: 3, frames: 30}]};

test('样片必须显式选择全课时间线上的连续镜号，保留绝对起始帧', () => {
  assert.throws(() => parseOptions(['sample', 'a.json', 'out']), /显式/);
  assert.throws(() => parseOptions(['render', 'a.json', 'out', '--shots', '1']), /全片/);
  assert.throws(() => parseOptions(['boards', 'a.json', 'out', '--shots', '1,1']), /重复/);
  assert.throws(() => parseOptions(['boards', 'a.json', 'out', '--shots', '1x']), /逗号/);
  assert.throws(() => selectShots(lesson, {mode: 'sample', ids: [1, 3]}), /连续/);
  assert.throws(() => selectShots(lesson, {mode: 'sample', ids: [3, 2]}), /连续/);
  assert.throws(() => selectShots(lesson, {mode: 'boards', ids: [4]}), /不存在/);
  assert.throws(() => selectShots({shots: [{id: 1, frames: 30}, {id: 3, frames: 30}, {id: 2, frames: 30}]},
    {mode: 'sample', ids: [1, 2]}), /时间线/);
  const {selected, totalFrames} = selectShots(lesson, {mode: 'sample', ids: [2, 3]});
  assert.deepEqual(selected.map(item => item.startFrame), [60, 150]);
  assert.equal(totalFrames, 180);
});

test('输入帧数和声画规格不符会阻止发布', () => {
  const video = {codec_type: 'video', codec_name: 'h264', width: 1080, height: 1920,
    pix_fmt: 'yuv420p', avg_frame_rate: '30/1', nb_frames: '60', duration: '2.0'};
  const audio = {codec_type: 'audio', codec_name: 'aac', sample_rate: '48000', duration: '2.0'};
  verifyStreams([video, audio], 60, 30, true);
  verifyStreams([{...video, pix_fmt: 'yuvj420p'}, audio], 60, 30, true);
  assert.throws(() => verifyStreams([video], 60, 30, true), /不符/);
  assert.throws(() => verifyStreams([{...video, nb_frames: '59'}, audio], 60, 30, true), /不符/);
  assert.throws(() => verifyStreams([video, {...audio, duration: '1.9'}], 60, 30, true), /不符/);
  assert.throws(() => verifyStreams([video, {...audio, duration: 'N/A'}], 60, 30, true), /不符/);
});

test('缓存校验内容、绕过缓存、失败隔离和并发发布', async t => {
  const work = await mkdtemp(path.join(os.tmpdir(), 'knowly-cache-test-'));
  t.after(() => rm(work, {recursive: true, force: true}));
  const cacheDir = path.join(work, 'cache');
  const key = digest({shot: 1, startFrame: 30});
  let renders = 0;
  const options = {cacheDir, key, extension: 'png', destination: path.join(work, 'result.png'),
    produce: async file => { renders++; await writeFile(file, 'verified-image'); },
    validate: async file => assert.equal(await readFile(file, 'utf8'), 'verified-image')};
  assert.deepEqual(await cachedArtifact(options), {hit: false});
  assert.deepEqual(await cachedArtifact(options), {hit: true});
  assert.equal(renders, 1);
  await writeFile(path.join(cacheDir, key, 'artifact.png'), 'corrupt');
  assert.deepEqual(await cachedArtifact(options), {hit: false});
  assert.equal(await readFile(options.destination, 'utf8'), 'verified-image');
  assert.deepEqual(await cachedArtifact({...options, fresh: true}), {hit: false});
  assert.equal(renders, 3);
  const failedKey = digest('failure');
  await assert.rejects(cachedArtifact({...options, key: failedKey,
    validate: async () => { throw new Error('闪烁'); }}), /闪烁/);
  assert.ok(!(await readdir(cacheDir)).includes(failedKey));
  assert.deepEqual(await cachedArtifact(options), {hit: true});
  const concurrentKey = digest('concurrent');
  await Promise.all([0, 1, 2].map(index => cachedArtifact({...options, key: concurrentKey,
    destination: path.join(work, `result-${index}.png`)})));
  assert.deepEqual(await cachedArtifact({...options, key: concurrentKey}), {hit: true});
  assert.ok((await readdir(cacheDir)).every(name => !name.startsWith('.')));
});


test('浏览器临时无响应可重试，规格或持续失败会明确结束', async () => {
  let attempts = 0;
  const rendered = await renderWithRetry(4, async () => {
    if (++attempts === 1) throw new Error('Visited "http://localhost" but got no response.');
    return 'ready';
  });
  assert.equal(rendered, 'ready');
  assert.equal(attempts, 2);
  attempts = 0;
  await assert.rejects(renderWithRetry(4, () => {attempts++; throw new Error('单帧闪烁');}), /闪烁/);
  assert.equal(attempts, 3);
  attempts = 0;
  await assert.rejects(renderWithRetry(4, () => {attempts++; throw new Error('规格错误');}), /规格/);
  assert.equal(attempts, 1);
});
