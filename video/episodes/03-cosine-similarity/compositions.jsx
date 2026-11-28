import React from 'react';
import {Composition, Folder} from 'remotion';
import {CosineCalculationSample, sampleDuration, sampleFps} from './scenes/CalculationSample';

export function CosineCompositions() {
  return <Folder name="第03课-余弦相似度">
    <Composition id="CosineCalculationSample" component={CosineCalculationSample}
      width={1080} height={1920} fps={sampleFps} durationInFrames={sampleDuration}/>
  </Folder>;
}
