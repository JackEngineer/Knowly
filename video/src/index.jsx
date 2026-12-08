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
import {Lesson09FullComposition} from '../episodes/09-pdf-word-parsing/full/Composition';
import {Lesson11SampleCompositions} from '../episodes/11-ocr-text-recognition/Composition';
import {Lesson11FullComposition} from '../episodes/11-ocr-text-recognition/FullComposition';
import {CleaningSamples} from '../episodes/12-data-cleaning-and-deduplication/Samples';
import {CleaningFullComposition} from '../episodes/12-data-cleaning-and-deduplication/FullFilm';
import {ChunkingSamples} from '../episodes/13-chunking-basics/Samples';
import {ChunkingFullComposition} from '../episodes/13-chunking-basics/FullFilm';
import {Lesson15Compositions} from '../episodes/15-vector-databases/compositions';
import {Lesson16Compositions} from '../episodes/16-postgresql-pgvector/compositions';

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
    <Lesson09FullComposition/>
    <Lesson11SampleCompositions/>
    <Lesson11FullComposition/>
    <CleaningSamples/>
    <CleaningFullComposition/>
    <ChunkingSamples/>
    <ChunkingFullComposition/>
    <Lesson15Compositions/>
    <Lesson16Compositions/>
  </>;
}

registerRoot(VideoSeries);
