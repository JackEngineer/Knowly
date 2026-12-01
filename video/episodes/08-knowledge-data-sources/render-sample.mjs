#!/usr/bin/env node
/** 仅导出已锁定的 07—10 镜：静音 H.264 → 原 AAC 包直接复用，不调用 TTS。 */
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {access, readFile, writeFile} from 'node:fs/promises';
import {constants} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler';
import {renderMedia, selectComposition} from '@remotion/renderer';
import {createOutputGuard, lockPreparedInputs} from './render-guards.mjs';

const EPISODE = path.dirname(fileURLToPath(import.meta.url));
const VIDEO = path.resolve(EPISODE, '../..');
const ROOT = path.resolve(VIDEO, '..');
const SAMPLE = path.join(EPISODE, 'Sample.jsx');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const COMPOSITION = 'KnowlyKnowledgeDataSourcesSample';
const sha256 = data => createHash('sha256').update(data).digest('hex');
const commands = [];

function run(command, args) {
  commands.push([command, ...args]);
  return execFileSync(command, args, {cwd: VIDEO, encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024});
}

function probe(file) {
  return JSON.parse(run('ffprobe', ['-v', 'error', '-show_streams', '-show_format',
    '-of', 'json', file]));
}

function audioPackets(file) {
  const {packets} = JSON.parse(run('ffprobe', ['-v', 'error', '-select_streams', 'a:0',
    '-show_packets', '-show_data_hash', 'sha256',
    '-show_entries', 'packet=pts,dts,duration,size,data_hash', '-of', 'json', file]));
  if (!packets?.length) throw new Error('音轨没有可核验的 AAC 包：' + file);
  // 不比较变化后的 stream_index；保留 AAC 负起点、包时长和 priming/skip 信息。
  return packets.map(({pts, dts, duration, size, data_hash, side_data_list}) =>
    ({pts, dts, duration, size, data_hash, side_data_list}));
}

function assertVideo(media, timing, label) {
  const video = media.streams.filter(s => s.codec_type === 'video');
  if (video.length !== 1) throw new Error(label + ' 必须恰好有一条视频流');
  const v = video[0];
  // Remotion 的 JPEG 帧路径会产生全范围 4:2:0，ffprobe 标记为 yuvj420p。
  const isYuv420 = v.pix_fmt === 'yuv420p' ||
    (v.pix_fmt === 'yuvj420p' && v.color_range === 'pc');
  if (v.codec_name !== 'h264' || !isYuv420 || v.width !== 1080 ||
    v.height !== 1920 || v.avg_frame_rate !== '30/1' ||
    Number(v.nb_frames) !== timing.durationInFrames || !Number.isFinite(Number(v.duration)) ||
    Math.abs(Number(v.duration) - timing.durationInFrames / 30) > 1 / 48000) {
    throw new Error(label + ' 编码、尺寸、帧率、帧数或时长与样片不符：' + JSON.stringify({
      codec: v.codec_name, pixelFormat: v.pix_fmt, colorRange: v.color_range,
      width: v.width, height: v.height,
      fps: v.avg_frame_rate, frames: v.nb_frames, duration: v.duration,
      durationTicks: v.duration_ts, timeBase: v.time_base,
      expectedFrames: timing.durationInFrames, expectedDuration: timing.durationInFrames / 30,
    }));
  }
  return v;
}

function validateTiming(timing) {
  if (timing.fps !== 30 || !Number.isSafeInteger(timing.durationInFrames) ||
    timing.durationInFrames <= 0 || timing.shots?.length !== 4) {
    throw new Error('需要已锁定的 30fps 四镜 timing.json；不创建临时时标');
  }
  let end = 0;
  timing.shots.forEach((shot, index) => {
    if (shot.id !== index + 7 || shot.from !== end || !Number.isSafeInteger(shot.to) ||
      shot.to <= shot.from) throw new Error('07—10 镜必须从 0 起连续，to 不含');
    end = shot.to;
  });
  if (end !== timing.durationInFrames) throw new Error('镜头终点与样片总帧数不符');
  const events = timing.events;
  for (const key of ['quote', 'formats', 'originals', 'method', 'noOcr', 'question',
    'pauseStart', 'pauseEnd', 'textResult', 'imageResult', 'caveat']) {
    if (!Number.isSafeInteger(events?.[key]) || events[key] < 0 || events[key] >= end) {
      throw new Error('缺少有效的绝对事件帧：' + key);
    }
  }
  if (events.pauseEnd - events.pauseStart !== 120 || timing.shots[2].to !== events.pauseEnd ||
    events.textResult < events.pauseEnd || events.imageResult < events.textResult) {
    throw new Error('预测停顿须为 120 帧，结果不能提前于第 10 镜');
  }
}

async function main() {
  if (process.argv.includes('--help')) {
    console.log('用法：/opt/homebrew/opt/node@24/bin/node ' +
      'video/episodes/08-knowledge-data-sources/render-sample.mjs\n' +
      '只导出第 07—10 镜到 dist/样片/第08课；必须有完整准备账本、七项产物及未变更的原始输入。');
    return;
  }
  if (process.argv.length > 2) throw new Error('不接受改写课号、浏览器或帧范围的参数');
  // 无账本或任何输入不一致即失败；不回退准备器，也不发起认证/语音/网络调用。
  const preparation = await lockPreparedInputs(ROOT);
  const {timing, source} = preparation;
  await access(CHROME, constants.X_OK); // 不存在就失败；不允许 Remotion 下载备用浏览器。
  validateTiming(timing);
  if (source.counts.text !== 21 || source.counts.image !== 0) {
    throw new Error('source.counts 与本课已核验的 21/0 不符');
  }
  const narration = path.join(preparation.assetsDirectory, 'narration.m4a');
  const inputAudio = probe(narration).streams.filter(s => s.codec_type === 'audio');
  const durationSeconds = timing.durationInFrames / timing.fps;
  const recordedAudio = preparation.manifest.aac.actual_metadata;
  if (inputAudio.length !== 1 || inputAudio[0].codec_name !== 'aac' || inputAudio[0].channels !== 1 ||
    inputAudio[0].time_base !== recordedAudio.time_base ||
    String(inputAudio[0].duration_ts) !== String(recordedAudio.duration_ts) ||
    Number(inputAudio[0].sample_rate) !== 48000 || !Number.isFinite(Number(inputAudio[0].duration)) ||
    Math.abs(Number(inputAudio[0].duration) - durationSeconds) > 1 / 30) {
    throw new Error('需要与 timing 对齐的已锁定 48kHz AAC 音轨；本入口绝不重编码');
  }
  const originalPackets = audioPackets(narration);
  const inputs = preparation.inputsSha256;
  await preparation.assertUnchanged();
  const outputGuard = await createOutputGuard(preparation.root);
  const work = await outputGuard.createWork();
  try {
    const {picture, sample, metadata, bundleDirectory} = await outputGuard.paths(work);
    // 共享 Studio 仍引用已归档的旧课母版。仅在内存中注册同一个 08 样片，
    // 不改旧课，不生成另一份合成/时标，也不把临时入口写进源码或资产目录。
    const registration = 'import {registerRoot} from \'remotion\';\n' +
      'import {KnowledgeDataSourcesSampleComposition} from ' + JSON.stringify(SAMPLE) + ';\n' +
      'registerRoot(KnowledgeDataSourcesSampleComposition);';
    const virtualEntry = 'data:text/javascript;charset=utf-8,' + encodeURIComponent(registration);
    const serveUrl = await bundle({entryPoint: SAMPLE, rootDir: VIDEO,
      outDir: bundleDirectory, enableCaching: false, ignoreRegisterRootWarning: true,
      symlinkPublicDir: true, webpackOverride: config => {
        if (!Array.isArray(config.entry) || !config.entry.includes(SAMPLE)) {
          throw new Error('已安装 Remotion 打包入口结构变更；停止而非回退到其他课');
        }
        return {...config, entry: config.entry.map(entry => entry === SAMPLE ? virtualEntry : entry)};
      }});
    await preparation.assertUnchanged();
    await outputGuard.assertWork(work);
    // Remotion 4.0.543 的 headless-shell 映射 --headless=old。系统 Chrome 必须显式走 new。
    const browser = {browserExecutable: CHROME, chromeMode: 'chrome-for-testing',
      onBrowserDownload: () => {throw new Error('禁止下载浏览器；请检查指定的系统 Chrome');}};
    const composition = await selectComposition({serveUrl, id: COMPOSITION, ...browser});
    if (composition.width !== 1080 || composition.height !== 1920 || composition.fps !== 30 ||
      composition.durationInFrames !== timing.durationInFrames) {
      throw new Error('注册的样片尺寸或时长与锁定 timing 不符');
    }
    await outputGuard.paths(work);
    let reportedProgress = 0;
    await renderMedia({serveUrl, composition, outputLocation: picture, codec: 'h264', crf: 17,
      pixelFormat: 'yuv420p', frameRange: [0, timing.durationInFrames - 1], concurrency: 2,
      muted: true, enforceAudioTrack: false, forSeamlessAacConcatenation: false, ...browser,
      onProgress: ({progress}) => {
        const completed = Math.floor(progress * 4);
        if (completed <= reportedProgress) return;
        reportedProgress = completed;
        console.log(`画面渲染 ${completed * 25}%`);
      }});
    const silent = probe(picture);
    assertVideo(silent, timing, '静音样片');
    if (silent.streams.some(s => s.codec_type === 'audio')) throw new Error('静音画面不得隐式生成 AAC');
    await preparation.assertUnchanged();
    await outputGuard.paths(work);
    run('ffmpeg', ['-nostdin', '-v', 'error', '-i', picture, '-i', narration,
      '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'copy',
      '-movflags', '+faststart', '-movie_timescale', '48000', sample]);
    const muxed = probe(sample);
    const videoStream = assertVideo(muxed, timing, '带声样片');
    const audio = muxed.streams.filter(s => s.codec_type === 'audio');
    const copiedPackets = audioPackets(sample);
    if (audio.length !== 1 || audio[0].codec_name !== 'aac' ||
      audio[0].time_base !== inputAudio[0].time_base ||
      JSON.stringify(originalPackets) !== JSON.stringify(copiedPackets)) {
      throw new Error('封装后的 AAC 包、PTS/DTS、时长或 priming 信息与已锁原声不同');
    }
    await preparation.assertUnchanged();
    await outputGuard.paths(work);
    await writeFile(metadata, JSON.stringify({compositionId: COMPOSITION,
      width: 1080, height: 1920, fps: 30, durationInFrames: timing.durationInFrames, durationSeconds,
      frameRange: {from: 0, to: timing.durationInFrames, toExclusive: true},
      remotionFrameRangeInclusive: [0, timing.durationInFrames - 1], shots: timing.shots,
      browser: {executable: CHROME, chromeMode: browser.chromeMode, headless: 'new'},
      render: {codec: 'h264', crf: 17, requestedPixelFormat: 'yuv420p',
        pixelFormat: videoStream.pix_fmt, colorRange: videoStream.color_range, muted: true, concurrency: 2},
      audio: {codec: 'aac', encoding: 'copy', reencoded: false, pnsEncodingRun: false,
        packetCount: originalPackets.length, packetTimelineSha256: sha256(JSON.stringify(originalPackets)),
        originalPacketsAndTimestampsIdentical: true, pnsDisabledPreparationRecordVerified: true},
      preparation: {schemaVersion: preparation.manifest.schema_version, status: preparation.manifest.status,
        phoneticReviewPerformed: false, bitstreamPnsIndependentlyInspected: false},
      inputsSha256: inputs, outputs: outputGuard.outputs,
      outputSha256: {picture: sha256(await readFile(picture)), sample: sha256(await readFile(sample))},
      streams: {video: videoStream, audio: audio[0]}, commands,
    }, null, 2) + '\n', {flag: 'wx'});
    await preparation.assertUnchanged();
    await outputGuard.commit(work);
    console.log(JSON.stringify(outputGuard.outputs, null, 2));
  } finally {
    // 再核验真实祖先和本次目录inode；出现链接或替换即拒绝递归清理。
    await outputGuard.cleanup(work);
  }
}

main().catch(error => {
  if (error.stderr) process.stderr.write(error.stderr);
  console.error(error);
  process.exitCode = 1; // 不重试、不换浏览器、不增添降安全 flags。
});
