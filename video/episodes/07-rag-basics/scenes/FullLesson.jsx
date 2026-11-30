import React from 'react';
import {AbsoluteFill, Html5Audio, OffthreadVideo, Sequence, useCurrentFrame} from 'remotion';
import full from '../assets/full-timing.json';
import narration from '../assets/lesson-liufei.m4a';
import approved from '../../../../dist/Knowly-第07课-RAG工作原理-第11至14镜带声样片.mp4';
import LessonPaper from '../../06-tokens-and-context-window/scenes/LessonPaper';
import OpeningScenes from './OpeningScenes';
import PracticeScenes from './PracticeScenes';

const headings = {
  1: ['知识库问答', 'RAG 工作原理'], 2: ['概念', 'RAG 是什么？'],
  3: ['工作原理', '原文怎样进入回答？'], 4: ['开卷考试', '翻书，再答题'],
  5: ['笔记应用', '用户问的是哪一版？'], 6: ['选资料', '你会挑哪一段？'],
  7: ['检索', '搜到了哪两段？'], 8: ['挑选原文', '为什么留 B？'],
  9: ['本轮输入', '模型收到了什么？'], 10: ['核对引用', '回答依据哪句话？'],
  15: ['检查回答', '沿着原文查三步'], 16: ['课末练习 · 假设', '你会去查哪一步？'],
  17: ['下一课', '资料从哪里来？'],
};
const sample = full.segments.find(segment => segment.kind === 'sample');
const normalize = text => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

function cueAt(shot, phrase, occurrence = 1) {
  const [lead, word] = phrase.includes('|') ? phrase.split('|') : ['', phrase];
  const query = normalize(lead + word);
  let pos = -1;
  for (let i = 0; i < occurrence; i++) {
    pos = shot.spokenText.indexOf(query, pos + 1);
    if (pos < 0) throw new Error(`第 ${shot.shot} 镜找不到口播「${phrase}」第 ${occurrence} 次`);
  }
  return shot.charFrames[pos + normalize(lead).length];
}

function ThinkTime({frame, hold}) {
  if (!hold || frame < hold.from) return null;
  const remaining = hold.from + hold.durationInFrames - frame;
  const seconds = Math.ceil(remaining / full.fps);
  return <div style={{position:'absolute', left:112, right:112, top:1494, height:66,
    borderTop:'2px solid #c9d3c4', display:'flex', alignItems:'center', gap:24,
    color:'#52695f', fontSize:30}}>
    <span>思考时间</span>
    <div style={{flex:1, height:5, background:'#dce2d7'}}>
      <div style={{height:'100%', background:'#17685c', width:`${remaining / hold.durationInFrames * 100}%`}}/>
    </div>
    <span style={{minWidth:75, textAlign:'right'}}>{seconds} 秒</span>
  </div>;
}

function NarratedShot({shot}) {
  const frame = useCurrentFrame();
  const global = shot.from + frame;
  const caption = full.captions.find(c => c.startFrame <= global && global < c.endFrame);
  const [section, title] = headings[shot.shot];
  const first = shot.shot === 1;
  let heading = title;
  if (first && frame < shot.cues.title) heading = '';
  if (shot.shot === 8 && frame < cueAt(shot, '为什么选排第二的|B')) heading = '该选哪一段？';
  const Scene = shot.shot <= 6 ? OpeningScenes : PracticeScenes;
  const hold = shot.cues.pause === undefined ? null : {
    from: shot.cues.pause, durationInFrames: shot.durationInFrames - shot.cues.pause,
  };
  return <LessonPaper frame={global - sample.from} fps={full.fps} lessonNumber="07" totalShots={17}
    shot={shot.shot} section={section} showLesson={!first || frame >= shot.cues.lesson}
    heading={heading} caption={caption?.text}>
    <Scene shot={shot.shot} frame={frame} cues={shot.cues} hold={hold}
      cueAt={(phrase, occurrence) => cueAt(shot, phrase, occurrence)}/>
    <ThinkTime frame={frame} hold={hold}/>
  </LessonPaper>;
}

export default function FullLesson() {
  return <AbsoluteFill>
    <Html5Audio src={narration}/>
    {full.segments.map(segment => {
      const reuse = segment.kind === 'sample';
      const shot = full.shots.find(s => s.from === segment.from);
      return <Sequence key={segment.from} from={segment.from} durationInFrames={segment.durationInFrames}
        name={reuse ? '11–14 · 对照实验' : shot.title}>
        {reuse ? <OffthreadVideo muted src={approved} style={{width:'100%',height:'100%'}}/>
          : <NarratedShot shot={shot}/>}
      </Sequence>;
    })}
  </AbsoluteFill>;
}
