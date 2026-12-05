import React from 'react';
import {Audio, Composition, OffthreadVideo, Sequence} from 'remotion';
import {NarratedShot} from './Samples';
import restoration from '../../../dist/样片/第13课/Knowly-第13课-恢复步骤与期限-带声样片.mp4';
import practice from '../../../dist/样片/第13课/Knowly-第13课-离线附件判断-带声样片.mp4';
import narration from './lesson-liufei.m4a';
import timing from './full-timing.json';

const videoByKind = {restoration, practice};
const approved = timing.samples.map(clip => ({...clip, src: videoByKind[clip.kind]}));

function FullFilm({timing, approvedClips, audio}) {
  return <>
    {timing.shots.filter(shot => !approvedClips.some(clip =>
      shot.from >= clip.from && shot.from + shot.length <= clip.from + clip.frames))
      .map(shot => <Sequence key={shot.id} from={shot.from} durationInFrames={shot.length} layout="none">
        <NarratedShot shot={shot} practice={timing.practice} validateLayout/>
      </Sequence>)}
    {approvedClips.map(clip => <Sequence key={clip.kind} from={clip.from}
      durationInFrames={clip.frames} layout="none"><OffthreadVideo src={clip.src} muted/></Sequence>)}
    {audio && <Audio src={audio}/>}
  </>;
}

export function ChunkingFullComposition() {
  return <Composition id="Knowly13Full" component={FullFilm} width={1080} height={1920}
    fps={timing.fps} durationInFrames={timing.frames}
    defaultProps={{timing, approvedClips: approved, audio: narration}}/>;
}
