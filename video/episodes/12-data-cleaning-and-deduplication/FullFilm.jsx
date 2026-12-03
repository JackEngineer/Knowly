import React from 'react';
import {Audio, Composition, OffthreadVideo, Sequence, useCurrentFrame} from 'remotion';
import {NarratedShot} from './SampleFilm';
import timing from './full-timing.json';
import approved from './approved-samples.json';
import narration from './lesson-liufei.m4a';
import merge from '../../../dist/样片/第12课/Knowly-第12课-版本遮挡与误合并-带声样片.mp4';
import practice from '../../../dist/样片/第12课/Knowly-第12课-导出规定判断-带声样片.mp4';

const sources = {merge, practice};
const clips = approved.map(clip => {
  const first = timing.shots[clip.first - 1];
  const last = timing.shots[clip.last - 1];
  return {...clip, from: first.from, length: last.from + last.length - first.from};
});
const newShots = timing.shots.filter(shot => !clips.some(clip => clip.first <= shot.id && shot.id <= clip.last));

// 两个已审片段都从网格的第零帧开始。中间四镜轻微调整网格速度，在第二段片头正好接上同一相位。
function gridTime(frame) {
  const [first, second] = clips;
  if (frame < first.from) return frame - first.from;
  if (frame >= second.from) return frame - second.from;
  const start = first.from + first.length;
  const duration = second.from - start;
  const cycle = timing.fps * 5.5;
  const endPhase = Math.round((first.length + duration) / cycle) * cycle;
  return first.length + (frame - start) * (endPhase - first.length) / duration;
}

function FullFilm() {
  const frame = useCurrentFrame();
  return <>
    {newShots.map(shot => <Sequence key={shot.id} name={'第 ' + shot.id + ' 镜'}
      from={shot.from} durationInFrames={shot.length} layout="none">
      <NarratedShot shot={shot} gridFrame={gridTime(frame)}/>
    </Sequence>)}
    {clips.map(clip => <Sequence key={clip.kind} name={'已审样片 · 第 ' + clip.first + '–' + clip.last + ' 镜'}
      from={clip.from} durationInFrames={clip.length} layout="none">
      <OffthreadVideo src={sources[clip.kind]} muted/>
    </Sequence>)}
    <Audio src={narration}/>
  </>;
}

export function CleaningFullComposition() {
  return <Composition id="Knowly12Full" component={FullFilm}
    fps={timing.fps} width={1080} height={1920} durationInFrames={timing.frames}/>;
}
