import React from 'react';
import {Html5Audio, useCurrentFrame} from 'remotion';
import LessonPaper from '../../06-tokens-and-context-window/scenes/LessonPaper';
import timing from '../assets/sample.json';
import voice from '../assets/sample.m4a';
import EvidenceFlow from './EvidenceFlow';

const headings = {
  11: ['第一次对照', '如果只取第一段'],
  12: ['第一次对照', '没有原文，怎样回答？'],
  13: ['第二次对照', '搜到两段，送出哪段？'],
  14: ['第二次对照', '引用适用于谁？'],
};

export default function RagEvidenceSample() {
  const frame = useCurrentFrame();
  const {shot} = timing.shots.find(s => frame >= s.from && frame < s.from + s.durationInFrames);
  const [section, heading] = headings[shot];
  const caption = timing.captions.find(c => frame >= c.startFrame && frame < c.endFrame);
  return <LessonPaper frame={frame} fps={timing.fps} lessonNumber="07" totalShots={17}
    shot={shot} section={section} heading={heading} caption={caption?.text}>
    <Html5Audio src={voice}/>
    <EvidenceFlow shot={shot} frame={frame} cues={timing.cues}/>
  </LessonPaper>;
}
