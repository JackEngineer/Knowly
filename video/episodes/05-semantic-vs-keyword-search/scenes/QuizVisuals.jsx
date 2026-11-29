import React from 'react';
import {AbsoluteFill, interpolate, useVideoConfig} from 'remotion';
import {DepthGrid} from '../../03-cosine-similarity/edition2/DepthGrid';

const PAPER = '#faf5e9';
const CARD = '#fffcf5';
const INK = '#1a342e';
const MUTED = '#51685e';
const RULE = '#c8d3c4';
const TEAL = '#17685c';
const RED = '#b44527';
const PALE = '#e2ebe6';
const RUST = '#f5e3d7';
const SANS = '"Hiragino Sans GB", "PingFang SC", sans-serif';
const SERIF = '"Songti SC", "STSong", Georgia, serif';

const headings = {
  7: ['预测题', '你猜谁排第一？'],
  8: ['第一次搜索', '只看前两条，会漏掉什么？'],
  10: ['预测题', '两种搜索会选同一条吗？'],
  11: ['编号搜索', '报错码相近，处理不同'],
};

const sources = {
  A: ['离线时可以查看已下载的笔记。'],
  B: ['离线时只能看到笔记标题，', '打开正文需要联网。'],
  C: ['给笔记添加标签，可以按主题整理。'],
  D: ['同步错误 4102 表示连接超时，', '请稍后重试。'],
  E: ['同步错误 4120 表示登录失效，', '请重新登录。'],
};

const firstRanks = [
  {label: 'A', title: '已下载笔记', cue: 'a', color: TEAL, tint: PALE},
  {label: 'C', title: '标签整理', cue: 'c'},
  {label: 'D', title: '同步错误 4102', cue: 'fifth', color: MUTED},
  {label: 'E', title: '同步错误 4120', cue: 'fifth', color: MUTED},
  {label: 'B', title: '离线正文', cue: 'fifth', color: RED, tint: RUST},
];

const report = {
  D: {code: '4102', sentence: '表示连接超时，请稍后重试。', cause: '连接超时', action: '请稍后重试'},
  E: {code: '4120', sentence: '表示登录失效，请重新登录。', cause: '登录失效', action: '请重新登录'},
};

function reached(frame, cue) {
  return cue !== undefined && frame >= cue;
}

function enter(frame, cue, distance = 14) {
  return interpolate(frame, [cue, cue + 12], [distance, 0], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });
}

function place(left, top, width, height) {
  return {position: 'absolute', left, top, width, height, boxSizing: 'border-box'};
}

function Box({x, y, w, h, tint = CARD, border = RULE, radius = 20, style, children}) {
  return <div style={{
    ...place(x, y, w, h), borderRadius: radius, background: tint,
    border: `2px solid ${border}`, ...style,
  }}>{children}</div>;
}

function Label({x, y, w, size, color = INK, bold = false, style, children}) {
  return <div style={{
    ...place(x, y, w), fontSize: size, lineHeight: 1.25, color,
    fontWeight: bold ? 700 : 400, ...style,
  }}>{children}</div>;
}

function FramePaper({shot, frame, fps}) {
  const [section, title] = headings[shot];
  return <>
    <DepthGrid frame={frame} fps={fps} opacity={0.48}/>
    <Box x={53} y={48} w={972} h={1546} tint={PAPER} border="#cfd2bf" radius={12}
      style={{borderWidth: 1, boxShadow: '6px 8px 0 #0c100f'}}/>
    <strong style={{...place(89, 73, 210), fontFamily: 'Georgia, serif', fontSize: 50}}>Knowly</strong>
    <div style={{...place(305, 113, 269, 2), background: RULE}}/>
    <Label x={590} y={93} w={395} size={30} color={MUTED} bold
      style={{textAlign: 'right', whiteSpace: 'nowrap'}}>
      知识库实战学习 / 第 05 课
    </Label>
    <Label x={92} y={163} w={550} size={35} color={TEAL} bold>{section}</Label>
    <Label x={88} y={223} w={904} size={71} style={{fontFamily: SERIF}}>{title}</Label>
    <div style={{...place(92, 347, 129, 5), background: RED}}/>
    <Label x={845} y={1844} w={143} size={27} color="#c7cfc2" style={{textAlign: 'right'}}>
      {String(shot).padStart(2, '0')} / 14
    </Label>
  </>;
}

function Query({value, focused = false, showLabel = true}) {
  return <Box x={96} y={410} w={886} h={138} border={focused ? TEAL : RULE} radius={23}>
    {showLabel && <Label x={28} y={16} size={29} color={MUTED} bold>查询</Label>}
    <Label x={28} y={showLabel ? 59 : 32} size={showLabel ? 49 : 55} bold color={focused ? TEAL : INK}>
      {value}
    </Label>
  </Box>;
}

function Countdown({x, y, value, color = TEAL}) {
  if (value === null || value === undefined) return null;
  return <div aria-label={`剩 ${value} 秒`} style={{
    ...place(x, y, 80, 80), borderRadius: '50%', border: `3px solid ${color}`,
    display: 'grid', placeItems: 'center', fontSize: 40, color, fontWeight: 700,
    fontVariantNumeric: 'tabular-nums',
  }}>{value}</div>;
}

function FirstQuestion({countdown}) {
  return <>
    <Query value="没网怎么办？" showLabel={false}/>
    <Label x={96} y={576} size={34} color={MUTED} bold>候选原文</Label>
    {Object.entries(sources).map(([label, lines], index) => (
      <Box key={label} x={96} y={638 + index * 139} w={886} h={124} radius={13}>
        <Label x={9} y={36} w={56} size={42} bold style={{textAlign: 'center'}}>{label}</Label>
        <div style={{...place(78, 19, 2, 83), background: RULE}}/>
        <div style={{...place(112, 3, 738, 112), display: 'flex', flexDirection: 'column',
          justifyContent: 'center', lineHeight: 1.22, fontSize: 40}}>
          {lines.map((line) => <div key={line}>{line}</div>)}
        </div>
      </Box>
    ))}
    <Box x={96} y={1368} w={886} h={148} tint={PALE} border={TEAL} radius={15}>
      <Label x={30} y={48} size={40} color={TEAL} bold>语义检索 · 第 1 名</Label>
      <Label x={475} y={25} w={120} size={73} color={TEAL} bold style={{textAlign: 'center'}}>？</Label>
      <Countdown x={782} y={32} value={countdown}/>
    </Box>
  </>;
}

function Panel({x, y, w, h, title, color, tint, children}) {
  return <Box x={x} y={y} w={w} h={h} radius={24}>
    <div style={{
      ...place(12, 12, w - 28, 76), borderRadius: 14, background: tint,
      color, fontSize: 37, fontWeight: 700, display: 'flex', alignItems: 'center', paddingLeft: 22,
    }}>{title}</div>
    {children}
  </Box>;
}

function RankRow({x, y, w, number, label, title, color = INK, tint = CARD, pending = false}) {
  return <Box x={x} y={y} w={w} h={70} tint={tint} radius={13}>
    {label ? <div data-rank={`${number}-${label}`} style={{
      ...place(18, 0, w - 36, 66), display: 'flex', alignItems: 'center', gap: 25, color,
    }}>
      <span style={{fontSize: 30, fontWeight: 700, width: 28}}>{number}</span>
      <strong style={{fontSize: 35, width: 26}}>{label}</strong>
      <span style={{fontSize: 32, whiteSpace: 'nowrap'}}>{title}</span>
    </div> : pending && <Label x={0} y={8} w={w - 4} size={44} color={color} bold
      style={{textAlign: 'center'}}>
      ？
    </Label>}
  </Box>;
}

function FirstResult({frame, cues}) {
  const limit = reached(frame, cues.limit);
  const condition = reached(frame, cues.condition);
  const offline = reached(frame, cues.offlineSource ?? cues.a);
  const lineWidth = limit ? interpolate(frame, [cues.limit, cues.limit + 10], [24, 493], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  }) : 0;

  return <>
    <Query value="没网怎么办？"/>
    <Panel x={96} y={588} w={319} h={574} title="关键词检索" color={RED} tint={RUST}>
      <Label x={0} y={185} w={315} size={112} color={RED} bold style={{textAlign: 'center'}}>0</Label>
      <Label x={0} y={327} w={315} size={36} color={MUTED} style={{textAlign: 'center'}}>段匹配</Label>
    </Panel>
    <Panel x={440} y={588} w={542} h={574} title="向量检索" color={TEAL} tint={PALE}>
      {firstRanks.map(({label, title, cue, tint, color}, i) => {
        const visible = reached(frame, cues[cue]);
        return <RankRow key={label} x={21} y={104 + i * 83 + (i > 1 ? 23 : 0)} w={493}
          number={i + 1} label={visible ? label : undefined} title={title}
          pending={i === 0} color={color} tint={visible ? tint : undefined}/>;
      })}
      {limit && <>
        <div style={{...place(21, 267, lineWidth, 2), background: TEAL}}/>
        <Label x={375} y={234} w={129} size={26} color={TEAL} bold style={{textAlign: 'right'}}>前两条</Label>
      </>}
    </Panel>
    {(condition || offline) && <Box x={96} y={1215} w={886} h={301} radius={24}>
      <Label x={27} y={23} size={32} color={condition ? RED : TEAL} bold>
        {condition ? (reached(frame, cues.version) ? 'B · 新版说明' : 'B · 原文') : 'A · 原文'}
      </Label>
      {condition ? <>
        <Label x={28} y={84} size={49}>{sources.B[0]}</Label>
        <Box x={22} y={157} w={548} h={73} tint={RUST} border={RUST} radius={10}/>
        <Label x={28} y={163} size={49} color={RED} bold>{sources.B[1]}</Label>
      </> : <Label x={28} y={100} size={49}>{sources.A[0]}</Label>}
    </Box>}
  </>;
}

function ErrorCandidate({label, y, frame, cue}) {
  if (!reached(frame, cue)) return null;
  const {code, sentence} = report[label];
  return <Box x={96} y={y} w={886} h={230} radius={23}
    style={{transform: `translateY(${enter(frame, cue)}px)`}}>
    <Box x={26} y={26} w={58} h={57} tint={PAPER} radius={10}/>
    <Label x={26} y={32} w={58} size={35} color={MUTED} bold style={{textAlign: 'center'}}>{label}</Label>
    <Label x={110} y={27} size={50} bold>同步错误 {code}</Label>
    <Label x={110} y={121} size={41}>{sentence}</Label>
  </Box>;
}

function SecondQuestion({frame, cues, countdown}) {
  const queryReady = reached(frame, cues.query);
  return <>
    <Query value={queryReady ? '4120' : undefined} focused={queryReady}/>
    <ErrorCandidate label="D" y={605} frame={frame} cue={cues.d}/>
    <ErrorCandidate label="E" y={866} frame={frame} cue={cues.e}/>
    {(reached(frame, cues.question) || countdown != null) && <>
      <Panel x={96} y={1155} w={430} h={283} title="关键词检索榜首" color={RED} tint={RUST}>
        <Label x={0} y={110} w={426} size={102} color={RED} bold style={{textAlign: 'center'}}>？</Label>
      </Panel>
      <Panel x={552} y={1155} w={430} h={283} title="向量检索榜首" color={TEAL} tint={PALE}>
        <Label x={0} y={110} w={426} size={102} color={TEAL} bold style={{textAlign: 'center'}}>？</Label>
      </Panel>
    </>}
    <Countdown x={499} y={1460} value={countdown} color={MUTED}/>
  </>;
}

function Response({label, y, color, tint, frame, cue}) {
  if (!reached(frame, cue)) return null;
  const {code, cause, action} = report[label];
  return <Box x={96} y={y} w={886} h={195} radius={21}>
    <Label x={27} y={26} size={40} color={color} bold>{label} &nbsp;·&nbsp; {code}</Label>
    <Label x={28} y={102} size={45}>{cause}</Label>
    <Box x={410} y={80} w={443} h={84} tint={tint} border={tint} radius={12}/>
    <Label x={410} y={94} w={443} size={43} color={color} bold style={{textAlign: 'center'}}>{action}</Label>
  </Box>;
}

function SecondResult({frame, cues}) {
  const keywordE = reached(frame, cues.keywordE);
  const codeE = reached(frame, cues.codeE);
  const vectorD = reached(frame, cues.vectorD);
  const vectorE = reached(frame, cues.vectorE);
  return <>
    <Query value="4120"/>
    <Panel x={96} y={588} w={430} h={420} title="关键词检索" color={RED} tint={RUST}>
      <RankRow x={21} y={126} w={384} number={1} label={keywordE ? 'E' : undefined}
        title={codeE ? '4120' : undefined} color={RED} tint={keywordE ? RUST : CARD} pending/>
      {codeE && <Label x={49} y={260} size={36} color={RED} bold>仅命中 4120</Label>}
    </Panel>
    <Panel x={552} y={588} w={430} h={420} title="向量检索 · 前两条" color={TEAL} tint={PALE}>
      <RankRow x={21} y={126} w={384} number={1} label={vectorD ? 'D' : undefined}
        title="4102" color={TEAL} tint={vectorD ? PALE : CARD} pending/>
      <RankRow x={21} y={234} w={384} number={2} label={vectorE ? 'E' : undefined} title="4120"/>
    </Panel>
    <Response label="D" y={1059} color={MUTED} tint={PAPER} frame={frame} cue={cues.retry}/>
    <Response label="E" y={1281} color={RED} tint={RUST} frame={frame} cue={cues.login}/>
  </>;
}

export function QuizVisuals({shot, frame, cues = {}, countdown}) {
  const {fps} = useVideoConfig();
  return <AbsoluteFill style={{background: '#141a19', color: INK, fontFamily: SANS}}>
    <FramePaper shot={shot} frame={frame} fps={fps}/>
    {shot === 7 && <FirstQuestion countdown={countdown}/>}
    {shot === 8 && <FirstResult frame={frame} cues={cues}/>}
    {shot === 10 && <SecondQuestion frame={frame} cues={cues} countdown={countdown}/>}
    {shot === 11 && <SecondResult frame={frame} cues={cues}/>}
  </AbsoluteFill>;
}
