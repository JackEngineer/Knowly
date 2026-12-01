import React from 'react';
import {Audio, Composition, registerRoot, Sequence, useCurrentFrame} from 'remotion';
import LessonPaper from '../../06-tokens-and-context-window/scenes/LessonPaper';
import Visuals from './Visuals';
import timing from './timing.json';
import reversalVoice from './.build/reversal.wav';

const TITLES = {
  3: ['浏览器显示', '浏览器里的两个按钮'],
  4: ['去掉标签 · 猜题', '去掉标签，你猜'],
  5: ['去掉标签 · 实测', '去掉标签后的全部文字'],
};

function Shot({shot, timelineFrame, fps}) {
  const localFrame = useCurrentFrame();
  const [section, heading] = TITLES[shot.id];
  const caption = shot.cues.find(({from, to}) => from <= localFrame && localFrame < to)?.text;
  return <LessonPaper frame={timelineFrame} fps={fps} shot={shot.id} lessonNumber="10" totalShots={13}
    section={section} heading={heading} caption={caption}>
    <Visuals shot={shot.id} events={shot.events} page={timing.page}/>
  </LessonPaper>;
}

function Sample() {
  const timelineFrame = useCurrentFrame();
  const {shots, fps} = timing.reversal;
  return <>
    {shots.map(shot => <Sequence key={shot.id} from={shot.from} durationInFrames={shot.length} layout="none">
      <Shot shot={shot} timelineFrame={timelineFrame} fps={fps}/>
    </Sequence>)}
    <Audio src={reversalVoice}/>
  </>;
}

function Root() {
  return <Composition id="Knowly10ReversalSample" component={Sample}
    width={1080} height={1920} fps={timing.reversal.fps} durationInFrames={timing.reversal.durationInFrames}/>;
}

registerRoot(Root);
