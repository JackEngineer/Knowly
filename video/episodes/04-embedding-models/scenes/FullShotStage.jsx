import React from 'react';
import {AbsoluteFill} from 'remotion';
import {DepthGrid} from '../../03-cosine-similarity/edition2/DepthGrid';
import {LessonPaper} from './RankingRound';
import {headings} from '../lesson-timeline.mjs';

const sans = '"Hiragino Sans GB", "PingFang SC", sans-serif';
export {cueFrame} from '../speech-cues.mjs';

export function FullShotStage({shot, globalFrame, fps, subtitle, children}) {
  const [section, title] = headings[shot - 1];
  return <AbsoluteFill style={{background: '#141a19', color: '#1a342e', fontFamily: sans}}>
    <DepthGrid frame={globalFrame} fps={fps} opacity={0.48}/>
    <LessonPaper section={section} title={title}/>
    {children}
    <div style={{position: 'absolute', left: 66, right: 66, top: 1660, height: 158,
      boxSizing: 'border-box', borderRadius: 19, border: '2px solid #3a4b40',
      background: '#151d1a', color: '#faf5e9', display: 'grid', placeItems: 'center',
      padding: '0 36px', textAlign: 'center', fontSize: 42, lineHeight: 1.35, whiteSpace: 'pre-line'}}>
      {subtitle}
    </div>
    <div style={{position: 'absolute', right: 92, top: 1844, color: '#c7cfc2', fontSize: 27}}>
      {String(shot).padStart(2, '0')} / 16
    </div>
  </AbsoluteFill>;
}
