import React from 'react';
import {AbsoluteFill, Html5Audio, Sequence, useCurrentFrame} from 'remotion';
import voices from '../assets/full-voice/voice.json';
import sample from '../assets/sample-timing.json';
import {buildTimeline} from '../lesson-timeline.mjs';
import {ApprovedRanking} from './ApprovedRanking';
import {FullShotStage} from './FullShotStage';
import {OpeningScenes} from './OpeningScenes';
import {ClosingScenes} from './ClosingScenes';

import take01 from '../assets/full-voice/01.m4a';
import take02 from '../assets/full-voice/02.m4a';
import take03 from '../assets/full-voice/03.m4a';
import take04 from '../assets/full-voice/04.m4a';
import take05 from '../assets/full-voice/05.m4a';
import take06 from '../assets/full-voice/06.m4a';
import take09 from '../assets/full-voice/09.m4a';
import take10 from '../assets/full-voice/10.m4a';
import take11 from '../assets/full-voice/11.m4a';
import take12 from '../assets/full-voice/12.m4a';
import take13 from '../assets/full-voice/13.m4a';
import take14 from '../assets/full-voice/14.m4a';
import take15 from '../assets/full-voice/15.m4a';
import take16 from '../assets/full-voice/16.m4a';

const voiceAssets = {
  '01': take01, '02': take02, '03': take03, '04': take04, '05': take05, '06': take06, '09': take09,
  '10': take10, '11': take11, '12': take12, '13': take13, '14': take14, '15': take15, '16': take16,
};
export const lesson = buildTimeline(voices, sample);

function NarratedShot({shot}) {
  const frame = useCurrentFrame();
  const {id, number, from, durationInFrames} = shot;
  const captions = voices[id].captions;
  const globalFrame = from + frame;
  const subtitle = lesson.subtitles.find(cue => globalFrame >= cue.start && globalFrame < cue.end);
  const Scene = number <= 6 || number === 9 || number === 11 ? OpeningScenes : ClosingScenes;
  return <FullShotStage shot={number} globalFrame={globalFrame} fps={lesson.fps} subtitle={subtitle?.text}>
    <Html5Audio src={voiceAssets[id]} name={`刘飞 2.0 · 第 ${id} 镜`}/>
    <Scene shot={number} frame={frame} durationInFrames={durationInFrames} captions={captions} fps={lesson.fps}/>
  </FullShotStage>;
}

export function EmbeddingModelFullLesson() {
  return <AbsoluteFill style={{background: '#141a19'}}>
    {lesson.shots.filter(shot => shot.number !== 8).map(shot =>
      <Sequence key={shot.id} from={shot.from} name={`${shot.id} · ${shot.title}`}
        durationInFrames={shot.number === 7 ? sample.durationFrames : shot.durationInFrames}>
        {shot.number === 7 ? <ApprovedRanking/> : <NarratedShot shot={shot}/>}
      </Sequence>
    )}
  </AbsoluteFill>;
}
