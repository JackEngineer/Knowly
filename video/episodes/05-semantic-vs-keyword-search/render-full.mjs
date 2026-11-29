import {execFileSync} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const episode = dirname(fileURLToPath(import.meta.url));
const video = resolve(episode, '../..');
const dist = resolve(video, '../dist');
const timing = JSON.parse(readFileSync(join(episode, 'assets/full-timing.json'), 'utf8'));
const samplePaths = {
  '07-08': join(dist, 'Knowly-第05课-语义检索与关键词检索-第07至08镜带声样片.mp4'),
  '10-11': join(dist, 'Knowly-第05课-语义检索与关键词检索-第10至11镜带声样片.mp4'),
};
const {fps, segments, shots, durationInFrames} = timing;
const [destination, ...options] = process.argv.slice(2);
const output = resolve(destination ?? join(dist, 'Knowly-第05课-语义检索与关键词检索-完整重渲染.mp4'));
const temp = mkdtempSync(join(dirname(output), '.lesson05-'));
const stage = file => join(temp, file);
const audioRate = 48000;
const videoTimeScale = 90000;

function ffmpeg(args) {
  execFileSync('ffmpeg', ['-nostdin', '-hide_banner', '-loglevel', 'error', ...args], {stdio: 'inherit'});
}

function videoStream(path) {
  const fields = ['codec_name', 'width', 'height', 'pix_fmt', 'avg_frame_rate', 'time_base', 'extradata_hash'];
  const result = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_streams',
    '-show_entries', `stream=${fields.join(',')},nb_frames`,
    '-show_data_hash', 'sha256', '-of', 'json', path], {encoding: 'utf8'});
  const [stream] = JSON.parse(result).streams;
  return {frames: Number(stream.nb_frames), stream: Object.fromEntries(fields.map(field => [field, stream[field]]))};
}

function planPictures() {
  const parts = [];
  for (const segment of segments) {
    const previous = parts.at(-1);
    if (segment.kind === 'sample') {
      parts.push({path: samplePaths[segment.id], from: segment.from, frames: segment.durationInFrames});
    } else if (previous && !previous.path && previous.frames + segment.durationInFrames <= 1200) {
      previous.frames += segment.durationInFrames;
    } else {
      parts.push({from: segment.from, frames: segment.durationInFrames});
    }
  }
  return parts;
}

function renderPictures(parts) {
  const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const defaults = ['--concurrency=5', '--log=warn'];
  if (existsSync(chrome)) defaults.push(`--browser-executable=${chrome}`);
  const configured = defaults.filter(flag => !options.some(option => option.split('=')[0] === flag.split('=')[0]));
  const reference = videoStream(samplePaths['07-08']).stream;
  return parts.map(({path, from, frames}, index) => {
    const piece = `picture-${index + 1}.mp4`;
    if (path) {
      // Remux the approved H.264 packets without touching any picture or baked-in caption.
      ffmpeg(['-i', path, '-map', '0:v:0', '-c', 'copy',
        '-video_track_timescale', String(videoTimeScale), stage(piece)]);
    } else {
      const range = `${from}-${from + frames - 1}`;
      console.log(`渲染新画面 ${range} 帧`);
      execFileSync(join(video, 'node_modules/.bin/remotion'), ['render', 'src/index.jsx',
        'SemanticKeywordLesson', stage(piece), `--frames=${range}`, '--muted', '--crf=17',
        ...configured, ...options], {cwd: video, stdio: 'inherit'});
    }
    const info = videoStream(stage(piece));
    if (info.frames !== frames || Object.keys(reference).some(key => info.stream[key] !== reference[key])) {
      throw new Error(`第 ${index + 1} 段画面规格或帧数与通过样片不兼容：${JSON.stringify(info)}`);
    }
    return [`file '${piece}'`, `duration ${(frames / fps).toFixed(9)}`];
  }).flat();
}

function assembleAudio() {
  const paths = segments.flatMap(({id, kind}) => ['-i', kind === 'sample'
    ? samplePaths[id] : join(episode, 'assets/full-voice', `${id}.m4a`)]);
  const filters = segments.map(({durationInFrames: frames}, i) => `[${i}:a]aresample=${audioRate},`
    + `aformat=channel_layouts=mono,apad,atrim=end_sample=${frames * audioRate / fps},asetpts=PTS-STARTPTS[a${i}]`);
  filters.push(`${segments.map((_, i) => `[a${i}]`).join('')}concat=n=${segments.length}:v=0:a=1[voice]`);
  ffmpeg([...paths, '-filter_complex', filters.join(';'), '-map', '[voice]',
    '-c:a', 'aac', '-b:a', '160k', stage('voice.m4a')]);
}

function makeChapters() {
  const chapters = shots.flatMap(({shot, title, from, durationInFrames: frames}) => [
    '[CHAPTER]', `TIMEBASE=1/${fps}`, `START=${from}`, `END=${from + frames}`,
    `title=${String(shot).padStart(2, '0')} · ${title}`,
  ]);
  writeFileSync(stage('chapters.txt'), [';FFMETADATA1', ...chapters, ''].join('\n'));
}

try {
  const pictures = renderPictures(planPictures());
  writeFileSync(stage('pictures.txt'), ['ffconcat version 1.0', ...pictures, ''].join('\n'));
  assembleAudio();
  makeChapters();
  ffmpeg(['-f', 'concat', '-safe', '0', '-auto_convert', '0', '-i', stage('pictures.txt'),
    '-i', stage('voice.m4a'), '-f', 'ffmetadata', '-i', stage('chapters.txt'),
    '-map', '0:v:0', '-map', '1:a:0', '-map_chapters', '2', '-map_metadata', '2',
    '-c', 'copy', '-video_track_timescale', String(videoTimeScale), '-movflags', '+faststart', stage('review.mp4')]);
  if (videoStream(stage('review.mp4')).frames !== durationInFrames) throw new Error('合成后的画面总帧数异常');
  renameSync(stage('review.mp4'), output);
  console.log(`已导出 ${output}，共 ${durationInFrames} 帧、${timing.captions.length} 条中文字幕`);
} finally {
  rmSync(temp, {recursive: true, force: true});
}
