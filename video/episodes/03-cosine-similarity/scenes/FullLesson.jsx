import React from 'react';
import {AbsoluteFill, Easing, Html5Audio, Sequence, interpolate, useCurrentFrame} from 'remotion';
import timeline from '../assets/full-timeline.json';
import narration from '../assets/full.m4a';
import {CosineCalculationSample, sampleDuration} from './CalculationSample';
import {LessonFrame} from './LessonFrame';
import {MapChapters} from './MapChapters';
import {RetrievalChapters} from './RetrievalChapters';
import {ClosingExercise} from './ClosingExercise';

const chapters = {
  1: ['知识库检索', '余弦相似度'],
  2: ['上一课的坐标', '从坐标画出箭头'],
  3: ['图书馆地图', '同一个入口，三个终点'],
  4: ['图书馆地图', '只看方向，选谁？'],
  5: ['图书馆地图', '沿原方向拉长'],
  6: ['余弦值', '夹角怎样变成分数？'],
  10: ['检索材料', '回到三段原文'],
  11: ['完整向量', '怎样比较每一项？'],
  12: ['实测排序', '同一问句，两种分数'],
  13: ['两次检索', '换一句问法'],
  14: ['核对资料', '新版能离线读正文吗？'],
  15: ['课后练习', '每个数都乘以二'],
};

function prepareChapter(shot) {
  const cues = timeline.captions.filter(cue => cue.shot === shot.number);
  const captions = cues.map(cue => ({
    text: cue.text, start: (cue.startFrame - shot.startFrame) / timeline.fps,
    end: (cue.endFrame - shot.startFrame) / timeline.fps,
  }));
  const times = new Map(cues.map(cue => [cue.id, cue.startFrame]));
  for (const cue of cues) {
    for (const anchor of cue.anchors ?? []) {
      if (!times.has(anchor.text)) times.set(anchor.text, anchor.startFrame);
    }
  }
  function at(key) {
    const start = times.get(key) ?? cues.find(item => item.text.includes(key))?.startFrame;
    if (start === undefined) throw new Error(`镜 ${shot.number} 未找到旁白：${key}`);
    return start - shot.startFrame;
  }
  return {...shot, at, captions};
}

const animatedChapters = timeline.shots.filter(shot => chapters[shot.number]).map(prepareChapter);
const sampleStart = timeline.shots.find(shot => shot.number === 7).startFrame;
const sampleEnd = timeline.shots.find(shot => shot.number === 9).endFrame;
if (sampleEnd - sampleStart !== sampleDuration) throw new Error('第 07–09 镜与确认样片的帧数不同');

function Chapter({chapter, Frame, views}) {
  const frame = useCurrentFrame();
  const {number, at, captions} = chapter;
  const [label, title] = chapters[number];
  const View = views[number] ?? (number <= 6 ? MapChapters : number === 15 ? ClosingExercise : RetrievalChapters);
  function progress(key, duration = 12, offset = 0) {
    const start = at(key) + offset;
    return interpolate(frame, [start, start + duration], [0, 1], {
      easing: Easing.inOut(Easing.cubic), extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
    });
  }
  return <Frame number={String(number).padStart(2, '0')} label={label} title={title} sceneFrame={frame}
    captions={captions} headingOpacity={number === 15 ? 1 - progress('s15-06', 18) : 1}>
    <View shot={number} frame={frame} at={at} progress={progress}/>
  </Frame>;
}

export function CosineLesson({Frame = LessonFrame, views = {}}) {
  return <AbsoluteFill>
    <Html5Audio src={narration}/>
    {animatedChapters.map(chapter =>
      <Sequence key={chapter.number} from={chapter.startFrame}
        durationInFrames={chapter.endFrame - chapter.startFrame} name={chapters[chapter.number][1]}>
        <Chapter chapter={chapter} Frame={Frame} views={views}/>
      </Sequence>)}
    <Sequence from={sampleStart} durationInFrames={sampleDuration} name="坐标、单位长度与计算">
      <CosineCalculationSample withAudio={false} Frame={Frame} views={views}/>
    </Sequence>
  </AbsoluteFill>;
}
