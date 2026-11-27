import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {RankingChange} from './RankingChange';
import {FullLesson, lessonFps, lessonFrames} from './FullLesson';

const Root = () => <>
  <Composition id="EmbeddingLesson" component={FullLesson}
    width={1080} height={1920} fps={lessonFps} durationInFrames={lessonFrames}/>
  <Composition id="RankingChange" component={RankingChange}
    width={1080} height={1920} fps={24} durationInFrames={384}/>
</>;

registerRoot(Root);
