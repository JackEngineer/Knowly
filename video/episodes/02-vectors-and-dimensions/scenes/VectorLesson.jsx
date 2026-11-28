import React from 'react';
import {Html5Audio, Sequence, useVideoConfig} from 'remotion';
import openingVoice from '../assets/lesson-opening.m4a';
import sampleVoice from '../assets/coordinate-sample.m4a';
import closingVoice from '../assets/lesson-closing.m4a';
import timeline from '../assets/lesson-cues.json';
import revisedOpeningVoice from '../assets/lesson-v2-opening.m4a';
import revisedSampleVoice from '../assets/lesson-v2-sample.m4a';
import revisedClosingVoice from '../assets/lesson-v2-closing.m4a';
import revisedTimeline from '../assets/lesson-v2-cues.json';
import maleOpeningVoice from '../assets/lesson-v3-opening.m4a';
import maleSampleVoice from '../assets/lesson-v3-sample.m4a';
import maleClosingVoice from '../assets/lesson-v3-closing.m4a';
import maleTimeline from '../assets/lesson-v3-cues.json';
import {ComparisonQuestion, SharedCoordinates} from './ComparisonContext';
import {LessonFrame, sceneCueTiming} from './LessonFrame';
import {Recap, NextLesson} from './LessonEnding';
import {LibraryRoutes, CoordinatePlane, LibraryHeight} from './LibraryCoordinates';
import {MapComparison, mapCueTiming} from './MapComparison';
import {OpeningQuestion, EmbeddingResults, VectorDimensions, VectorPoint} from './VectorBasics';

export const lessonFps = 24;
export const lessonFrames = Math.round(timeline.duration * lessonFps);
export const revisedLessonFrames = Math.round(revisedTimeline.duration * lessonFps);
export const maleLessonFrames = Math.round(maleTimeline.duration * lessonFps);

const versions = {
  v1: {timeline, voices: [openingVoice, sampleVoice, closingVoice]},
  v2: {timeline: revisedTimeline, voices: [revisedOpeningVoice, revisedSampleVoice, revisedClosingVoice]},
  v3: {timeline: maleTimeline, voices: [maleOpeningVoice, maleSampleVoice, maleClosingVoice]},
};

export function VectorLesson({version = 'v1'}) {
  const {fps} = useVideoConfig();
  const {timeline: activeTimeline, voices} = versions[version] || versions.v1;
  const scenes = Object.fromEntries(activeTimeline.scenes.map((scene) => [scene.id, scene]));
  const timing = Object.fromEntries(activeTimeline.scenes.map((scene) =>
    [scene.id, sceneCueTiming(activeTimeline.cues, scene)]));
  const mapTiming = mapCueTiming(timing['09']);
  const [opening, sample, closing] = activeTimeline.audio;
  const interval = ({start, end}) => ({
    from: Math.round(start * fps),
    durationInFrames: Math.round(end * fps) - Math.round(start * fps),
  });
  const shot = (id) => ({...interval(scenes[id]), premountFor: fps});
  const audio = <>
    <Sequence name="01–07 · 旁白" layout="none" {...interval(opening)}>
      <Html5Audio src={voices[0]}/>
    </Sequence>
    <Sequence name="08–10 · 审定样片旁白" layout="none" {...interval(sample)}>
      <Html5Audio src={voices[1]}/>
    </Sequence>
    <Sequence name="11–12 · 旁白" layout="none" {...interval(closing)}>
      <Html5Audio src={voices[2]}/>
    </Sequence>
  </>;

  return <LessonFrame audio={audio} cues={activeTimeline.cues}>
    <Sequence name="01 · 换句话会变什么" {...shot('01')}>
      <OpeningQuestion timing={timing['01']}/>
    </Sequence>
    <Sequence name="02 · 三组实测输出" {...shot('02')}>
      <EmbeddingResults timing={timing['02']}/>
    </Sequence>
    <Sequence name="03 · 六百四十维" {...shot('03')}>
      <VectorDimensions timing={timing['03']}/>
    </Sequence>
    <Sequence name="04 · 图书馆里换顺序" {...shot('04')}>
      <LibraryRoutes timing={timing['04']}/>
    </Sequence>
    <Sequence name="05 · 从地图到二维向量空间" {...shot('05')}>
      <CoordinatePlane timing={timing['05']}/>
    </Sequence>
    <Sequence name="06 · 给书架加一个高度" {...shot('06')}>
      <LibraryHeight timing={timing['06']}/>
    </Sequence>
    <Sequence name="07 · 一整组坐标确定一个点" {...shot('07')}>
      <VectorPoint timing={timing['07']}/>
    </Sequence>
    <Sequence name="08 · 两个 640 能直接比吗" {...shot('08')}>
      <ComparisonQuestion timing={timing['08']}/>
    </Sequence>
    <Sequence name="09 · 同一组数在两张地图上" {...shot('09')}>
      <MapComparison timing={mapTiming}/>
    </Sequence>
    <Sequence name="10 · 让问题和资料共用坐标" {...shot('10')}>
      <SharedCoordinates timing={timing['10']}/>
    </Sequence>
    <Sequence name="11 · 开头答案回扣" {...shot('11')}>
      <Recap timing={timing['11']}/>
    </Sequence>
    <Sequence name="12 · 从同一原点看方向" {...shot('12')}>
      <NextLesson timing={timing['12']}/>
    </Sequence>
  </LessonFrame>;
}
