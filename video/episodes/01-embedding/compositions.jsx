import React from 'react';
import {Composition, Folder} from 'remotion';
import {RankingChange} from './scenes/RankingChange';
import {FullLesson, lessonFps, lessonFrames} from './scenes/FullLesson';

export const EmbeddingCompositions = () => <Folder name="第01课-文字如何变成向量">
  <Composition id="EmbeddingLesson" component={FullLesson}
    width={1080} height={1920} fps={lessonFps} durationInFrames={lessonFrames}/>
  <Composition id="RankingChange" component={RankingChange}
    width={1080} height={1920} fps={24} durationInFrames={384}/>
</Folder>;
