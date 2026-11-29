import React from 'react';
import {Composition, Folder} from 'remotion';
import {SearchQuizSample, samples} from './scenes/SearchQuizSample';
import {SemanticKeywordFullLesson} from './scenes/FullLesson';
import full from './assets/full-timing.json';

export function SemanticKeywordCompositions() {
  return <Folder name="第05课-语义检索与关键词检索">
    <Composition id="SemanticKeywordLesson" component={SemanticKeywordFullLesson}
      width={1080} height={1920} fps={full.fps} durationInFrames={full.durationInFrames}/>
    {Object.entries(samples).map(([name, {id, timing}]) => <Composition key={name}
      id={id} component={SearchQuizSample} defaultProps={{name}}
      width={1080} height={1920} fps={timing.fps} durationInFrames={timing.durationFrames}/>)}
  </Folder>;
}
