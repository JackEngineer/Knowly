import React from 'react';
import {Html5Audio, Sequence, useVideoConfig} from 'remotion';
import voice from '../assets/coordinate-sample.m4a';
import timeline from '../assets/coordinate-sample-cues.json';
import {ComparisonQuestion, SharedCoordinates} from './ComparisonContext';
import {MapComparison, mapCueTiming} from './MapComparison';
import {LessonFrame, sceneCueTiming} from './LessonFrame';

export const sampleFps = 24;
export const sampleFrames = Math.ceil(timeline.duration * sampleFps);
const [question, maps, shared] = timeline.scenes;
const questionTiming = sceneCueTiming(timeline.cues, question);
const mapTiming = mapCueTiming(sceneCueTiming(timeline.cues, maps));
const sharedTiming = sceneCueTiming(timeline.cues, shared);

export function CoordinateSample() {
  const {fps, durationInFrames} = useVideoConfig();
  const startMaps = Math.round(maps.start * fps);
  const startShared = Math.round(shared.start * fps);

  return <LessonFrame audio={<Html5Audio src={voice}/>} cues={timeline.cues}>
    <Sequence name="08 · 两个 640 能直接比吗" from={0} durationInFrames={startMaps} premountFor={fps}>
      <ComparisonQuestion timing={questionTiming}/>
    </Sequence>
    <Sequence name="09 · 同一组数在两张地图上" from={startMaps}
      durationInFrames={startShared - startMaps} premountFor={fps}>
      <MapComparison timing={mapTiming}/>
    </Sequence>
    <Sequence name="10 · 让问题和资料共用坐标" from={startShared}
      durationInFrames={durationInFrames - startShared} premountFor={fps}>
      <SharedCoordinates timing={sharedTiming}/>
    </Sequence>
  </LessonFrame>;
}
