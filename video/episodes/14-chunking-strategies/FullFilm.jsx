import React from 'react';
import {AbsoluteFill, Img, Sequence, interpolate, useCurrentFrame} from 'remotion';
import LessonPaper from '../06-tokens-and-context-window/scenes/LessonPaper';
import readback from '../../../lessons/14-chunking-strategies/实验/知笺平台回读.json';

const colors = {
  ink: '#203c34', teal: '#17685c', rust: '#a54024', muted: '#52695f',
  rule: '#c9d3c4', card: '#fffaf0', green: '#e3eee1', gold: '#f6e6c8',
};
const at = (left, top, width, height) => ({position: 'absolute', left, top, width, height});
const eventAt = (shot, key) => shot.events?.[key] ?? Infinity;
const heard = (shot, frame, key) => frame >= eventAt(shot, key);

const baseline = readback.variants.find(({config}) => config.chunk_size === 100 && config.chunk_overlap === 0);
const mainSearch = baseline.direct_searches[0];
const recovery = '打开回收站，选中误删的笔记，\n再点「恢复」。';
const retention = '回收站只保留删除未满 30 天的笔记。';
const comparison = readback.variants.filter(({config}) => config.chunk_overlap === 0);
const containsEvidence = (chunk) => chunk.text.includes('再点「恢复」') || chunk.text.includes('未满 30 天');

function Copy({top, children, size = 48, color = colors.ink, weight = 650, left = 104, width = 872}) {
  return <div style={{...at(left, top, width), color, fontSize: size, fontWeight: weight,
    lineHeight: 1.44, whiteSpace: 'pre-line'}}>{children}</div>;
}

function Card({top, heading, children, active, height = 220, width = 872, left = 104, size = 43}) {
  return <div style={{...at(left, top, width, height), boxSizing: 'border-box', borderRadius: 8,
    border: '2px solid ' + (active ? colors.teal : colors.rule), background: active ? colors.green : colors.card,
    padding: '24px 30px'}}>
    <div style={{color: active ? colors.teal : colors.muted, fontSize: 30, fontWeight: 700}}>{heading}</div>
    <div style={{marginTop: 13, color: colors.ink, fontSize: size, lineHeight: 1.38,
      fontWeight: 650, whiteSpace: 'pre-line'}}>{children}</div>
  </div>;
}

function Evidence({image, width, height, frame, views, top = 414, displayHeight = 696}) {
  let index = 0;
  for (let i = 1; i < views.length; i++) if (frame >= views[i].at) index = i;
  const view = views[index];
  const prior = views[Math.max(0, index - 1)];
  const duration = Math.max(1, Math.min(18, (views[index + 1]?.at ?? Infinity) - view.at));
  const t = index === 0 || view.instant ? 1 : interpolate(frame, [view.at, view.at + duration], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });
  const progress = t * t * (3 - 2 * t);
  const [x, y, w, h] = view.crop.map((n, i) => prior.crop[i] + (n - prior.crop[i]) * progress);
  const scale = Math.min(888 / w, displayHeight / h);
  const [clipX, clipY, clipW, clipH] = view.clip ?? [0, 0, width, height];
  return <div style={{...at(96, top, 888, displayHeight), overflow: 'hidden', background: '#fff',
    border: '2px solid ' + colors.rule, borderRadius: 8}}>
    <div style={{...at(444 - (x + w / 2) * scale, displayHeight / 2 - (y + h / 2) * scale, width, height),
      transform: `scale(${scale})`, transformOrigin: '0 0',
      clipPath: `inset(${clipY}px ${width - clipX - clipW}px ${height - clipY - clipH}px ${clipX}px)`}}>
      <Img src={image} style={{display: 'block', width, height}}/>
      {(view.marks ?? []).map(([mx, my, mw, mh, color = colors.rust]) =>
        <div key={`${mx}-${my}`} style={{...at(mx, my, mw, mh), boxSizing: 'border-box', borderRadius: 2,
          background: color === colors.teal ? '#80b29c1f' : '#ffc7681c', border: '2px solid ' + color}}/>)}
    </div>
  </div>;
}

function Opening({shot, frame}) {
  const evidence = heard(shot, frame, 'evidence');
  const split = heard(shot, frame, 'split');
  return <>
    <Copy top={449} size={53} color={colors.teal}>删了 25 天的笔记</Copy>
    <Copy top={558} size={74}>还能找回来吗？</Copy>
    {evidence && <>
      <Card top={802} height={184} width={419} heading="恢复步骤">怎么恢复？</Card>
      <Card top={802} height={184} width={419} left={557} heading="保留期限">能保留多久？</Card>
      <Copy top={1054} size={43}>两句合计不到 100 字符</Copy>
    </>}
    {split && <Copy top={1191} size={56} color={colors.rust}>{'按 100 字符切，\n怎么就分开了？'}</Copy>}
  </>;
}

function Topics({shot, frame}) {
  const topics = [
    ['size', '分块大小', '一块多长？'],
    ['cut', '切分位置', '优先在哪儿断开？'],
    ['overlap', '分块重叠', '相邻两块要不要重复一点？'],
  ];
  const current = topics.findLast(([key]) => heard(shot, frame, key))?.[0];
  return <>
    <Copy top={432} size={46}>用同一份《知笺使用说明》试切</Copy>
    {topics.map(([key, label, question], i) =>
      <Card key={key} top={562 + i * 257} height={216} heading={label} active={current === key}>{question}</Card>)}
  </>;
}

function SourceAnswer({shot, frame}) {
  const showRestore = heard(shot, frame, 'restore');
  const showLimit = heard(shot, frame, 'limit');
  const showAnswer = heard(shot, frame, 'answer');
  return <>
    <Copy top={429} size={38} color={colors.muted}>《知笺使用说明》 · 第四章 找回误删的笔记</Copy>
    {(shot.showSourceOnEntry || showRestore) && <Card top={546} height={230} heading="恢复步骤"
      active={showRestore && !showLimit}>{recovery}</Card>}
    {(shot.showSourceOnEntry || showLimit) && <Card top={808} height={171} heading="保留期限" size={38}
      active={showLimit && !showAnswer}>{retention}</Card>}
    {showAnswer && <Card top={1069} height={275} heading="按原文回答 · 删了 25 天" active>
      {'未满 30 天，还能找回。\n打开回收站 → 选中笔记 → 恢复'}
    </Card>}
  </>;
}

function CutComparison({active}) {
  return <div style={{...at(104, 1118, 872)}}>
    <div style={{color: colors.teal, fontSize: 33, fontWeight: 750}}>恢复步骤与保留期限落在哪一块？</div>
    <div style={{display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 18, marginTop: 22}}>
      {comparison.map(({config, chunks}) => {
        const found = chunks.filter(containsEvidence).map(({number}) => number);
        return <div key={config.chunk_size} style={{padding: '18px 13px 20px', borderRadius: 8,
          border: '2px solid ' + colors.rule, background: colors.card}}>
          <div style={{fontSize: 28, fontWeight: 750, whiteSpace: 'nowrap'}}>{config.chunk_size} 字符 · {chunks.length} 块</div>
          <div style={{display: 'flex', gap: 3, height: 21, margin: '18px 0'}}>
            {chunks.map(chunk => <div key={chunk.number} style={{flex: chunk.end - chunk.start, minWidth: 0,
              background: active && containsEvidence(chunk) ? colors.teal : colors.rule, borderRadius: 2}}/>)}
          </div>
          <div style={{fontSize: 30, fontWeight: 680, color: active ? colors.teal : colors.ink}}>第 {found.join('、')} 块</div>
        </div>;
      })}
    </div>
    <div style={{marginTop: 18, color: colors.muted, fontSize: 29, fontWeight: 650}}>同一份说明书 · 重叠 0</div>
  </div>;
}

function LongBlock({shot, frame, images}) {
  const useful = heard(shot, frame, 'useful');
  return <>
    <Evidence image={images.entire512} width={630} height={596} frame={frame} displayHeight={680} views={[
      {at: 0, crop: [0, 0, 630, 596]},
      {at: eventAt(shot, 'long'), crop: [0, 0, 630, 596],
        marks: [[16, 61, 158, 29, colors.teal], [16, 211, 158, 29, colors.teal], [16, 345, 158, 29, colors.teal]]},
      {at: eventAt(shot, 'useful'), crop: [0, 0, 630, 596],
        marks: [[17, 512, 301, 30], [17, 551, 400, 30]]},
    ]}/>
    <CutComparison active={useful}/>
  </>;
}

function OverlapIdea({shot, frame}) {
  const size = heard(shot, frame, 'size');
  const overlap = heard(shot, frame, 'overlap');
  const segment = (left, top, width, repeat = false) => ({...at(left, top, width, 178), display: 'grid',
    placeItems: 'center', textAlign: 'center', whiteSpace: 'pre-line', fontSize: repeat ? 39 : 36,
    fontWeight: 690, lineHeight: 1.5, border: `2px solid ${repeat ? colors.rust : colors.teal}`,
    boxSizing: 'border-box', borderRadius: 6, background: repeat ? colors.gold : colors.green});
  return <>
    <Copy top={432} color={size ? colors.teal : colors.muted} size={50}>分块大小仍是 100 字符</Copy>
    <Copy top={451} left={808} width={168} size={30} color={colors.muted}>简化示意</Copy>
    <Copy top={614} size={34} color={colors.muted}>上一块</Copy>
    <div style={segment(104, 678, 316)}>{'打开回收站\n选中误删的笔记'}</div>
    <div style={segment(420, 678, 251, overlap)}>再点「恢复」</div>
    <Copy top={951} size={34} color={colors.muted} left={691} width={285}>下一块</Copy>
    {overlap && <>
      <div style={{...at(420, 856, 251, 157), boxSizing: 'border-box',
        borderLeft: '2px dashed ' + colors.rust, borderRight: '2px dashed ' + colors.rust}}/>
      <Copy top={905} left={467} width={185} size={31} color={colors.rust}>同一段文字</Copy>
      <div style={segment(420, 1013, 251, true)}>再点「恢复」</div>
    </>}
    <div style={segment(671, 1013, 305)}>{'保留期限\n删除未满 30 天'}</div>
    <Copy top={1290} size={47}>{overlap ? '重叠后，上一块的末尾也在下一块开头' : '恢复步骤和保留期限分在两块'}</Copy>
  </>;
}

function SetOverlap({shot, frame}) {
  const change = heard(shot, frame, 'change');
  const upload = heard(shot, frame, 'upload');
  return <>
    <Card top={432} width={410} height={224} heading="分块大小" size={62}>100 字符</Card>
    <Card top={432} left={540} width={436} height={224} heading="重叠设置" size={50} active={change}>
      {change ? '0 → 40 字符' : '0 字符'}
    </Card>
    <Copy top={736} size={38} color={colors.muted}>沿用按长度切分和同一个向量模型</Copy>
    {upload && <Card top={939} height={187} heading="再次导入相同原文" active>《知笺使用说明》</Card>}
  </>;
}

const overlapMarks = [
  [5, 214, 518, 11],
  [16, 134, 306, 70, colors.teal],
  [16, 280, 306, 70, colors.teal],
];

function OverlapEvidence({shot, frame, images}) {
  const repeat = heard(shot, frame, 'repeated');
  const step = heard(shot, frame, 'restore');
  const limit = heard(shot, frame, 'limit');
  return <>
    <Evidence image={images.overlap100} width={630} height={404} frame={frame} displayHeight={745} views={[
      {at: 0, crop: [0, 0, 630, 404]},
      {at: eventAt(shot, 'repeated'), crop: [0, 0, 630, 404], marks: overlapMarks},
      {at: eventAt(shot, 'restore'), crop: [0, 128, 535, 276], clip: [0, 128, 535, 276], instant: true, marks: overlapMarks},
      {at: eventAt(shot, 'limit'), crop: [0, 128, 535, 276], clip: [0, 128, 535, 276], instant: true,
        marks: [[16, 280, 306, 70, colors.teal], [16, 352, 404, 33]]},
    ]}/>
    {repeat && <Copy top={1190} size={31} color={colors.teal}>重叠设为 40 字符 · 这两块实际重复 36 字符</Copy>}
    <Copy top={1250} size={45}>{limit ?
      '第 6 块接着读\n回收站只保留删除未满 30 天的笔记。' :
      step ? '第 5、6 块都有回收站标题和恢复步骤' :
      '对照第 5 块末尾和第 6 块开头'}</Copy>
  </>;
}

function BlockCount({shot, frame}) {
  const six = heard(shot, frame, 'six');
  const repeated = heard(shot, frame, 'repeated');
  return <>
    <Card top={446} width={410} height={208} heading="重叠 0 字符" size={62}>5 块</Card>
    {six && <Card top={446} left={540} width={436} height={208} heading="重叠 40 字符" size={62} active>6 块</Card>}
    <div style={{...at(104, 805, 872), display: 'flex', gap: 11}}>
      {Array.from({length: six ? 6 : 5}, (_, index) => <div key={index}
        style={{height: 86, flex: 1, border: '2px solid ' + colors.teal, borderRadius: 6,
          background: repeated && index >= 4 ? colors.gold : colors.green}}/>)}
    </div>
    {repeated && <Copy top={1039} size={52}>{'同一份说明书，\n有些原文保存了两次'}</Copy>}
  </>;
}

function ExerciseQuestion({shot}) {
  if (shot.reading) return <>
    <Copy top={439} size={51}>我只记得<span style={{color: colors.teal}}>一句正文</span>，<br/>
      想在<span style={{color: colors.rust}}>某个文件夹</span>里搜，怎么办？</Copy>
    <Card top={704} height={648} heading="《知笺使用说明》 · 第三章 搜索笔记" size={41}>{shot.reading}</Card>
  </>;
  return <Copy top={540} size={66}>
    我只记得<span style={{color: colors.teal}}>一句正文</span>，<br/>
    想在<span style={{color: colors.rust}}>某个文件夹</span>里搜，<br/>
    怎么办？
  </Copy>;
}

const firstMark = [16, 36, 326, 29, colors.teal];
const boundaryMark = [5, 101, 618, 11];
const secondMark = [16, 169, 497, 31];

function ExerciseCut({shot, frame, images}) {
  const first = heard(shot, frame, 'first');
  const second = heard(shot, frame, 'second');
  return <>
    <Evidence image={images.boundary300} width={630} height={328} frame={frame} displayHeight={659} views={[
      {at: 0, crop: [0, 0, 630, 103], clip: [0, 0, 630, 103]},
      {at: eventAt(shot, 'first'), crop: [0, 6, 617, 94], clip: [0, 0, 630, 103], marks: [firstMark]},
      {at: eventAt(shot, 'second'), crop: [2, 16, 624, 192], clip: [0, 0, 630, 205],
        marks: [firstMark, boundaryMark, secondMark]},
    ]}/>
    {first && <>
      <Copy top={1105} size={30} color={colors.teal}>第 1 块末尾</Copy>
      <Copy top={1150} size={43}>输入记得的标题或正文里的词。</Copy>
    </>}
    {second && <>
      <Copy top={1270} size={30} color={colors.rust}>第 2 块开头</Copy>
      <Copy top={1315} size={40}>{'可以先进入文件夹，再点搜索。\n此时只查当前文件夹里的笔记。'}</Copy>
    </>}
  </>;
}

function ChangedQuestion({shot, frame}) {
  const changed = heard(shot, frame, 'changed');
  return <>
    <Card top={441} height={299} heading="找回误删的笔记" active={!changed}>
      {'第 2 块\n恢复步骤 ＋ 保留期限'}
    </Card>
    {changed && <Card top={815} height={330} heading="在指定文件夹搜索" active>
      {'第 1 块 · 搜标题或正文\n第 2 块 · 先进入文件夹'}
    </Card>}
  </>;
}

function ChooseStrategy({shot, frame}) {
  const steps = [
    ['evidence', '圈出问题需要的依据', '找回笔记 · 恢复步骤 ＋ 保留期限\n限定文件夹 · 搜索方式 ＋ 搜索范围'],
    ['rule', '找适合的断点', '主题结束 → 段落 → 句子\n条件紧挨断点，再试重叠'],
    ['verify', '每次只改一项', '用原来的问题重查\n看该一起出现的依据有没有一起回来'],
  ];
  const current = steps.findLast(([key]) => heard(shot, frame, key))?.[0];
  return steps.map(([key, label, copy], i) =>
    <Card key={key} top={431 + i * 308} height={262} heading={label} active={current === key} size={41}>{copy}</Card>);
}

function SearchOrder({shot, frame}) {
  const ranks = [
    ['first', mainSearch.result_chunks[0], recovery],
    ['second', mainSearch.result_chunks[1], retention],
  ];
  return <>
    <Copy top={425} size={39} color={colors.muted}>WeKnora 检索结果 · 100 字符 · 重叠 0</Copy>
    <Copy top={536} size={49}>{mainSearch.question}</Copy>
    {ranks.map(([event, blockNumber, quote], index) => heard(shot, frame, event) &&
      <Card key={event} top={776 + index * 239} height={216} size={39} active
        heading={`搜索第 ${index + 1} 条 → 文档第 ${blockNumber} 块`}>{quote}</Card>)}
  </>;
}

function CheckEvidence({shot, frame, images}) {
  const verify = heard(shot, frame, 'verify');
  return <>
    <Evidence image={images.boundary100} width={630} height={294} frame={frame} displayHeight={642} views={[
      {at: 0, crop: [0, 0, 630, 294]},
      {at: eventAt(shot, 'returned'), crop: [0, 0, 528, 294],
        marks: [[16, 132, 310, 32, colors.teal], [16, 244, 415, 30, colors.teal]]},
      {at: eventAt(shot, 'verify'), crop: [0, 0, 528, 294],
        marks: [[4, 177, 520, 11], [16, 132, 310, 32, colors.teal], [16, 244, 415, 30, colors.teal]]},
    ]}/>
    <Copy top={1135} size={43}>{verify ? '先看依据在哪一块，\n再看检索给了哪几块。' :
      '这次实际找回\n第 4 块 · 恢复步骤　　第 5 块 · 保留期限'}</Copy>
  </>;
}

function NextLesson({shot, frame}) {
  const vector = heard(shot, frame, 'vector');
  const store = heard(shot, frame, 'store');
  return <>
    <Card top={449} width={370} height={230} heading="分块" size={65}>片段</Card>
    <Copy top={515} left={507} width={86} size={57} color={colors.teal}>→</Copy>
    <Card top={449} width={370} left={606} height={230} heading="向量化" size={65} active={vector}>向量</Card>
    {store && <Card top={793} height={270} heading="下一课 · 向量数据库" active>
      {'向量存在哪里？\n怎样找到与问题相近的片段？'}
    </Card>}
  </>;
}

const shots = {
  1: ['同一份说明书', '不到 100 字符，为什么分开？', Opening],
  2: ['Chunking 策略', '这份文档怎么切？', Topics],
  3: ['从原文找依据', '答全，要找到两句', SourceAnswer],
  12: ['同一道题', '更多文字，哪些用得上？', LongBlock],
  13: ['分块重叠', '下一块，带上一小段', OverlapIdea],
  14: ['对照设置', '第四个库，只改重叠', SetOverlap],
  15: ['100 字符 · 重叠 40', '第 5 块末尾，第 6 块开头', OverlapEvidence],
  16: ['同一份说明书', '5 块变 6 块', BlockCount],
  17: ['练习', '只记得正文，想限定文件夹', ExerciseQuestion],
  18: ['300 字符 · 重叠 0', '这题的依据，在第 1 块与第 2 块', ExerciseCut],
  19: ['300 字符 · 同一个断点', '相同切法，换题再检查', ChangedQuestion],
  20: ['怎么选切法', '先圈依据，再试断点', ChooseStrategy],
  21: ['检索回读', '块号与搜索次序，分开读', SearchOrder],
  22: ['同一道题 · 100 字符', '切在两块，也能一起找回来', CheckEvidence],
  23: ['下一课', '片段变成向量以后', NextLesson],
};

function NarratedShot({shot, fps, images}) {
  const frame = useCurrentFrame();
  const [section, finalHeading, Content] = shots[shot.id];
  const heading = shot.id === 18 && !heard(shot, frame, 'second') ? '同一个切口，再找两条依据' : finalHeading;
  const caption = shot.cues.find(cue => frame >= cue.from && frame < cue.to)?.text ?? '';
  const units = [...heading].reduce((width, char) => width + (/^[\x20-\x7e]$/.test(char) ? 0.64 : 1), 0);
  const headingSize = Math.min(68, Math.floor(900 / units));
  return <LessonPaper frame={(shot.gridFrom ?? shot.from) + frame} fps={fps} shot={shot.id}
    lessonNumber="14" totalShots={23} section={section}
    heading={<span style={{fontSize: headingSize}}>{heading}</span>} caption={caption}>
    <Content shot={shot} frame={frame} images={images}/>
  </LessonPaper>;
}

export default function FullFilm({sample, images}) {
  return <AbsoluteFill>{sample.shots.filter(shot => shots[shot.id]).map(shot =>
    <Sequence key={shot.id} from={shot.from} durationInFrames={shot.length} layout="none">
      <NarratedShot shot={shot} fps={sample.fps} images={images}/>
    </Sequence>)}</AbsoluteFill>;
}
