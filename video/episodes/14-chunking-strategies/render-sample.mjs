import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir, mkdtemp, readFile, rename, rm, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler';
import {renderMedia, selectComposition} from '@remotion/renderer';
import {subtitles} from '../../lesson/cli.mjs';
import {freePort, renderWithRetry, verifyStreams} from '../../lesson/render.mjs';
import {singleFrameGlitches} from '../../../.agents/skills/knowly-video-production/scripts/check-single-frame-glitches.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(here, '../..');
const [outputDirectory, ...extra] = process.argv.slice(2);
if (!outputDirectory || outputDirectory.startsWith('--') || extra.length) {
  throw Error('用法：node video/episodes/14-chunking-strategies/render-sample.mjs <输出目录>');
}
const dest = path.resolve(outputDirectory);
const stem = 'Knowly-第14课-WeKnora分块对照-带声样片-v2';
const timingBytes = await readFile(path.join(here, 'sample-timing-v2.json'));
const sample = JSON.parse(timingBytes);
if (sample.fps !== 30 || !Number.isInteger(sample.frames) || sample.frames <= 0
  || JSON.stringify(sample.shots?.map(shot => shot.id)) !== JSON.stringify([4, 5, 6, 7, 8, 9, 10, 11])) {
  throw Error('样片必须使用 30fps，镜号为连续的 04–11');
}
if (!sample.model || !sample.speaker || sample.sources?.length !== sample.shots.length
  || sample.sources.some((source, index) => source.scene !== sample.shots[index].id
    || source.model !== sample.model || source.speaker !== sample.speaker
    || source.sha256 !== sample.shots[index].sourceSha256 || !/^[a-f0-9]{64}$/.test(source.sha256)
    || typeof source.logId !== 'string' || !source.logId.trim())) {
  throw Error('样片原声与配音时轴不符');
}
let cursor = 0;
for (const shot of sample.shots) {
  if (shot.from !== cursor || !Number.isInteger(shot.length) || shot.length <= 0) throw Error('样片镜头必须连续');
  if (!shot.events || Object.values(shot.events).some(frame => !Number.isInteger(frame) || frame < 0 || frame >= shot.length)) {
    throw Error('第 ' + shot.id + ' 镜事件帧越界');
  }
  if (!Array.isArray(shot.cues) || !shot.cues.length) throw Error('第 ' + shot.id + ' 镜缺少字幕');
  let previous = 0;
  for (const cue of shot.cues) {
    if (!Number.isInteger(cue.from) || !Number.isInteger(cue.to) || cue.from < previous
      || cue.to <= cue.from || cue.to > shot.length || typeof cue.text !== 'string' || !cue.text.trim()) {
      throw Error('第 ' + shot.id + ' 镜字幕时标越界或重叠');
    }
    previous = cue.to;
  }
  cursor += shot.length;
}
if (cursor !== sample.frames) throw Error('样片总帧数与镜头不符');
if (sample.audio !== 'sample-v2.m4a' || !/^[a-f0-9]{64}$/.test(sample.audioSha256 ?? '')) {
  throw Error('样片必须绑定 sample-v2.m4a 及其 SHA-256');
}
const hash = data => createHash('sha256').update(data).digest('hex');
const audioPath = path.join(here, sample.audio);
if (hash(await readFile(audioPath)) !== sample.audioSha256) throw Error('样片音轨与留存时标不符');
const run = (command, args) => execFileSync(command, args, {encoding: 'utf8', maxBuffer: 32 * 1024 * 1024});
const ffmpeg = args => run('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...args]);
const probe = (file, countFrames = false) => JSON.parse(run('ffprobe', ['-v', 'error',
  ...(countFrames ? ['-count_frames'] : []), '-show_streams', '-of', 'json', file])).streams;
const audioPackets = file => JSON.parse(run('ffprobe', ['-v', 'error', '-select_streams', 'a:0',
  '-show_packets', '-show_entries', 'packet=pts,dts,duration,size,data_hash', '-show_data_hash', 'sha256', '-of', 'json', file])).packets;
const originalAudio = probe(audioPath);
if (originalAudio.length !== 1 || originalAudio[0].codec_name !== 'aac'
  || Number(originalAudio[0].sample_rate) !== 48000 || originalAudio[0].start_pts !== 0
  || originalAudio[0].time_base !== '1/48000'
  || originalAudio[0].duration_ts !== sample.frames * 48000 / sample.fps) {
  throw Error('锁定音轨须为 48kHz AAC，起点为零且时长精确覆盖样片');
}
const sourcePackets = audioPackets(audioPath);
if (!sourcePackets?.length) throw Error('锁定音轨没有音频包');
const sourcePacketSha256 = hash(JSON.stringify(sourcePackets));
const images = Object.fromEntries(await Promise.all(Object.entries({document: 'document', settings: 'settings',
  viewBefore: 'view-before', viewChunks: 'view-chunks', boundary100: 'boundary-100', boundary300: 'boundary-300',
  entire512: 'entire-512'}).map(async ([key, name]) => {
  const bytes = await readFile(path.join(here, 'capture/notes/stills', name + '.png'));
  if (bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') throw Error('截图不是 PNG：' + name);
  return [key, 'data:image/png;base64,' + bytes.toString('base64')];
})));
const inputProps = {sample, images};
const browser = {browserExecutable: process.env.KNOWLY_CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  chromeMode: 'chrome-for-testing', onBrowserDownload: () => { throw Error('需要已安装的 Chrome'); }};
const work = await mkdtemp(path.join(os.tmpdir(), 'knowly14-sample-'));
await mkdir(dest, {recursive: true});
try {
  const publicDir = path.join(work, 'public');
  await mkdir(publicDir);
  const serveUrl = await bundle({entryPoint: path.join(here, 'sample-entry.jsx'), rootDir: project,
    outDir: path.join(work, 'bundle'), publicDir});
  const usedPorts = new Set();
  const composition = await selectComposition({serveUrl, id: 'Knowly14-ChunkingSample', inputProps, ...browser,
    port: await freePort(usedPorts)});
  if (composition.durationInFrames !== sample.frames || composition.fps !== sample.fps
    || composition.width !== 1080 || composition.height !== 1920) throw Error('合成规格与样片时间线不符');
  const parts = [];
  const list = ['ffconcat version 1.0'];
  const micros = frame => Math.round(frame * 1_000_000 / sample.fps);
  for (const shot of sample.shots) {
    const output = path.join(work, 'shot-' + shot.id + '.mp4');
    const encoded = path.join(work, 'encoded-' + shot.id + '.mp4');
    console.log('渲染第 ' + shot.id + ' 镜，' + shot.length + ' 帧。');
    await renderWithRetry(shot.id, async () => {
      await renderMedia({serveUrl, composition, inputProps, ...browser, port: await freePort(usedPorts),
        codec: 'h264', crf: 17, pixelFormat: 'yuv420p', concurrency: 4, muted: true,
        outputLocation: encoded, frameRange: [shot.from, shot.from + shot.length - 1]});
      ffmpeg(['-i', encoded, '-map', '0:v:0', '-c:v', 'copy', '-video_track_timescale', '90000', output]);
      await rm(encoded, {force: true});
      verifyStreams(probe(output), shot.length, sample.fps, false);
      const glitches = singleFrameGlitches(output);
      if (glitches.length) throw Error('单帧闪烁：' + glitches.join('、'));
    });
    parts.push({shot: shot.id, frames: shot.length, sha256: hash(await readFile(output))});
    const duration = (micros(shot.from + shot.length) - micros(shot.from)) / 1_000_000;
    list.push("file '" + path.basename(output) + "'", 'duration ' + duration.toFixed(6));
  }
  const manifest = path.join(work, 'parts.txt');
  await writeFile(manifest, list.join('\n') + '\n');
  const stage = await mkdtemp(path.join(dest, '.sample-'));
  try {
    const mp4 = path.join(stage, stem + '.mp4');
    ffmpeg(['-f', 'concat', '-safe', '1', '-auto_convert', '0', '-i', manifest, '-i', audioPath,
      '-map', '0:v:0', '-map', '1:a:0', '-c', 'copy', '-video_track_timescale', String(sample.fps * 3000),
      '-movie_timescale', '48000', '-movflags', '+faststart', mp4]);
    const streams = probe(mp4, true);
    verifyStreams(streams, sample.frames, sample.fps, true);
    const video = streams.find(stream => stream.codec_type === 'video');
    const audio = streams.find(stream => stream.codec_type === 'audio');
    if (Number(video.nb_read_frames) !== sample.frames || audio.start_pts !== 0 || audio.time_base !== '1/48000'
      || audio.duration_ts !== sample.frames * 48000 / sample.fps) throw Error('最终 MP4 解码帧数或音频时长不符');
    const pts = JSON.parse(run('ffprobe', ['-v', 'error', '-select_streams', 'v:0',
      '-show_packets', '-show_entries', 'packet=pts', '-of', 'json', mp4])).packets.map(packet => packet.pts);
    if (video.time_base !== '1/90000' || pts.length !== sample.frames
      || pts.sort((a, b) => a - b).some((time, frame) => time !== frame * 90000 / sample.fps)) {
      throw Error('样片视频帧时间戳有重复或空档');
    }
    ffmpeg(['-xerror', '-i', mp4, '-map', '0:v:0', '-map', '0:a:0', '-f', 'null', '-']);
    if (hash(JSON.stringify(audioPackets(mp4))) !== sourcePacketSha256) throw Error('最终 MP4 音频包或时间戳与原声不一致');
    const glitches = singleFrameGlitches(mp4);
    if (glitches.length) throw Error('最终 MP4 单帧闪烁：' + glitches.join('、'));
    const srt = path.join(stage, stem + '.srt');
    await writeFile(srt, subtitles(sample.shots.map(shot => ({shot, startFrame: shot.from})), sample.fps));
    const report = path.join(stage, stem + '-verification.json');
    await writeFile(report, JSON.stringify({fps: sample.fps, frames: sample.frames, duration: sample.frames / sample.fps,
      model: sample.model, speaker: sample.speaker, timingSha256: hash(timingBytes),
      audioSha256: sample.audioSha256, audioPacketSha256: sourcePacketSha256, audioPacketsUnchanged: true,
      decodedVideoFrames: Number(video.nb_read_frames), fullDecode: true, singleFrameGlitches: glitches,
      mp4Sha256: hash(await readFile(mp4)), srtSha256: hash(await readFile(srt)),
      shots: parts}, null, 2) + '\n');
    for (const file of [srt, report, mp4]) {
      const target = path.join(dest, path.basename(file));
      await rename(file, target);
      console.log(target);
    }
  } finally { await rm(stage, {recursive: true, force: true}); }
} finally { await rm(work, {recursive: true, force: true}); }
