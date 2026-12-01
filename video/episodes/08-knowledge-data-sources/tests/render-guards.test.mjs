/** 纯离线契约测试：所有内容均为系统临时目录里的非媒体占位字节，不启动准备/浏览器/ffmpeg。 */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {lstat, mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, symlink, unlink, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {createOutputGuard, EPISODE_RELATIVE, lockPreparedInputs, PREPARATION_STATIC_INPUTS,
  PREPARED_AAC_COMMAND, PREPARED_OUTPUT_NAMES, SAMPLE_OUTPUT_NAMES} from '../render-guards.mjs';

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const ASSETS = EPISODE_RELATIVE + '/assets/sample-07-10';
const MANIFEST = ASSETS + '/prep-verification.json';
const RENDER_SOURCES = [EPISODE_RELATIVE + '/render-sample.mjs', EPISODE_RELATIVE + '/render-guards.mjs',
  EPISODE_RELATIVE + '/Sample.jsx', EPISODE_RELATIVE + '/scenes/PdfSourceSample.jsx',
  'video/episodes/03-cosine-similarity/edition2/DepthGrid.jsx'];

async function temporaryProject(t) {
  const parent = await realpath(os.tmpdir());
  const sandbox = await mkdtemp(path.join(parent, 'knowly-render-guards-'));
  const identity = await lstat(sandbox);
  const root = path.join(sandbox, 'project');
  const foreign = path.join(sandbox, 'foreign');
  await mkdir(root);
  await mkdir(foreign);
  await writeFile(path.join(foreign, 'KEEP'), 'FOREIGN SENTINEL');
  t.after(async () => {
    // 只清理本测试创建的随机目录，不清理仓库、不跟随根链接。
    assert.equal(path.dirname(sandbox), parent);
    assert.ok(path.basename(sandbox).startsWith('knowly-render-guards-'));
    const current = await lstat(sandbox);
    assert.ok(current.isDirectory() && !current.isSymbolicLink());
    assert.equal(current.ino, identity.ino);
    assert.equal(current.dev, identity.dev);
    assert.equal(await realpath(sandbox), sandbox);
    await rm(sandbox, {recursive: true, force: false});
  });
  const owned = relative => {
    const absolute = path.resolve(root, relative);
    assert.ok(absolute.startsWith(root + path.sep), '测试路径必须位于临时项目中');
    return absolute;
  };
  const put = async (relative, bytes) => {
    const absolute = owned(relative);
    await mkdir(path.dirname(absolute), {recursive: true});
    await writeFile(absolute, bytes);
    return digest(bytes);
  };
  const untouched = async () => {
    assert.deepEqual(await readdir(foreign), ['KEEP']);
    assert.equal(await readFile(path.join(foreign, 'KEEP'), 'utf8'), 'FOREIGN SENTINEL');
  };
  return {root, foreign, owned, put, untouched};
}

async function preparedFixture(t) {
  const f = await temporaryProject(t);
  const timing = {fps: 30, durationInFrames: 600, shots: [
    {id: 7, from: 0, to: 120}, {id: 8, from: 120, to: 240},
    {id: 9, from: 240, to: 480}, {id: 10, from: 480, to: 600},
  ], events: {quote: 10, formats: 80, originals: 120, method: 260, noOcr: 290, question: 310,
    pauseStart: 360, pauseEnd: 480, textResult: 490, imageResult: 530, caveat: 570}};
  const source = {counts: {text: 21, image: 0}, offline_fixture: true};
  const input_sha256 = {};
  for (const relative of PREPARATION_STATIC_INPUTS) {
    input_sha256[relative] = await f.put(relative, 'OFFLINE STATIC FIXTURE: ' + relative);
  }
  const takes = [];
  for (const scene_id of [7, 8, 9, 10]) {
    const voice = EPISODE_RELATIVE + '/assets/voice-source/' + String(scene_id).padStart(2, '0') + '/';
    const narration = '仅用于离线护栏测试的第' + scene_id + '镜占位文本。';
    const request = {scene_id, narration, narration_sha256: digest(narration), model: 'doubao-seed-tts-2.0',
      speaker: 'zh_male_liufei_uranus_bigtts', sample_rate: 24000, output_format: 'mp3', profile: 'offline-test'};
    input_sha256[voice + 'request.json'] = await f.put(voice + 'request.json', JSON.stringify(request));
    input_sha256[voice + 'response.json'] = await f.put(voice + 'response.json', JSON.stringify({offline_fixture: true, scene_id}));
    input_sha256[voice + 'original.mp3'] = await f.put(voice + 'original.mp3', 'NOT MEDIA: OFFLINE ORIGINAL ' + scene_id);
    takes.push({scene_id, request: voice + 'request.json', response: voice + 'response.json', response_payload_path: '$',
      narration_sha256: request.narration_sha256, request_sha_fields: ['narration_sha256'], request_profile: request.profile,
      requested_model: request.model, requested_speaker: request.speaker, requested_sample_rate: request.sample_rate,
      requested_format: request.output_format, original_audio: voice + 'original.mp3',
      original_audio_sha256: input_sha256[voice + 'original.mp3'], decoded_pcm_sha256: digest('NOT REAL PCM ' + scene_id),
      decoded_pcm_samples: 192000, all_source_pcm_preserved: true, trimmed_samples: 0, time_stretch: false,
      added_pause_frames: scene_id === 9 ? 120 : 0, phonetic_review_performed: false});
  }
  const output_sha256 = {};
  for (const name of PREPARED_OUTPUT_NAMES) {
    const bytes = name === 'timing.json' ? JSON.stringify(timing) : name === 'source.json' ?
      JSON.stringify(source) : 'NOT MEDIA: OFFLINE PREPARED PAYLOAD ' + name;
    output_sha256[name] = await f.put(ASSETS + '/' + name, bytes);
  }
  for (const relative of RENDER_SOURCES) await f.put(relative, '// OFFLINE SOURCE FIXTURE: ' + relative);
  const manifest = {schema_version: 1, status: 'local_preparation_verified_not_listened', scope: 'OFFLINE TEST ONLY',
    fps: 30, durationInFrames: 600, sample_rate: 48000, channels: 1, pcm_bits_per_sample: 16, samples_per_frame: 1600,
    pcm_samples: 960000, assembled_pcm_sha256: digest('NOT REAL ASSEMBLED PCM'), input_sha256, output_sha256,
    verification_self_hash: '非递归摘要；成功stdout另记账本摘要。', takes, response_adaptations: [],
    events: {}, caption_boundaries: [], word_alignment: 'OFFLINE FIXTURE', delayed_event_boundaries_requiring_review: [],
    pause: {from: 360, to: 480, frames: 120, seconds: 4, pcm_samples: 192000, pcm_all_zero: true,
      rule: 'OFFLINE FIXTURE', aac_decoded_diagnostic: {samples: 192000, peak_abs_int16: 0, rms_dbfs: null, all_zero: true},
      aac_max_rms_dbfs: -60},
    aac: {encoder: 'ffmpeg native aac', pns: false, encode_count_from_assembled_pcm: 1,
      encode_command: [...PREPARED_AAC_COMMAND], actual_metadata: {codec_name: 'aac', sample_rate: 48000, channels: 1,
        time_base: '1/48000', duration_ts: 960000, duration: '20.000000'},
      decoded_samples_including_codec_tail_padding: 961536, note: 'OFFLINE FIXTURE'},
    checks: {narration_utf8_sha256: true, full_server_word_coverage: true, all_full_source_pcm_preserved: true,
      pcm_exact_duration_frames_times_1600: true, caption_overlap_free: true, question_caption_until_pauseEnd: true,
      result_captions_gated_by_result_events: true, pause_120_frames_zero_pcm: true,
      reviewed_original_pages_copied_and_hashed: true, experiment_counts_from_output: {text: 21, image: 0}},
    phonetic_review: {performed: false, distinction: 'NOT LISTENED', remaining: ['真实听审']}, raw_inputs_modified: false};
  const save = async () => f.put(MANIFEST, JSON.stringify(manifest, null, 2) + '\n');
  await save();
  return {...f, manifest, timing, source, save};
}

async function stage(guard, token) {
  const paths = await guard.paths(token);
  for (const key of Object.keys(SAMPLE_OUTPUT_NAMES)) await writeFile(paths[key], 'STAGED OFFLINE ' + key);
  return paths;
}

test('合法账本：七项产物、23项准备输入、账本自身和五个渲染源码均被锁定', async t => {
  const f = await preparedFixture(t);
  const lock = await lockPreparedInputs(f.root);
  assert.equal(Object.keys(lock.inputsSha256).length, 36);
  assert.equal(lock.inputsSha256[MANIFEST], digest(await readFile(f.owned(MANIFEST))));
  assert.equal(lock.timing.durationInFrames, 600);
  assert.equal(lock.manifest.phonetic_review.performed, false);
  assert.equal(lock.manifest.pause.aac_decoded_diagnostic.rms_dbfs, null);
  assert.ok(Object.isFrozen(lock.inputsSha256));
  await lock.assertUnchanged();
  await assert.rejects(lstat(f.owned('dist')), {code: 'ENOENT'});
});

test('七项产物任一字节变化均拒绝，包括同元数据的混合/旧AAC、WAV和字幕', async t => {
  const f = await preparedFixture(t);
  for (const name of PREPARED_OUTPUT_NAMES) {
    const relative = ASSETS + '/' + name;
    const original = await readFile(f.owned(relative));
    await f.put(relative, Buffer.concat([original, Buffer.from(' STALE OR MIXED')]));
    await assert.rejects(lockPreparedInputs(f.root), /准备产物摘要不符/, name);
    await f.put(relative, original);
  }
});

test('全部23项准备输入逐项改字节均拒绝：请求、响应、原音频、PDF、原页、口播和准备器', async t => {
  const f = await preparedFixture(t);
  assert.equal(Object.keys(f.manifest.input_sha256).length, 23);
  for (const relative of Object.keys(f.manifest.input_sha256)) {
    const original = await readFile(f.owned(relative));
    await f.put(relative, Buffer.concat([original, Buffer.from(' CHANGED')]));
    await assert.rejects(lockPreparedInputs(f.root), /准备输入摘要不符/, relative);
    await f.put(relative, original);
  }
});

test('七项产物摘要和全部准备输入摘要的条目均必需，不接受缺省或任意多余路径', async t => {
  const f = await preparedFixture(t);
  for (const [key, map] of [['output_sha256', f.manifest.output_sha256], ['input_sha256', f.manifest.input_sha256]]) {
    for (const name of Object.keys(map)) {
      const original = map[name];
      delete map[name];
      await f.save();
      await assert.rejects(lockPreparedInputs(f.root), /缺少或含未授权条目/, key + ':' + name);
      map[name] = original;
    }
    map['../../NEVER_READ'] = digest('unapproved');
    await f.save();
    await assert.rejects(lockPreparedInputs(f.root), /缺少或含未授权条目/);
    delete map['../../NEVER_READ'];
  }
});

test('缺失、空、损坏、null账本及缺失输入均立即拒绝，不生成输出目录', async t => {
  const f = await preparedFixture(t);
  await unlink(f.owned(MANIFEST));
  await assert.rejects(lockPreparedInputs(f.root), {code: 'ENOENT'});
  for (const bytes of ['', '{broken JSON', 'null']) {
    await f.put(MANIFEST, bytes);
    await assert.rejects(lockPreparedInputs(f.root));
  }
  await f.save();
  await unlink(f.owned(f.manifest.takes[0].response));
  await assert.rejects(lockPreparedInputs(f.root), {code: 'ENOENT'});
  await assert.rejects(lstat(f.owned('dist')), {code: 'ENOENT'});
});

test('禁PNS记录、单次编码和原命令都必须精确匹配，不接受重复覆盖参数', async t => {
  const f = await preparedFixture(t);
  const original = structuredClone(f.manifest.aac);
  const cases = [
    a => { a.pns = true; }, a => { delete a.pns; }, a => { a.pns = 'false'; },
    a => { a.encoder = 'other encoder'; }, a => { a.encode_count_from_assembled_pcm = 2; },
    a => { a.encode_command[a.encode_command.indexOf('-aac_pns') + 1] = '1'; },
    a => { a.encode_command.splice(a.encode_command.indexOf('-aac_pns'), 2); },
    a => { a.encode_command.splice(-1, 0, '-aac_pns', '1'); },
    a => { a.encode_command[a.encode_command.indexOf('-c:a') + 1] = 'copy'; },
  ];
  for (const mutate of cases) {
    f.manifest.aac = structuredClone(original);
    mutate(f.manifest.aac);
    await f.save();
    await assert.rejects(lockPreparedInputs(f.root), /禁PNS单次编码记录不符/);
  }
});

test('非法帧率/PCM、停顿、校验声明、声道和编辑时间线记录拒绝', async t => {
  const f = await preparedFixture(t);
  const original = structuredClone(f.manifest);
  const cases = [m => { m.schema_version = 2; }, m => { m.status = 'verified_and_listened'; },
    m => { m.fps = 24; }, m => { m.pcm_samples--; }, m => { m.pause.frames = 119; },
    m => { m.pause.to++; }, m => { m.pause.pcm_all_zero = false; },
    m => { m.checks.full_server_word_coverage = false; }, m => { m.raw_inputs_modified = true; },
    m => { m.aac.actual_metadata.channels = 2; }, m => { m.aac.actual_metadata.duration_ts--; },
    m => { m.aac.actual_metadata.time_base = 'bad'; },
    m => { m.aac.decoded_samples_including_codec_tail_padding = 1; },
    m => { m.takes[2].added_pause_frames = 0; }, m => { m.takes[0].trimmed_samples = 1; }];
  for (const mutate of cases) {
    Object.assign(f.manifest, structuredClone(original));
    mutate(f.manifest);
    await f.save();
    await assert.rejects(lockPreparedInputs(f.root));
  }
});

test('来源计数不能缺省，事件也不能改成提前揭晓，即使已重写对应产物摘要', async t => {
  const f = await preparedFixture(t);
  delete f.source.counts;
  f.manifest.output_sha256['source.json'] = await f.put(ASSETS + '/source.json', JSON.stringify(f.source));
  await f.save();
  await assert.rejects(lockPreparedInputs(f.root), new RegExp('来源缺少实测21/0'));
  f.source.counts = {text: 21, image: 0};
  f.manifest.output_sha256['source.json'] = await f.put(ASSETS + '/source.json', JSON.stringify(f.source));
  f.timing.events.textResult = 479;
  f.manifest.output_sha256['timing.json'] = await f.put(ASSETS + '/timing.json', JSON.stringify(f.timing));
  await f.save();
  await assert.rejects(lockPreparedInputs(f.root), /事件顺序不符/);
});

test('takes与请求/原音频摘要必须关联，不接受任意外部、跨镜或穿越路径', async t => {
  const f = await preparedFixture(t);
  const take = f.manifest.takes[0];
  const original = structuredClone(take);
  const cases = [
    v => { v.original_audio_sha256 = digest('DIFFERENT'); }, v => { v.narration_sha256 = digest('DIFFERENT'); },
    v => { v.requested_sample_rate = 48000; }, v => { v.request_profile = 'DIFFERENT'; },
    v => { v.request = f.manifest.takes[1].request; },
    v => { v.original_audio = '/tmp/NEVER_READ'; }, v => { v.original_audio = '../../NEVER_READ'; },
    v => { v.original_audio = f.manifest.takes[1].original_audio; },
  ];
  for (const mutate of cases) {
    Object.assign(take, structuredClone(original));
    mutate(take);
    await f.save();
    await assert.rejects(lockPreparedInputs(f.root));
  }
  await f.untouched();
});

test('账本自身、任一准备输入/产物及五个渲染源码在期间改变都拒绝', async t => {
  const f = await preparedFixture(t);
  const lock = await lockPreparedInputs(f.root);
  for (const relative of Object.keys(lock.inputsSha256)) {
    const original = await readFile(f.owned(relative));
    await f.put(relative, Buffer.concat([original, Buffer.from(' ')]));
    await assert.rejects(lock.assertUnchanged(), /渲染期间输入变化/, relative);
    await f.put(relative, original);
  }
  await lock.assertUnchanged();
});

test('输入普通文件和祖先的symlink即使内容摘要相同也拒绝', async t => {
  const f = await preparedFixture(t);
  const audio = f.owned(f.manifest.takes[0].original_audio);
  const movedAudio = f.owned('kept-original.mp3');
  await rename(audio, movedAudio);
  await symlink(movedAudio, audio);
  await assert.rejects(lockPreparedInputs(f.root), /符号链接/);
  await unlink(audio);
  await rename(movedAudio, audio);
  const voiceDirectory = path.dirname(audio);
  const movedVoice = f.owned('kept-voice');
  await rename(voiceDirectory, movedVoice);
  await symlink(movedVoice, voiceDirectory);
  await assert.rejects(lockPreparedInputs(f.root), /符号链接/);
  await f.untouched();
});

test('合法输出只覆盖三个固定文件；清理仅删除本次work，保留其他文件及bundle/public链接目标', async t => {
  const f = await temporaryProject(t);
  const guard = await createOutputGuard(f.root);
  const token = await guard.createWork();
  const staged = await stage(guard, token);
  await writeFile(path.join(guard.outputDirectory, 'UNRELATED'), 'KEEP UNRELATED');
  for (const output of Object.values(guard.outputs)) await writeFile(output, 'OLD OUTPUT');
  await mkdir(staged.bundleDirectory);
  await symlink(f.foreign, path.join(staged.bundleDirectory, 'public'));
  await guard.commit(token);
  for (const [key, output] of Object.entries(guard.outputs)) {
    assert.equal(await readFile(output, 'utf8'), 'STAGED OFFLINE ' + key);
  }
  await guard.cleanup(token);
  await assert.rejects(lstat(token.path), {code: 'ENOENT'});
  assert.equal(await readFile(path.join(guard.outputDirectory, 'UNRELATED'), 'utf8'), 'KEEP UNRELATED');
  await assert.rejects(guard.cleanup(token), /未由本实例创建/);
  await f.untouched();
});

test('创建输出前拒绝dist、样片、第08课中任一级symlink，不在目标目录创建子项', async t => {
  for (const relative of ['dist', 'dist/样片', 'dist/样片/第08课']) {
    await t.test(relative, async child => {
      const f = await temporaryProject(child);
      const link = f.owned(relative);
      await mkdir(path.dirname(link), {recursive: true});
      await symlink(f.foreign, link);
      await assert.rejects(createOutputGuard(f.root), /符号链接/);
      await f.untouched();
    });
  }
});

test('输出祖先随后换成symlink时，创建work、提交和清理全部拒绝', async t => {
  const f = await temporaryProject(t);
  const guard = await createOutputGuard(f.root);
  const token = await guard.createWork();
  await stage(guard, token);
  await rename(guard.outputDirectory, f.owned('kept-output'));
  await symlink(f.foreign, guard.outputDirectory);
  await assert.rejects(guard.createWork(), /符号链接/);
  await assert.rejects(guard.commit(token), /符号链接/);
  await assert.rejects(guard.cleanup(token), /符号链接/);
  await f.untouched();
});

test('工作目录本身换成symlink时，不跟随、不提交、不递归清理目标', async t => {
  const f = await temporaryProject(t);
  const guard = await createOutputGuard(f.root);
  const token = await guard.createWork();
  await rename(token.path, f.owned('kept-work'));
  await symlink(f.foreign, token.path);
  await assert.rejects(guard.paths(token), /符号链接/);
  await assert.rejects(guard.commit(token), /符号链接/);
  await assert.rejects(guard.cleanup(token), /符号链接/);
  await f.untouched();
});

test('工作目录换成同名真实目录也因inode不同而拒绝清理', async t => {
  const f = await temporaryProject(t);
  const guard = await createOutputGuard(f.root);
  const token = await guard.createWork();
  await rename(token.path, f.owned('kept-work'));
  await mkdir(token.path);
  await writeFile(path.join(token.path, 'KEEP'), 'REPLACEMENT');
  await assert.rejects(guard.cleanup(token), /目录或文件被替换/);
  assert.equal(await readFile(path.join(token.path, 'KEEP'), 'utf8'), 'REPLACEMENT');
});

test('输出祖先换成同名真实目录也不能复用旧输出能力', async t => {
  const f = await temporaryProject(t);
  const guard = await createOutputGuard(f.root);
  const token = await guard.createWork();
  await rename(f.owned('dist'), f.owned('kept-dist'));
  await mkdir(guard.outputDirectory, {recursive: true});
  await assert.rejects(guard.createWork(), /目录或文件被替换/);
  await assert.rejects(guard.cleanup(token), /目录或文件被替换/);
});

test('任一最终文件为symlink即全体预检失败，不先覆盖其他旧输出', async t => {
  for (const badKey of Object.keys(SAMPLE_OUTPUT_NAMES)) {
    await t.test(badKey, async child => {
      const f = await temporaryProject(child);
      const guard = await createOutputGuard(f.root);
      const token = await guard.createWork();
      await stage(guard, token);
      for (const [key, file] of Object.entries(guard.outputs)) {
        if (key === badKey) await symlink(path.join(f.foreign, 'KEEP'), file);
        else await writeFile(file, 'OLD ' + key);
      }
      await assert.rejects(guard.commit(token), /符号链接/);
      for (const [key, file] of Object.entries(guard.outputs)) {
        if (key !== badKey) assert.equal(await readFile(file, 'utf8'), 'OLD ' + key);
      }
      await guard.cleanup(token);
      await f.untouched();
    });
  }
});

test('暂存文件或bundle根为symlink时拒绝写入/提交；清理自身目录不跟随其内部链接', async t => {
  const f = await temporaryProject(t);
  const guard = await createOutputGuard(f.root);
  const token = await guard.createWork();
  const paths = await guard.paths(token);
  await symlink(path.join(f.foreign, 'KEEP'), paths.sample);
  await assert.rejects(guard.paths(token), /符号链接/);
  await assert.rejects(guard.commit(token), /符号链接/);
  await unlink(paths.sample);
  await symlink(f.foreign, paths.bundleDirectory);
  await assert.rejects(guard.paths(token), /符号链接/);
  await guard.cleanup(token);
  await f.untouched();
});

test('猜中临时目录前缀或伪造token也不能清理；另一实例不能接管旧work', async t => {
  const f = await temporaryProject(t);
  const guard = await createOutputGuard(f.root);
  const unowned = path.join(guard.outputDirectory, '.render-sample-unowned');
  await mkdir(unowned);
  await writeFile(path.join(unowned, 'KEEP'), 'UNOWNED');
  await assert.rejects(guard.cleanup(Object.freeze({path: unowned})), /未由本实例创建/);
  const token = await guard.createWork();
  const other = await createOutputGuard(f.root);
  await assert.rejects(other.cleanup(token), /未由本实例创建/);
  await guard.cleanup(token);
  assert.equal(await readFile(path.join(unowned, 'KEEP'), 'utf8'), 'UNOWNED');
});

test('非目录祖先和不完整暂存文件拒绝，不发布部分文件', async t => {
  const f = await temporaryProject(t);
  await f.put('dist', 'NOT DIRECTORY');
  await assert.rejects(createOutputGuard(f.root), /路径类型不符/);
  await unlink(f.owned('dist'));
  const guard = await createOutputGuard(f.root);
  const token = await guard.createWork();
  const staged = await guard.paths(token);
  await writeFile(staged.picture, 'ONLY PICTURE');
  for (const file of Object.values(guard.outputs)) await writeFile(file, 'OLD');
  await assert.rejects(guard.commit(token), {code: 'ENOENT'});
  for (const file of Object.values(guard.outputs)) assert.equal(await readFile(file, 'utf8'), 'OLD');
  await guard.cleanup(token);
});
