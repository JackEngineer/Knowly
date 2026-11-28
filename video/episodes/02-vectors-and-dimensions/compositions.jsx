import React from 'react';
import {Composition, Folder} from 'remotion';
import {CoordinateSample, sampleFps, sampleFrames} from './scenes/CoordinateSample';

export const VectorCompositions = () => <Folder name="第02课-向量与维度">
  <Composition id="VectorCoordinateSample" component={CoordinateSample}
    width={1080} height={1920} fps={sampleFps} durationInFrames={sampleFrames}/>
</Folder>;
