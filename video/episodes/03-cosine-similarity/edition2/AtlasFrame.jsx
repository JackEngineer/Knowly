import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import timeline from '../assets/full-timeline.json';
import {DepthGrid} from './DepthGrid';

const ink = '#143e39';
const paper = '#f8f2e6';
const brass = '#dbb277';
const face = '"Hiragino Sans GB", "PingFang SC", sans-serif';
const serif = 'Georgia, "Songti SC", "STSong", serif';
const greenBand = {backgroundColor: ink};
const spacePalette = {
  '--space-ink': '#f5f0e5', '--space-muted': '#b6c3c0', '--space-teal': '#87dbca',
  '--space-red': '#ffa084', '--space-gold': '#e7be83', '--space-rule': '#62706e',
  '--space-surface': '#202725',
};
const gridBand = {
  backgroundColor: '#141414',
  backgroundImage: [
    'linear-gradient(to right, #3b3b3b 2px, transparent 2px)',
    'linear-gradient(to bottom, #3b3b3b 2px, transparent 2px)',
    'linear-gradient(to right, #303030 2px, transparent 2px)',
    'linear-gradient(to bottom, #303030 2px, transparent 2px)',
  ].join(', '),
  backgroundSize: '216px 216px, 216px 216px, 54px 54px, 54px 54px',
  backgroundPosition: '26px 26px',
};

const phrases = new Set(['右边三米', '前方四米', '右边六米', '前方八米', '向右三米',
  '负一', '六百四十', '零点九二三三', '升到了第二', '打开正文需要联网', '添加标签', '乘以二']);

function SpokenCaption({text, cue, frame}) {
  const spoken = cue?.anchors?.findLast(anchor =>
    phrases.has(anchor.text) && frame >= anchor.startFrame && text.includes(anchor.text));
  const term = spoken?.text ?? (cue?.id === 'decimal' ? '零点六' : null);
  if (!term) return text;
  const start = text.indexOf(term);
  return <>{text.slice(0, start)}<span style={{color: brass}}>{term}</span>{text.slice(start + term.length)}</>;
}

export function AtlasFrame({number, label, title, headingOpacity = 1, sceneFrame, captions, children, background = 'green'}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const shot = timeline.shots[Number(number) - 1];
  const globalFrame = shot.startFrame + sceneFrame;
  const caption = captions.find(c => frame >= Math.round(c.start * fps) && frame < Math.round(c.end * fps));
  const cue = caption && timeline.captions.find(c => globalFrame >= c.startFrame && globalFrame < c.endFrame);
  const step = Math.min(1, sceneFrame / 16);
  const depth = background === 'depth';
  const baseOnly = background === 'base';
  const blackGrid = background !== 'green';
  const band = depth || baseOnly ? {} : (blackGrid ? gridBand : greenBand);
  return <AbsoluteFill style={{backgroundColor: baseOnly ? '#101010' : depth ? '#090909' : paper,
    color: depth ? spacePalette['--space-ink'] : ink, fontFamily: face, ...(depth ? spacePalette : {})}}>
    {(depth || baseOnly) && <DepthGrid frame={globalFrame} fps={fps} opacity={baseOnly ? 0.34 : 1}/>}
    {baseOnly && <div style={{position:'absolute', top:350, bottom:295, left:28, right:28,
      backgroundColor:paper, borderRadius:6}}/>}
    <header style={{position: 'absolute', inset: '0 0 auto', height: 350, ...band, color: paper}}>
      <div style={{position:'absolute', left:80, right:80, top:43, display:'flex', justifyContent:'space-between', alignItems:'baseline'}}>
        <strong style={{font: `bold 49px ${serif}`, letterSpacing:-2}}>Knowly</strong>
        <span style={{fontSize:29, color:blackGrid ? '#e4e3df' : '#e7e8d7'}}>知识库实战学习　/　第 03 课</span>
      </div>
      {!depth && <div style={{position:'absolute', left:82, right:82, top:119, height:1, background:blackGrid ? '#585858' : '#638078'}}/>}
      <div style={{position:'absolute', left:82, top:151, color:brass, fontSize:33, fontWeight:650, opacity:headingOpacity}}>{label}</div>
      <div style={{position:'absolute', left:78, top:210, fontFamily:serif, fontSize:76, lineHeight:1.2, fontWeight:700,
        transform:`translateY(${(1-step)*7}px)`, opacity:headingOpacity}}>{title}</div>
      {!depth && !baseOnly && <div style={{position:'absolute', bottom:0, left:0, right:0, height:blackGrid ? 2 : 5, background:'#b79766'}}/>}
    </header>
    {children}
    <footer style={{position:'absolute', left:0, right:0, bottom:0, height:295, ...band, color:paper}}>
      <div style={{position:'absolute', left:82, right:82, top:35, minHeight:148, display:'grid',
        placeItems:'center', textAlign:'center', fontSize:48, lineHeight:1.43, fontWeight:520, textWrap:'balance'}}>
        {caption && <span><SpokenCaption text={caption.text} cue={cue} frame={globalFrame}/></span>}
      </div>
      <div style={{position:'absolute', left:82, right:82, bottom:51, display:'flex', alignItems:'center', gap:30}}>
        <div style={{display:'flex', flex:1, gap:7}}>
          {timeline.shots.map(s => <div key={s.number} style={{height:4, flex:s.endFrame-s.startFrame,
            background:s.number <= Number(number) ? brass : (blackGrid ? '#575757' : '#57706a')}}/>)}
        </div>
        <span style={{color:'#e1ddc9', font:'26px Georgia, serif', fontVariantNumeric:'tabular-nums'}}>{number} / 15</span>
      </div>
    </footer>
  </AbsoluteFill>;
}

export function GridFrame(props) {
  return <AtlasFrame {...props} background="grid"/>;
}

export function DepthFrame(props) {
  return <AtlasFrame {...props} background="depth"/>;
}

export function BaseFrame(props) {
  return <AtlasFrame {...props} background="base"/>;
}
