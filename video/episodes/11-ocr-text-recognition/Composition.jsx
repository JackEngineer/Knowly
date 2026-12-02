import React from 'react';
import {Audio, Composition, Sequence, useCurrentFrame, useVideoConfig} from 'remotion';
import LessonPaper from '../06-tokens-and-context-window/scenes/LessonPaper';
import {Lesson11Visuals} from './Visuals';
import timing from './timing.json';
import reversalVoice from './reversal.m4a';
import practiceVoice from './practice.m4a';

const TITLES = {
  4: ['纯图像 PDF · 实测', '看得到字，却取不到文字'],
  5: ['清晰图 · OCR 实测', '先取图片，再做 OCR'],
  6: ['同页变模糊 · 猜题', '模糊后，还能认对吗？'],
  7: ['模糊图 · OCR 实测', '模糊图的识别结果'],
  11: ['换材料 · 假设练习', '换页练习，哪个字决定答案'],
  12: ['练习答案', '对照原图，核对答案'],
};

function Shot({shot, timelineFrame}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const [section, heading] = TITLES[shot.id];
  const caption = shot.cues.find(({from, to}) => from <= frame && frame < to)?.text
    ?? (shot.pauseFrames > 0 && frame >= shot.speechEnd ? shot.cues.at(-1).text : undefined);
  return <LessonPaper frame={timelineFrame} fps={fps} shot={shot.id} lessonNumber="11" totalShots={12}
    section={section} heading={heading} caption={caption}>
    <Lesson11Visuals shot={shot.id} frame={frame} cues={{...shot.events, hold: shot.speechEnd}} ocr={timing.ocr}/>
  </LessonPaper>;
}

function Lesson11Sample({kind}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {shots} = timing[kind];
  return <>
    {shots.map(shot => <Sequence key={shot.id} from={shot.from} durationInFrames={shot.length}
      premountFor={fps} layout="none">
      <Shot shot={shot} timelineFrame={frame}/>
    </Sequence>)}
    <Audio src={kind === 'reversal' ? reversalVoice : practiceVoice}/>
  </>;
}

export function Lesson11SampleCompositions() {
  return <>
    <Composition id="Knowly11OcrReversalSample" component={Lesson11Sample} defaultProps={{kind: 'reversal'}}
      width={1080} height={1920} fps={timing.reversal.fps} durationInFrames={timing.reversal.durationInFrames}/>
    <Composition id="Knowly11OcrPracticeSample" component={Lesson11Sample} defaultProps={{kind: 'practice'}}
      width={1080} height={1920} fps={timing.practice.fps} durationInFrames={timing.practice.durationInFrames}/>
  </>;
}
