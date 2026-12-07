import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {copyFile, mkdir, mkdtemp, readFile, rename, rm, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {fileHash} from '../../lesson/cache.mjs';
import {subtitles} from '../../lesson/cli.mjs';
import {verifyStreams} from '../../lesson/render.mjs';
import {renderNewShots, verifySampleAudio, verifySampleVideo} from './render-full.mjs';
import {singleFrameGlitches} from '../../../.agents/skills/knowly-video-production/scripts/check-single-frame-glitches.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const lesson = path.join(root, 'lessons', path.basename(here));
const dist = path.join(root, 'dist');
const master = path.join(dist, 'Knowly-第14课-Chunking策略-完整审片-v1.mp4');
const samples = path.join(dist, '样片/第14课');
const opening = path.join(samples, 'Knowly-第14课-误删笔记25天-开头带声样片');
const comparison = path.join(samples, 'Knowly-第14课-WeKnora分块对照-带声样片');
const fps = 30;
const json = async file => JSON.parse(await readFile(file, 'utf8'));
const jsonText = value => JSON.stringify(value, null, 2) + '\n';
const run = (cmd, args, options = {}) => execFileSync(cmd, args, {maxBuffer: 96 * 1024 * 1024, ...options});
const probe = file => JSON.parse(run('ffprobe', ['-v', 'error', '-show_streams', '-show_chapters',
  '-show_data_hash', 'sha256', '-of', 'json', file]));
const toSrt = shots => subtitles(shots.map(shot => ({shot, startFrame: shot.from})), fps);

const edits = {
  3: {trimTailFrames: 32, frames: 547},
  12: {trimTailFrames: 15, frames: 190},
  13: {trimTailFrames: 10, frames: 228},
  14: {trimTailFrames: 22, frames: 188},
  16: {trimTailFrames: 20, frames: 135},
  19: {trimTailFrames: 34, frames: 173},
  20: {trimTailFrames: 28, frames: 674},
  22: {trimTailFrames: 40, frames: 294},
  23: {trimTailFrames: 18, frames: 301},
};
const redraw = [...Object.keys(edits).map(Number), 15, 17, 18].sort((a, b) => a - b);
const recoveryOnset = {
  shot: 22, event: 'returned', onsetMs: [300, 307],
  pcmSha256: 'fdbf00774925ec046ba342146c04605f739375b6b0607624be902cacdd77ccfd',
};

export function makePacedTimeline(original, openingEvents, reading) {
  assert.equal(original.fps, fps);
  let cursor = 0;
  const gridStart = original.shots.slice(0, 3).reduce((sum, s) => sum + (edits[s.id]?.frames ?? s.length), 0);
  const clips = [];
  const shots = original.shots.map(s => {
    const {trimTailFrames, frames: length} = edits[s.id] ?? {trimTailFrames: 0, frames: s.length};
    const kept = s.length - trimTailFrames;
    assert.ok(kept > s.speechEnd && length <= kept, '镜尾裁到旁白或时长无效，第 ' + s.id + ' 镜');
    const frame = n => {
      if (s.id === recoveryOnset.shot && n === s.events[recoveryOnset.event]) {
        return Math.ceil(recoveryOnset.onsetMs[1] * fps / 1000);
      }
      return Math.min(length, Math.ceil(n * length / kept));
    };
    const keep = !edits[s.id];
    if (keep) assert.equal((s.from - cursor) % 16, 0, '保留原声时钟未对齐');
    clips.push({id: s.id, start: s.from, end: s.from + kept, at: cursor, frames: length, keep});
    const shot = {
      id: s.id, title: s.title, from: cursor, length, gridFrom: cursor - gridStart,
      speechEnd: frame(s.speechEnd), pauseFrames: length - frame(s.speechEnd),
      events: s.id === 1 ? openingEvents : Object.fromEntries(Object.entries(s.events).map(([key, at]) => [key, frame(at)])),
      cues: s.cues.map(cue => ({from: frame(cue.from), to: frame(cue.to), text: cue.text})),
    };
    if (s.id === 3) shot.showSourceOnEntry = true;
    if (s.id === 17) shot.reading = reading;
    assert.ok(shot.cues.every((cue, i, all) => cue.from < cue.to && cue.to <= length
      && (i === 0 || all[i - 1].to <= cue.from)), '字幕越界或重叠，第 ' + s.id + ' 镜');
    cursor += length;
    return shot;
  });
  return {fps, frames: cursor, shots, clips};
}

async function inputs() {
  const [original, sourceProof, hookProof, readback, manual, script, originalSrt, hookSrt, sampleSrt] = await Promise.all([
    json(path.join(here, 'full-timing.json')), json(path.join(here, 'full-render-verification.json')),
    json(opening + '-verification.json'), json(path.join(lesson, '实验/知笺平台回读.json')),
    readFile(path.join(lesson, '../13-chunking-basics/实验/原件/知笺使用说明.txt'), 'utf8'),
    readFile(path.join(lesson, '分镜/知笺版/口播分镜映射.txt'), 'utf8'),
    readFile(path.join(lesson, '中文字幕-完整审片.srt'), 'utf8'),
    readFile(opening + '.srt', 'utf8'), readFile(comparison + '.srt', 'utf8'),
  ]);
  const [masterHash, hookHash, sampleHash] = await Promise.all([master, opening + '.mp4', comparison + '.mp4'].map(fileHash));
  assert.equal(masterHash, sourceProof.movieSha256);
  assert.equal(masterHash, hookProof.sourceMovieSha256);
  assert.equal(hookHash, hookProof.movieSha256);
  assert.equal(sampleHash, sourceProof.approvedSample.approvedMp4Sha256);
  assert.equal(toSrt(original.shots), originalSrt);
  assert.ok(original.sources.every(s => s.model === 'doubao-seed-audio-1-5-261128'));
  const stored = readback.variants.find(v => v.config.chunk_size === 512 && v.config.chunk_overlap === 0);
  const chapter = text => text.split('第三章 搜索笔记\n\n')[1].split('\n\n第四章')[0];
  const reading = chapter(stored.chunks[0].text);
  assert.ok(reading.includes('只查当前文件夹'));
  assert.equal(reading, chapter(manual));
  const timing = makePacedTimeline(original, hookProof.events, reading);
  assert.deepEqual(timing.shots.map(s => s.cues.map(c => c.text).join('')), script.trim().split(/\n\s*\n/u));
  const locked = [
    {name: '误删笔记开头', file: opening + '.mp4', sha256: hookHash, srt: hookSrt,
      shots: timing.shots.slice(0, 2), frames: hookProof.frames},
    {name: 'WeKnora 分块设置与三个切口', file: comparison + '.mp4', sha256: sampleHash, srt: sampleSrt,
      shots: timing.shots.slice(3, 11), frames: original.samples[0].frames},
  ];
  for (const block of locked) {
    assert.equal(block.shots.reduce((sum, s) => sum + s.length, 0), block.frames);
    assert.equal(toSrt(block.shots), block.srt, block.name + ' 字幕与已通过的 SRT 不同');
  }
  return {timing, locked, masterHash, originalFrames: original.frames};
}

function chapters(timing) {
  return [';FFMETADATA1', 'title=知识库实战学习 · 第 14 课《Chunking 策略》',
    ...timing.shots.flatMap(s => ['[CHAPTER]', 'TIMEBASE=1/90000', 'START=' + s.from * 3000,
      'END=' + (s.from + s.length) * 3000, 'title=' + s.title.replace(/[\\=;#\n]/gu, '\\$&')]),
  ].join('\n') + '\n';
}

function verify(movie, timing, locked) {
  const meta = probe(movie);
  verifyStreams(meta.streams.filter(s => s.codec_type === 'video' || s.codec_type === 'audio'), timing.frames, fps, true);
  assert.equal(meta.chapters.length, timing.shots.length);
  meta.chapters.forEach((c, i) => {
    const s = timing.shots[i];
    assert.equal(c.tags.title, s.title);
    assert.ok(Math.abs(Number(c.start_time) - s.from / fps) <= 0.001);
    assert.ok(Math.abs(Number(c.end_time) - (s.from + s.length) / fps) <= 0.001);
  });
  const approved = locked.map(b => {
    const start = b.shots[0].from;
    const video = verifySampleVideo(b.file, movie, start, b.frames, timing.frames);
    const audio = verifySampleAudio(b.file, movie, start, b.frames, timing.frames);
    assert.ok(audio.pcm.s32le.identical, b.name + ' 32 位解码原声有变化');
    return {name: b.name, sourceSha256: b.sha256, from: start, frames: b.frames,
      subtitleCues: b.shots.flatMap(s => s.cues).length, video, audio};
  });
  run('ffmpeg', ['-nostdin', '-v', 'error', '-xerror', '-i', movie, '-map', '0:v:0', '-map', '0:a:0', '-f', 'null', '-']);
  const glitches = singleFrameGlitches(movie);
  assert.deepEqual(glitches, [], '完整审片出现单帧闪烁');
  return {chapters: meta.chapters.length, captions: timing.shots.flatMap(s => s.cues).length,
    fullDecode: true, singleFrameGlitches: glitches, approved};
}

async function main(args) {
  const stills = args[0] === '--stills' && args.length === 2 ? path.resolve(args[1]) : null;
  assert.ok(!args.length || stills, '用法：node render-paced.mjs [--stills <目录>]');
  const {timing, locked, masterHash, originalFrames} = await inputs();
  const work = await mkdtemp(path.join(os.tmpdir(), 'knowly14-paced-'));
  try {
    if (stills) await mkdir(stills, {recursive: true});
    const files = await renderNewShots({timing, sampleMedia: probe(master)},
      {stills, shots: redraw, cache: path.join(root, 'video/.cache/lesson-render/14-paced')}, work);
    if (stills) return;
    await Promise.all([
      writeFile(path.join(work, 'edit.json'), jsonText({clips: timing.clips, replacements: Object.fromEntries(files)})),
      writeFile(path.join(work, 'chapters.txt'), chapters(timing)),
    ]);
    run('python3', ['-B', path.join(here, 'assemble-paced.py'), master, opening + '.mp4', work], {stdio: 'inherit'});
    const movie = path.join(work, 'full.mp4');
    console.log('复验最终 MP4 的原声、画面、章节和字幕。');
    const mux = await json(path.join(work, 'splice.json'));
    assert.equal(mux.audiblePcmSha256, recoveryOnset.pcmSha256, '音轨已改变，请重新校对第 22 镜起音');
    const checks = verify(movie, timing, locked);
    const srt = path.join(work, 'full.srt');
    await writeFile(srt, toSrt(timing.shots));
    const report = path.join(work, 'verification.json');
    await writeFile(report, jsonText({model: 'doubao-seed-audio-1-5-261128', fps, frames: timing.frames,
      originalFrames, masterSha256: masterHash, movieSha256: await fileHash(movie), srtSha256: await fileHash(srt),
      ...checks, edits: timing.clips.filter(c => !c.keep), cutPoints: timing.shots.map(s =>
        ({id: s.id, from: s.from, length: s.length, events: s.events, pauseFrames: s.pauseFrames})),
      recoveryOnset, mux}));
    const outputs = [[movie, path.join(dist, 'Knowly-第14课-Chunking策略-紧凑版完整审片.mp4')],
      [srt, path.join(lesson, '中文字幕-紧凑版.srt')], [report, path.join(here, 'paced-verification.json')]];
    const staged = outputs.map(([, dest]) => path.join(path.dirname(dest), '.' + path.basename(work) + '-' + path.basename(dest)));
    try {
      for (const [i, [src]] of outputs.entries()) await copyFile(src, staged[i]);
      for (const [i, [, dest]] of outputs.entries()) {
        await rename(staged[i], dest);
        console.log(dest);
      }
    } finally { await Promise.all(staged.map(file => rm(file, {force: true}))); }
  } finally { await rm(work, {recursive: true, force: true}); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
