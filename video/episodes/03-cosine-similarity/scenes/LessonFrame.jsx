import React from 'react';
import {AbsoluteFill} from 'remotion';
import {NarrationCaption} from '../../../src/components/NarrationCaption';

export function LessonFrame({number, title, label, captions, headingOpacity = 1, children}) {
  return <AbsoluteFill style={{
    backgroundColor: '#faf5e9', color: '#1a342e',
    fontFamily: '"Hiragino Sans GB", "PingFang SC", sans-serif',
  }}>
    <header style={{position: 'absolute', top: 66, left: 82, right: 82}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 26}}>
        <strong style={{fontFamily: 'Georgia, serif', fontSize: 52}}>Knowly</strong>
        <div style={{flex: 1, height: 2, background: '#c8d3c4'}}/>
        <span style={{fontSize: 29, color: '#51685e'}}>知识库实战学习　/　第 03 课</span>
      </div>
      <div style={{marginTop: 47, opacity: headingOpacity, color: '#b44527', fontSize: 35, fontWeight: 650}}>{label}</div>
      <div style={{marginTop: 12, opacity: headingOpacity, fontFamily: '"Songti SC", "STSong", serif', fontSize: 77,
        fontWeight: 700, lineHeight: 1.18}}>{title}</div>
      <div style={{marginTop: 21, opacity: headingOpacity, width: 144, height: 5, background: '#b44527'}}/>
    </header>
    {children}
    <div style={{position: 'absolute', left: 82, right: 82, top: 1626,
      borderTop: '2px solid #c8d3c4', paddingTop: 62, textAlign: 'center',
      fontSize: 43, lineHeight: 1.42, fontWeight: 500, textWrap: 'balance'}}>
      <NarrationCaption cues={captions}/>
    </div>
    <div style={{position: 'absolute', right: 83, bottom: 57, color: '#51685e', fontSize: 26}}>
      {number} / 15
    </div>
  </AbsoluteFill>;
}
