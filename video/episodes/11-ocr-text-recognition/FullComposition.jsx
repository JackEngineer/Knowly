import React from 'react';
import {Audio, Composition, OffthreadVideo, Sequence, useCurrentFrame} from 'remotion';
import LessonPaper from '../06-tokens-and-context-window/scenes/LessonPaper';
import {Lesson11FullVisuals} from './FullVisuals';
import timing from './full-timing.json';
import narration from './lesson-liufei.m4a';
import reversal from '../../../dist/样片/第11课/Knowly-第11课-OCR识别对照-带声样片.mp4';
import practice from '../../../dist/样片/第11课/Knowly-第11课-续费核对练习-带声样片.mp4';

const TITLES = {
  1: ['扫描件里的字', '扫描页里的字，怎么读？'],
  2: ['认识 OCR', 'OCR 把图片里的字认出来'],
  3: ['先看原件', '先把原文读清楚'],
  8: ['沿出处核对', '沿出处翻回清晰原件'],
  9: ['回答用户', '回答用户，并把出处存下来'],
  10: ['读取与核对', '先试取字，再核对关键内容'],
  12: ['续费核对', '这句续费答复，该怎么改？'],
};
const {fps, shots} = timing;
const [reversalFrom, practiceFrom] = [4, 11].map(id => shots.find(shot => shot.id === id).from);
const reversalEnd = shots.find(shot => shot.id === 7).to;
const practiceLength = shots.find(shot => shot.id === 11).length;
const reversalLength = reversalEnd - reversalFrom;
const bridgeLength = practiceFrom - reversalEnd;
const gridCycle = fps * 5.5;
const bridgeEndPhase = Math.round((reversalLength + bridgeLength) / gridCycle) * gridCycle;

function NewShot({shot, timelineFrame}) {
  const frame = useCurrentFrame();
  const [section, heading] = TITLES[shot.id];
  const caption = shot.cues.find(({from, to}) => from <= frame && frame < to)?.text;
  // Match both preserved clips' grid position when crossing into or out of the new shots.
  const gridFrame = timelineFrame < reversalFrom ? timelineFrame - reversalFrom
    : timelineFrame >= practiceFrom ? timelineFrame - practiceFrom
      : reversalLength + (timelineFrame - reversalEnd) * (bridgeEndPhase - reversalLength) / bridgeLength;
  return <LessonPaper frame={gridFrame} fps={fps} shot={shot.id} lessonNumber="11" totalShots={12}
    section={section} heading={heading} caption={caption}>
    <Lesson11FullVisuals shot={shot.id} frame={frame} cues={shot.events} ocr={timing.ocr}/>
  </LessonPaper>;
}

function FullLesson() {
  const frame = useCurrentFrame();
  return <>
    {shots.filter(shot => Object.hasOwn(TITLES, shot.id)).map(shot => <Sequence key={shot.id}
      name={`第 ${shot.id} 镜`} from={shot.from} durationInFrames={shot.length} layout="none">
      <NewShot shot={shot} timelineFrame={frame}/>
    </Sequence>)}
    <Sequence name="第 04–07 镜 · 已审样片" from={reversalFrom} durationInFrames={reversalLength} layout="none">
      <OffthreadVideo src={reversal} muted/>
    </Sequence>
    <Sequence name="第 11 镜 · 已审样片" from={practiceFrom}
      durationInFrames={practiceLength} layout="none">
      <OffthreadVideo src={practice} muted/>
    </Sequence>
    <Audio src={narration}/>
  </>;
}

export function Lesson11FullComposition() {
  return <Composition id="Knowly11OcrFull" component={FullLesson}
    width={1080} height={1920} fps={fps} durationInFrames={timing.durationInFrames}/>;
}
