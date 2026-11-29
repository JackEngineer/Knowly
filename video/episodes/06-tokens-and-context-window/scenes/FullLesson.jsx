import React from 'react';
import {AbsoluteFill, Html5Audio, OffthreadVideo, Sequence, useCurrentFrame} from 'remotion';
import full from '../assets/full-timing.json';
import audio from '../assets/lesson-liufei.m4a';
import sample from '../../../../dist/Knowly-第06课-Token与上下文窗口-第09至10镜带声样片-v2.mp4';
import LessonPaper from './LessonPaper';
import OpeningScenes from './OpeningScenes';
import ClosingScenes from './ClosingScenes';

const headings = {
  1:['本课问题','Token 与上下文窗口'], 2:['聊天记录','这句话要一起带上吗？'],
  3:['检索结果','找回了三段资料'], 4:['分词','文字怎么变成编号？'],
  5:['分词实测','三个字会分成几块？'], 6:['分词实测','添一个句号，再数一次'],
  7:['上下文窗口','输入和生成共用窗口'], 8:['教学窗口','先给回答留位置'],
  11:['省略上一轮','少发一句，省下多少？'], 12:['版本条件','用户用的是哪一版？'],
  13:['候选原文','把版本条件放回来'], 14:['选原文','你会留下哪一段？'],
  15:['核对依据','打开正文，需要什么条件？'], 16:['自己的知识库','哪个条件会改变答案？'],
  17:['课末题','两份输入，怎么选？'], 18:['下一课','找到资料以后呢？'],
};
const approved = full.shots.find(s=>s.shot===9);

function NarratedShot({shot}) {
  const frame = useCurrentFrame();
  const globalFrame = shot.from + frame;
  const [section,heading] = headings[shot.shot];
  const {cues} = shot;
  const Scene = shot.shot<9 ? OpeningScenes : ClosingScenes;
  const line = full.captions.find(s=>globalFrame>=s.startFrame&&globalFrame<s.endFrame);
  return <LessonPaper frame={globalFrame-approved.from} fps={full.fps} shot={shot.shot}
    showLesson={shot.shot!==1||frame>=cues.lesson} section={section}
    heading={shot.shot===1&&frame<cues.title?'':heading} caption={line?.text}>
    <Scene shot={shot.shot} cues={cues} frame={frame}/>
  </LessonPaper>;
}
export default function FullLesson() {
  return <AbsoluteFill>
    <Html5Audio src={audio}/>
    {full.shots.filter(s=>s.shot!==10).map(shot=>{
      const reuse = shot.shot===9;
      const length = shot.durationInFrames+(reuse?full.shots.find(s=>s.shot===10).durationInFrames:0);
      return <Sequence key={shot.shot} from={shot.from} durationInFrames={length}
        name={reuse?'09–10 · 已通过的 v2':shot.title}>
        {reuse?<OffthreadVideo muted src={sample} style={{width:'100%',height:'100%'}}/>:<NarratedShot shot={shot}/>}
      </Sequence>;
    })}
  </AbsoluteFill>;
}
