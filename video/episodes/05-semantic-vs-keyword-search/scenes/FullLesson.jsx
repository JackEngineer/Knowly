import React from 'react';
import {AbsoluteFill, Html5Audio, OffthreadVideo, Sequence, useCurrentFrame} from 'remotion';
import {DepthGrid} from '../../03-cosine-similarity/edition2/DepthGrid';
import {OpeningScenes} from './OpeningScenes';
import {ClosingScenes} from './ClosingScenes';
import sampleOne from '../../../../dist/Knowly-第05课-语义检索与关键词检索-第07至08镜带声样片.mp4';
import sampleTwo from '../../../../dist/Knowly-第05课-语义检索与关键词检索-第10至11镜带声样片.mp4';
import take01 from '../assets/full-voice/01.m4a';
import take02 from '../assets/full-voice/02.m4a';
import take03 from '../assets/full-voice/03.m4a';
import take04 from '../assets/full-voice/04.m4a';
import take05 from '../assets/full-voice/05.m4a';
import take06 from '../assets/full-voice/06.m4a';
import take09 from '../assets/full-voice/09.m4a';
import take12 from '../assets/full-voice/12.m4a';
import take13 from '../assets/full-voice/13.m4a';
import take14 from '../assets/full-voice/14.m4a';
import timing from '../assets/full-timing.json';

const voices = {
  '01': take01, '02': take02, '03': take03, '04': take04, '05': take05, '06': take06,
  '09': take09, '12': take12, '13': take13, '14': take14,
};
const samples = {'07-08': sampleOne, '10-11': sampleTwo};
const headings = {
  1: ['本课问题', '语义检索与关键词检索'],
  2: ['笔记知识库', '没网，还是离线？'],
  3: ['实验资料', '三段笔记原文'],
  4: ['关键词检索', '同词怎样计分？'],
  5: ['关键词检索', '有「网」字，为什么没命中？'],
  6: ['语义检索', '用向量找相近的原文'],
  9: ['换个问法', '直接搜「离线」'],
  12: ['自己动手', '用自己的问题测一遍'],
  13: ['课后题', '多一个词，会搜出什么？'],
  14: ['下一课', '搜到的原文能全发进去吗？'],
};

function ShotStage({shot, frame, children}) {
  const {shot: number, from, cues} = shot;
  const [section, title] = headings[number];
  const titleReady = number !== 1 || frame >= cues.title;
  const global = from + frame;
  const subtitle = timing.captions.find(caption => global >= caption.startFrame && global < caption.endFrame);

  return <AbsoluteFill style={{background: '#141a19', color: '#1a342e',
    fontFamily: '"Hiragino Sans GB", "PingFang SC", sans-serif'}}>
    <DepthGrid frame={global} fps={timing.fps} opacity={0.48}/>
    <div style={{position: 'absolute', left: 53, top: 48, width: 972, height: 1546,
      boxSizing: 'border-box', border: '1px solid #cfd2bf', borderRadius: 12,
      background: '#faf5e9', boxShadow: '6px 8px 0 #0c100f'}}/>
    <strong style={{position: 'absolute', left: 89, top: 73, font: 'bold 50px Georgia, serif'}}>Knowly</strong>
    <div style={{position: 'absolute', left: 305, top: 113, width: 269, height: 2, background: '#c8d3c4'}}/>
    <div style={{position: 'absolute', right: 95, top: 93, color: '#51685e', fontWeight: 700,
      fontSize: 30, whiteSpace: 'nowrap'}}>知识库实战学习 / 第 05 课</div>
    <div style={{position: 'absolute', left: 92, top: 163,
      color: number === 4 || number === 5 ? '#b44527' : '#17685c', fontWeight: 700, fontSize: 35}}>
      {section}
    </div>
    {titleReady && <>
      <div style={{position: 'absolute', left: 88, top: 223,
        fontFamily: '"Songti SC", STSong, Georgia, serif', lineHeight: 1.25,
        fontSize: Math.min(71, Math.floor(886 / title.length)), whiteSpace: 'nowrap'}}>{title}</div>
      <div style={{position: 'absolute', left: 92, top: 347, width: 129, height: 5, background: '#b44527'}}/>
    </>}
    {children}
    <div data-caption style={{position: 'absolute', left: 66, right: 66, top: 1660, height: 158,
      boxSizing: 'border-box', border: '1px solid #3a4b40', borderRadius: 19, background: '#151d1a',
      color: '#faf5e9', display: 'grid', placeItems: 'center', padding: '0 30px', textAlign: 'center',
      fontSize: 42, lineHeight: 1.35, whiteSpace: 'pre-line'}}>
      {subtitle?.text}
    </div>
    <div style={{position: 'absolute', right: 92, top: 1844, fontSize: 27, color: '#c7cfc2'}}>
      {String(number).padStart(2, '0')} / 14
    </div>
  </AbsoluteFill>;
}

function NarratedShot({shot, audio}) {
  const frame = useCurrentFrame();
  const Scene = shot.shot <= 6 ? OpeningScenes : ClosingScenes;

  return <ShotStage shot={shot} frame={frame}>
    <Html5Audio src={audio}/>
    <Scene shot={shot.shot} frame={frame} cues={shot.cues}/>
  </ShotStage>;
}

export function SemanticKeywordFullLesson() {
  return <AbsoluteFill style={{background: '#141a19'}}>
    {timing.segments.map(({id, from, durationInFrames, kind}) => {
      const shot = timing.shots.find(item => item.from === from);
      return <Sequence key={id} name={kind === 'sample' ? `${id} · 通过样片` : `${id} · ${shot.title}`}
        from={from} durationInFrames={durationInFrames}>
        {kind === 'sample'
          ? <OffthreadVideo src={samples[id]} style={{width: '100%', height: '100%'}}/>
          : <NarratedShot shot={shot} audio={voices[id]}/>}
      </Sequence>;
    })}
  </AbsoluteFill>;
}
