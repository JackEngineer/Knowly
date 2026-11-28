import React from 'react';
import {registerRoot} from 'remotion';
import {EmbeddingCompositions} from '../episodes/01-embedding/compositions';
import {VectorCompositions} from '../episodes/02-vectors-and-dimensions/compositions';

function VideoSeries() {
  return <>
    <EmbeddingCompositions/>
    <VectorCompositions/>
  </>;
}

registerRoot(VideoSeries);
