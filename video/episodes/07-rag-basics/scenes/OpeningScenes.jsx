import React from 'react';
import {Img} from 'remotion';
import illustration from '../../../../lessons/07-rag-basics/分镜/原文与回答.jpg';

const ink = '#203c34';
const muted = '#52695f';
const line = '#c9d3c4';
const green = '#17685c';
const rust = '#a54024';
const pale = '#edf2e9';
const sheet = '#fffdf7';

function progress(frame, start, duration = 12) {
  const t = Math.min(1, Math.max(0, (frame - start) / duration));
  return t * t * (3 - 2 * t);
}

function Enter({frame, start, x = 0, y = 12, children}) {
  if (frame < start) return null;
  const t = progress(frame, start);
  return <g opacity={0.45 + 0.55 * t} transform={`translate(${x * (1 - t)} ${y * (1 - t)})`}>
    {children}
  </g>;
}

function Label({x, y, size = 42, color = ink, bold = false, anchor, children}) {
  return <text x={x} y={y} fontSize={size} fill={color} fontWeight={bold ? 680 : 460}
    textAnchor={anchor}>{children}</text>;
}

function Panel({x, y, width, height, fill = sheet, radius = 18}) {
  return <rect x={x} y={y} width={width} height={height} rx={radius}
    fill={fill} stroke={line} strokeWidth={2}/>;
}

function Arrow({x, y, width, amount = 1}) {
  if (amount <= 0) return null;
  const end = x + width * amount;
  return <g opacity={amount}>
    <path d={`M ${x} ${y} H ${end}`} stroke={muted} strokeWidth={4}/>
    <path d={`M ${end-10} ${y-7} l 13 7 l -13 7 Z`} fill={muted}/>
  </g>;
}

function PaperPage({x, y, width, height, tab = false, color = green, written = 1}) {
  return <g transform={`translate(${x} ${y})`}>
    <rect x={6} y={8} width={width} height={height} rx={7} fill="#dfddcb"/>
    <Panel x={0} y={0} width={width} height={height} radius={7}/>
    {tab && <rect x={width * .12} y={-11} width={width * .24} height={25} rx={4} fill={color}/>}
    {[.73, .82, .55].map((extent, i) => {
      const t = Math.max(0, Math.min(1, 3 * written - i));
      const posY = height * (.32 + i * .17);
      return <line key={i} x1={width * .12} y1={posY}
        x2={width * (.12 + (extent - .12) * t)} y2={posY}
        stroke={i === 0 ? color : line} strokeWidth={5}/>;
    })}
  </g>;
}

function Cover({frame, cues}) {
  const enter = progress(frame, 0, 20);
  const focus = progress(frame, cues.title, 24);
  return <>
    <div style={{position: 'absolute', left: 92, top: 535, width: 896, height: 597,
      overflow: 'hidden', borderRadius: 3, opacity: .5 + .5 * enter,
      transform: `translateY(${(1-enter)*18}px)`}}>
      <Img src={illustration} alt="档案盒中抽出带绿色页签的原文，右侧是摊开的回答笔记"
        style={{width:'100%', height:'100%', objectFit:'cover',
          transform:`scale(${1.035 - .035 * focus})`}}/>
    </div>
    <Canvas>
      <Enter frame={frame} start={cues.title} y={7}>
        <path d="M94 1170 H984" stroke={line} strokeWidth={2}/>
        <Label x={97} y={1243} size={35} color={muted}>资料库里的原文</Label>
        <Label x={968} y={1243} size={35} color={muted} anchor="end">模型的回答</Label>
      </Enter>
    </Canvas>
  </>;
}

function Definition({frame, cues}) {
  const ref = progress(frame, cues.external, 16);
  const answer = progress(frame, cues.answer, 18);
  return <>
    {frame < cues.name && <Label x={109} y={620} size={85} bold>RAG</Label>}
    <Enter frame={frame} start={cues.name}>
      <Label x={108} y={620} size={90} bold>检索增强生成</Label>
    </Enter>
    <path d="M110 695 H966" stroke={line} strokeWidth={2}/>
    <Enter frame={frame} start={cues.external} x={-28} y={0}>
      <PaperPage x={137} y={847} width={235} height={245} tab/>
      <Label x={254} y={1206} anchor="middle" bold>外部资料</Label>
    </Enter>
    <g opacity={ref}>
      <Label x={527} y={924} anchor="middle" size={39} color={green} bold>参考</Label>
      <Arrow x={424} y={971} width={196} amount={ref}/>
    </g>
    <Enter frame={frame} start={cues.answer} x={16} y={0}>
      <PaperPage x={678} y={847} width={235} height={245} color={rust} written={answer}/>
      <Label x={796} y={1206} anchor="middle" bold>模型回答</Label>
    </Enter>
  </>;
}

function FlowRow({y, frame, start, nameAt, term, heading, children}) {
  return <Enter frame={frame} start={start}>
    <Panel x={101} y={y} width={878} height={228}/>
    <Enter frame={frame} start={nameAt} y={5}>
      <Label x={132} y={y+89} size={54} bold color={green}>{term}</Label>
    </Enter>
    <Label x={315} y={y+84} size={44} bold>{heading}</Label>
    {children}
  </Enter>;
}

function Slip({x, y, selected = false}) {
  return <g transform={`translate(${x} ${y})`}>
    <Panel x={0} y={0} width={44} height={53} radius={4}/>
    {selected && <rect x={7} y={-5} width={15} height={9} fill={green}/>}
    <path d="M8 20 H34 M8 30 H27" fill="none" stroke={selected ? green : muted} strokeWidth={2}/>
  </g>;
}

function Principle({frame, cues}) {
  const found = progress(frame, cues.search);
  const selected = progress(frame, cues.together);
  const generated = progress(frame, cues.generate);
  const move = progress(frame, cues.select, 18);
  return <>
    <FlowRow y={502} frame={frame} start={0} nameAt={cues.retrieve}
      term="检索" heading="用问题找回相关原文">
      <Label x={315} y={683} size={36} color={muted}>问题</Label>
      <Arrow x={497} y={669} width={84} amount={found}/>
      <Enter frame={frame} start={cues.search} x={18} y={0}>
        <Label x={622} y={683} size={36} color={muted}>候选原文</Label>
        {[0,1,2].map(i => <Slip key={i} x={814 + i*18} y={624+i*9} selected={i === 2}/>)}
      </Enter>
    </FlowRow>
    <FlowRow y={785} frame={frame} start={cues.select} nameAt={cues.augment}
      term="增强" heading="把选中的原文交给模型">
      <Enter frame={frame} start={cues.together} x={-16} y={0}>
        <Label x={315} y={966} size={36} color={muted}>问题</Label>
        <Label x={511} y={966} size={37} color={green} bold>＋</Label>
      </Enter>
      <g transform={`translate(0 ${-15*(1-selected)})`}>
        <Label x={622} y={966} size={36} color={muted}>选中原文</Label>
      </g>
    </FlowRow>
    <FlowRow y={1068} frame={frame} start={cues.generate} nameAt={cues.generate}
      term="生成" heading="模型读着材料写回答">
      <Label x={315} y={1249} size={36} color={muted}>本轮输入</Label>
      <Arrow x={518} y={1235} width={63} amount={generated}/>
      <Enter frame={frame} start={cues.generate} x={15} y={0}>
        <Label x={622} y={1249} size={36} color={muted}>回答</Label>
      </Enter>
    </FlowRow>
    {frame >= cues.select && <Slip x={850} y={642+283*move} selected/>}
  </>;
}

function OpenBook({frame, cues}) {
  const leftPage = 'M113 675 L292 641 L445 682 V987 L291 944 L113 979 Z';
  const rightPage = 'M445 682 L550 641 L647 657 V956 L543 946 L445 987 Z';
  const turn = progress(frame, cues.flip, 17);
  const settle = progress(frame, cues.open, 13);
  // Turn a recto across the spine, then settle it on the left stack.
  const side = Math.cos(Math.PI * turn);
  return <>
    <path d="M108 684 L295 649 L445 686 L550 649 L659 672 V986 L547 983 L445 1020 L295 979 L108 1018 Z" fill={green}/>
    {[14,7,0].map(offset => <g key={offset} transform={`translate(0 ${offset})`}
      fill={sheet} stroke={line} strokeWidth={3} strokeLinejoin="round">
      <path d={leftPage}/><path d={rightPage}/>
    </g>)}
    {turn > 0 && turn < 1 &&
      <path d={rightPage} fill="#f0eadb" stroke={line} strokeWidth={2}
        transform={`translate(445 0) scale(${side} 1) translate(-445 0)`}/>}
    <g opacity={settle}>
      <path d="M489 663 L530 647 V745 L511 731 L489 750 Z" fill={green}/>
      {[770,804,838,872].map(y => <path key={y} d={`M147 ${y} L281 ${y-23} L402 ${y+4}`}
        fill="none" stroke={line} strokeWidth={4}/>)}
    </g>
    <Enter frame={frame} start={cues.flip}>
      <Label x={137} y={1163} size={42} bold>翻到相关书页</Label>
    </Enter>
    <Enter frame={frame} start={cues.answer} x={22} y={0}>
      <PaperPage x={736} y={761} width={197} height={268} color={rust}
        written={progress(frame,cues.answer,19)}/>
      <Label x={699} y={1163} size={39} bold>参照原文作答</Label>
    </Enter>
  </>;
}

function Conversation({frame, cues}) {
  return <>
    <Label x={107} y={612} size={37} bold color={muted}>上一轮</Label>
    <Panel x={107} y={643} width={867} height={176} fill={pale}/>
    <Enter frame={frame} start={cues.version}>
      <Label x={136} y={750} size={49} bold>我用的是<tspan fill={green}>新版</tspan>笔记应用。</Label>
    </Enter>
    <Enter frame={frame} start={cues.question}>
      <Label x={177} y={980} size={37} bold color={muted}>这次的问题</Label>
      <Panel x={177} y={1014} width={797} height={176}/>
      <Label x={206} y={1120} size={49} bold>没网时能打开笔记正文吗？</Label>
    </Enter>
    <Enter frame={frame} start={cues.old}>
      <path d="M180 1250 H973 V1385 H180 Z" fill="none" stroke={line}
        strokeWidth={3} strokeDasharray="10 11"/>
      <Label x={578} y={1332} size={34} color={muted} anchor="middle">这一轮会用到哪份说明？</Label>
    </Enter>
  </>;
}

const passages = [
  ['old', 'A', '旧版说明', ['离线时可以查看已下载的笔记。']],
  ['newer', 'B', '新版说明', ['离线时只能看到笔记标题，', '打开正文需要联网。']],
  ['tag', 'C', '标签说明', ['给笔记添加标签，可以按主题整理。']],
];

function SourceQuiz({frame, cues}) {
  return <>
    <Label x={108} y={444} size={31} color={muted} bold>新版用户问</Label>
    <Label x={309} y={444} size={42} bold>没网时能打开笔记正文吗？</Label>
    {passages.map(([cue, id, title, rows], i) => {
      const y = 495 + i * 283;
      return <Enter key={id} frame={frame} start={cues[cue]}>
        <Panel x={106} y={y} width={867} height={248}/>
        <Label x={139} y={y+76} size={46} bold color={muted}>{id}</Label>
        <Label x={230} y={y+76} size={46} bold>{title}</Label>
        {rows.map((row,k) => <Label x={230} y={y+158+54*k} size={42} key={row}>{row}</Label>)}
      </Enter>;
    })}
  </>;
}

function Canvas({children}) {
  return <svg width={1080} height={1920} viewBox="0 0 1080 1920"
    style={{position:'absolute', inset:0, pointerEvents:'none'}}>{children}</svg>;
}

const scenes = [Cover, Definition, Principle, OpenBook, Conversation, SourceQuiz];

export default function OpeningScenes({shot, frame, cues}) {
  if (shot === 1) return <Cover frame={frame} cues={cues}/>;
  const Scene = scenes[shot-1];
  return <Canvas><Scene frame={frame} cues={cues}/></Canvas>;
}
