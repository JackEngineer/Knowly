// Motion Prompt #073-096 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#073
// Motion Prompt #121-144 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#121
// Motion Prompt #025-048 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#025
// 各包共用的归一化时间与缓动。输入是口播事件经过的秒数。
const progress = (t, start, end) => Math.min(1, Math.max(0, (t - start) / (end - start)));
const easeOut = p => 1 - Math.pow(1 - p, 3);
const easeInOut = p => p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
const easeInOutQuad = p => p < 0.5 ? 2 * p ** 2 : 1 - (-2 * p + 2) ** 2 / 2;

// Motion Prompt #080 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#080
// 原例由滚入视口触发。在口播中由原句起音触发，笔画持续 0.8 秒，保持至换页。
export const markerProgress = seconds => easeOut(progress(seconds, 0, 0.8));

// 提问前让同一张完整图片从左侧移入右侧 PDF，来源图一直留在左边供对照。
export const imageInsertion = seconds => easeInOut(progress(seconds, 1.75, 3.45));

// Motion Prompt #028 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#028
// 固定取样中心，只改焦距。0.5–3.4 秒按原指数变焦，在终点停留供观察。
export const magnification = seconds => Math.pow(8 / 2.2, easeInOut(progress(seconds, 0.5, 3.4)));

// Motion Prompt #140 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#140
// 用原示例 539×208 坐标计算半平面裁剪与镜面折角，画面使用本课的真实 PDF。
const width = 539, height = 208;
const unit = Math.hypot(1, 0.42);
const dx = -1 / unit, dy = -0.42 / unit;
const rectangle = [[0, 0], [width, 0], [width, height], [0, height]];
const projection = ([x, y]) => (x - width) * dx + (y - height) * dy;

function clipAtFold(distance, keepLess) {
  const clipped = [];
  for (let i = 0; i < rectangle.length; i++) {
    const a = rectangle[i], b = rectangle[(i + 1) % rectangle.length];
    const fa = projection(a) - distance, fb = projection(b) - distance;
    const keepA = keepLess ? fa <= 0 : fa >= 0;
    const keepB = keepLess ? fb <= 0 : fb >= 0;
    if (keepA) clipped.push(a);
    if (keepA !== keepB) {
      const t = fa / (fa - fb);
      clipped.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return clipped;
}

export function pageFold(seconds) {
  const distance = 600 * easeInOutQuad(progress(seconds, 0.35, 1.75));
  if (distance <= 0.5) return {phase: 'before'};
  if (distance >= 599) return {phase: 'after'};
  const rest = clipAtFold(distance, false), corner = clipAtFold(distance, true);
  const flap = corner.map(point => {
    const shift = 2 * (distance - projection(point));
    return [point[0] + shift * dx, point[1] + shift * dy];
  });
  const x = width + dx * distance, y = height + dy * distance;
  return {phase: 'turn', rest, corner, flap, shade: [x, y, x - dx * 50, y - dy * 50]};
}
