import React from 'react';
import {Composition, Folder} from 'remotion';
import {CosineCalculationSample, sampleDuration, sampleFps} from './scenes/CalculationSample';
import {CosineLesson} from './scenes/FullLesson';
import {AtlasLesson, DepthLesson} from './edition2/AtlasLesson';
import {LiufeiLesson} from './edition2/LiufeiLesson';
import timeline from './assets/full-timeline.json';
import liufeiTiming from './assets/lesson-liufei-timing.json';

export function CosineCompositions() {
  return <Folder name="第03课-余弦相似度">
    <Composition id="CosineLiufeiLesson" component={LiufeiLesson}
      width={1080} height={1920} fps={liufeiTiming.fps} durationInFrames={liufeiTiming.durationFrames}/>
    <Composition id="CosineBaseLesson" component={DepthLesson} defaultProps={{baseOnly: true}}
      width={1080} height={1920} fps={timeline.fps} durationInFrames={timeline.durationFrames}/>
    <Composition id="CosineDepthLesson" component={DepthLesson}
      width={1080} height={1920} fps={timeline.fps} durationInFrames={timeline.durationFrames}/>
    <Composition id="CosineGridLesson" component={AtlasLesson} defaultProps={{blackGrid: true}}
      width={1080} height={1920} fps={timeline.fps} durationInFrames={timeline.durationFrames}/>
    <Composition id="CosineAtlasLesson" component={AtlasLesson}
      width={1080} height={1920} fps={timeline.fps} durationInFrames={timeline.durationFrames}/>
    <Composition id="CosineLesson" component={CosineLesson}
      width={1080} height={1920} fps={timeline.fps} durationInFrames={timeline.durationFrames}/>
    <Composition id="CosineCalculationSample" component={CosineCalculationSample}
      width={1080} height={1920} fps={sampleFps} durationInFrames={sampleDuration}/>
  </Folder>;
}
