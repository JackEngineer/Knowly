import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const fps = 24;
const rate = 48000;
const samplesPerFrame = rate / fps;
const bytesPerSample = 2;
const episode = dirname(fileURLToPath(import.meta.url));
const course = resolve(episode, '../../../lessons/05-semantic-vs-keyword-search');
const sampleIds = new Map([['07', '07-08'], ['10', '10-11']]);
const titles = [
  '片名', '没网，还是离线？', '同一批资料', '按分出来的词匹配',
  '同一个字，分成了不同的词', '用一套向量比方向', '第一次猜题', '第一名和第五名',
  '改搜原词「离线」', '第二次猜题', '编号要对得上', '用自己的问题自测', '课后题', '下一课',
];

const sections = {
  '01': [
    '大家好，我是吗喽小李。',
    '今天是《知识库实战学习》第五课',
    '《语义检索与关键词检索》。',
  ],
  '02': [
    '假如你把一个笔记应用的帮助文档',
    '放进了知识库。',
    '有人出门没信号，打开搜索框，',
    '打了一句：“没网怎么办？”',
    '你记得帮助文档里写过：',
    '“离线时可以查看已下载的笔记。”',
    '一个说“没网”，一个说“离线”。',
    '这个人能搜到那段说明吗？',
  ],
  '03': [
    '我们把同一句话交给两种搜索试试。',
    '库里有五段资料。',
    '先看跟笔记有关的三段。',
    'A 是旧版说明：',
    '“离线时可以查看已下载的笔记。”',
    'B 是新版说明：',
    '“离线时只能看到笔记标题，',
    '打开正文需要联网。”',
    'C 讲的是标签：',
    '“给笔记添加标签，可以按主题整理。”',
    '剩下两段是同步报错说明，',
    '待会儿会用到。',
  ],
  '04': [
    '先用关键词检索。',
    '这次的规则很简单。',
    '它把问句和原文都拆成词，',
    '再拿拆出来的原词去匹配。',
    '两边每对上一个词，',
    '这段原文就得一分。',
    '一个词都没对上，',
    '这段就不会出现在结果里。',
  ],
  '05': [
    '“没网怎么办？”拆出来是',
    '“没”、“网”和“怎么办”。',
    '你可能在 B 的末尾看到了一个“网”字。',
    '仔细看，分词时，',
    '“联网”是一个词，',
    '和单独的“网”对不上。',
    '这三个查询词在五段资料里都没匹配上。',
    '关键词这边，结果是空的。',
  ],
  '06': [
    '接着用语义检索。',
    '这次我们用的是前几课的向量找法。',
    '把完整的问句和每段原文',
    '交给同一个模型，各算出一支箭头。',
    '再用第三课的余弦相似度比较方向。',
    '方向越接近，',
    '这段原文就排得越靠前。',
    '模型在训练时学到了一些',
    '不同说法之间的联系，',
    '所以两句话用词不一样，',
    '算出来的箭头也可能指向相近的方向。',
  ],
  '09': [
    '我们再试一个小改动。',
    '直接输入文档里的词，“离线”。',
    '关键词这次找到了 A 和 B，',
    '两段都有这个词。',
    '向量检索的首位还是 A，',
    'B 仍排第五。',
    '如果用户常说“没网”，文档常写“离线”，',
    '关键词搜索也可以加一条同义词规则。',
    '下次搜“没网”，',
    '就同时拿“离线”去找。',
  ],
  '12': [
    '回到你自己的知识库，可以准备两种题。',
    '第一种，拿平时说的话',
    '去找文档里的正式说法。',
    '第二种，拿容易混的型号或编号',
    '去找对应说明。',
    '先标好每道题应该找到哪段原文，',
    '再看看页面前几条里能不能找到它。',
    '刚才的两道题，',
    '一个考的是换了说法还能不能找回来，',
    '一个考的是只差几个数字能不能分清。',
  ],
  '13': [
    '最后留一道题。',
    '把第一问改成“没网还能看笔记吗？”',
    '这次问句里多了“笔记”。',
    '你猜，关键词会不会把只讲标签的',
    '那一段也找出来？',
    '如果找到了，是哪个词让它进了结果？',
  ],
  '14': [
    '下一课，假如知识库找回了几十段原文，',
    '能一口气全发给大模型吗？',
    '我们来讲 Token 和上下文窗口。',
  ],
};

const cueText = {
  '01': {title: '语义检索与关键词检索'},
  '02': {
    query: '没网怎么办', queryTerm: ['一个说没网', '没'], source: '离线时可以查看',
    sourceTerm: ['一个说离线', '离'], question: '这个人能搜到',
  },
  '03': {
    a: ['A 是旧版', 'A'], download: '已下载', b: ['B 是新版', 'B'], network: '打开正文',
    c: ['C 讲的是标签', 'C'], tag: '添加标签', errors: '同步报错说明',
  },
  '04': {terms: '都拆成词', matchOne: '每对上一个词', matchTwo: '就得一分', zero: '一个词都没对上'},
  '05': {
    no: ['拆出来是没网和怎么办', '没'], net: ['拆出来是没网和怎么办', '网'],
    how: ['拆出来是没网和怎么办', '怎么办'], source: 'B 的末尾', joined: '联网是一个词',
    compare: '和单独的网对不上', noMatch: '结果是空的',
  },
  '06': {
    input: '把完整的问句', model: '同一个模型', vectors: '各算出一支箭头', cosine: '余弦相似度',
    closer: '方向越接近', semantic: '用词不一样',
  },
  '09': {
    exactQuery: ['直接输入文档里的词，“离线”', '离线'],
    keywordMatches: ['关键词这次找到了 A 和 B', 'A'],
    vectorFirst: ['向量检索的首位还是 A', 'A'], vectorFifth: ['B 仍排第五', '第五'],
    synonym: ['加一条同义词规则', '同义词规则'], synonymSource: ['下次搜“没网”', '没网'],
    synonymLookup: ['就同时拿“离线”去找', '离线'],
  },
  '12': {oral: '第一种', exact: '第二种', target: '先标好', limit: '前几条', check: '能不能找到它'},
  '13': {
    query: ['把第一问改成“没网还能看笔记吗？”', '没网'],
    notebook: ['这次问句里多了“笔记”', '笔记'], exercise: '你猜',
  },
  '14': {stack: '几十段原文', model: ['全发给大模型', '大模型'], next: 'Token'},
};

const loadJson = path => JSON.parse(readFileSync(path, 'utf8'));
const plain = text => text.replace(/\s/g, '');
const spoken = text => text.normalize('NFKC').toLowerCase()
  .replace(/[0-9]/g, digit => '零一二三四五六七八九'[Number(digit)])
  .replace(/〇/g, '零').replace(/[^\p{L}\p{N}]/gu, '');
const toFrame = seconds => Math.max(0, Math.ceil(seconds * fps - 1e-7));
const seconds = value => Math.round(value * 100000) / 100000;
const shotId = number => String(number).padStart(2, '0');
const ffmpeg = (args, options = {}) => execFileSync('ffmpeg',
  ['-nostdin', '-hide_banner', '-loglevel', 'error', ...args], options);

function marksFor(path, script, id) {
  const data = loadJson(path);
  const subtitles = Array.isArray(data) ? data : data.subtitles;
  if (!Array.isArray(subtitles) || !subtitles.length) throw new Error(`第 ${id} 镜缺少方舟字标：${path}`);
  const transcript = spoken(script);
  if (spoken(subtitles.map(block => block.text).join('')) !== transcript) {
    throw new Error(`第 ${id} 镜方舟字幕文本与审定口播不一致：${path}`);
  }
  let markedText = '';
  const marks = [];
  for (const {word, startTime, endTime} of subtitles.flatMap(block => block.words ?? [])) {
    const text = spoken(word);
    if (!Number.isFinite(startTime) || !Number.isFinite(endTime) || startTime < 0 || endTime < startTime) {
      throw new Error(`第 ${id} 镜存在无效字标：${word}`);
    }
    markedText += text;
    for (let i = 0; i < text.length; i++) {
      marks.push({start: startTime + (endTime - startTime) * i / text.length, end: endTime});
    }
  }
  if (markedText !== transcript) throw new Error(`第 ${id} 镜字标与审定口播不一致：${path}`);
  return {marks, transcript};
}

function readCues(id, transcript, marks, entry, trimStart, durationInFrames) {
  const cues = {};
  const cueSeconds = {};
  for (const [key, anchor] of Object.entries(cueText[id])) {
    const [phrase, token] = typeof anchor === 'string' ? [anchor, anchor] : anchor;
    const normalized = spoken(phrase);
    const match = transcript.indexOf(normalized);
    const offset = normalized.indexOf(spoken(token));
    if (match < 0 || offset < 0 || transcript.indexOf(normalized, match + 1) !== -1) {
      throw new Error(`第 ${id} 镜无法唯一定位 ${key}：${phrase}`);
    }
    const time = entry.cueStarts?.[key] ?? marks[match + offset].start;
    if (!Number.isFinite(time) || time < trimStart || toFrame(time - trimStart) >= durationInFrames) {
      throw new Error(`第 ${id} 镜 ${key} 起音超出范围：${time}`);
    }
    cues[key] = toFrame(time - trimStart);
    cueSeconds[key] = seconds(time);
  }
  return {cues, cueSeconds};
}

function makeCaptions(id, script, marks, trimStart, from, durationInFrames) {
  const parts = sections[id];
  if (plain(parts.join('')) !== plain(script)) throw new Error(`第 ${id} 镜字幕与审定口播不一致`);
  let offset = 0;
  const starts = parts.map(text => {
    const start = toFrame(marks[offset].start - trimStart);
    offset += spoken(text).length;
    return start;
  });
  return parts.map((text, index) => ({
    startFrame: from + starts[index],
    endFrame: from + (starts[index + 1] ?? durationInFrames),
    text,
  }));
}

// Preserve the entire take by default. An edit can trim deliberate leading space,
// but no take loses speech at its end, even when the last provider mark is early.
function prepareTake({id, entry, manifestDir, script, from, voiceDir}) {
  if (!entry?.audio || !entry.subtitles) throw new Error(`第 ${id} 镜缺少音频或对应字标`);
  const source = resolve(manifestDir, entry.audio);
  const {transcript, marks} = marksFor(resolve(manifestDir, entry.subtitles), script, id);
  const pcm = ffmpeg(['-i', source, '-map', '0:a:0', '-ac', '1', '-ar', String(rate), '-f', 's16le', 'pipe:1'],
    {maxBuffer: 32 * 1024 * 1024});
  const trimSamples = Math.floor((entry.trimStart ?? 0) * rate);
  const trimStart = trimSamples / rate;
  const trimmed = pcm.subarray(trimSamples * bytesPerSample);
  const voiceEndFrame = Math.ceil(trimmed.length / bytesPerSample / samplesPerFrame);
  if (trimStart < 0 || trimStart > marks[0].start || voiceEndFrame <= 0
    || marks.at(-1).end > pcm.length / bytesPerSample / rate + 1 / fps) {
    throw new Error(`第 ${id} 镜音频与语音起止不吻合`);
  }
  const readingFrames = id === '13' ? 3 * fps : id === '14' ? fps : 5;
  const durationInFrames = voiceEndFrame + readingFrames;
  const {cues, cueSeconds} = readCues(id, transcript, marks, entry, trimStart, durationInFrames);
  const captions = makeCaptions(id, script, marks, trimStart, from, durationInFrames);
  const output = Buffer.alloc(durationInFrames * samplesPerFrame * bytesPerSample);
  trimmed.copy(output);
  ffmpeg(['-y', '-f', 's16le', '-ar', String(rate), '-ac', '1', '-i', 'pipe:0',
    '-c:a', 'aac', '-b:a', '144k', '-movie_timescale', String(rate), join(voiceDir, `${id}.m4a`)], {input: output});
  return {durationInFrames, captions, cues, audio: {
    sourceSha256: createHash('sha256').update(readFileSync(source)).digest('hex'),
    firstWord: seconds(marks[0].start), lastWordEnd: seconds(marks.at(-1).end),
    trimStart: seconds(trimStart), voiceEndFrame, readingFrames, cueSeconds,
  }};
}

function reuseSample(id, from, paragraphs) {
  const sample = loadJson(join(episode, 'assets', `${id}.json`));
  const numbers = id.split('-').map(Number);
  const [first, second] = sample.shots;
  if (sample.fps !== fps || first.shot !== numbers[0] || second.shot !== numbers[1]
    || first.from !== 0 || first.durationFrames !== second.from || second.from !== sample.revealStart
    || second.from + second.durationFrames !== sample.durationFrames || sample.revealStart - sample.pauseStart !== 4 * fps) {
    throw new Error(`已确认样片 ${id} 的规格或连续切点异常`);
  }

  const shots = sample.shots.map(({shot, from: localStart, durationFrames, cues}) => {
    const end = localStart + durationFrames;
    const local = sample.captions.filter(cue => cue.startFrame >= localStart && cue.startFrame < end);
    // Progressive disclosures share one sentence. Check the last state of each
    // sentence against the script while preserving every original caption cue.
    const complete = local.filter(({text, endFrame}, index) => {
      const next = local[index + 1];
      return !(next?.startFrame === endFrame && next.text.length > text.length && next.text.startsWith(text));
    });
    if (local.some(cue => cue.endFrame > end) || plain(complete.map(cue => cue.text).join('')) !== plain(paragraphs[shot - 1])) {
      throw new Error(`已确认样片第 ${shotId(shot)} 镜字幕与口播不一致：${id}`);
    }
    return {shot, from: from + localStart, durationInFrames: durationFrames, cues, title: titles[shot - 1]};
  });
  const captions = sample.captions.map(({startFrame, endFrame, text}) => ({
    startFrame: from + startFrame, endFrame: from + endFrame, text,
  }));
  return {shots, captions, segment: {id, kind: 'sample', from, durationInFrames: sample.durationFrames,
    pauseStart: from + sample.pauseStart, revealStart: from + sample.revealStart}};
}

function timestamp(frame) {
  const ms = Math.round(frame * 1000 / fps);
  const pad = (value, digits = 2) => String(value).padStart(digits, '0');
  return `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor(ms / 60000) % 60)}:`
    + `${pad(Math.floor(ms / 1000) % 60)},${pad(ms % 1000, 3)}`;
}

function srtFor(captions, durationInFrames) {
  return captions.map(({startFrame, endFrame, text}, index) => {
    if (!Number.isInteger(startFrame) || !Number.isInteger(endFrame)
      || startFrame < (captions[index - 1]?.endFrame ?? 0) || endFrame <= startFrame || endFrame > durationInFrames) {
      throw new Error(`字幕帧区间无效：${startFrame}–${endFrame} ${text}`);
    }
    return `${index + 1}\n${timestamp(startFrame)} --> ${timestamp(endFrame)}\n${text}\n`;
  }).join('\n');
}

function prepareFull(input, destination, srtPath) {
  const manifestDir = dirname(input);
  const manifest = loadJson(input);
  const paragraphs = readFileSync(join(course, '口播稿.txt'), 'utf8').trim().split(/\n\s*\n/u);
  if (paragraphs.length !== titles.length) throw new Error('整课口播必须按镜头分成十四段');
  const voiceDir = join(destination, 'full-voice');
  mkdirSync(voiceDir, {recursive: true});
  mkdirSync(dirname(srtPath), {recursive: true});

  const shots = [];
  const captions = [];
  const segments = [];
  const audio = {};
  let from = 0;
  for (let shot = 1; shot <= titles.length; shot++) {
    const id = shotId(shot);
    const sampleId = sampleIds.get(id);
    if (sampleId) {
      const reused = reuseSample(sampleId, from, paragraphs);
      segments.push(reused.segment);
      shots.push(...reused.shots);
      captions.push(...reused.captions);
      from += reused.segment.durationInFrames;
      shot++;
    } else {
      const take = prepareTake({id, entry: manifest[id], manifestDir, script: paragraphs[shot - 1], from, voiceDir});
      const {durationInFrames, cues} = take;
      shots.push({shot, from, durationInFrames, cues, title: titles[shot - 1]});
      segments.push({id, kind: 'shot', from, durationInFrames});
      captions.push(...take.captions);
      audio[id] = take.audio;
      from += durationInFrames;
    }
  }
  const durationInFrames = from;
  const srt = srtFor(captions, durationInFrames);
  const data = {fps, durationInFrames, shots, segments, captions, audio};
  writeFileSync(join(destination, 'full-timing.json'), JSON.stringify(data, null, 2) + '\n');
  writeFileSync(srtPath, srt);
  console.log(`整课时间线：${durationInFrames} 帧，${shots.length} 镜，${captions.length} 条字幕`);
}

const [input, destination, srtPath] = process.argv.slice(2);
if (!input) throw new Error('用法：node prepare-full.mjs <逐镜音轨清单.json> [输出 assets 目录] [输出 SRT 路径]');
const output = destination ? resolve(destination) : join(episode, 'assets');
const subtitles = srtPath ? resolve(srtPath) : join(destination ? output : course, '中文字幕.srt');
prepareFull(resolve(input), output, subtitles);
