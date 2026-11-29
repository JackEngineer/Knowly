import {execFileSync} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildTimeline} from './lesson-timeline.mjs';

const episode = dirname(fileURLToPath(import.meta.url));
const video = resolve(episode, '../..');
const dist = resolve(video, '../dist');
const course = resolve(video, '../lessons/04-embedding-models');
const voices = join(episode, 'assets/full-voice');
const load = file => JSON.parse(readFileSync(file, 'utf8'));
const voiceTiming = load(join(voices, 'voice.json'));
const sample = load(join(episode, 'assets/sample-timing.json'));
const timeline = buildTimeline(voiceTiming, sample);
const {shots, fps, durationInFrames} = timeline;
const sampleVideo = join(dist, 'Knowly-第04课-Embedding模型-第07至08镜带声样片-v2.mp4');
const [destination, ...options] = process.argv.slice(2);
const output = resolve(destination ?? join(dist, 'Knowly-第04课-Embedding模型-完整审片-v1.mp4'));
const temp = mkdtempSync(join(dirname(output), '.lesson04-'));
const stage = name => join(temp, name);
const run = (program, args) => execFileSync(program, args, {cwd: video, stdio: 'inherit'});
const ffmpeg = args => run('ffmpeg', ['-nostdin', '-hide_banner', '-loglevel', 'error', ...args]);

function timestamp(frame) {
  const ms = Math.round(frame * 1000 / fps);
  const pad = (x, n) => String(x).padStart(n, '0');
  return pad(Math.floor(ms / 3600000), 2) + ':' + pad(Math.floor(ms / 60000) % 60, 2)
    + ':' + pad(Math.floor(ms / 1000) % 60, 2) + ',' + pad(ms % 1000, 3);
}

try {
  const pieces = shots.filter(shot => shot.number !== 8);
  const script = pieces.flatMap(shot => shot.number === 7 ? sample.captions : voiceTiming[shot.id].captions)
    .map(cue => cue.text).join('').replace(/\s/g, '');
  if (script !== readFileSync(join(course, '口播稿.txt'), 'utf8').replace(/\s/g, '')) {
    throw new Error('整课字幕与本课口播稿不一致');
  }
  const srt = timeline.subtitles.map(({start, end, text}, i) => {
    if (start < (timeline.subtitles[i - 1]?.end ?? 0) || end <= start || end > durationInFrames) {
      throw new Error(`字幕时间异常：${text}`);
    }
    return `${i+1}\n${timestamp(start)} --> ${timestamp(end)}\n${text}\n`;
  }).join('\n');
  writeFileSync(stage('subtitles.srt'), srt);
  const chapters = shots.flatMap(({from, durationInFrames: length, id, title}) => [
    '[CHAPTER]', `TIMEBASE=1/${fps}`, `START=${from}`, `END=${from+length}`, `title=${id} · ${title}`,
  ]);
  writeFileSync(stage('chapters.txt'), [';FFMETADATA1', ...chapters, ''].join('\n'));

  // Give every take an exact integer number of video frames in PCM; encode AAC once after the join.
  const audioInputs = [], filters = [];
  pieces.forEach((shot, i) => {
    const isSample = shot.number === 7;
    audioInputs.push('-i', isSample ? sampleVideo : join(voices, shot.id + '.m4a'));
    const frames = isSample ? sample.durationFrames : shot.durationInFrames;
    filters.push(`[${i}:a]aresample=48000,aformat=channel_layouts=stereo,apad,atrim=end_sample=${frames*48000/fps},asetpts=PTS-STARTPTS[a${i}]`);
  });
  const labels = pieces.map((_, i) => `[a${i}]`).join('');
  filters.push(`${labels}concat=n=${pieces.length}:v=0:a=1[voice]`);
  ffmpeg([...audioInputs, '-filter_complex', filters.join(';'), '-map', '[voice]', '-c:a', 'aac',
    '-b:a', '192k', stage('voice.m4a')]);

  const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const localBrowser = existsSync(chrome) && !options.some(option => option.startsWith('--browser-executable'))
    ? ['--browser-executable=' + chrome] : [];
  run(join(video,'node_modules/.bin/remotion'), ['render', 'src/index.jsx', 'EmbeddingModelLesson',
    stage('picture.mp4'), '--muted', '--crf=18', '--concurrency=5', ...localBrowser, ...options]);
  ffmpeg(['-i', stage('picture.mp4'), '-i', stage('voice.m4a'), '-f', 'ffmetadata', '-i', stage('chapters.txt'),
    '-map', '0:v:0', '-map', '1:a:0', '-map_chapters', '2', '-map_metadata', '2', '-c', 'copy',
    '-movflags', '+faststart', stage('review.mp4')]);
  renameSync(stage('review.mp4'), output);
  renameSync(stage('subtitles.srt'), join(course, '中文字幕.srt'));
  console.log(`已导出 ${output}（${durationInFrames} 帧，${timeline.subtitles.length} 条字幕）`);
} finally {
  rmSync(temp, {recursive: true, force: true});
}
