import React from 'react';
import {AbsoluteFill, Html5Audio, Sequence, useVideoConfig} from 'remotion';
import {NarrationCaption} from '../../../src/components/NarrationCaption';
import voice from '../assets/coordinate-sample.m4a';
import timeline from '../assets/coordinate-sample-cues.json';
import {ComparisonQuestion, SharedCoordinates} from './ComparisonContext';
import {MapComparison} from './MapComparison';
import './coordinate-sample.css';

export const sampleFps = 24;
export const sampleFrames = Math.ceil(timeline.duration * sampleFps);
const [question, maps, shared] = timeline.scenes;

function cueOffsets(shot) {
  return Object.fromEntries(timeline.cues
    .filter(({start}) => start >= shot.start && start < shot.end)
    .map(({id, start}) => [id, start - shot.start]));
}

const mapCues = cueOffsets(maps);
const mapTiming = {
  otherMap: mapCues['other-map'],
  otherAxis: mapCues['other-axis'],
  samePair: mapCues['same-pair'],
  routes: mapCues.routes,
  differentEnds: mapCues['different-ends'],
  sceneEnd: maps.end - maps.start,
};

export function CoordinateSample() {
  const {fps, durationInFrames} = useVideoConfig();
  const startMaps = Math.round(maps.start * fps);
  const startShared = Math.round(shared.start * fps);

  return <AbsoluteFill className="k2-sample">
    <Html5Audio src={voice}/>
    <div className="k2-masthead"><b>Knowly</b><i/><span>知识库实战学习 · 第 02 课</span></div>

    <div className="k2-stage">
      <Sequence name="08 · 两个 640 能直接比吗" from={0} durationInFrames={startMaps} premountFor={fps}>
        <ComparisonQuestion timing={cueOffsets(question)}/>
      </Sequence>
      <Sequence name="09 · 同一组数在两张地图上" from={startMaps}
        durationInFrames={startShared - startMaps} premountFor={fps}>
        <MapComparison timing={mapTiming}/>
      </Sequence>
      <Sequence name="10 · 让问题和资料共用坐标" from={startShared}
        durationInFrames={durationInFrames - startShared} premountFor={fps}>
        <SharedCoordinates timing={cueOffsets(shared)}/>
      </Sequence>
    </div>

    <div className="k2-caption-rule" aria-hidden="true"/>
    <NarrationCaption cues={timeline.cues} className="k2-captions"/>
  </AbsoluteFill>;
}
