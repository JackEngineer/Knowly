import React from 'react';
import {AbsoluteFill, OffthreadVideo, useCurrentFrame} from 'remotion';
import sampleVideo from '../../../../dist/Knowly-第04课-Embedding模型-第07至08镜带声样片-v2.mp4';
import sample from '../assets/sample-timing.json';

export function ApprovedRanking() {
  const frame = useCurrentFrame();
  const {pauseStart, revealStart} = sample.cues;
  const remaining = revealStart - frame;
  const counting = frame >= pauseStart && frame < revealStart;
  const ratio = remaining / (revealStart - pauseStart);
  return <AbsoluteFill>
    <OffthreadVideo src={sampleVideo} style={{width: '100%', height: '100%'}}/>
    {counting && <svg viewBox="0 0 100 100" width="100" height="100"
      style={{position: 'absolute', left: 870, top: 1416}}>
      <circle cx="50" cy="50" r="44" fill="#e2ebe6" stroke="#c8d3c4" strokeWidth="5"/>
      <circle cx="50" cy="50" r="44" fill="none" stroke="#17685c" strokeWidth="5"
        pathLength="1" strokeDasharray={`${ratio} 1`} transform="rotate(-90 50 50)"/>
      <text x="50" y="68" textAnchor="middle" fill="#17685c"
        fontFamily="Georgia, serif" fontSize="55" fontWeight="bold">{Math.ceil(remaining / sample.fps)}</text>
    </svg>}
  </AbsoluteFill>;
}
