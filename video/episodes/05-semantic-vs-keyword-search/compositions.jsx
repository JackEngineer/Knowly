import React from 'react';
import {Composition, Folder} from 'remotion';
import {SearchQuizSample, samples} from './scenes/SearchQuizSample';

export function SemanticKeywordCompositions() {
  return <Folder name="第05课-语义检索与关键词检索">
    {Object.entries(samples).map(([name, {id, timing}]) => <Composition key={name}
      id={id} component={SearchQuizSample} defaultProps={{name}}
      width={1080} height={1920} fps={timing.fps} durationInFrames={timing.durationFrames}/>)}
  </Folder>;
}
