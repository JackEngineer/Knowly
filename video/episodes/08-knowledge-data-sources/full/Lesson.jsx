import React from 'react';
import {Composition, Html5Audio, Sequence, useCurrentFrame} from 'remotion';
import LessonPaper from '../../06-tokens-and-context-window/scenes/LessonPaper';
import boards from '../../../../lessons/08-knowledge-data-sources/分镜/重审版/镜头数据.json';
import {OpeningWithVoice} from '../revised-opening/Composition';
import timing from './timing.json';
import narration from './tail.wav';
import Scenes04to07 from './Scenes04to07';
import Scenes08to12 from './Scenes08to12';

const sections = ['知识数据来源', '同一个出处', '图片里的文字', '录音与转写', '查表回答',
  '保留行列信息', '核对版本', '留下出处', '动手试一遍'];

function Lesson() {
  const frame = useCurrentFrame();
  const first = timing.shots[0].from;
  if (frame < first) return <Sequence durationInFrames={first}><OpeningWithVoice/></Sequence>;
  const shot = timing.shots.find(s => frame >= s.from && frame < s.to);
  if (!shot) throw new Error('第八课时间线未覆盖第 ' + frame + ' 帧');
  const cue = shot.cues.find(c => frame >= c.from && frame < c.to);
  const Scene = shot.id < 8 ? Scenes04to07 : Scenes08to12;
  return <>
    <Sequence from={first}><Html5Audio src={narration}/></Sequence>
    <LessonPaper frame={frame} fps={timing.fps} shot={shot.id} section={sections[shot.id - 4]}
      lessonNumber="08" totalShots={12} heading={boards[shot.id - 1].title} caption={cue?.text ?? ''}>
      <Scene frame={frame} shot={shot}/>
    </LessonPaper>
  </>;
}

export function SourcesLessonComposition() {
  return <Composition id="KnowledgeDataSourcesLesson" component={Lesson} width={1080} height={1920}
    fps={timing.fps} durationInFrames={timing.shots.at(-1).to}/>;
}
