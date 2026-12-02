import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const [WIDTH, HEIGHT] = [108, 192];
const THRESHOLD = 5;

export function singleFrameGlitches(video) {
  const size = WIDTH * HEIGHT;
  const gray = execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-i', video,
    '-vf', `scale=${WIDTH}:${HEIGHT},format=gray`, '-f', 'rawvideo', '-'], {maxBuffer: 1 << 30});
  const difference = (a, b) => {
    let sum = 0;
    for (let i = 0; i < size; i++) sum += Math.abs(gray[a * size + i] - gray[b * size + i]);
    return sum / size;
  };
  const glitches = [];
  for (let n = 1; n < gray.length / size - 1; n++) {
    if (Math.min(difference(n - 1, n), difference(n, n + 1)) - difference(n - 1, n + 1) > THRESHOLD) glitches.push(n);
  }
  return glitches;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const videos = process.argv.slice(2);
  if (!videos.length) {
    console.error('用法：node check-single-frame-glitches.mjs <成片.mp4> [...]');
    process.exit(2);
  }
  let failed = false;
  for (const video of videos) {
    const glitches = singleFrameGlitches(video);
    failed ||= glitches.length > 0;
    console.log(glitches.length ? `${video}：单帧闪烁 ${glitches.join('、')}` : `${video}：无单帧闪烁`);
  }
  process.exit(failed ? 1 : 0);
}
