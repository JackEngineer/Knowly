import React from 'react';
import {Audio, Composition, registerRoot, Sequence, useCurrentFrame} from 'remotion';
import LessonPaper from '../../06-tokens-and-context-window/scenes/LessonPaper';
import Visuals from './Visuals';
import timing from './timing.json';
import wordVoice from './.build/word.wav';
import practiceVoice from './.build/practice.wav';

const AUDIO = {word: wordVoice, practice: practiceVoice};
const TITLES = {
  7: ['Word 猜题', '换回 Word，结果还找得到吗'],
  8: ['Word 实测', 'Word 输出停在表名'],
  9: ['Word 读取范围', '程序跳过了哪一块'],
  10: ['按行列读回', '把“不能”读回原来的格'],
  13: ['新材料 · 动手练习', '换一张表，你来判断'],
  14: ['练习答案', '找对行列，再核对答案'],
};

function Shot({shot, timelineFrame, fps}) {
  const localFrame = useCurrentFrame();
  const [section, heading] = TITLES[shot.id];
  const caption = shot.cues.find(({from, to}) => from <= localFrame && localFrame < to)?.text;
  return <LessonPaper frame={timelineFrame} fps={fps} shot={shot.id} lessonNumber="09" totalShots={14}
    section={section} heading={<span style={{fontSize: shot.id === 7 ? 64 : 72}}>{heading}</span>}
    caption={caption}>
    <Visuals shot={shot.id} events={shot.events}/>
  </LessonPaper>;
}

function Sample({kind}) {
  const timelineFrame = useCurrentFrame();
  const {shots, fps} = timing[kind];
  return <>
    {shots.map(shot => <Sequence key={shot.id} from={shot.from} durationInFrames={shot.length} layout="none">
      <Shot shot={shot} timelineFrame={timelineFrame} fps={fps}/>
    </Sequence>)}
    <Audio src={AUDIO[kind]}/>
  </>;
}

function Root() {
  return <>
    <Composition id="Knowly09WordSample" component={Sample}
      width={1080} height={1920} fps={timing.word.fps} durationInFrames={timing.word.durationInFrames}
      defaultProps={{kind: 'word'}}/>
    <Composition id="Knowly09PracticeSample" component={Sample}
      width={1080} height={1920} fps={timing.practice.fps} durationInFrames={timing.practice.durationInFrames}
      defaultProps={{kind: 'practice'}}/>
  </>;
}

registerRoot(Root);
