import React from 'react';
import {Composition, Folder} from 'remotion';
import {EmbeddingModelRankingSample} from './scenes/RankingSample';
import {EmbeddingModelFullLesson, lesson} from './scenes/FullLesson';
import timing from './assets/sample-timing.json';

export function EmbeddingModelCompositions() {
  return <Folder name="第04课-Embedding模型">
    <Composition id="EmbeddingModelLesson" component={EmbeddingModelFullLesson}
      width={1080} height={1920} fps={lesson.fps} durationInFrames={lesson.durationInFrames}/>
    <Composition id="EmbeddingModelRankingSample" component={EmbeddingModelRankingSample}
      width={1080} height={1920} fps={timing.fps} durationInFrames={timing.durationFrames}/>
  </Folder>;
}
