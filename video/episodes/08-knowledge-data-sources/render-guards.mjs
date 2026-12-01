/** 第08课专用离线护栏。只读准备证据；输出能力仅限固定样片目录。 */
import {createHash} from 'node:crypto';
import {constants} from 'node:fs';
import {lstat, mkdir, mkdtemp, open, realpath, rename, rm} from 'node:fs/promises';
import path from 'node:path';

export const EPISODE_RELATIVE = 'video/episodes/08-knowledge-data-sources';
export const PREPARED_OUTPUT_NAMES = Object.freeze([
  'timing.json', 'source.json', 'narration.wav', 'narration.m4a', 'subtitles.srt',
  'B-文字层.png', 'B-纯图像.png',
]);
export const PREPARATION_STATIC_INPUTS = Object.freeze([
  'lessons/08-knowledge-data-sources/分镜/镜头数据.json',
  'lessons/08-knowledge-data-sources/分镜/校验记录.json',
  'lessons/08-knowledge-data-sources/口播稿.txt',
  'lessons/08-knowledge-data-sources/实验/来源记录.json',
  'lessons/08-knowledge-data-sources/实验/实验输出.json',
  'lessons/08-knowledge-data-sources/实验/教学原文.txt',
  'lessons/08-knowledge-data-sources/分镜/素材/B-文字层.png',
  'lessons/08-knowledge-data-sources/分镜/素材/B-纯图像.png',
  'lessons/08-knowledge-data-sources/实验/输入/新版说明-文字层.pdf',
  'lessons/08-knowledge-data-sources/实验/输入/新版说明-纯图像.pdf',
  EPISODE_RELATIVE + '/prepare-sample.py',
]);
const RENDER_SOURCES = Object.freeze([
  EPISODE_RELATIVE + '/render-sample.mjs', EPISODE_RELATIVE + '/render-guards.mjs',
  EPISODE_RELATIVE + '/Sample.jsx', EPISODE_RELATIVE + '/scenes/PdfSourceSample.jsx',
  'video/episodes/03-cosine-similarity/edition2/DepthGrid.jsx',
]);
// 对照准备器现有编码记录，不执行命令，也不推测位流的PNS特征。
export const PREPARED_AAC_COMMAND = Object.freeze([
  'ffmpeg', '-nostdin', '-hide_banner', '-loglevel', 'error', '-y',
  '-protocol_whitelist', 'file,pipe', '-i', 'narration.wav', '-map', '0:a:0',
  '-map_metadata', '-1', '-c:a', 'aac', '-aac_pns', '0', '-b:a', '144k',
  '-threads', '1', '-fflags', '+bitexact', '-flags:a', '+bitexact',
  '-movie_timescale', '48000', '-movflags', '+faststart', 'narration.m4a',
]);
export const SAMPLE_OUTPUT_NAMES = Object.freeze({
  picture: 'Knowly-第08课-第07至10镜-静音样片.mp4',
  sample: 'Knowly-第08课-第07至10镜-带声样片.mp4',
  metadata: 'Knowly-第08课-第07至10镜-渲染元数据.json',
});
const STAGED_NAMES = Object.freeze({picture: 'picture.mp4', sample: 'sample.mp4', metadata: 'metadata.json'});
const MANIFEST_NAME = 'prep-verification.json';
const ASSETS_RELATIVE = EPISODE_RELATIVE + '/assets/sample-07-10';
const HASH = /^[a-f0-9]{64}$/;
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const sameIdentity = (a, b) => a.dev === b.dev && a.ino === b.ino;

function requireGuard(condition, message) {
  if (!condition) throw new Error('样片护栏拒绝：' + message);
}
function relativeParts(relative) {
  requireGuard(typeof relative === 'string' && !path.isAbsolute(relative), '不接受绝对输入标签');
  const parts = relative.split('/');
  requireGuard(parts.every(p => p && p !== '.' && p !== '..' && !p.includes('\\') && !p.includes('\0')),
    '输入标签不规范或越界：' + relative);
  return parts;
}
async function canonicalRoot(directory) {
  const absolute = path.resolve(directory);
  const info = await lstat(absolute);
  requireGuard(info.isDirectory() && !info.isSymbolicLink(), '工作区根必须是真实目录');
  return realpath(absolute); // 仅将调用方信任的工作区锚点规范化；锚点以下不跟随链接。
}
async function inspectPath(root, relative, {directory = false, create = false} = {}) {
  const parts = relative === '' ? [] : relativeParts(relative);
  const observations = [];
  let current = root;
  for (let index = -1; index < parts.length; index++) {
    if (index >= 0) current = path.join(current, parts[index]);
    const isDirectory = index < parts.length - 1 || directory || index === -1;
    let info;
    try { info = await lstat(current); } catch (error) {
      if (!create || !isDirectory || error.code !== 'ENOENT') throw error;
      try { await mkdir(current); } catch (mkdirError) {
        if (mkdirError.code !== 'EEXIST') throw mkdirError;
      }
      info = await lstat(current);
    }
    requireGuard(!info.isSymbolicLink(), '路径含符号链接：' + current);
    requireGuard(isDirectory ? info.isDirectory() : info.isFile(), '路径类型不符：' + current);
    requireGuard(await realpath(current) === current, '真实路径越界：' + current);
    observations.push({path: current, dev: info.dev, ino: info.ino});
  }
  return observations;
}
function assertIdentities(actual, expected, context) {
  requireGuard(actual.length === expected.length && actual.every((item, index) =>
    item.path === expected[index].path && sameIdentity(item, expected[index])), context + '目录或文件被替换');
}
async function readInput(root, relative) {
  const before = await inspectPath(root, relative);
  const file = before.at(-1).path;
  const handle = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const info = await handle.stat();
    requireGuard(info.isFile() && sameIdentity(info, before.at(-1)), '打开时输入被替换：' + relative);
    const bytes = await handle.readFile();
    requireGuard(bytes.length > 0, '输入为空：' + relative);
    assertIdentities(await inspectPath(root, relative), before, '读取期间');
    return bytes;
  } finally { await handle.close(); }
}
function parseJson(bytes, label) {
  try { return JSON.parse(bytes.toString('utf8')); } catch (error) {
    throw new Error('样片护栏拒绝：JSON不可解析：' + label, {cause: error});
  }
}
function exactKeys(value, expected, context) {
  requireGuard(record(value) && Object.keys(value).length === expected.length &&
    expected.every(key => Object.hasOwn(value, key)), context + '缺少或含未授权条目');
  for (const [key, digest] of Object.entries(value)) {
    requireGuard(typeof digest === 'string' && HASH.test(digest), context + '摘要无效：' + key);
  }
}
function validateTimeline(timing) {
  requireGuard(record(timing) && timing.fps === 30 && Number.isSafeInteger(timing.durationInFrames) &&
    timing.durationInFrames > 0 && Array.isArray(timing.shots) && timing.shots.length === 4, '不是30fps四镜时标');
  let end = 0;
  timing.shots.forEach((shot, index) => {
    requireGuard(record(shot) && shot.id === index + 7 && shot.from === end &&
      Number.isSafeInteger(shot.to) && shot.to > end, '镜头不连续');
    end = shot.to;
  });
  requireGuard(end === timing.durationInFrames, '时标总帧数不符');
  const e = timing.events;
  const keys = ['quote', 'formats', 'originals', 'method', 'noOcr', 'question',
    'pauseStart', 'pauseEnd', 'textResult', 'imageResult', 'caveat'];
  requireGuard(record(e) && keys.every(k => Number.isSafeInteger(e[k]) && e[k] >= 0 && e[k] < end), '事件帧缺失');
  requireGuard(e.quote < e.formats && e.formats < e.originals && e.originals === timing.shots[1].from &&
    timing.shots[2].from <= e.method && e.method < e.noOcr && e.noOcr < e.question &&
    e.question < e.pauseStart && e.pauseEnd - e.pauseStart === 120 &&
    e.pauseEnd === timing.shots[2].to && e.pauseEnd === timing.shots[3].from &&
    e.pauseEnd <= e.textResult && e.textResult < e.imageResult && e.imageResult < e.caveat,
  '方法、问句、停顿或结果事件顺序不符');
}
function validateManifest(manifest, timing, source) {
  validateTimeline(timing);
  const m = manifest;
  requireGuard(record(m) && m.schema_version === 1 && m.status === 'local_preparation_verified_not_listened' &&
    m.fps === 30 && m.durationInFrames === timing.durationInFrames && m.sample_rate === 48000 &&
    m.channels === 1 && m.pcm_bits_per_sample === 16 && m.samples_per_frame === 1600 &&
    m.pcm_samples === timing.durationInFrames * 1600 && Number.isSafeInteger(m.pcm_samples) &&
    HASH.test(m.assembled_pcm_sha256), '准备账本格式或PCM长度不符');
  requireGuard(record(source?.counts) && source.counts.text === 21 && source.counts.image === 0, '来源缺少实测21/0');
  const requiredChecks = ['narration_utf8_sha256', 'full_server_word_coverage', 'all_full_source_pcm_preserved',
    'pcm_exact_duration_frames_times_1600', 'caption_overlap_free', 'question_caption_until_pauseEnd',
    'result_captions_gated_by_result_events', 'pause_120_frames_zero_pcm', 'reviewed_original_pages_copied_and_hashed'];
  requireGuard(record(m.checks) && requiredChecks.every(k => m.checks[k] === true) &&
    m.checks.experiment_counts_from_output?.text === 21 && m.checks.experiment_counts_from_output?.image === 0 &&
    m.raw_inputs_modified === false && m.phonetic_review?.performed === false, '准备校验或未听审状态不符');
  const pause = m.pause;
  requireGuard(record(pause) && pause.from === timing.events.pauseStart && pause.to === timing.events.pauseEnd &&
    pause.frames === 120 && pause.seconds === 4 && pause.pcm_samples === 192000 && pause.pcm_all_zero === true,
  '账本停顿与120帧零PCM不符');
  const aac = m.aac;
  requireGuard(record(aac) && aac.encoder === 'ffmpeg native aac' && aac.pns === false &&
    aac.encode_count_from_assembled_pcm === 1 &&
    JSON.stringify(aac.encode_command) === JSON.stringify(PREPARED_AAC_COMMAND), '禁PNS单次编码记录不符');
  const meta = aac.actual_metadata;
  requireGuard(record(meta) && meta.codec_name === 'aac' && meta.sample_rate === 48000 && meta.channels === 1 &&
    Number.isSafeInteger(aac.decoded_samples_including_codec_tail_padding) &&
    aac.decoded_samples_including_codec_tail_padding >= m.pcm_samples, 'AAC记录不是完整48k单声道');
  const timeBase = typeof meta.time_base === 'string' && /^([1-9]\d*)\/([1-9]\d*)$/.exec(meta.time_base);
  const ticks = String(meta.duration_ts);
  requireGuard(timeBase && /^[1-9]\d*$/.test(ticks), 'AAC编辑时间线无效');
  requireGuard(BigInt(ticks) * BigInt(timeBase[1]) * 30n ===
    BigInt(timing.durationInFrames) * BigInt(timeBase[2]), 'AAC编辑时间线长度不符');
  requireGuard(Array.isArray(m.takes) && m.takes.length === 4, '准备账本缺四镜源记录');
  m.takes.forEach((take, index) => {
    requireGuard(record(take) && take.scene_id === index + 7 && HASH.test(take.narration_sha256) &&
      HASH.test(take.original_audio_sha256) && HASH.test(take.decoded_pcm_sha256) &&
      Number.isSafeInteger(take.decoded_pcm_samples) && take.decoded_pcm_samples > 0 &&
      take.all_source_pcm_preserved === true && take.trimmed_samples === 0 && take.time_stretch === false &&
      take.added_pause_frames === (take.scene_id === 9 ? 120 : 0) && take.phonetic_review_performed === false,
    '源音轨保留记录不完整：' + (index + 7));
  });
}

/** 验证全部准备输入与七项产物；不执行准备器，不解码，不访问账本任意外部路径。 */
export async function lockPreparedInputs(directory) {
  const root = await canonicalRoot(directory);
  const manifestRelative = ASSETS_RELATIVE + '/' + MANIFEST_NAME;
  const manifestBytes = await readInput(root, manifestRelative);
  const manifest = parseJson(manifestBytes, MANIFEST_NAME);
  requireGuard(record(manifest), '准备账本必须是对象');
  exactKeys(manifest.output_sha256, PREPARED_OUTPUT_NAMES, '准备产物');
  const snapshot = new Map([[manifestRelative, sha256(manifestBytes)]]);
  const outputBytes = new Map();
  for (const name of PREPARED_OUTPUT_NAMES) {
    const relative = ASSETS_RELATIVE + '/' + name;
    const bytes = await readInput(root, relative);
    requireGuard(sha256(bytes) === manifest.output_sha256[name], '准备产物摘要不符：' + name);
    snapshot.set(relative, manifest.output_sha256[name]);
    if (name === 'timing.json' || name === 'source.json') outputBytes.set(name, bytes);
  }
  const timing = parseJson(outputBytes.get('timing.json'), 'timing.json');
  const source = parseJson(outputBytes.get('source.json'), 'source.json');
  validateManifest(manifest, timing, source);
  const expectedInputs = [...PREPARATION_STATIC_INPUTS];
  for (const take of manifest.takes) {
    const voice = EPISODE_RELATIVE + '/assets/voice-source/' + String(take.scene_id).padStart(2, '0') + '/';
    requireGuard(take.request === voice + 'request.json' && take.response === voice + 'response.json', '请求/响应标签越界');
    relativeParts(take.original_audio);
    requireGuard(take.original_audio.startsWith(voice) &&
      ![take.request, take.response].includes(take.original_audio), '源音频不在本镜原始输入目录');
    expectedInputs.push(take.request, take.response, take.original_audio);
  }
  exactKeys(manifest.input_sha256, expectedInputs, '准备输入');
  const inputBytes = new Map();
  for (const relative of expectedInputs) {
    const bytes = await readInput(root, relative);
    requireGuard(sha256(bytes) === manifest.input_sha256[relative], '准备输入摘要不符：' + relative);
    snapshot.set(relative, manifest.input_sha256[relative]);
    if (relative.endsWith('/request.json')) inputBytes.set(relative, bytes);
  }
  for (const take of manifest.takes) {
    requireGuard(take.original_audio_sha256 === manifest.input_sha256[take.original_audio], '源音频与输入账本脱节');
    const request = parseJson(inputBytes.get(take.request), take.request);
    requireGuard(record(request) && request.scene_id === take.scene_id && typeof request.narration === 'string' &&
      sha256(Buffer.from(request.narration, 'utf8')) === take.narration_sha256 &&
      request.narration_sha256 === take.narration_sha256 &&
      request.model === take.requested_model && request.model === 'doubao-seed-tts-2.0' &&
      request.speaker === take.requested_speaker && request.speaker === 'zh_male_liufei_uranus_bigtts' &&
      request.profile === take.request_profile && request.sample_rate === take.requested_sample_rate &&
      request.output_format === take.requested_format, '请求与本镜准备记录脱节：' + take.scene_id);
  }
  for (const relative of RENDER_SOURCES) snapshot.set(relative, sha256(await readInput(root, relative)));
  const assertUnchanged = async () => {
    for (const [relative, digest] of snapshot) {
      requireGuard(sha256(await readInput(root, relative)) === digest, '渲染期间输入变化：' + relative);
    }
  };
  await assertUnchanged(); // 账本读取到锁定完成之间也不得换入另一套准备结果。
  return Object.freeze({root, assetsDirectory: path.join(root, ASSETS_RELATIVE), timing, source, manifest,
    inputsSha256: Object.freeze(Object.fromEntries(snapshot)), assertUnchanged});
}

/** 不暴露任意rm/rename能力；只有本实例创建并记录inode的工作目录可以提交/清理。 */
export async function createOutputGuard(directory) {
  const root = await canonicalRoot(directory);
  const relative = 'dist/样片/第08课';
  const baseline = await inspectPath(root, relative, {directory: true, create: true});
  const outputDirectory = path.join(root, relative);
  const outputs = Object.freeze(Object.fromEntries(Object.entries(SAMPLE_OUTPUT_NAMES)
    .map(([key, name]) => [key, path.join(outputDirectory, name)])));
  const works = new WeakMap();
  const assertOutput = async () => assertIdentities(
    await inspectPath(root, relative, {directory: true}), baseline, '样片输出');
  const assertWork = async token => {
    requireGuard(works.has(token), '拒绝未由本实例创建的工作目录');
    await assertOutput();
    const expected = works.get(token);
    requireGuard(path.dirname(token.path) === outputDirectory &&
      path.basename(token.path).startsWith('.render-sample-'), '工作目录越界');
    assertIdentities(await inspectPath(root, path.relative(root, token.path).split(path.sep).join('/'),
      {directory: true}), expected, '样片工作');
  };
  const optionalLeaf = async (file, isDirectory = false) => {
    // 仅允许末级缺失；祖先ENOENT不能被误当成一个尚不存在的输出文件。
    await inspectPath(root, path.relative(root, path.dirname(file)).split(path.sep).join('/'), {directory: true});
    try { await lstat(file); } catch (error) {
      if (error.code === 'ENOENT') return;
      throw error;
    }
    await inspectPath(root, path.relative(root, file).split(path.sep).join('/'), {directory: isDirectory});
  };
  const paths = async token => {
    await assertWork(token);
    const staged = Object.fromEntries(Object.entries(STAGED_NAMES).map(([key, name]) => [key, path.join(token.path, name)]));
    for (const file of Object.values(staged)) await optionalLeaf(file);
    const bundleDirectory = path.join(token.path, 'bundle');
    await optionalLeaf(bundleDirectory, true);
    return Object.freeze({...staged, bundleDirectory});
  };
  const createWork = async () => {
    await assertOutput();
    const work = await mkdtemp(path.join(outputDirectory, '.render-sample-'));
    await assertOutput();
    const token = Object.freeze({path: work});
    works.set(token, await inspectPath(root, path.relative(root, work).split(path.sep).join('/'), {directory: true}));
    await assertWork(token);
    return token;
  };
  const commit = async token => {
    const staged = await paths(token);
    // 全部先验，避免第二个目标是链接时已经替换第一个目标。每次rename前仍重新核验。
    for (const key of Object.keys(STAGED_NAMES)) {
      await inspectPath(root, path.relative(root, staged[key]).split(path.sep).join('/'));
      await optionalLeaf(outputs[key]);
    }
    for (const key of Object.keys(STAGED_NAMES)) {
      await assertWork(token);
      await inspectPath(root, path.relative(root, staged[key]).split(path.sep).join('/'));
      await optionalLeaf(outputs[key]);
      await rename(staged[key], outputs[key]);
    }
  };
  const cleanup = async token => {
    await assertWork(token);
    // rm不跟随目录内部的链接；允许Remotion bundle/public链接，但绝不跟随工作目录及祖先链接。
    await rm(token.path, {recursive: true, force: false});
    works.delete(token);
  };
  return Object.freeze({outputDirectory, outputs, createWork, assertWork, paths, commit, cleanup});
}
