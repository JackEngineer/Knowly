import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {NarrationCaption} from '../../../src/components/NarrationCaption';
import './coordinate-sample.css';

export function LessonFrame({audio, cues, children}) {
  return <AbsoluteFill className="k2-sample">
    {audio}
    <div className="k2-masthead"><b>Knowly</b><i/><span>知识库实战学习 · 第 02 课</span></div>
    <div className="k2-stage">{children}</div>
    <div className="k2-caption-rule" aria-hidden="true"/>
    <NarrationCaption cues={cues} className="k2-captions"/>
  </AbsoluteFill>;
}

export function sceneCueTiming(cues, {start, end}) {
  const offsets = cues.filter((cue) => cue.start >= start && cue.start < end)
    .map((cue) => [cue.id, cue.start - start]);
  return {...Object.fromEntries(offsets), sceneEnd: end - start};
}

export function Reveal({at, children, className = '', drift = 18}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const visible = interpolate(frame / fps, [at, at + 0.42], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  return <div className={className} style={{opacity: visible, translate: `0 ${(1 - visible) * drift}px`}}>
    {children}
  </div>;
}

export function Heading({label, children}) {
  return <header className="k2-heading">
    <div>{label}</div>
    <h1>{children}</h1>
  </header>;
}
