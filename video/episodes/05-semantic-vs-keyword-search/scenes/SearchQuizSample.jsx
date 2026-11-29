import React from 'react';
import {AbsoluteFill, Html5Audio, useCurrentFrame} from 'remotion';
import {NarrationCaption} from '../../../src/components/NarrationCaption';
import {QuizVisuals} from './QuizVisuals';
import firstVoice from '../assets/07-08.m4a';
import firstTiming from '../assets/07-08.json';
import secondVoice from '../assets/10-11.m4a';
import secondTiming from '../assets/10-11.json';

export const samples = {
  '07-08': {id: 'SemanticKeywordQuizOneSample', voice: firstVoice, timing: firstTiming},
  '10-11': {id: 'SemanticKeywordQuizTwoSample', voice: secondVoice, timing: secondTiming},
};

const captions = Object.fromEntries(Object.entries(samples).map(([name, {timing}]) => [
  name, timing.captions.map(({startFrame, endFrame, text}) => ({
    start: startFrame / timing.fps, end: endFrame / timing.fps, text,
  })),
]));

export function SearchQuizSample({name}) {
  const frame = useCurrentFrame();
  const {voice, timing} = samples[name];
  const shot = timing.shots.find(({from, durationFrames}) => frame >= from && frame < from + durationFrames);
  const countdown = frame >= timing.pauseStart && frame < timing.revealStart
    ? Math.ceil((timing.revealStart - frame) / timing.fps)
    : null;

  return <AbsoluteFill>
    <Html5Audio src={voice}/>
    <QuizVisuals shot={shot.shot} frame={frame - shot.from} cues={shot.cues} countdown={countdown}/>
    <div data-caption style={{
      position: 'absolute', top: 1660, left: 66, right: 66, height: 158,
      display: 'grid', placeItems: 'center', boxSizing: 'border-box', padding: '0 30px',
      border: '1px solid #3a4b40', borderRadius: 19, background: '#151d1a',
      color: '#faf5e9', font: '42px "Hiragino Sans GB", "PingFang SC", sans-serif',
      lineHeight: 1.35, textAlign: 'center', whiteSpace: 'pre-line',
    }}>
      <NarrationCaption cues={captions[name]}/>
    </div>
  </AbsoluteFill>;
}
