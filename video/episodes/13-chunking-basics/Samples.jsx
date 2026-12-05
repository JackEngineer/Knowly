import React, {useLayoutEffect} from 'react';
import {Audio, Composition, Sequence, useCurrentFrame} from 'remotion';
import {ChunkingScene} from './Scene';
import {checkLayout} from './check-layout';
import story from './story.json';
import timing from './sample-timing.json';
import restorationAudio from './restoration.m4a';
import practiceAudio from './practice.m4a';

const audioByKind = {restoration: restorationAudio, practice: practiceAudio};

export function NarratedShot({shot, practice, validateLayout = false}) {
  const frame = useCurrentFrame();
  const caption = shot.cues.find(cue => frame >= cue.from && frame < cue.to)?.text;
  const gridFrame = (shot.gridFrom ?? shot.from) + frame;
  const step = frame >= shot.events.third ? 2 : frame >= shot.events.second ? 1
    : frame >= shot.events.first ? 0 : -1;
  useLayoutEffect(() => {
    if (validateLayout) checkLayout(shot.id, Math.max(0, step));
  }, [shot.id, step, caption, validateLayout]);
  if (shot.id === 11 && frame < shot.events.first) {
    return <ChunkingScene shot={story[9]} step={2}
      caption={caption} gridFrame={gridFrame} practice={practice}/>;
  }
  const scene = shot.id === 11 && frame < shot.events.second
    ? {...story[10], heading: '回到两段原文'} : story[shot.id - 1];
  return <ChunkingScene shot={scene} step={step} caption={caption}
    gridFrame={gridFrame} practice={practice}/>;
}

function SampleFilm({sample, practice, audio}) {
  return <>
    {sample.shots.map(shot => <Sequence key={shot.id} from={shot.from} durationInFrames={shot.length}
      layout="none"><NarratedShot shot={shot} practice={practice}/></Sequence>)}
    {audio && <Audio src={audio}/>}
  </>;
}

export function ChunkingSamples() {
  return Object.entries(timing.samples).map(([kind, sample]) =>
    <Composition key={kind} id={`Knowly13-${kind}`} component={SampleFilm}
      width={1080} height={1920} fps={timing.fps} durationInFrames={sample.frames}
      defaultProps={{sample, practice: timing.practice, audio: audioByKind[kind]}}/>);
}
