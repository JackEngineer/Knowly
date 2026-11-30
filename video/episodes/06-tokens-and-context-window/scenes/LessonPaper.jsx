import React from 'react';
import {AbsoluteFill} from 'remotion';
import {DepthGrid} from '../../03-cosine-similarity/edition2/DepthGrid';

const ink = '#203c34', teal = '#17685c', rust = '#a54024';
const paper = '#faf5e9', muted = '#52695f', rule = '#c9d3c4';
const sans = '"Hiragino Sans GB", "PingFang SC", sans-serif';
const serif = '"Songti SC", "Songti TC", "STSong", serif';
const at = (left, top, width, height) => ({position: 'absolute', left, top, width, height});

export default function LessonPaper({frame, fps, shot, section, heading, showLesson=true,
  lessonNumber='06', totalShots=18, caption, children}) {
  return <AbsoluteFill style={{fontFamily: sans, color: ink, fontVariantNumeric:'tabular-nums',
    background: '#141a19'}}>
    <DepthGrid frame={frame} fps={fps} opacity={0.48}/>
    <div style={{...at(46, 45, 978, 1543), background: paper, borderRadius: 13,
      boxShadow: '5px 9px 0 #0d1712', border:'2px solid #dfdcca'}}/>
    <div style={{...at(90, 80), fontFamily:'Georgia, serif', fontWeight: 700, fontSize: 55}}>Knowly</div>
    <div style={{...at(322, 116, 251), borderTop:'2px solid ' + rule}}/>
    <div style={{...at(580, 94, 399), textAlign:'right', fontSize: 30, color: muted,
      fontWeight: 650}}>知识库实战学习{showLesson ? '  /  第 ' + lessonNumber + ' 课' : ''}</div>
    <div style={{...at(92, 181), fontSize: 34, fontWeight: 650, color: shot === 10 ? rust : teal}}>
      {section}
    </div>
    <div style={{...at(88, 238, 914), fontFamily: serif, fontWeight: 700, fontSize: 72, whiteSpace:'nowrap'}}>
      {heading}
    </div>
    {heading && <div style={{...at(93, 353, 132, 6), background: rust}}/>}
    {children}
    <div data-caption style={{...at(74, 1623, 932, 195), display:'flex', alignItems:'center',
      justifyContent:'center', textAlign:'center', color:'#fff9eb', fontSize: 44,
      lineHeight: 1.48, whiteSpace:'pre-line', overflowWrap:'anywhere'}}>
      {caption}
    </div>
    <div style={{...at(90, 1844, 899), borderTop:'2px solid #536457'}}/>
    <div style={{...at(790, 1861, 193), textAlign:'right', color:'#d1dccb', fontSize: 27}}>
      {String(shot).padStart(2,'0')} / {totalShots}
    </div>
  </AbsoluteFill>;
}
