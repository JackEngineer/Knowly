import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {paragraphs} from './script.mjs';

export async function loadDesign(input, directory, mode) {
  let design = input;
  let assetDirectory = directory;
  let firstParagraph = 0;
  let totalShots = input.shots?.length;
  if (Object.hasOwn(input, 'design')) {
    if (typeof input.design !== 'string' || !input.design.trim() || path.isAbsolute(input.design)
      || Object.keys(input).some(key => !['design', 'shotIds', 'audio', 'timing'].includes(key))) {
      throw new Error('引用镜头设计时，仅填写 design、timing、audio 和可选的 shotIds');
    }
    const file = path.resolve(directory, input.design);
    assetDirectory = path.dirname(file);
    const original = JSON.parse(await readFile(file, 'utf8'));
    if (!Array.isArray(original?.shots) || 'design' in original) throw new Error('design 必须指向含有 shots 的镜头设计');
    totalShots = original.shots.length;
    const gridOrigin = original.gridOrigin ?? original.shots[0]?.id;
    let shots = original.shots;
    if (input.shotIds !== undefined) {
      if (mode === 'render') throw new Error('全片需要完整的镜头设计，不能使用仅含样片的 shotIds');
      const ids = input.shotIds;
      if (!Array.isArray(ids) || !ids.length) throw new Error('shotIds 必须是按原稿顺序排列的连续镜号');
      const start = shots.findIndex(shot => shot.id === ids[0]);
      firstParagraph = start;
      shots = shots.slice(start, start + ids.length);
      if (start < 0 || shots.length !== ids.length || !shots.every((shot, i) => shot.id === ids[i])) {
        throw new Error('shotIds 与原稿的连续镜号不符');
      }
    }
    design = {...original, shots, gridOrigin, audio: input.audio, timing: input.timing};
  }

  if (Array.isArray(design.shots) && design.shots.length && !design.timing
    && design.shots.every(shot => shot && shot.frames === undefined)) {
    if (mode !== 'boards') throw new Error('带声导出需要配音时间线；当前镜头设计只可用于分镜');
    const step = design.fps;
    const shots = design.shots.map(shot => {
      if (!Array.isArray(shot.cards) || !shot.cards.length) throw new Error('每镜至少需要一张卡片');
      const anchors = new Map();
      let last = -1;
      const cards = shot.cards.map(card => {
        if (!card || !(Number.isSafeInteger(card.at) && card.at >= 0 || typeof card.at === 'string' && card.at.trim())) {
          throw new Error('分镜卡片需要出现帧或事件名');
        }
        if (anchors.has(card.at)) throw new Error('卡片不能重复使用同一出现时刻');
        const at = typeof card.at === 'number' ? card.at : last + step;
        if (at <= last) throw new Error('卡片出现顺序与帧号不符');
        anchors.set(card.at, at);
        last = at;
        return {...card, at};
      });
      let boardFrame = shot.boardFrame;
      if (typeof boardFrame === 'string') {
        if (!anchors.has(boardFrame)) throw new Error('配音前的 boardFrame 需引用某张卡片的事件名');
        boardFrame = anchors.get(boardFrame);
      }
      return {...shot, cards, boardFrame, frames: Math.max(last + step, (boardFrame ?? 0) + 1)};
    });
    design = {...design, shots};
  }
  let narration;
  if (design.script !== undefined) {
    if (typeof design.script !== 'string' || !design.script.trim() || path.isAbsolute(design.script)) {
      throw new Error('script 必须是镜头设计旁的相对口播稿路径');
    }
    const lines = await paragraphs(path.resolve(assetDirectory, design.script));
    if (lines.length !== totalShots) throw new Error('口播稿段数与完整镜头设计不符，请核对拆镜');
    narration = lines.slice(firstParagraph, firstParagraph + design.shots.length);
  }
  return {design, assetDirectory, totalShots, narration};
}
