import {phraseStartInCaption} from './speech-cues.mjs';

export const headings = [
  ['本课问题', 'Embedding 模型'],
  ['上一课回顾', '文字怎样变成箭头？'],
  ['实验资料', '三段笔记资料'],
  ['实验方法', '同一批文字，两套模型'],
  ['第一轮', '先看第一名'],
  ['第一轮', '只看前两条'],
  ['第二轮', '猜猜谁排第一'],
  ['第二轮', '第二轮排名'],
  ['核对来源', '打开原文，核对版本'],
  ['排序原理', '谁和问题的夹角更小？'],
  ['相似度', '同一段 B，两张榜单'],
  ['更换模型', '新问题能直接搜旧库吗？'],
  ['更换模型', '用新模型重算资料'],
  ['选择模型', '用自己的问题选模型'],
  ['课后题', '只点开第一条，怎么算？'],
  ['下一课', '没网，还是离线？'],
];

// Align the subtitle's answer with the marked letter or number on the ranking card.
const reveals = {5: ['A 排在第一'], 6: ['C。', 'B。'], 11: ['零点九五', '排第二', '零点六八', '最高分'],
  12: ['六百四十', '五百一十二']};

// 第 07–08 镜是一段通过审阅的连续视频，两镜之间保留母片自己的切点。
export function buildTimeline(voices, sample) {
  const {fps} = sample;
  const shots = [];
  const subtitles = [];
  let cursor = 0;
  for (let number = 1; number <= headings.length; number++) {
    const id = String(number).padStart(2, '0');
    const from = cursor;
    let durationInFrames;
    if (number === 7 || number === 8) {
      const sampleFrom = number === 7 ? 0 : sample.cues.revealStart;
      const sampleEnd = number === 7 ? sample.cues.revealStart : sample.durationFrames;
      durationInFrames = sampleEnd - sampleFrom;
      for (const cue of sample.captions.filter(c => c.startFrame >= sampleFrom && c.startFrame < sampleEnd)) {
        const offset = from - sampleFrom;
        if (cue.revealFrame !== undefined) {
          subtitles.push({start: offset + cue.startFrame, end: offset + cue.revealFrame, text: cue.prefix});
        }
        subtitles.push({start: offset + (cue.revealFrame ?? cue.startFrame), end: offset + cue.endFrame, text: cue.text});
      }
    } else {
      const voice = voices[id];
      const readingFrames = number === 15 ? 3 * fps : number === 16 ? fps : 5;
      durationInFrames = Math.ceil(voice.duration * fps) + readingFrames;
      for (const [i, cue] of voice.captions.entries()) {
        const start = from + Math.round(cue.start * fps);
        const end = number === 15 && i === voice.captions.length - 1
          ? from + durationInFrames
          : from + Math.round(cue.end * fps);
        let shownFrom = start;
        for (const word of reveals[number] ?? []) {
          const index = cue.text.indexOf(word);
          if (index <= 0) continue;
          const reveal = from + phraseStartInCaption(cue, index, fps);
          if (reveal > shownFrom && reveal < end) {
            subtitles.push({start: shownFrom, end: reveal, text: cue.text.slice(0, index).trimEnd()});
            shownFrom = reveal;
          }
        }
        subtitles.push({start: shownFrom, end, text: cue.text});
      }
    }
    shots.push({number, id, from, durationInFrames, title: headings[number - 1][1]});
    cursor += durationInFrames;
  }
  return {fps, shots, subtitles, durationInFrames: cursor};
}
