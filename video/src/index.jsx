import React from 'react';
import {registerRoot} from 'remotion';
import {EmbeddingCompositions} from '../episodes/01-embedding/compositions';
import {VectorCompositions} from '../episodes/02-vectors-and-dimensions/compositions';
import {CosineCompositions} from '../episodes/03-cosine-similarity/compositions';
import {EmbeddingModelCompositions} from '../episodes/04-embedding-models/compositions';
import {SemanticKeywordCompositions} from '../episodes/05-semantic-vs-keyword-search/compositions';

function VideoSeries() {
  return <>
    <EmbeddingCompositions/>
    <VectorCompositions/>
    <CosineCompositions/>
    <EmbeddingModelCompositions/>
    <SemanticKeywordCompositions/>
  </>;
}

registerRoot(VideoSeries);
