import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {isDeepStrictEqual} from 'node:util';

function requireValue(condition, message) {
  if (!condition) throw new Error(message);
}

function object(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function frame(value, frames, name) {
  requireValue(Number.isSafeInteger(value) && value >= 0 && value < frames,
    `${name} 必须是 0 到 ${frames - 1} 之间的局部帧`);
  return value;
}

/** 从已有配音时间线补齐镜头帧数、字幕与事件落点，不修改输入或时间线文件。 */
export async function applyTiming(manifest, directory) {
  if (manifest.timing === undefined) return manifest;
  const reference = manifest.timing;
  requireValue(object(reference), 'timing 必须是对象');
  requireValue(typeof reference.file === 'string' && reference.file.trim().length > 0 &&
    !reference.file.includes('\0') && !path.isAbsolute(reference.file) &&
    !/^[a-z][a-z\d+.-]*:/iu.test(reference.file) && !reference.file.startsWith('\\\\'),
  'timing.file 必须是相对于镜头文件的本地路径');
  requireValue(reference.track === undefined || typeof reference.track === 'string' && reference.track.length > 0,
    'timing.track 必须是非空轨道名称');
  const source = JSON.parse(await readFile(path.resolve(directory, reference.file), 'utf8'));
  const direct = Array.isArray(source?.shots);
  const track = direct && (reference.track === undefined || reference.track === 'full')
    ? undefined : reference.track ?? 'full';
  requireValue(object(source) && (track === undefined || Object.hasOwn(source, track)),
    `时间线不存在轨道 ${track ?? 'full'}`);
  const timeline = track === undefined ? source : source[track];
  requireValue(object(timeline), '时间线轨道必须是对象');
  requireValue(Number.isSafeInteger(timeline.fps) && timeline.fps > 0 && timeline.fps === manifest.fps,
    '时间线 fps 必须与课程 fps 一致');
  requireValue(Array.isArray(timeline.shots) && timeline.shots.length > 0 &&
    Array.isArray(manifest.shots) && timeline.shots.length === manifest.shots.length,
  '时间线镜头必须与课程 shots 完整同序匹配');
  requireValue(Number.isSafeInteger(timeline.durationInFrames) && timeline.durationInFrames > 0,
    '时间线 durationInFrames 必须是正整数');
  requireValue(manifest.durationInFrames === undefined || manifest.durationInFrames === timeline.durationInFrames,
    '课程 durationInFrames 与时间线冲突');
  let end = 0;
  const ids = new Set();
  const shots = timeline.shots.map((timed, index) => {
    const shot = manifest.shots[index];
    const name = `shots[${index}]`;
    requireValue(object(timed) && object(shot) && Number.isSafeInteger(timed.id) && timed.id > 0 &&
      !ids.has(timed.id) && timed.id === shot.id, `${name}.id 必须与时间线完整同序匹配且不重复`);
    ids.add(timed.id);
    if (timed.voiceSettings !== undefined) {
      const settings = {anchors: shot.anchors ?? {}, pauseFrames: shot.pauseFrames ?? 0,
        calibration: shot.calibration ?? null};
      requireValue(isDeepStrictEqual(timed.voiceSettings, settings),
        `第 ${shot.id} 镜的起音或停顿有变，请重新生成配音时间线`);
    }
    requireValue(!Object.hasOwn(shot, 'frames') && !Object.hasOwn(shot, 'cues'),
      `${name} 使用 timing 时不能手写 frames 或 cues`);
    requireValue(Number.isSafeInteger(timed.length) && timed.length > 0 &&
      Number.isSafeInteger(timed.from) && timed.from === end &&
      Number.isSafeInteger(timed.to) && timed.to === timed.from + timed.length,
    `${name} 时间线 from、to、length 必须连续且一致`);
    end = timed.to;
    requireValue(Array.isArray(timed.cues), `${name}.cues 必须是数组`);
    let previousEnd = 0;
    const cues = timed.cues.map((cue, cueIndex) => {
      const cueName = `${name}.cues[${cueIndex}]`;
      requireValue(object(cue), `${cueName} 必须是字幕对象`);
      frame(cue.from, timed.length, `${cueName}.from`);
      requireValue(Number.isSafeInteger(cue.to) && cue.to > cue.from && cue.to <= timed.length &&
        cue.from >= previousEnd && typeof cue.text === 'string' && cue.text.trim().length > 0,
      `${cueName} 必须包含文字，按时间排列且区间不能重叠或越界`);
      previousEnd = cue.to;
      return {...cue};
    });
    const events = timed.events ?? {};
    requireValue(object(events), `${name}.events 必须是事件对象`);
    for (const [event, at] of Object.entries(events)) frame(at, timed.length, `${name}.events.${event}`);
    const resolveFrame = (value, field) => {
      if (typeof value !== 'string') return frame(value, timed.length, field);
      requireValue(Object.hasOwn(events, value), `${field} 引用了不存在的事件 ${value}`);
      return frame(events[value], timed.length, field);
    };
    requireValue(Array.isArray(shot.cards), `${name}.cards 必须是数组`);
    const cards = shot.cards.map((card, cardIndex) => {
      requireValue(object(card), `${name}.cards[${cardIndex}] 必须是卡片对象`);
      return {...card, at: resolveFrame(card.at, `${name}.cards[${cardIndex}].at`)};
    });
    const result = {...shot, frames: timed.length, cues, cards};
    if (shot.boardFrame !== undefined) result.boardFrame = resolveFrame(shot.boardFrame, `${name}.boardFrame`);
    return result;
  });
  requireValue(end === timeline.durationInFrames, '时间线镜头总长与 durationInFrames 不一致');
  return {...manifest, durationInFrames: end, audioSha256: timeline.audioSha256, shots};
}
