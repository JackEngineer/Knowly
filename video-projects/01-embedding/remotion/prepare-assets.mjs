import {execFileSync} from 'node:child_process';
import {mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
mkdirSync('public', {recursive: true});
const source = '../openmotion/assets/imported/';
const illustration = source + '40f49172-0958-4b50-8589-29cfa6291409.png';
const voice = source + '53768ab2-e54e-4a18-8c9f-352db46a92b8.wav';

function ffmpeg(args) {
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...args], {stdio: 'inherit'});
}

ffmpeg(['-ss', '303', '-i', voice, '-t', '16', '-c:a', 'pcm_s16le', 'public/voice.wav']);
// 分镜中的离线笔记本插画，保留原来的纸张和手绘笔触。
ffmpeg(['-i', illustration, '-vf', 'crop=354:282:24:1068', '-frames:v', '1', 'public/offline.png']);
