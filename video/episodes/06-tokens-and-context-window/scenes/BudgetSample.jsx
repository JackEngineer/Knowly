import React from 'react';
import {AbsoluteFill, Easing, Html5Audio, interpolate, useCurrentFrame} from 'remotion';
import {DepthGrid} from '../../03-cosine-similarity/edition2/DepthGrid';
import timing from '../assets/sample.json';
import voice from '../assets/sample.m4a';

const {cues} = timing;
const ink = '#203c34';
const teal = '#17685c';
const rust = '#a54024';
const mint = '#cee4d7';
const peach = '#f4ddcd';
const paper = '#faf5e9';
const sheet = '#fffcf5';
const muted = '#52695f';
const rule = '#c9d3c4';
const sans = '"Hiragino Sans GB", "PingFang SC", sans-serif';
const serif = '"Songti SC", "Songti TC", "STSong", serif';
const panel = {boxSizing: 'border-box', background: sheet, border: '2px solid ' + rule, borderRadius: 16};
const at = (left, top, width, height) => ({position: 'absolute', left, top, width, height});
const reveal = (frame, start, length = 9) => interpolate(frame,
  [start, start + length], [0, 1],
  {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});

const lines = [
  {label: '规则', value: '只根据资料回答。资料不足就说无法确认。', cue: 'rule'},
  {label: '上一轮', value: '我用的是新版笔记应用。', cue: 'history'},
  {label: '问题', value: '没网时能打开笔记正文吗？', cue: 'question'},
];

function SourceText({frame}) {
  const active = lines.filter(({cue}) => frame >= cues[cue]).length - 1;
  return <div style={{...at(96, 417, 888, 416), ...panel}}>
    <div style={{...at(34, 24, 800), color: muted, fontSize: 31, fontWeight: 650}}>本轮纯文本</div>
    <div style={{...at(35, 85, 816), borderTop: '2px solid ' + rule}}/>
    {lines.map(({label, value, cue}, i) => {
      const progress = reveal(frame, cues[cue], 7);
      const focused = i === active && frame < cues.joinLines;
      return <div key={cue} style={{...at(27, 103 + 94*i, 829, 84),
        display: 'flex', alignItems: 'center', padding: '0 9px',
        borderLeft: '5px solid ' + (focused ? teal : 'transparent'),
        background: focused ? '#edf3e9' : 'transparent', borderRadius: 5}}>
        <span style={{fontSize: 30, color: muted, minWidth: 115}}>{label}：</span>
        <span style={{fontSize: 35, fontWeight: 550, color: ink,
          opacity: progress, transform: 'translateX(' + (1-progress)*12 + 'px)'}}>{value}</span>
      </div>;
    })}
  </div>;
}

function SourceDocuments({frame}) {
  return <div style={at(96, 444, 888, 368)}>
    <div style={{fontSize: 35, fontWeight: 650, color: muted}}>现在加入三段原文</div>
    <div style={{display: 'flex', gap: 18, marginTop: 43}}>
      {['旧版说明', '新版说明', '标签说明'].map((label, i) => {
        const enter = reveal(frame, timing.shot10Start + i*3, 12);
        return <div key={label} style={{...panel, width: 284, height: 178,
          padding: '26px 23px', boxShadow: '5px 6px 0 #ded7c8', opacity: enter,
          transform: 'translateY(' + (1-enter)*26 + 'px)'}}>
          <div style={{width: 43, height: 4, background: muted, marginBottom: 17}}/>
          <div style={{fontSize: 40, fontWeight: 650}}>{label}</div>
          <div style={{background: rule, height: 3, width: '78%', marginTop: 18}}/>
        </div>;
      })}
    </div>
    <div style={{fontSize: 30, marginTop: 34, color: muted}}>与规则、上一轮和问题合在一起计数</div>
  </div>;
}

const tickX = (v) => 6 + v * 8.88;
function Segment({from, to, fill}) {
  return <rect x={tickX(from)} y="105" width={Math.max(0,tickX(to)-tickX(from))}
    height="116" fill={fill}/>;
}
function Legend({x, value, label, color}) {
  return <g textAnchor="middle" fill={color}>
    <text x={tickX(x)} y="158" fontSize="50" fontWeight="750">{value}</text>
    <text x={tickX(x)} y="203" fontSize="31" fontWeight="600">{label}</text>
  </g>;
}

function Capacity({frame, second}) {
  const baseKnown = frame >= cues.base37;
  const showLimit = frame >= cues.budget75;
  const adding = second && frame >= cues.all82;
  const occupied = second ? 37 + 45*reveal(frame, cues.all82, 12)
    : 37*reveal(frame, cues.base37, 10);
  const availableShown = !second && frame >= cues.result38;
  const remainingShown = second && frame >= cues.result18;
  const limitFocus = !second && frame >= cues.budget75;
  const over = frame >= cues.short7;

  return <svg viewBox="0 0 900 360" style={at(90, 870, 900, 360)} role="img"
      aria-label="同一个一百 Token 教学窗口的输入与生成容量">
    <text x="6" y="42" fill={muted} fontSize="36" fontWeight="650">教学窗口 100 Token</text>
    {second && frame >= cues.reserve25 && <g>
      <text x={tickX(87.5)} y="30" fill="#865625" textAnchor="middle"
        fontSize="32" fontWeight="650">原预留 25</text>
      <path d={`M ${tickX(75)} 60 v-14 H ${tickX(100)} v14`}
        stroke="#b7813e" strokeWidth="4" fill="none"/>
    </g>}
    {showLimit && <g>
      <text x={tickX(75)-14} y="75" fill={limitFocus ? teal : rust}
        textAnchor="end" fontSize="30" fontWeight="650">输入预算 75</text>
      <path d={`M ${tickX(75)-7} 68 L ${tickX(75)} 68 L ${tickX(75)} 99`}
        stroke={limitFocus ? teal : rust} strokeWidth="3" fill="none"/>
    </g>}
    <Segment from={0} to={100} fill="#e6e8dd"/>
    {(!second || !adding) && <Segment from={75} to={100} fill={peach}/>}
    {(!second || !adding) && <Legend x={87.5} value="25" label="生成预留" color={rust}/>}
    {availableShown && <Segment from={37} to={75} fill={mint}/>}
    {remainingShown && <Segment from={82} to={100} fill={peach}/>}
    <Segment from={0} to={occupied} fill={teal}/>
    {baseKnown && !adding && <Legend x={18.5} value="37" label="基础输入" color={sheet}/>}
    {availableShown && <Legend x={56} value="38" label="还可加资料" color={ink}/>}
    {adding && <Legend x={41} value="82" label="整份输入" color={sheet}/>}
    {second && frame >= cues.ask18 &&
      <Legend x={91} value={remainingShown ? '18' : '？'} label="留给生成" color={rust}/>}
    <rect x={tickX(0)} y="105" width="888" height="116" fill="none" stroke={ink} strokeWidth="2"/>
    {showLimit && <line x1={tickX(75)} x2={tickX(75)} y1="98" y2="230"
      stroke={adding ? '#cf8e65' : '#809f92'} strokeWidth="3.5" strokeDasharray="7 6"/>}
    {Array.from({length: 21}, (_, i) => <line key={i} x1={tickX(i*5)} x2={tickX(i*5)}
      y1="226" y2={i%5===0 ? 244 : 236} stroke={muted} strokeWidth="2"/>)}
    <text x={tickX(0)} y="280" fill={muted} fontSize="29">0</text>
    <text x={tickX(100)} y="280" fill={muted} fontSize="29" textAnchor="end">100</text>
    {availableShown && <path d={`M ${tickX(37)} 250 v17 H ${tickX(75)} v-17`}
      stroke={teal} strokeWidth="5" fill="none"/>}
    {remainingShown && <path d={`M ${tickX(82)} 97 v-18 H ${tickX(100)} v18`}
      stroke={rust} strokeWidth="5" fill="none"/>}
    {over && <g stroke={rust} fill="none" strokeWidth="4">
      <path d={`M ${tickX(75)} 276 v19 H ${tickX(82)} v-19`}/>
      <text x={tickX(78.5)} y="338" fontSize="31" fontWeight="650" textAnchor="middle"
        stroke="none" fill={rust}>少 7 个</text>
    </g>}
  </svg>;
}

function Calculation({frame, second}) {
  const active = frame >= (second ? cues.calc18 : cues.calc38);
  const known = frame >= (second ? cues.result18 : cues.result38);
  const focus = second ? rust : teal;
  const label = second ? '留给生成的余量' : '整份输入还可增加';
  const untouched = !second && frame < cues.joinLines;
  const heading = second ? '三段资料全部放入后' : '加入资料前';
  const answer = known ? second ? '18' : '38' : '？';
  const pop = reveal(frame, second ? cues.result18 : cues.result38, 7);

  return <div style={{...at(96, 1233, 888, 281), ...panel, borderLeft: '8px solid ' + focus,
    padding: '25px 38px', color: ink}}>
    <div style={{fontSize: 32, color: muted}}>{heading}</div>
    <div style={{display: 'flex', alignItems: 'baseline', gap: 22, marginTop: 7,
      fontVariantNumeric: 'tabular-nums', fontFamily: 'Georgia, ' + serif,
      lineHeight: 1.2, minHeight: 111}}>
      {active ? <><span style={{fontSize: 72}}>{second ? '100 − 82 =' : '75 − 37 ='}</span>
        <b style={{fontSize: 92, color: focus,
          transform: known ? `scale(${1+.055*(1-pop)})` : undefined}}>{answer}</b></> :
        <span style={{fontSize: 61, color: focus, marginTop: 13}}>
          {untouched ? '还没有加入资料' : second ? '给回答还能留多少？' : '资料还能增加多少？'}
        </span>}
    </div>
    <div style={{fontSize: 35, fontWeight: 650, marginTop: 9, color: focus}}>
      {active || second ? label + ' · Token' : '规则、上一轮、问题'}
    </div>
  </div>;
}

export default function BudgetSample() {
  const frame = useCurrentFrame();
  const second = frame >= timing.shot10Start;
  const caption = timing.captions.find(({start, end}) => frame >= start && frame < end);
  return <AbsoluteFill style={{fontFamily: sans, color: ink, fontVariantNumeric:'tabular-nums',
    background: '#141a19'}}>
    <Html5Audio src={voice}/>
    <DepthGrid frame={frame} fps={timing.fps} opacity={0.48}/>
    <div style={{...at(46, 45, 978, 1543), background: paper, borderRadius: 13,
      boxShadow: '5px 9px 0 #0d1712', border:'2px solid #dfdcca'}}/>
    <div style={{...at(90, 80), fontFamily:'Georgia, serif', fontWeight: 700, fontSize: 55}}>Knowly</div>
    <div style={{...at(322, 116, 251), borderTop:'2px solid ' + rule}}/>
    <div style={{...at(580, 94, 399), textAlign:'right', fontSize: 30, color: muted,
      fontWeight: 650}}>知识库实战学习  /  第 06 课</div>
    <div style={{...at(92, 181), fontSize: 34, fontWeight: 650, color: second ? rust : teal}}>
      {second ? '生成余量' : '输入预算'}
    </div>
    <div style={{...at(88, 238, 914), fontFamily: serif, fontWeight: 700, fontSize: 72}}>
      {second ? '三段原文都放进去' : '加资料前还剩多少？'}
    </div>
    <div style={{...at(93, 353, 132, 6), background: rust}}/>
    {second ? <SourceDocuments frame={frame}/> : <SourceText frame={frame}/>}
    <Capacity frame={frame} second={second}/>
    <Calculation frame={frame} second={second}/>
    <div data-caption style={{...at(74, 1623, 932, 195), display:'flex', alignItems:'center',
      justifyContent:'center', textAlign:'center', color:'#fff9eb', fontSize: 44,
      lineHeight: 1.48, whiteSpace:'pre-line', overflowWrap:'anywhere'}}>
      {caption?.text}
    </div>
    <div style={{...at(90, 1844, 899), borderTop:'2px solid #536457'}}/>
    <div style={{...at(790, 1861, 193), textAlign:'right', color:'#d1dccb', fontSize: 27}}>
      {second ? '10' : '09'} / 18
    </div>
  </AbsoluteFill>;
}
