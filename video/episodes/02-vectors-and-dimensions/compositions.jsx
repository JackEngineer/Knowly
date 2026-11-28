import React from 'react';
import {Composition, Folder} from 'remotion';
import {CoordinateSample, sampleFps, sampleFrames} from './scenes/CoordinateSample';
import {VectorLesson, lessonFps, lessonFrames, revisedLessonFrames, maleLessonFrames} from './scenes/VectorLesson';

export const VectorCompositions = () => <Folder name="第02课-向量与维度">
  <Composition id="VectorDimensionsLesson" component={VectorLesson}
    width={1080} height={1920} fps={lessonFps} durationInFrames={lessonFrames}/>
  <Composition id="VectorDimensionsLessonV2" component={VectorLesson} defaultProps={{version: 'v2'}}
    width={1080} height={1920} fps={lessonFps} durationInFrames={revisedLessonFrames}/>
  <Composition id="VectorDimensionsLessonV3" component={VectorLesson} defaultProps={{version: 'v3'}}
    width={1080} height={1920} fps={lessonFps} durationInFrames={maleLessonFrames}/>
  <Composition id="VectorCoordinateSample" component={CoordinateSample}
    width={1080} height={1920} fps={sampleFps} durationInFrames={sampleFrames}/>
</Folder>;
