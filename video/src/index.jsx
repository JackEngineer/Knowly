import React from 'react';
import {registerRoot} from 'remotion';
import {EmbeddingCompositions} from '../episodes/01-embedding/compositions';

function VideoSeries() {
  return <>
    <EmbeddingCompositions/>
  </>;
}

registerRoot(VideoSeries);
