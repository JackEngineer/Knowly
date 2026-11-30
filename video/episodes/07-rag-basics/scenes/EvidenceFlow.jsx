import React from 'react';
import {Easing, interpolate} from 'remotion';

const ink = '#203c34', muted = '#52695f', line = '#c9d3c4';
const green = '#17685c', rust = '#a54024', paper = '#fffdf7', pale = '#edf2e9';
const oldText = '离线时可以查看已下载的笔记。';
const history = '我用的是新版笔记应用。';
const question = '没网时能打开笔记正文吗？';
const basis = '只根据本轮给出的资料回答用户的问题。';

const at = (left, top, width, height) => ({position: 'absolute', left, top, width, height});
const surface = {background: paper, border: '2px solid ' + line, borderRadius: 18, boxSizing: 'border-box'};
const motionOptions = {
  extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic),
};
const progress = (frame, cue, frames = 10) => interpolate(frame, [cue, cue + frames], [0, 1], motionOptions);

function Text({x, y, width, size, color = ink, bold = false, children}) {
  return <div style={{...at(x, y, width), fontSize: size, lineHeight: 1.36,
    fontWeight: bold ? 680 : 450, color}}>{children}</div>;
}

function Tag({letter}) {
  const color = letter === 'A' ? rust : green;
  return <span style={{display: 'inline-flex', width: 59, height: 59, borderRadius: 9,
    alignItems: 'center', justifyContent: 'center', background: color, color: paper,
    fontSize: 35, fontWeight: 750}}>{letter}</span>;
}

function SourceCard({letter, x, y, width, height = 125, style = {}, full = false}) {
  const isOld = letter === 'A';
  return <div style={{...at(x,y,width,height), ...surface, padding: '24px 28px',
    ...style}}>
    <div style={{display: 'flex', alignItems: 'center', gap: 21}}>
      <Tag letter={letter}/>
      <span style={{fontSize: 40, fontWeight: 680, color: isOld ? rust : green}}>
        {isOld ? '旧版说明' : '新版说明'}
      </span>
    </div>
    {full && <div style={{marginTop: 23, fontSize: 40}}>{oldText}</div>}
  </div>;
}

function DownArrow({x, y, height, amount = 1, color = muted}) {
  const end = 4 + (height - 16) * amount;
  return <svg style={at(x-13, y, 26, height)} viewBox={`0 0 26 ${height}`} opacity={amount}>
    <path d={`M13 0 V${end}`} fill="none" stroke={color} strokeWidth={4}/>
    <path d={`M2 ${end-1} l11 12 l11 -12 Z`} fill={color}/>
  </svg>;
}

function TopOne({frame, cues}) {
  const narrow = progress(frame, cues.topOne, 13);
  const firstKnown = frame >= cues.firstA;
  const screened = frame >= cues.filterA;
  const filter = progress(frame, cues.filterA, 14);
  const limitY = 923 - 154 * narrow;
  return <>
    <Text x={112} y={435} width={850} size={32} color={muted}>两次对照共用</Text>
    <Text x={112} y={492} width={855} size={44} bold>同一个模型、同一个问题、同一条答题要求</Text>
    <div style={{...at(111,610,858,limitY-610),borderRadius:16, background:pale,
      border:'2px solid '+line, boxSizing:'border-box'}}/>
    {[0,1].map(i => {
      const y = 654 + i*154;
      const showTitle = firstKnown;
      return <div key={i} style={{...at(143,y,770,78), display:'flex', alignItems:'center',
        opacity:i === 1 ? 1 - narrow*.32 : 1, gap:24}}>
        <span style={{width:94, color:muted, fontSize:34}}>第{['一','二'][i]}</span>
        {showTitle ? <>
          {i === 1 || frame >= cues.letterA11 ? <Tag letter={i === 0 ? 'A':'B'}/> :
            <span style={{width:59}}/>}
          <span style={{fontSize:44,fontWeight:680, color:i === 0 ? rust:green}}>
            {i === 0 ? '旧版说明':'新版说明'}
          </span>
        </> : <span style={{fontSize:44,color:muted}}>？</span>}
        {i === 0 && frame >= cues.askFirst && !showTitle &&
          <span style={{fontSize:32,color:green}}>谁排第一？</span>}
        {i === 1 && showTitle &&
          <span style={{marginLeft:'auto',fontSize:30,color:muted}}>在候选范围外</span>}
      </div>;
    })}
    <div style={{...at(110,limitY-2,860),borderTop:'3px solid '+green}}/>
    <div style={{...at(709,limitY-25,245,49),background:'#faf5e9',
      color:green,fontSize:32,textAlign:'center',fontWeight:650}}>
      {frame >= cues.topOne ? '只取第一段':'取前两段'}
    </div>
    <div style={{...at(112,1010,856,114),...surface,padding:'27px 31px', display:'flex',
      alignItems:'center',gap:52}}>
      <span style={{fontSize:32,color:muted}}>标题条件</span>
      <span style={{fontSize:43,fontWeight:650}}>新版说明</span>
    </div>
    {screened && <>
      <DownArrow x={540} y={1133} height={63} amount={filter}/>
      <div style={{...at(112,1212+12*(1-filter),856,168),...surface, background:pale}}>
        <Text x={31} y={16} width={780} size={30} color={muted}>筛选后的资料</Text>
        <Text x={31} y={70} width={780} size={46} bold>没有一段符合</Text>
      </div>
      <div style={{...at(717+12*(1-filter),663,181),color:rust,fontSize:32,
        opacity:filter, textAlign:'center'}}>已筛掉</div>
    </>}
  </>;
}

function EmptyInput({frame, cues}) {
  const rows = [
    ['答题要求（摘录）', basis, -Infinity],
    ['上一轮', history, cues.history],
    ['资料', '（无）', cues.noDocs],
    ['问题', question, cues.question],
  ];
  const answer = frame >= cues.cannot ? '根据本轮资料，无法确认。'
    : frame >= cues.replyLead ? '根据本轮资料，' : '';
  return <>
    <div style={{...at(112,516,856,542),...surface}}>
      {rows.map(([name,value,cue],i) => {
        const focused = cue !== -Infinity && frame >= cue && frame < cue+18;
        return <div key={name} style={{...at(30,11+i*130,790,130),
          boxSizing:'border-box',borderTop:i ? '2px solid '+line : undefined,
          background:focused ? pale:'transparent', padding:'14px 9px'}}>
          <div style={{fontSize:29,color:muted,fontWeight:650}}>{name}</div>
          <div style={{marginTop:8,fontSize:i ? 40 : 37, fontWeight:i === 2 ? 670:460,
            color:i === 2 ? green:ink}}>{frame >= cue ? value : '　'}</div>
        </div>;
      })}
    </div>
    <DownArrow x={540} y={1070} height={59} amount={progress(frame,cues.replyLead)}/>
    {answer && <div style={{...at(112,1142,856,169),...surface}}>
      <Text x={31} y={15} width={790} size={30} color={muted}>模型回答</Text>
      <Text x={31} y={68} width={790} size={46} bold>{answer}</Text>
    </div>}
    {frame >= cues.cutoff && <div style={{...at(116,1350,850),display:'flex',gap:27,
      alignItems:'center',fontSize:36,color:muted}}>
      <b style={{color:ink}}>只取第一段</b><span>→</span>
      {frame >= cues.missB && <span>第二名 B 留在候选范围外</span>}
    </div>}
  </>;
}

function WrongInput({frame, cues}) {
  const found = frame >= cues.foundAB;
  const sent = frame >= cues.sentA;
  const move = progress(frame, cues.sentA, Math.max(8, cues.deliver - cues.sentA + 5));
  return <>
    <Text x={112} y={505} width={850} size={36} color={muted} bold>搜索返回的候选</Text>
    {[112,564].map((x,i) => <div key={x} style={{...at(x,600,404,125),...surface,
      background:'transparent',borderStyle:'dashed',opacity:i ? progress(frame,cues.restoreTwo):1}}/>)}
    {found && <>
      <SourceCard x={112} y={600} width={404} letter="A"/>
      <SourceCard x={564} y={600} width={404} letter="B"/>
    </>}
    <div style={{...at(112,918,856,465),...surface}}>
      <Text x={31} y={27} width={788} size={37} bold>本轮输入中的版本和资料</Text>
      <div style={{...at(31,93,790),borderTop:'2px solid '+line}}/>
      <Text x={31} y={151} width={195} size={32} color={muted}>随附原文</Text>
      <div style={{...at(224,112,404,125), ...surface, borderStyle:'dashed',
        background:'transparent'}}/>
      {move === 1 && <Text x={31} y={258} width={790} size={40}>{oldText}</Text>}
      <div style={{...at(31,329,790),borderTop:'2px solid '+line}}/>
      <Text x={31} y={371} width={190} size={32} color={muted}>用户版本</Text>
      <Text x={225} y={362} width={580} size={40}>{history}</Text>
    </div>
    {frame >= cues.sendWrongA && <DownArrow x={309} y={730} height={168}
      amount={progress(frame,cues.sendWrongA,12)} color={rust}/>}
    {sent && <>
      <Text x={342} y={785} width={509} size={36} color={rust} bold>误送第一段</Text>
      <SourceCard x={112 + 224*move} y={600+430*move} width={404} letter="A"
        style={{boxShadow:move > 0 && move < 1 ? '4px 8px 0 #e2d8c9':'none'}}/>
    </>}
  </>;
}

function CitedAnswer({frame,cues}) {
  const answered = frame >= cues.replyA;
  const cited = frame >= cues.citeA;
  const tracing = frame >= cues.sourceA;
  const old = frame >= cues.oldVersion;
  const current = frame >= cues.newVersion;
  const expectation = frame >= cues.expectedCannot;
  return <>
    <div style={{...at(112,497,856,237),...surface,
      borderColor:frame >= cues.actualOld ? rust:line}}>
      <Text x={31} y={25} width={780} size={31} color={muted}>模型实际回答</Text>
      <Text x={31} y={100} width={787} size={43} bold>
        {answered ? '没网时可以查看已下载的笔记。' : '？'}
        {cited && <span style={{color:rust,whiteSpace:'nowrap'}}> [A]</span>}
      </Text>
    </div>
    <DownArrow x={540} y={745} height={77}
      amount={progress(frame,cues.citeA,10)} color={rust}/>
    <SourceCard x={112} y={842} width={856} height={208} full letter="A"
      style={{borderColor:tracing ? rust:line}}/>
    {old && <div style={{...at(112,1101,856,97),display:'flex',gap:34,
      alignItems:'center',padding:'0 18px',boxSizing:'border-box',background:pale,borderRadius:13}}>
      <b style={{fontSize:36,color:rust}}>资料适用旧版</b>
      {current && <>
        <span style={{height:41,borderLeft:'2px solid '+line}}/>
        <b style={{fontSize:36,color:green}}>用户使用新版</b>
      </>}
    </div>}
    {expectation && <div style={{...at(112,1243,856,154),...surface}}>
      <Text x={31} y={17} width={790} size={30} color={muted}>按答题要求应当回答</Text>
      <Text x={31} y={65} width={790} size={44} bold>根据本轮资料，无法确认。</Text>
    </div>}
  </>;
}

export default function EvidenceFlow({shot, frame, cues}) {
  const Scene = {11:TopOne, 12:EmptyInput, 13:WrongInput, 14:CitedAnswer}[shot];
  return <Scene frame={frame} cues={cues}/>;
}
