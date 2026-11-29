import React from 'react';
import {Img, interpolate} from 'remotion';
import illustration from '../../../../lessons/05-semantic-vs-keyword-search/分镜/问句与帮助文档.jpg';

const CARD = '#fffcf5';
const INK = '#1a342e';
const MUTED = '#51685e';
const RULE = '#c8d3c4';
const TEAL = '#17685c';
const RED = '#b44527';
const PALE = '#e2ebe6';
const RUST = '#f5e3d7';
const SERIF = '"Songti SC", "STSong", Georgia, serif';

const query = '没网怎么办？';
const notes = {
  A: ['离线时可以查看已下载的笔记。'],
  B: ['离线时只能看到笔记标题，', '打开正文需要联网。'],
  C: ['给笔记添加标签，可以按主题整理。'],
};

function place(left, top, width, height) {
  return {position: 'absolute', left, top, width, height, boxSizing: 'border-box'};
}

function progress(frame, cue, frames = 12) {
  return interpolate(frame, [cue, cue + frames], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });
}

function Box({x, y, w = 884, h, color = CARD, border = RULE, style, children}) {
  return <div style={{...place(x, y, w, h), background: color, border: `2px solid ${border}`,
    borderRadius: 17, ...style}}>{children}</div>;
}

function Label({x, y, w, size, color = INK, bold = false, style, children}) {
  return <div style={{...place(x, y, w), color, fontSize: size, fontWeight: bold ? 700 : 400,
    lineHeight: 1.25, ...style}}>{children}</div>;
}

function Enter({frame, at, children}) {
  if (at === undefined || frame < at) return null;
  const fraction = progress(frame, at);
  return <div style={{...place(0, 0, '100%', '100%'),
    opacity: .65 + .35 * fraction, transform: `translateY(${(1 - fraction) * 13}px)`}}>
    {children}
  </div>;
}

function Mark({active, tone = TEAL, tint = PALE, children}) {
  return <span style={{color: active ? tone : undefined, background: active ? tint : undefined,
    borderRadius: 6, boxShadow: active ? `0 0 0 4px ${tint}` : undefined}}>{children}</span>;
}

function HighlightedLine({text, word, active, tone, tint}) {
  const start = text.indexOf(word);
  return <>{text.slice(0, start)}<Mark active={active} tone={tone} tint={tint}>{word}</Mark>
    {text.slice(start + word.length)}</>;
}

function Illustration({frame, y, h}) {
  return <Box x={96} y={y} h={h} style={{padding: 12, overflow: 'hidden',
    boxShadow: '7px 8px 0 #e6ddcb'}}>
    <div style={{width: '100%', height: '100%', overflow: 'hidden', borderRadius: 9}}>
      <Img src={illustration} alt="纸雕手机、放大镜与笔记帮助文档" style={{width: '100%', height: '100%',
        display: 'block', objectFit: 'cover', transform: `scale(${1 + .018 * progress(frame, 0, 240)})`}}/>
    </div>
  </Box>;
}

function TitleScene({frame, cues}) {
  return <>
    <Enter frame={frame} at={0}>
      <Illustration frame={frame} y={425} h={627}/>
    </Enter>
    <Enter frame={frame} at={cues.title}>
      <div style={{...place(96, 1145, 884, 2), background: RULE}}/>
      <Label x={96} y={1220} size={85} style={{fontFamily: SERIF}}>换个说法，</Label>
      <Label x={96} y={1331} size={85} color={TEAL} style={{fontFamily: SERIF}}>还能搜到吗？</Label>
    </Enter>
  </>;
}

function DifferentWords({frame, cues}) {
  const shifted = progress(frame, cues.query ?? frame + 1, 14);
  const question = frame >= cues.question;
  return <>
    <Illustration frame={frame} y={466 + 207 * shifted} h={615 - 110 * shifted}/>
    <Enter frame={frame} at={cues.query}>
      <Box x={96} y={408} h={218} border={question ? RED : RULE}>
        <div style={{...place(7, 29, 6, 148), background: RED, borderRadius: 3}}/>
        <Label x={34} y={29} size={31} color={MUTED} bold>搜索框</Label>
        <Label x={34} y={92} size={61} bold>
          <Mark active={frame >= cues.queryTerm} tone={RED} tint={RUST}>没网</Mark>怎么办？
        </Label>
      </Box>
    </Enter>
    <Enter frame={frame} at={cues.source}>
      <Box x={96} y={1233} h={250} border={question ? TEAL : RULE}>
        <div style={{...place(7, 32, 6, 174), background: TEAL, borderRadius: 3}}/>
        <Label x={34} y={33} size={31} color={MUTED} bold>帮助文档</Label>
        <Label x={34} y={111} size={51}>
          <HighlightedLine text={notes.A[0]} word="离线" active={frame >= cues.sourceTerm}/>
        </Label>
      </Box>
    </Enter>
  </>;
}

function NotebookPassages({frame, cues}) {
  return <>
    <Label x={96} y={410} size={32} color={MUTED} bold>两种检索共用 5 段资料</Label>
    {[
      ['A', '旧版说明', cues.a, 0, '已下载', cues.download],
      ['B', '新版说明', cues.b, 1, '打开正文需要联网', cues.network],
      ['C', '标签整理', cues.c, 0, '添加标签', cues.tag],
    ].map(([id, version, time, lineIndex, word, highlightTime], index) => {
      const y = 482 + index * 299;
      return <Enter key={id} frame={frame} at={time}>
        <Label x={97} y={y} size={51} color={TEAL} bold>{id}</Label>
        <Label x={165} y={y + 9} size={37} bold>{version}</Label>
        <Box x={96} y={y + 64} h={190} style={{display: 'flex', alignItems: 'center', paddingLeft: 31}}>
          <div style={{fontSize: 45, lineHeight: 1.35}}>
            {notes[id].map((line, row) => <div key={line}>
              {row === lineIndex
                ? <HighlightedLine text={line} word={word} active={frame >= highlightTime}/>
                : line}
            </div>)}
          </div>
        </Box>
      </Enter>;
    })}
    <Enter frame={frame} at={cues.errors}>
      <Label x={96} y={1418} size={33} color={MUTED} bold>D、E　同步报错说明</Label>
    </Enter>
  </>;
}

function Token({x, y, w, children, active = false}) {
  return <Box x={x} y={y} w={w} h={88} color={active ? RUST : CARD}
    border={active ? RED : RULE} style={{display: 'grid', placeItems: 'center',
      color: active ? RED : INK, fontSize: 43, fontWeight: 700}}>{children}</Box>;
}

function Scoring({frame, cues}) {
  const first = frame >= cues.matchOne;
  const second = frame >= cues.matchTwo;
  const zero = frame >= cues.zero;
  const score = Number(first) + Number(second);
  return <>
    <Label x={96} y={410} size={34} color={MUTED} bold>计分示例</Label>
    <Box x={96} y={471} h={273}>
      <Label x={30} y={34} size={50} bold>搜索「导出文件」</Label>
      <Enter frame={frame} at={cues.terms}>
        <Token x={30} y={128} w={146} active={first}>导出</Token>
        <Token x={202} y={128} w={146} active={second}>文件</Token>
        <Label x={386} y={153} size={34} color={MUTED}>拆出两个查询词</Label>
      </Enter>
    </Box>
    <Box x={96} y={794} h={283} border={score ? RED : RULE}>
      <Label x={30} y={47} size={52}>
        选择目录后<Mark active={first} tone={RED} tint={RUST}>导出</Mark>
        <Mark active={second} tone={RED} tint={RUST}>文件</Mark>。
      </Label>
      <div style={{...place(30, 137, 818, 2), background: RULE}}/>
      {score > 0 && <>
        <Label x={30} y={179} size={36} color={MUTED}>命中 {score} 个查询词</Label>
        <Label x={681} y={172} w={169} size={48} color={RED} bold style={{textAlign: 'right'}}>{score} 分</Label>
      </>}
    </Box>
    <Box x={96} y={1125} h={286} color={zero ? '#f3f2e9' : CARD}>
      <Label x={30} y={47} size={52}>选择保存目录。</Label>
      <div style={{...place(30, 137, 818, 2), background: RULE}}/>
      <Enter frame={frame} at={cues.zero}>
        <Label x={30} y={179} size={37} color={MUTED}>没有共有查询词，不显示</Label>
        <Label x={681} y={172} w={169} size={48} color={MUTED} bold style={{textAlign: 'right'}}>0 分</Label>
      </Enter>
    </Box>
  </>;
}

function NoKeywordMatch({frame, cues}) {
  return <>
    <Box x={96} y={410} h={305}>
      <Label x={31} y={33} size={57} bold>{query}</Label>
      {[[30, 115, '没', cues.no], [166, 115, '网', cues.net], [303, 199, '怎么办', cues.how]]
        .map(([x, w, word, time]) => <Enter key={word} frame={frame} at={time}>
          <Token x={x} y={155} w={w} active={word === '网' && frame >= cues.joined}>{word}</Token>
        </Enter>)}
      <Enter frame={frame} at={cues.no}>
        <Label x={541} y={177} size={35} color={MUTED}>问句分词</Label>
      </Enter>
    </Box>
    <Enter frame={frame} at={cues.source}>
      <Label x={96} y={760} size={38} bold>B　新版说明</Label>
      <Box x={96} y={824} h={255}>
        <Label x={28} y={40} size={49}>{notes.B[0]}</Label>
        <Label x={28} y={126} size={49}>
          <HighlightedLine text={notes.B[1]} word="联网" active={frame >= cues.joined} tone={RED} tint={RUST}/>
        </Label>
      </Box>
    </Enter>
    <Enter frame={frame} at={cues.compare}>
      <Label x={119} y={1117} size={51} color={RED} bold>网</Label>
      <Label x={226} y={1117} size={51} color={MUTED}>≠</Label>
      <Label x={321} y={1117} size={51} color={RED} bold>联网</Label>
      <Label x={485} y={1130} size={37} color={MUTED}>「联网」是一个词</Label>
    </Enter>
    <Enter frame={frame} at={cues.noMatch}>
      <Box x={96} y={1250} h={229} color={RUST} border={RED}>
        <Label x={29} y={39} size={35} color={RED} bold>关键词检索</Label>
        <Label x={29} y={114} size={53} bold>无匹配结果</Label>
      </Box>
    </Enter>
  </>;
}

const origin = [140, 620];
const questionPoint = [354, 139];
const passagePoint = [613, 284];

function Vector({target, t, color}) {
  const [x, y] = origin;
  const dx = target[0] - x;
  const dy = target[1] - y;
  const length = Math.hypot(dx, dy);
  const endX = x + dx * t;
  const endY = y + dy * t;
  if (t * length < 19) return null;
  const direction = Math.atan2(dy, dx);
  const head = Math.min(31, t * length);
  const backX = endX - head * Math.cos(direction);
  const backY = endY - head * Math.sin(direction);
  const wingX = 14 * Math.sin(direction);
  const wingY = 14 * Math.cos(direction);
  return <>
    <line x1={x} y1={y} x2={backX + 5 * Math.cos(direction)}
      y2={backY + 5 * Math.sin(direction)} stroke={color} strokeWidth="9" strokeLinecap="round"/>
    <polygon points={`${endX},${endY} ${backX + wingX},${backY - wingY} ${backX - wingX},${backY + wingY}`}
      fill={color}/>
  </>;
}

function pointOnVector(point, radius) {
  const dx = point[0] - origin[0];
  const dy = point[1] - origin[1];
  const length = Math.hypot(dx, dy);
  return [origin[0] + radius * dx / length, origin[1] + radius * dy / length];
}

function Directions({frame, cues}) {
  const first = pointOnVector(questionPoint, 180);
  const second = pointOnVector(passagePoint, 180);
  const arc = `M ${first.join(' ')} A 180 180 0 0 1 ${second.join(' ')}`;
  const closer = frame >= cues.closer;
  const hasVectors = frame >= cues.vectors;
  return <>
    {[
      [96, '问句和原文', cues.input], [414, '同一个模型', cues.model], [731, '各自的向量', cues.vectors],
    ].map(([x, label, at], index) => <Enter key={label} frame={frame} at={at}>
      {index > 0 && <Label x={x - 62} y={463} size={47} color={TEAL} bold>→</Label>}
      <Box x={x} y={429} w={249} h={123} color={index === 1 ? PALE : CARD}
        border={index === 1 ? TEAL : RULE} style={{display: 'grid', placeItems: 'center',
          fontSize: 39, color: index === 1 ? TEAL : INK, fontWeight: 700}}>{label}</Box>
    </Enter>)}
    <Box x={96} y={603} h={729} style={{overflow: 'hidden'}}>
      <svg viewBox="0 0 880 725" width="100%" height="100%" aria-label="两个向量及两者的夹角示意">
        {Array.from({length: 12}, (_, i) => 38 + i * 72).map(x =>
          <line key={x} x1={x} y1="39" x2={x} y2="665" stroke={RULE}/>)}
        {Array.from({length: 9}, (_, i) => 39 + i * 72).map(y =>
          <line key={y} x1="38" y1={y} x2="840" y2={y} stroke={RULE}/>)}
        <path d="M 38 620 H 840 M 140 39 V 665" fill="none" stroke={MUTED} strokeWidth="3"/>
        {closer && <path d={`M ${origin.join(' ')} L ${first.join(' ')} A 180 180 0 0 1 ${second.join(' ')} Z`}
          fill={PALE}/>}
        {hasVectors && <>
          <Vector target={questionPoint} t={progress(frame, cues.vectors, 17)} color={INK}/>
          <Vector target={passagePoint} t={progress(frame, cues.vectors + 5, 17)} color={TEAL}/>
          <circle cx={origin[0]} cy={origin[1]} r="7" fill={INK}/>
        </>}
        {frame >= cues.cosine && <path d={arc} fill="none" stroke={TEAL} strokeWidth={closer ? 7 : 4}/>}
      </svg>
      <Enter frame={frame} at={cues.vectors + 14}>
        <Label x={299} y={58} size={39} bold>问句向量</Label>
        <Label x={633} y={238} size={39} color={TEAL} bold>资料向量</Label>
      </Enter>
      <Enter frame={frame} at={cues.cosine}>
        <Label x={374} y={456} size={38} color={TEAL} bold>比较方向</Label>
      </Enter>
      <Label x={575} y={660} w={263} size={30} color={MUTED} style={{textAlign: 'right'}}>方向为原理示意</Label>
    </Box>
    <Enter frame={frame} at={cues.closer}>
      <Label x={96} y={1410} w={884} size={44} color={TEAL} bold style={{textAlign: 'center'}}>
        {frame >= cues.semantic ? '用词不同，向量方向也可能接近' : '方向越接近，余弦相似度越高'}
      </Label>
    </Enter>
  </>;
}

const scenes = {1: TitleScene, 2: DifferentWords, 3: NotebookPassages,
  4: Scoring, 5: NoKeywordMatch, 6: Directions};

export function OpeningScenes({shot, frame, cues}) {
  const Scene = scenes[shot];
  return <Scene frame={frame} cues={cues}/>;
}
