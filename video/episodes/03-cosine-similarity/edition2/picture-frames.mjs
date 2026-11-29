// Both Studio and the MP4 exporter use this table. Rounding down keeps an
// answer, caption or shot from appearing one frame before its spoken anchor.
export function pictureFrames({anchors, durationFrames}, sourceDuration) {
  const first = anchors[0];
  const last = anchors.at(-1);
  if (first?.oldFrame !== 0 || first.newFrame !== 0 ||
      last.oldFrame !== sourceDuration || last.newFrame !== durationFrames) {
    throw new Error('配音映射必须覆盖完整画面和音轨');
  }
  const frames = [];
  for (let i = 1; i < anchors.length; i++) {
    const start = anchors[i - 1];
    const end = anchors[i];
    const count = end.newFrame - start.newFrame;
    const span = end.oldFrame - start.oldFrame;
    if (!Number.isInteger(count) || !Number.isInteger(span) || count < 0 || span < 0) {
      throw new Error('画面与配音锚点必须按整帧向前排列');
    }
    for (let offset = 0; offset < count; offset++) {
      frames.push(Math.min(sourceDuration - 1, start.oldFrame + Math.floor(offset * span / count)));
    }
  }
  return frames;
}
