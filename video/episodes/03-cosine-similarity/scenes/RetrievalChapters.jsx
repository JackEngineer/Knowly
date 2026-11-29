import React from 'react';

const ink = 'var(--space-ink, #1a342e)';
const muted = 'var(--space-muted, #51685e)';
const teal = 'var(--space-teal, #17685c)';
const red = 'var(--space-red, #b44527)';
const grid = 'var(--space-rule, #c8d3c4)';
const paper = '#faf5e9';
const wash = 'var(--space-surface, #e2ebe6)';
const warm = 'var(--space-surface, #f5e3d7)';
const firstQuestion = '没网时还能查笔记吗？';
const nextQuestion = '断网后能读到笔记正文吗？';

const passages = {
  A: ['离线时可以查看', '已下载的笔记。'],
  B: ['离线时只能看到笔记标题，', '打开正文需要联网。'],
  C: ['给笔记添加标签，', '可以按主题整理。'],
};

// The system distances are measured independently of the two similarity columns.
const results = [
  {key: 'A', first: '0.9233', distance: '0.3917', next: '0.9530', nextRank: 1},
  {key: 'C', first: '0.9057', distance: '0.4343', next: '0.9412', nextRank: 3},
  {key: 'B', first: '0.9032', distance: '0.4400', next: '0.9495', nextRank: 2},
];

function Label({x, y, size = 46, color = ink, bold = false, anchor = 'start', children, ...props}) {
  return <text x={x} y={y} fontSize={size} fill={color} fontWeight={bold ? 650 : 450}
    textAnchor={anchor} dominantBaseline="central" {...props}>{children}</text>;
}

function Slide({p, distance = 27, children}) {
  return <g opacity={p} transform={`translate(0,${distance * (1 - p)})`}>{children}</g>;
}

function Trace({d, p = 1, color = teal, width = 4}) {
  return <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round"
    opacity={p > 0 ? 1 : 0} pathLength="1" strokeDasharray="1 1" strokeDashoffset={1 - p}/>;
}

function QuestionBand({question = firstQuestion, label = '问题原句', p = 1}) {
  return <Slide p={p}>
    <rect x="88" y="396" width="904" height="184" fill={wash}/>
    <rect x="88" y="396" width="9" height="184" fill={teal}/>
    <Label x={121} y={447} size={36} color={teal} bold>{label}</Label>
    <Label x={121} y={524} size={53} bold>{question}</Label>
  </Slide>;
}

function MaterialIntro({progress}) {
  const model = progress('s10-02');
  const pair = progress('s10-04', 22);
  const relevant = progress('s10-05', 14);
  const table = progress('s10-06', 15);
  return <>
    <g opacity={1 - table}>
      <Label x={540} y={490} size={52} bold anchor="middle">从坐标示意到真实文字</Label>
      {['问题', '资料'].map((label, i) => <g key={label} transform={`translate(0,${i * 238})`}>
        <rect x="100" y="691" width="282" height="138" fill={i ? wash : warm}/>
        <Label x={241} y={732 + 28 * model} anchor="middle" size={51} color={i ? teal : red} bold>{label}</Label>
        <Label x={241} y={798} anchor="middle" size={39} color={muted} opacity={1 - model}>
          {i ? 'B (3, 0)' : '(3, 4)'}
        </Label>
        <Trace d={i ? 'M383 760 Q451 760 490 681' : 'M383 760 Q451 760 490 839'} p={model} color={muted}/>
      </g>)}
      <Slide p={model}><rect x="492" y="779" width="362" height="184" rx="8" fill="#17685c"/>
        <Label x={673} y={871} anchor="middle" color={paper} size={52} bold>句向量模型</Label></Slide>
      <g opacity={pair} transform="translate(250 1380)">
        <Trace d="M0 0 L335 -209" p={pair} color={red} width={8}/>
        <Trace d="M0 0 L393 -131" p={pair} color={teal} width={8}/>
        <g opacity={pair ** 4}>
          <path d="M335 -209 l-28 3 12 18 z" fill={red}/>
          <path d="M393 -131 l-28 -2 9 20 z" fill={teal}/>
          <Label x={350} y={-213} size={40} color={red}>问题</Label>
          <Label x={408} y={-127} size={40} color={teal}>资料</Label>
        </g>
        <circle cx="0" cy="0" r="8" fill={ink}/>
        <Trace d="M75 -47 A89 89 0 0 1 84 -28" p={relevant} width={5}/>
        <Label x={0} y={74} size={32} color={muted}>方向示意</Label>
      </g>
    </g>
    <QuestionBand p={table}/>
    <g opacity={table}><Label x={88} y={673} size={41} color={teal} bold>资料原文</Label>
      <Trace d="M88 718 H992" p={table}/></g>
    {['A', 'B', 'C'].map((key, i) => {
      const reveal = progress(['s10-07', 's10-08', 's10-10'][i], 12);
      const focus = progress(['已下载的笔记', '打开正文需要联网', '添加标签'][i], 15);
      const focusEnd = progress(['s10-08', 's10-10', 's10-12'][i], 14);
      const y = 789 + 263 * i;
      return <Slide key={key} p={reveal}>
        <Label x={91} y={y + 13} color={teal} size={87} bold>{key}</Label>
        <path d={`M226 ${y - 24} v144`} stroke={grid} strokeWidth="3"/>
        {passages[key].map((phrase, j) => <Label key={phrase} x={267} y={y + j * 66}
          size={49}>{phrase}</Label>)}
        <g opacity={1 - focusEnd * .66}>
          <Trace d={key === 'C' ? `M415 ${y + 31} h195` : `M267 ${y + 97} h${i === 0 ? 294 : 392}`}
            p={focus} color={red} width={6}/>
        </g>
        <path d={`M88 ${y + 173} H992`} stroke={grid} strokeWidth="3"/>
      </Slide>;
    })}
  </>;
}

function Coordinates({progress, at}) {
  const cols = [350, 526, 682, 854];
  const head = progress('s11-02', 12);
  const dim = progress('六百四十', 12);
  const sum = progress('s11-06', 18);
  const denominator = progress('s11-07', 16);
  const timeToSum = at('s11-06') - at('s11-05');
  return <>
    <Label x={540} y={446} anchor="middle" size={55} bold>简体中文句向量模型</Label>
    <Label x={540} y={531} anchor="middle" size={37} color={muted} opacity={head}>问题分别与 A、B、C 比较</Label>
    <g opacity={head}>
      <Label x={102} y={779} size={44} bold>问题</Label>
      <Label x={102} y={968} size={44} bold>资料</Label>
      <path d="M100 708 H980" stroke={grid} strokeWidth="3"/>
    </g>
    {['1', '2', '…', '640'].map((index, i) => {
      const x = cols[i];
      const shown = i === 3 ? dim : head;
      if (i === 2) return <g key={index} opacity={shown}>
        <Label x={x} y={783} anchor="middle" color={muted}>…</Label>
        <Label x={x} y={967} anchor="middle" color={muted}>…</Label>
      </g>;
      const step = i === 3 ? 2 : i;
      const paired = progress('s11-05', Math.max(5, timeToSum / 4), step * timeToSum / 4);
      return <g key={index} opacity={shown}>
        <rect x={x - 66} y="736" width="132" height="279" rx="10" fill={teal}
          fillOpacity={(paired - sum) * .1}/>
        <Label x={x} y={654} anchor="middle" size={34} color={muted}>第 {index} 项</Label>
        {['q', 'd'].map((prefix, row) => <Label key={prefix} x={x} y={row ? 967 : 783}
          anchor="middle" size={68} bold color={row ? teal : red}>{prefix}
          <tspan dy="13" fontSize="33">{index}</tspan></Label>)}
        <Label x={x} y={878} anchor="middle" size={49} color={muted} opacity={paired}>×</Label>
      </g>;
    })}
    <Trace d="M281 1065 v38 H925 v-38" p={sum}/>
    <Slide p={sum} distance={-46}><Label x={540} y={1210} size={62} anchor="middle"
      color={teal} bold>640 个乘积相加</Label></Slide>
    <Trace d="M199 1304 H881" p={denominator} color={ink} width={5}/>
    <Slide p={denominator}><Label x={540} y={1391} anchor="middle" size={49} bold>问题向量长度 × 资料向量长度</Label></Slide>
  </>;
}

function FirstRank({progress}) {
  const distance = progress('s12-06', 15);
  const ascending = progress('s12-07', 12);
  return <>
    <QuestionBand/>
    <Label x={145} y={696} size={38} anchor="middle" color={teal} bold>名次</Label>
    <Label x={305} y={696} size={38} anchor="middle" color={teal} bold>资料</Label>
    <Label x={560} y={696} size={40} anchor="middle" color={teal} bold>余弦相似度</Label>
    <Label x={560} y={765} size={35} anchor="middle" color={muted}>从大到小</Label>
    <g opacity={distance}>
      <Label x={855} y={696} size={40} anchor="middle" color={teal} bold>系统距离</Label>
      <Label x={855} y={765} size={35} anchor="middle" color={muted} opacity={ascending}>从小到大</Label>
    </g>
    <path d="M88 817 H992" stroke={teal} strokeWidth="5"/>
    {results.map(({key, first, distance: measured}, i) => {
      const reveal = progress(['s12-02', 's12-04', 's12-05'][i], 9);
      const score = i === 0 ? progress('零点九二三三', 7) : reveal;
      const next = progress(['s12-04', 's12-05', 's12-06'][i], 12);
      const y = 929 + i * 202;
      return <Slide key={key} p={reveal}>
        <rect x="88" y={y - 72} width="904" height="144" fill={i ? wash : warm}
          opacity={i ? 1 - next : 1 - .42 * next}/>
        <Label x={145} y={y} size={59} anchor="middle" color={muted}>{i + 1}</Label>
        <Label x={305} y={y} size={77} anchor="middle" bold>{key}</Label>
        <Label x={560} y={y} size={66} anchor="middle" color={i ? ink : red} bold opacity={score}>{first}</Label>
        <Label x={855} y={y} size={54} anchor="middle" color={muted}
          opacity={progress('s12-06', 12, i * 6)}>{measured}</Label>
        <path d={`M88 ${y + 101} H992`} stroke={grid} strokeWidth="3"/>
      </Slide>;
    })}
  </>;
}

function RankedItem({x, y, rank, label, score, focus}) {
  return <g>
    <Label x={x} y={y} color={muted} size={36}>{rank}</Label>
    <Label x={x + 46} y={y} color={focus ? red : ink} size={59} bold>{label}</Label>
    <Label x={x + 105} y={y} color={focus ? red : ink} size={47} bold={focus}>{score}</Label>
  </g>;
}

function Rerank({progress, at}) {
  const changed = progress('s13-02', 14);
  const target = progress('s13-03', 9);
  const travelSpan = Math.max(6, Math.min(22, at('s13-05') - at('升到了第二') - 3));
  const bTravel = progress('升到了第二', travelSpan);
  const aTravel = progress('s13-05', 12);
  const oldX = 387, newX = 678;
  const row = rank => 932 + (rank - 1) * 210;
  return <>
    <Label x={92} y={430} size={33} color={muted} bold>原问题</Label>
    <Label x={92} y={493} size={50} bold>{firstQuestion}</Label>
    <Slide p={changed}><Label x={92} y={570} size={33} color={teal} bold>新问题</Label>
      <Label x={92} y={633} size={50} bold>{nextQuestion}</Label>
      <Trace d="M292 669 h300" p={progress('读到笔记正文', 14)} color={red} width={5}/>
    </Slide>
    <path d="M88 714 H992" stroke={teal} strokeWidth="5"/>
    <Label x={92} y={789} size={38} bold color={muted}>原问题 · 相似度</Label>
    <Label x={988} y={789} anchor="end" size={38} color={teal} bold opacity={target}>新问题 · 相似度</Label>
    {results.map(({key, first}, i) => <g key={key}>
      <path d={`M90 ${row(i + 1) + 77} H987`} stroke={grid} strokeWidth="2"/>
      <RankedItem x={94} y={row(i + 1)} rank={i + 1} label={key} score={first}
        focus={key === 'B' && bTravel > 0}/>
    </g>)}
    {results.map(({key, next, nextRank}, i) => {
      const p = key === 'B' ? bTravel : aTravel;
      const y1 = row(i + 1), y2 = row(nextRank);
      const color = key === 'B' ? red : muted;
      return <g key={key}>
        <Trace d={`M${oldX} ${y1} L${newX} ${y2}`} color={paper} p={p} width={15}/>
        <Trace d={`M${oldX} ${y1} L${newX} ${y2}`} color={color} p={p} width={key === 'B' ? 8 : 4}/>
        <g opacity={p > 0 ? 1 : 0}>
          <circle cx={oldX + (newX - oldX) * p} cy={y1 + (y2 - y1) * p} r={key === 'B' ? 10 : 7} fill={color}/>
          <circle cx={oldX} cy={y1} r="6" fill={color}/>
          {key === 'B' && <g transform={`translate(${oldX + (newX - oldX) * p} ${y1 + (y2 - y1) * p - 39})`}
            opacity={Math.min(1, p * 6, (1 - p) * 6)}>
            <rect x="-23" y="-24" width="46" height="48" rx="5" fill={red}/>
            <Label x={0} y={0} size={32} color={paper} anchor="middle" bold>B</Label>
          </g>}
        </g>
        <g opacity={p ** 3}><RankedItem x={701} y={y2} rank={nextRank} label={key} score={next} focus={key === 'B'}/></g>
      </g>;
    })}
  </>;
}

function VersionSheet({id, top, open, focus, rank, version, tone, rankAlpha, titleFocus = 0}) {
  const y = top + 172, color = id === 'B' ? red : muted;
  return <g opacity={open * tone} transform={`translate(${35 * (1 - open)} ${20 * (1 - open)})`}>
    <rect x="100" y={top + 13} width="890" height="332" fill={grid}/>
    <rect x="88" y={top} width="890" height="332" fill="#fffbf0" stroke={grid} strokeWidth="3"/>
    <rect x="88" y={top} width="9" height="332" fill={color}/>
    <Label x={125} y={top + 61} size={54} color={color} bold>{id}</Label>
    <Label x={207} y={top + 62} size={43} bold>{version}</Label>
    <Label x={937} y={top + 62} size={38} color={muted} anchor="end" opacity={rankAlpha}>检索第{rank}名</Label>
    <path d={`M125 ${top + 108} H938`} stroke={grid} strokeWidth="2"/>
    <Label x={127} y={y} size={54}>{passages[id][0]}</Label>
    <Label x={127} y={y + 79} size={54} color={id === 'B' && focus > .5 ? red : ink} bold={focus > .25}>{passages[id][1]}</Label>
    {id === 'B' && <g opacity={1 - focus}>
      <Trace d={`M613 ${y + 32} h108`} p={titleFocus} color={teal} width={5}/>
    </g>}
    <Trace d={`M127 ${y + 112} h${id === 'A' ? 324 : 432}`} p={focus} color={color} width={6}/>
  </g>;
}

function Versions({progress}) {
  const consolidate = progress('s14-08', 18);
  return <>
    <QuestionBand label="要核对的问题" question={nextQuestion}/>
    <VersionSheet id="A" top={648} version="旧版说明" rank="一" open={progress('s14-01', 14)}
      focus={progress('已下载的笔记', 14)} rankAlpha={1 - consolidate} tone={1 - .35 * consolidate}/>
    <VersionSheet id="B" top={1060} version="新版说明" rank="二" open={progress('s14-04', 14)}
      focus={progress('打开正文需要联网', 16)} rankAlpha={progress('s14-05', 9) * (1 - consolidate)}
      titleFocus={progress('s14-05', 14)} tone={1}/>
  </>;
}

const chapters = {10: MaterialIntro, 11: Coordinates, 12: FirstRank, 13: Rerank, 14: Versions};

export function RetrievalChapters({shot, frame, at, progress}) {
  const Chapter = chapters[shot];
  return <svg viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}}
    fontFamily={'"Hiragino Sans GB", "PingFang SC", sans-serif'} aria-hidden="true">
    <Chapter frame={frame} at={at} progress={progress}/>
  </svg>;
}
