import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const fps = 24;
const rate = 48000;
const samplesPerFrame = rate / fps;
const bytesPerSample = 2;
const pauseFrames = 4 * fps;
const episode = dirname(fileURLToPath(import.meta.url));
const scriptPath = resolve(episode, '../../../lessons/05-semantic-vs-keyword-search/口播稿.txt');
const shotPairs = [['07', '08'], ['10', '11']];
const sections = {
  '07': [
    '还是“没网怎么办？”，',
    '你猜这次排第一的是哪段？',
    '想想哪段能告诉你，',
    '没网的时候还能做什么。',
  ],
  '08': [
    ['第一名是 A：', [['a', '第一名是']]],
    '“离线时可以查看已下载的笔记。”',
    '换了个说法，还是搜到了。',
    ['不过，第二名是讲标签的 C，', [['c', '不过，第二名是讲标签的']]],
    ['另一段离线说明 B 排到了第五。', [
      ['b', '另一段离线说明'], ['fifth', '另一段离线说明 B 排到了'],
    ]],
    '如果你的页面只显示前两条，',
    '用新版的人就看不到那段写着',
    '“打开正文需要联网”的说明了。',
    '所以搜到了相关内容，',
    '还要看它讲的是哪个版本。',
  ],
  '10': [
    '再来看刚才那两段报错说明。',
    'D 写的是：',
    '“同步错误四一零二表示连接超时，',
    '请稍后重试。”',
    'E 写的是：',
    '“同步错误四一二零表示登录失效，',
    '请重新登录。”',
    '假设屏幕上弹出的是四一二零，',
    '你把这串数字原样输进搜索框。',
    '两段开头都在说同步错误，',
    '数字也很像。',
    '你猜，两种搜索会先给你同一条吗？',
  ],
  '11': [
    ['关键词只找到 E。', [['keywordE', '关键词只找到']]],
    ['看编号，四一二零，', [['codeE', '看编号，']]],
    '一个数字都没差。',
    ['向量这次把 D 排在第一，', [['vectorD', '向量这次把']]],
    ['E 排在第二。', [['vectorE', '']]],
    '如果按第一条做，',
    '你会等一会儿再试。',
    '对着报错码找回 E，',
    '才会看到这一条写的是重新登录。',
  ],
};
const cueText = {
  '07': {},
  '08': {
    a: ['第一名是 A', 'A'],
    offlineSource: ['离线时可以查看', '离线'],
    c: ['标签的 C', 'C'],
    b: ['另一段离线说明 B', 'B'],
    fifth: ['排到了第五', '第五'],
    limit: ['只显示前两条', '只'],
    condition: ['打开正文需要联网', '打开'],
    version: ['哪个版本', '版本'],
  },
  '10': {
    d: ['D 写的是', 'D'],
    e: ['E 写的是', 'E'],
    query: ['屏幕上弹出的是四一二零', '四'],
    question: ['你猜', '你'],
  },
  '11': {
    keywordE: ['关键词只找到 E', 'E'],
    codeE: ['看编号，四一二零', '四'],
    vectorD: ['把 D 排在第一', 'D'],
    vectorE: ['E 排在第二', 'E'],
    retry: ['等一会儿再试', '等'],
    login: ['重新登录', '重'],
  },
};

const loadJson = path => JSON.parse(readFileSync(path, 'utf8'));
const calibrations = loadJson(join(episode, 'cue-calibration.json')).takes;
const spoken = text => text.normalize('NFKC').toLowerCase()
  .replace(/[0-9]/g, digit => '零一二三四五六七八九'[Number(digit)])
  .replace(/〇/g, '零').replace(/[^\p{L}\p{N}]/gu, '');
const plain = text => text.replace(/\s/g, '');
const noEarlierFrame = seconds => Math.max(0, Math.ceil(seconds * fps - 1e-7));
const roundSeconds = seconds => Math.round(seconds * 100000) / 100000;
const ffmpeg = (args, options = {}) => execFileSync('ffmpeg',
  ['-nostdin', '-hide_banner', '-loglevel', 'error', ...args], options);

function marksFor(path, script, id) {
  const data = loadJson(path);
  const subtitles = Array.isArray(data) ? data : data.subtitles;
  if (!Array.isArray(subtitles) || !subtitles.length) {
    throw new Error(`第 ${id} 镜缺少方舟字幕：${path}`);
  }
  if (spoken(subtitles.map(item => item.text).join('')) !== spoken(script)) {
    throw new Error(`第 ${id} 镜的方舟字幕和已审口播不一致：${path}`);
  }
  let transcript = '';
  const marks = [];
  for (const word of subtitles.flatMap(item => item.words ?? [])) {
    const text = spoken(word.word);
    const start = word.startTime;
    const end = word.endTime;
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end < start) {
      throw new Error(`第 ${id} 镜有无效词级时标：${word.word}`);
    }
    transcript += text;
    for (let i = 0; i < text.length; i++) {
      marks.push({start: start + (end - start) * i / text.length, end});
    }
  }
  if (transcript !== spoken(script)) {
    throw new Error(`第 ${id} 镜词级时标和已审口播不一致：${path}`);
  }
  return {transcript, marks};
}

function loadPcm(path) {
  return ffmpeg(['-i', path, '-map', '0:a:0', '-ac', '1', '-ar', String(rate),
    '-f', 's16le', 'pipe:1'], {maxBuffer: 32 * 1024 * 1024});
}

// Use short RMS windows on decoded audio so subtitle alignment alone cannot
// end a question before its last syllable finishes.
function measureSpeech(pcm) {
  const window = rate / 100;
  const threshold = (32768 * 10 ** (-50 / 20)) ** 2;
  const samples = pcm.length / bytesPerSample;
  let start;
  let end;
  for (let i = 0; i < samples; i += window) {
    const stop = Math.min(i + window, samples);
    let power = 0;
    for (let j = i; j < stop; j++) power += pcm.readInt16LE(j * bytesPerSample) ** 2;
    if (power / (stop - i) >= threshold) {
      start ??= i / rate;
      end = stop / rate;
    }
  }
  if (start === undefined) throw new Error('解码音轨中未检测到语音');
  return {start, end};
}

function readTake(manifestDir, entry, id, script, isQuestion) {
  if (!entry?.audio || !entry.subtitles) throw new Error(`第 ${id} 镜缺少音轨或方舟字幕路径`);
  const audioPath = resolve(manifestDir, entry.audio);
  const pcm = loadPcm(audioPath);
  const {transcript, marks} = marksFor(resolve(manifestDir, entry.subtitles), script, id);
  const audioHash = createHash('sha256').update(readFileSync(audioPath)).digest('hex');
  // A correction only belongs to the take on which the syllable was measured.
  const calibration = calibrations[id]?.sha256 === audioHash ? calibrations[id] : {};
  const cueOverrides = {...calibration.cueStarts, ...entry.cueStarts};
  const envelope = measureSpeech(pcm);
  const speechStart = entry.speechStart ?? calibration.speechStart ?? envelope.start;
  const speechEnd = entry.speechEnd ?? calibration.speechEnd ?? Math.max(envelope.end, marks.at(-1).end);
  if (!(speechStart >= 0 && speechEnd > speechStart && speechEnd <= pcm.length / bytesPerSample / rate + 0.02)) {
    throw new Error(`第 ${id} 镜的语音起止超出音轨范围`);
  }
  const trimSamples = isQuestion ? 0 : Math.floor(Math.max(0, speechStart - 0.01) * rate);
  const trimStart = trimSamples / rate;
  const cues = {};
  const cueSeconds = {};
  for (const [key, [phrase, token]] of Object.entries(cueText[id])) {
    const normalizedPhrase = spoken(phrase);
    const start = transcript.indexOf(normalizedPhrase);
    const offset = normalizedPhrase.indexOf(spoken(token));
    if (start < 0 || offset < 0 || transcript.indexOf(normalizedPhrase, start + 1) !== -1) {
      throw new Error(`第 ${id} 镜无法唯一定位 ${key}：${phrase}`);
    }
    const seconds = cueOverrides[key] ?? marks[start + offset].start;
    if (!(seconds >= trimStart && seconds <= speechEnd)) {
      throw new Error(`第 ${id} 镜的 ${key} 起音超出语音范围`);
    }
    cues[key] = noEarlierFrame(seconds - trimStart);
    cueSeconds[key] = roundSeconds(seconds);
  }
  return {pcm, marks, speechStart, speechEnd, trimStart, trimSamples, cues, cueSeconds, envelope, audioHash};
}

function makeCaptions(id, take, from, durationFrames, script) {
  const parts = sections[id].map(part => typeof part === 'string' ? [part, []] : part);
  if (plain(parts.map(([text]) => text).join('')) !== plain(script)) {
    throw new Error(`第 ${id} 镜字幕文本与已审口播不一致`);
  }
  let offset = 0;
  const starts = parts.map(([text, gates]) => {
    const firstGate = gates[0];
    const frame = firstGate?.[1] === '' ? take.cues[firstGate[0]]
      : noEarlierFrame(take.marks[offset].start - take.trimStart);
    offset += spoken(text).length;
    return frame;
  });
  const captions = [];
  for (const [index, [text, gates]] of parts.entries()) {
    const startFrame = starts[index];
    const endFrame = starts[index + 1] ?? durationFrames;
    let shownFrom = startFrame;
    for (const [cue, prefix] of gates) {
      const revealFrame = take.cues[cue];
      if (revealFrame < shownFrom || revealFrame >= endFrame || !text.startsWith(prefix)) {
        throw new Error(`第 ${id} 镜的揭晓字幕越界：${text} (${cue}, ${revealFrame}, ${shownFrom}–${endFrame})`);
      }
      if (prefix && revealFrame > shownFrom) {
        captions.push({startFrame: from + shownFrom, endFrame: from + revealFrame, text: prefix});
      }
      shownFrom = revealFrame;
    }
    if (shownFrom >= endFrame) throw new Error(`第 ${id} 镜的字幕无有效显示区间：${text}`);
    captions.push({startFrame: from + shownFrom, endFrame: from + endFrame, text});
  }
  return captions;
}

function padPcm(pcm, frames) {
  const buffer = Buffer.alloc(frames * samplesPerFrame * bytesPerSample);
  pcm.copy(buffer, 0, 0, Math.min(pcm.length, buffer.length));
  return buffer;
}

function timestamp(frame) {
  const ms = Math.round(frame * 1000 / fps);
  const pad = (number, length = 2) => String(number).padStart(length, '0');
  return `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor(ms / 60000) % 60)}:`
    + `${pad(Math.floor(ms / 1000) % 60)},${pad(ms % 1000, 3)}`;
}

function formatSrt(captions, durationFrames) {
  return captions.map(({startFrame, endFrame, text}, index) => {
    if (startFrame < (captions[index - 1]?.endFrame ?? 0) || endFrame <= startFrame || endFrame > durationFrames) {
      throw new Error(`样片字幕时间异常：${text}`);
    }
    return `${index + 1}\n${timestamp(startFrame)} --> ${timestamp(endFrame)}\n${text}\n`;
  }).join('\n');
}

function buildSample(ids, manifestPath, manifest, paragraphs, output) {
  const [questionId, revealId] = ids;
  const questionText = paragraphs[Number(questionId) - 1];
  const revealText = paragraphs[Number(revealId) - 1];
  const manifestDir = dirname(manifestPath);
  const question = readTake(manifestDir, manifest[questionId], questionId, questionText, true);
  const reveal = readTake(manifestDir, manifest[revealId], revealId, revealText, false);
  const pauseStart = noEarlierFrame(question.speechEnd);
  const revealStart = pauseStart + pauseFrames;
  const revealFrames = noEarlierFrame(reveal.speechEnd - reveal.trimStart) + Math.round(0.6 * fps);
  const durationFrames = revealStart + revealFrames;
  const captions = [
    ...makeCaptions(questionId, question, 0, revealStart, questionText),
    ...makeCaptions(revealId, reveal, revealStart, revealFrames, revealText),
  ];
  const base = join(output, ids.join('-'));
  const pcm = Buffer.concat([
    padPcm(question.pcm, pauseStart),
    Buffer.alloc(pauseFrames * samplesPerFrame * bytesPerSample),
    padPcm(reveal.pcm.subarray(reveal.trimSamples * bytesPerSample), revealFrames),
  ]);
  ffmpeg(['-y', '-f', 's16le', '-ar', String(rate), '-ac', '1', '-i', 'pipe:0',
    '-c:a', 'aac', '-b:a', '144k', `${base}.m4a`], {input: pcm});
  const srt = formatSrt(captions, durationFrames);
  const timing = {
    fps, durationFrames, pauseStart, revealStart,
    shots: [
      {shot: Number(questionId), from: 0, durationFrames: revealStart, cues: question.cues},
      {shot: Number(revealId), from: revealStart, durationFrames: revealFrames, cues: reveal.cues},
    ],
    captions,
    audio: Object.fromEntries(ids.map((id, i) => {
      const take = i ? reveal : question;
      return [id, {
        sourceSha256: take.audioHash,
        speechStart: roundSeconds(take.speechStart), speechEnd: roundSeconds(take.speechEnd),
        measuredStart: take.envelope.start, measuredEnd: take.envelope.end,
        lastWordEnd: roundSeconds(take.marks.at(-1).end), trimStart: roundSeconds(take.trimStart),
        cueSeconds: take.cueSeconds,
      }];
    })),
  };
  writeFileSync(`${base}.json`, JSON.stringify(timing, null, 2) + '\n');
  writeFileSync(`${base}.srt`, srt);
  console.log(`${ids.join('–')}：${durationFrames} 帧，倒计时 ${pauseStart}–${revealStart - 1}，${captions.length} 条字幕`);
}

const [input, destination] = process.argv.slice(2);
if (!input) throw new Error('用法：node prepare-samples.mjs <方舟逐镜素材清单.json> [输出目录]');
const manifestPath = resolve(input);
const manifest = loadJson(manifestPath);
const output = destination ? resolve(destination) : join(episode, 'assets');
const paragraphs = readFileSync(scriptPath, 'utf8').trim().split(/\n\s*\n/u);
mkdirSync(output, {recursive: true});
for (const ids of shotPairs) buildSample(ids, manifestPath, manifest, paragraphs, output);
