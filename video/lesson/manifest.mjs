import {readFile, stat} from 'node:fs/promises';
import path from 'node:path';
import {applyTiming} from './timing.mjs';
import {loadDesign} from './design.mjs';
import {fileHash} from './cache.mjs';

function requireValue(condition, message) {
  if (!condition) throw new Error(message);
}

function text(value, name, max, multiline = false) {
  requireValue(typeof value === 'string' && value.trim().length > 0, `${name} 必须是非空文字`);
  requireValue(!/[\u0000-\u0008\u000b-\u001f\u007f]/u.test(value) && (multiline || !/[\n\r]/u.test(value)), `${name} 含有不支持的控制字符`);
  requireValue([...value].length <= max, `${name} 最多 ${max} 字`);
  requireValue(!multiline || value.split(/\r?\n/u).length <= (max === 40 ? 2 : 8), `${name} 换行过多`);
  return value;
}

function frame(value, name, frames) {
  requireValue(Number.isSafeInteger(value) && value >= 0 && value < frames, `${name} 必须在 0 到 ${frames - 1} 帧之间`);
  return value;
}

function localPath(value, name, base) {
  text(value, name, 1024);
  requireValue(!path.isAbsolute(value) && !/^[a-z][a-z\d+.-]*:/iu.test(value) && !value.startsWith('\\\\'), `${name} 必须是相对于镜头文件的本地路径`);
  return path.resolve(base, value);
}

async function readImage(value, name, base) {
  const file = localPath(value, name, base);
  const info = await stat(file);
  requireValue(info.isFile() && info.size <= 20 * 1024 * 1024, `${name} 必须是 20 MB 内的图片文件`);
  const bytes = await readFile(file);
  let mime;
  if (bytes.length >= 33 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
      bytes.toString('ascii', 12, 16) === 'IHDR' && bytes.readUInt32BE(16) > 0 && bytes.readUInt32BE(20) > 0) mime = 'image/png';
  else if (bytes.length >= 4 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 &&
      bytes[bytes.length - 2] === 255 && bytes[bytes.length - 1] === 217) mime = 'image/jpeg';
  requireValue(mime, `${name} 需要本地 PNG 或 JPEG 静态图片`);
  if (mime === 'image/png') {
    for (let pos = 8; pos + 12 <= bytes.length; pos += 12 + bytes.readUInt32BE(pos)) {
      requireValue(bytes.toString('ascii', pos + 4, pos + 8) !== 'acTL', `${name} 需要静态 PNG`);
    }
  }
  return `data:${mime};base64,${bytes.toString('base64')}`;
}

/** 读取镜头 JSON；所有时标均为本镜局部帧，字幕右端不包含在区间内。 */
export async function readLesson(file, {mode} = {}) {
  const absolute = path.resolve(file);
  const input = JSON.parse(await readFile(absolute, 'utf8'));
  requireValue(input && typeof input === 'object' && !Array.isArray(input), '镜头文件必须是 JSON 对象');
  const base = path.dirname(absolute);
  const {design: parsed, assetDirectory, totalShots, narration} = await loadDesign(input, base, mode);
  requireValue(typeof parsed.lessonNumber === 'string' && /^\d{2}$/u.test(parsed.lessonNumber), 'lessonNumber 必须是两位课号字符串');
  requireValue(Number.isSafeInteger(parsed.fps) && parsed.fps >= 1 && parsed.fps <= 120, 'fps 必须是 1 到 120 的整数');
  requireValue(Array.isArray(parsed.shots) && parsed.shots.length > 0, 'shots 必须包含至少一个镜头');
  requireValue(parsed.shots.every(shot => shot && typeof shot === 'object' && !Array.isArray(shot)), 'shots 必须只包含镜头对象');
  const source = await applyTiming(parsed, base);
  const ids = new Set();
  const shots = [];
  for (const [index, shot] of source.shots.entries()) {
    const name = `shots[${index}]`;
    requireValue(shot && typeof shot === 'object' && !Array.isArray(shot), `${name} 必须是镜头对象`);
    requireValue(Number.isSafeInteger(shot.id) && shot.id > 0 && !ids.has(shot.id), `${name}.id 必须是唯一的正整数`);
    ids.add(shot.id);
    requireValue(Number.isSafeInteger(shot.frames) && shot.frames > 0, `${name}.frames 必须是正整数`);
    const section = text(shot.section, `${name}.section`, 24);
    const heading = text(shot.heading, `${name}.heading`, 18);
    const boardFrame = frame(shot.boardFrame === undefined ? shot.frames - 1 : shot.boardFrame, `${name}.boardFrame`, shot.frames);
    const rawCues = shot.cues === undefined ? [] : shot.cues;
    requireValue(Array.isArray(rawCues), `${name}.cues 必须是数组`);
    let previousEnd = 0;
    const cues = rawCues.map((cue, cueIndex) => {
      const cueName = `${name}.cues[${cueIndex}]`;
      requireValue(cue && typeof cue === 'object', `${cueName} 必须是字幕对象`);
      const from = frame(cue.from, `${cueName}.from`, shot.frames);
      requireValue(Number.isSafeInteger(cue.to) && cue.to > from && cue.to <= shot.frames && from >= previousEnd, `${cueName} 必须按时间排列，且区间不能重叠或越界`);
      previousEnd = cue.to;
      return {from, to: cue.to, text: text(cue.text, `${cueName}.text`, 40, true)};
    });
    if (narration && (parsed.timing || mode !== 'boards')) {
      const spoken = cues.map(cue => cue.text).join('').replace(/\s/gu, '');
      requireValue(spoken === narration[index].replace(/\s/gu, ''), `第 ${shot.id} 镜字幕与口播原稿不一致`);
    }
    requireValue(Array.isArray(shot.cards) && shot.cards.length >= 1 && shot.cards.length <= 3, `${name}.cards 必须有 1 到 3 张卡片`);
    const cards = [];
    let previousAt = -1;
    for (const [cardIndex, card] of shot.cards.entries()) {
      const cardName = `${name}.cards[${cardIndex}]`;
      requireValue(card && typeof card === 'object', `${cardName} 必须是卡片对象`);
      const at = frame(card.at, `${cardName}.at`, shot.frames);
      requireValue(at > previousAt, `${cardName}.at 必须按卡片顺序逐一出现`);
      previousAt = at;
      const result = {at, label: text(card.label, `${cardName}.label`, 24), text: text(card.text, `${cardName}.text`, 160, true)};
      if (card.imageLayout !== undefined) {
        requireValue(card.imageLayout === 'wide', `${cardName}.imageLayout 只支持 wide`);
        requireValue(card.image !== undefined, `${cardName}.imageLayout 宽幅布局需要图片`);
        requireValue(shot.cards.length === 1, `${cardName}.imageLayout 宽幅布局只支持单张卡片`);
        result.imageLayout = card.imageLayout;
      }
      if (card.image !== undefined) result.image = await readImage(card.image, `${cardName}.image`, assetDirectory);
      cards.push(result);
    }
    shots.push({id: shot.id, section, heading, frames: shot.frames, boardFrame, cues, cards});
  }
  const result = {lessonNumber: source.lessonNumber, fps: source.fps, totalShots, shots};
  const origin = source.gridOrigin ?? shots[0].id;
  const originIndex = shots.findIndex(shot => shot.id === origin);
  requireValue(originIndex >= 0, 'gridOrigin 应选择样片和全片共有的镜号，作为网格动画起点');
  result.gridOffset = -shots.slice(0, originIndex).reduce((sum, shot) => sum + shot.frames, 0);
  if (narration) result.narration = narration;
  if (source.audio !== undefined) result.audio = localPath(source.audio, 'audio', base);
  if (source.audioSha256 !== undefined && ['sample', 'render'].includes(mode)) {
    result.audioSha256 = source.audioSha256;
    requireValue(result.audio && source.audioSha256 === await fileHash(result.audio),
      '配音与时间线登记的 SHA-256 不一致，请使用同一版的 WAV 和时标');
  }
  return result;
}
