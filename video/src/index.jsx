import React from 'react';
import {registerRoot} from 'remotion';
import {EmbeddingCompositions} from '../episodes/01-embedding/compositions';
import {VectorCompositions} from '../episodes/02-vectors-and-dimensions/compositions';
import {CosineCompositions} from '../episodes/03-cosine-similarity/compositions';
import {EmbeddingModelCompositions} from '../episodes/04-embedding-models/compositions';
import {SemanticKeywordCompositions} from '../episodes/05-semantic-vs-keyword-search/compositions';
import {TokenWindowCompositions} from '../episodes/06-tokens-and-context-window/compositions';
import {RagCompositions} from '../episodes/07-rag-basics/compositions';
import {KnowledgeDataSourcesSampleComposition} from '../episodes/08-knowledge-data-sources/Sample';
import {RevisedOpeningComposition} from '../episodes/08-knowledge-data-sources/revised-opening/Composition';
import {SourcesLessonComposition} from '../episodes/08-knowledge-data-sources/full/Lesson';

function VideoSeries() {
  return <>
    <EmbeddingCompositions/>
    <VectorCompositions/>
    <CosineCompositions/>
    <EmbeddingModelCompositions/>
    <SemanticKeywordCompositions/>
    <TokenWindowCompositions/>
    <RagCompositions/>
    <KnowledgeDataSourcesSampleComposition/>
    <RevisedOpeningComposition/>
    <SourcesLessonComposition/>
  </>;
}

registerRoot(VideoSeries);
