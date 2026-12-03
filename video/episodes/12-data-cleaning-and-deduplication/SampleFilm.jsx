import React from 'react';
import {Audio, Sequence, useCurrentFrame} from 'remotion';
import {EvidenceScene} from './Scene';
import story from './story.json';

export function NarratedShot({shot, gridFrame}) {
  const frame = useCurrentFrame();
  const {id, from, events, pause, cues} = shot;
  const step = frame >= events.third ? 2 : frame >= events.second ? 1 : 0;
  const caption = cues.find(cue => frame >= cue.from && frame < cue.to)?.text;
  return <EvidenceScene shot={story[id - 1]} step={step} caption={caption}
    motion={{frame, events, pause}} gridFrame={gridFrame ?? from + frame}/>;
}

export function SampleFilm({sample, audio}) {
  return <>
    {sample.shots.map(shot => <Sequence key={shot.id} from={shot.from}
      durationInFrames={shot.length} layout="none">
      <NarratedShot shot={shot}/>
    </Sequence>)}
    {audio && <Audio src={audio}/>}
  </>;
}
