import React from 'react';
import {Composition, Folder} from 'remotion';
import timing from './assets/sample.json';
import RagEvidenceSample from './scenes/RagEvidenceSample';
import full from './assets/full-timing.json';
import FullLesson from './scenes/FullLesson';

export function RagCompositions() {
  return <Folder name="第07课-RAG工作原理">
    <Composition id="RagLesson" component={FullLesson}
      width={1080} height={1920} fps={full.fps} durationInFrames={full.durationInFrames}/>
    <Composition id="RagEvidenceSample" component={RagEvidenceSample}
      width={1080} height={1920} fps={timing.fps} durationInFrames={timing.durationInFrames}/>
  </Folder>;
}
