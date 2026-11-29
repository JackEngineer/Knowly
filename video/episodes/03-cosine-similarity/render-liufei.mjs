// Export the locked picture directly, using the same frame table as the Studio composition.
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {pictureFrames} from './edition2/picture-frames.mjs';

const episode = dirname(fileURLToPath(import.meta.url));
const dist = join(episode, '../../../dist');
const base = join(dist, 'Knowly-第03课-余弦相似度-底层空间审片-v4.mp4');
const voice = join(episode, 'assets/lesson-liufei.m4a');
const output = join(dist, 'Knowly-第03课-余弦相似度-刘飞配音版.mp4');
const readAsset = name => JSON.parse(readFileSync(join(episode, 'assets', name), 'utf8'));
const source = readAsset('full-timeline.json');
const timing = readAsset('lesson-liufei-timing.json');
if (source.fps !== timing.fps) throw new Error('画面和配音的帧率不一致');
const frames = pictureFrames(timing, source.durationFrames);
const {chapters} = JSON.parse(execFileSync('ffprobe', [
  '-v', 'error', '-show_chapters', '-of', 'json', base,
], {encoding: 'utf8'}));
if (chapters.length !== source.shots.length) throw new Error('定稿章节数量与镜头不一致');
const starts = source.shots.map(shot => frames.findIndex(frame => frame >= shot.startFrame));
const metadata = [';FFMETADATA1'];
for (const [i, chapter] of chapters.entries()) {
  const end = starts[i + 1] ?? frames.length;
  if (starts[i] < 0 || starts[i] >= end) throw new Error('配音帧映射缺少镜头');
  metadata.push('[CHAPTER]', `TIMEBASE=1/${timing.fps}`, `START=${starts[i]}`, `END=${end}`,
    `title=${chapter.tags.title}`);
}

const temp = mkdtempSync(join(dist, '.liufei-'));
try {
  writeFileSync(join(temp, 'frames.txt'),
    frames.map((old, frame) => `${old} ${frame} 1/${timing.fps}\n`).join(''));
  writeFileSync(join(temp, 'chapters.txt'), metadata.join('\n') + '\n');
  execFileSync('ffmpeg', [
    '-nostdin', '-hide_banner', '-loglevel', 'warning', '-i', base, '-i', voice,
    '-f', 'ffmetadata', '-i', 'chapters.txt', '-map', '0:v:0', '-map', '1:a:0',
    '-map_metadata', '2', '-map_chapters', '2',
    '-vf', `settb=expr=1/${timing.fps},fsync=file=frames.txt`, '-fps_mode', 'passthrough',
    '-enc_time_base:v', `1:${timing.fps}`, '-video_track_timescale', '90000',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '15', '-pix_fmt', 'yuvj420p',
    '-color_range', 'pc', '-colorspace', 'bt470bg', '-c:a', 'copy', '-movflags', '+faststart', 'review.mp4',
  ], {cwd: temp, stdio: 'inherit'});
  renameSync(join(temp, 'review.mp4'), output);
} finally {
  rmSync(temp, {recursive: true, force: true});
}
