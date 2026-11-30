import React from 'react';
import {Composition, Folder} from 'remotion';
import timing from './assets/sample.json';
import RagEvidenceSample from './scenes/RagEvidenceSample';

export function RagCompositions() {
  return <Folder name="第07课-RAG工作原理">
    <Composition id="RagEvidenceSample" component={RagEvidenceSample}
      width={1080} height={1920} fps={timing.fps} durationInFrames={timing.durationInFrames}/>
  </Folder>;
}
