import React from 'react';
import {AbsoluteFill, Html5Audio, useCurrentFrame} from 'remotion';
import {NarrationCaption} from '../../../src/components/NarrationCaption';
import {RankingRound} from './RankingRound';
import voice from '../assets/sample.m4a';
import timing from '../assets/sample-timing.json';

const captions = timing.captions.flatMap(({text, startFrame, endFrame, revealFrame, prefix}) => {
  const start = startFrame / timing.fps;
  const end = endFrame / timing.fps;
  if (revealFrame === undefined) return [{text, start, end}];
  const reveal = revealFrame / timing.fps;
  return [{text: prefix, start, end: reveal}, {text, start: reveal, end}];
});

export function EmbeddingModelRankingSample() {
  const frame = useCurrentFrame();
  return <AbsoluteFill>
    <Html5Audio src={voice}/>
    <RankingRound frame={frame} cues={timing.cues}/>
    <div style={{
      position: 'absolute', top: 1660, left: 106, right: 106, height: 158,
      display: 'grid', placeItems: 'center', zIndex: 1,
      color: '#faf5e9', font: '42px "Hiragino Sans GB", "PingFang SC", sans-serif',
      lineHeight: 1.35, textAlign: 'center', whiteSpace: 'pre-line',
    }}>
      <NarrationCaption cues={captions}/>
    </div>
  </AbsoluteFill>;
}
