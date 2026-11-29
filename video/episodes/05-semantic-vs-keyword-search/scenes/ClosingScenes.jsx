import React from 'react';
import {interpolate} from 'remotion';

const PAPER = '#faf5e9';
const CARD = '#fffcf5';
const INK = '#1a342e';
const MUTED = '#51685e';
const RULE = '#c8d3c4';
const TEAL = '#17685c';
const RED = '#b44527';
const PALE = '#e2ebe6';
const RUST = '#f5e3d7';
const SERIF = '"Songti SC", "STSong", Georgia, serif';

const sources = {
  A: '离线时可以查看已下载的笔记。',
  B: '离线时只能看到笔记标题，打开正文需要联网。',
  C: '给笔记添加标签，可以按主题整理。',
  E: '同步错误 4120 表示登录失效，请重新登录。',
};
const repeatedRanks = [
  {number: 1, id: 'A', short: '已下载笔记', color: TEAL, fill: PALE},
  {number: 2, id: 'E', short: '同步错误 4120', color: MUTED},
  {number: 3, id: 'C', short: '标签整理', color: MUTED},
  {number: 4, id: 'D', short: '同步错误 4102', color: MUTED},
  {number: 5, id: 'B', short: '离线正文', color: RED, fill: RUST},
];

function reached(frame, cue) {
  return Number.isFinite(cue) && frame >= cue;
}

function progress(frame, cue, frames = 10) {
  return interpolate(frame, [cue, cue + frames], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });
}

function lift(frame, cue, distance = 15) {
  return {transform: `translateY(${distance * (1 - progress(frame, cue))}px)`};
}

function pos(x, y, w, h) {
  return {position: 'absolute', top: y, left: x, width: w, height: h, boxSizing: 'border-box'};
}

function Card({x, y, w, h, fill = CARD, border = RULE, radius = 22, style, children}) {
  return <div style={{
    ...pos(x, y, w, h), background: fill, border: `2px solid ${border}`, borderRadius: radius, ...style,
  }}>{children}</div>;
}

function Text({x, y, w, size, color = INK, weight = 400, style, children}) {
  return <div style={{
    ...pos(x, y, w), color, fontSize: size, fontWeight: weight, lineHeight: 1.25, ...style,
  }}>{children}</div>;
}

function Arrow({x, y, width, color, amount = 1}) {
  return <div style={{
    ...pos(x, y - 7, width, 14), transform: `scaleX(${amount})`, transformOrigin: 'left center',
  }}>
    <div style={{...pos(0, 5, width - 14, 4), background: color}}/>
    <div style={{
      ...pos(width - 15, 0, 15, 14), borderLeft: `15px solid ${color}`,
      borderTop: '7px solid transparent', borderBottom: '7px solid transparent',
    }}/>
  </div>;
}

function Query({children, muted = false}) {
  return <Card x={96} y={410} w={886} h={138}>
    <Text x={28} y={16} size={29} color={MUTED} weight={700}>查询</Text>
    <Text x={28} y={58} size={49} color={muted ? MUTED : INK} weight={700}>{children}</Text>
  </Card>;
}

function SearchPanel({x, title, tone, tint, children}) {
  return <Card x={x} y={588} w={430} h={588}>
    <div style={{
      ...pos(12, 12, 402, 76), borderRadius: 14, background: tint,
      display: 'flex', alignItems: 'center', paddingLeft: 22, color: tone, fontSize: 37, fontWeight: 700,
    }}>{title}</div>
    {children}
  </Card>;
}

function LexicalMatch({id, y, source, frame, cue}) {
  const height = source.length === 2 ? 138 : 182;
  return <Card x={24} y={y} w={378} h={height} fill={PAPER} radius={16} style={lift(frame, cue, 10)}>
    <Text x={20} y={17} size={37} color={RED} weight={700}>{id}</Text>
    <Text x={73} y={20} w={290} size={31} style={{lineHeight: 1.43, whiteSpace: 'pre-line'}}>
      <span style={{background: RUST, color: RED, fontWeight: 700, borderRadius: 6}}>离线</span>
      {source.join('\n').slice(2)}
    </Text>
  </Card>;
}

function PositionRow({rank, visible}) {
  return <Card x={21} y={109 + (rank.number - 1) * 88} w={386} h={70}
    fill={visible ? rank.fill : CARD} radius={13}>
    {visible && <div data-rank={`${rank.number}-${rank.id}`} style={{
      ...pos(16, 0, 352, 66), display: 'flex', alignItems: 'center', gap: 15, color: rank.color,
    }}>
      <span style={{fontSize: 30, fontWeight: 700, width: 27}}>{rank.number}</span>
      <strong style={{fontSize: 35, width: 36}}>{rank.id}</strong>
      <span style={{fontSize: 31, whiteSpace: 'nowrap'}}>{rank.short}</span>
    </div>}
  </Card>;
}

function ExactWordSearch({frame, cues}) {
  const newQuery = reached(frame, cues.exactQuery);
  const matches = reached(frame, cues.keywordMatches);
  const first = reached(frame, cues.vectorFirst);
  const all = reached(frame, cues.vectorFifth);
  const rule = reached(frame, cues.synonym);
  const sourceWord = reached(frame, cues.synonymSource);
  const lookupWord = reached(frame, cues.synonymLookup);
  return <>
    <Query muted={!newQuery}>{newQuery ? '离线' : '没网怎么办？'}</Query>
    <SearchPanel x={96} title="关键词检索" tone={RED} tint={RUST}>
      {matches && <>
        <Text x={31} y={110} size={45} color={RED} weight={700}>命中 2 段</Text>
        <LexicalMatch id="A" y={188} source={['离线时可以查看', '已下载的笔记。']} frame={frame} cue={cues.keywordMatches}/>
        <LexicalMatch id="B" y={346} source={['离线时只能看到', '笔记标题，打开正文', '需要联网。']} frame={frame} cue={cues.keywordMatches}/>
      </>}
    </SearchPanel>
    <SearchPanel x={552} title="向量检索" tone={TEAL} tint={PALE}>
      {repeatedRanks.map(rank =>
        <PositionRow key={rank.number} rank={rank} visible={rank.number === 1 ? first : all}/>)}
    </SearchPanel>
    {rule && <Card x={96} y={1222} w={886} h={294} style={lift(frame, cues.synonym)}>
      <Text x={28} y={27} size={38} color={RED} weight={700}>加一条同义词规则</Text>
      {sourceWord && <TermChip x={30}>没网</TermChip>}
      {lookupWord && <>
        <TermChip x={588}>离线</TermChip>
        <Text x={355} y={122} w={172} size={29} color={MUTED} style={{textAlign: 'center'}}>也查</Text>
        <Arrow x={322} y={178} width={231} color={RED} amount={progress(frame, cues.synonymLookup, 8)}/>
      </>}
    </Card>}
  </>;
}

function TermChip({x, children}) {
  return <div style={{
    ...pos(x, 119, 264, 110), background: RUST, borderRadius: 17,
    display: 'grid', placeItems: 'center', color: RED, fontSize: 49, fontWeight: 700,
  }}>{children}</div>;
}

function TestCase({y, kind, question, target, visible, frame, cue}) {
  return <Card x={96} y={y} w={886} h={320} style={lift(frame, cue)}>
    <Text x={29} y={21} size={33} color={MUTED} weight={700}>{kind}</Text>
    <Text x={29} y={78} size={55} weight={700}>{question}</Text>
    {visible && <>
      <div style={{...pos(28, 170, 825, 2), background: RULE}}/>
      <Text x={29} y={191} size={32} color={TEAL} weight={700}>目标原文 {target}</Text>
      <Text x={29} y={251} w={825} size={35}>{sources[target]}</Text>
    </>}
  </Card>;
}

function Measure({frame, cues}) {
  const targetVisible = reached(frame, cues.target);
  const limitVisible = reached(frame, cues.limit);
  const checkVisible = reached(frame, cues.check);
  return <>
    {reached(frame, cues.oral) && <TestCase y={411} kind="口语问法 · 旧版笔记" question="没网怎么办？"
      target="A" visible={targetVisible} frame={frame} cue={cues.oral}/>}
    {reached(frame, cues.exact) && <TestCase y={769} kind="精确编号 · 同步错误" question="4120"
      target="E" visible={targetVisible} frame={frame} cue={cues.exact}/>}
    {limitVisible && <Card x={96} y={1145} w={886} h={363} fill={PALE} style={lift(frame, cues.limit)}>
      <Text x={34} y={34} size={45} color={TEAL} weight={700}>页面只显示两条时</Text>
      {[1, 2].map((number, index) => <Card key={number} x={33} y={117 + index * 97} w={350} h={71} radius={13}>
        <Text x={21} y={12} size={35}>第 {number} 条</Text>
      </Card>)}
      {checkVisible && <>
        <Arrow x={417} y={202} width={83} color={TEAL} amount={progress(frame, cues.check, 8)}/>
        <Text x={538} y={170} size={43} color={TEAL} weight={700}>目标在里面吗？</Text>
      </>}
    </Card>}
  </>;
}

function Exercise({frame, cues}) {
  const queryVisible = reached(frame, cues.query);
  const notebook = reached(frame, cues.notebook);
  const exercise = reached(frame, cues.exercise);
  return <>
    <Query>
      {queryVisible && <>
        没网还能看<span style={notebook ? {color: RED, background: RUST, borderRadius: 6} : undefined}>笔记</span>吗？
      </>}
    </Query>
    <Text x={96} y={591} size={36} color={MUTED} weight={700}>候选资料</Text>
    {[['A', 661, 125], ['B', 812, 156], ['C', 994, 125]].map(([id, y, h]) =>
      <Card key={id} x={96} y={y} w={886} h={h}>
        <Text x={35} y={h === 156 ? 51 : 38} size={35} color={MUTED} weight={700}>{id}</Text>
        <Text x={108} y={h === 156 ? 26 : 35} w={734} size={39} style={{whiteSpace: 'pre-line'}}>
          {id === 'B' ? sources.B.replace('，', '，\n') : sources[id]}
        </Text>
      </Card>)}
    {exercise && <Card x={96} y={1185} w={886} h={313} fill={RUST} style={lift(frame, cues.exercise)}>
      <Text x={0} y={69} w={882} size={53} color={RED} weight={700} style={{textAlign: 'center'}}>
        关键词会找到 C 吗？
      </Text>
      <Text x={0} y={187} w={882} size={39} style={{textAlign: 'center'}}>
        哪个词会让它出现在结果里？
      </Text>
    </Card>}
  </>;
}

function PaperStack({frame, cue}) {
  const stacked = reached(frame, cue);
  return <>
    {stacked && [2, 1].map(i => <Card key={i} x={94 + i * 19} y={569 - i * 26} w={309} h={446} radius={21}
      style={lift(frame, cue, 16 * i)}/>)}
    <Card x={94} y={569} w={309} h={446} radius={21}>
      {[160, 215, 190, 214, 140].map((width, i) =>
        <div key={i} style={{...pos(38, 72 + i * 71, width, 5), background: RULE}}/>)}
    </Card>
    {stacked && <Text x={94} y={1048} w={309} size={34} color={MUTED} weight={700}
      style={{textAlign: 'center'}}>找回的原文</Text>}
  </>;
}

function NextLesson({frame, cues}) {
  const model = reached(frame, cues.model);
  const next = reached(frame, cues.next);
  return <>
    <PaperStack frame={frame} cue={cues.stack}/>
    {model && <>
      <Arrow x={455} y={789} width={74} color={TEAL} amount={progress(frame, cues.model, 14)}/>
      <Card x={551} y={574} w={431} h={441} fill={PALE} border={TEAL} radius={25}>
        <Text x={0} y={32} w={427} size={50} color={TEAL} weight={700} style={{textAlign: 'center'}}>大模型</Text>
        <Card x={45} y={133} w={337} h={241} radius={19}>
          <Text x={0} y={49} w={333} size={108} color={TEAL} weight={700} style={{textAlign: 'center'}}>？</Text>
        </Card>
      </Card>
    </>}
    {next && <div style={lift(frame, cues.next)}>
      <div style={{...pos(96, 1171, 886, 2), background: RULE}}/>
      <Text x={96} y={1209} size={34} color={RED} weight={700}>第 06 课</Text>
      <Text x={96} y={1294} w={886} size={69} style={{fontFamily: SERIF, whiteSpace: 'nowrap'}}>
        Token 与上下文窗口
      </Text>
    </div>}
  </>;
}

const scenes = {9: ExactWordSearch, 12: Measure, 13: Exercise, 14: NextLesson};

export function ClosingScenes({shot, frame, cues = {}}) {
  const Scene = scenes[shot];
  return <Scene frame={frame} cues={cues}/>;
}
