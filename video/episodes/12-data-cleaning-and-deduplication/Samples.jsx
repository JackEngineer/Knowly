import React from 'react';
import {Composition} from 'remotion';
import {SampleFilm} from './SampleFilm';
import timing from './sample-timing.json';
import mergeAudio from './merge.m4a';
import practiceAudio from './practice.m4a';

export function CleaningSamples() {
  return Object.entries(timing.samples).map(([kind, sample]) =>
    <Composition key={kind} id={'Knowly12-' + kind} component={SampleFilm}
      width={1080} height={1920} fps={timing.fps} durationInFrames={sample.frames}
      defaultProps={{sample, audio: kind === 'merge' ? mergeAudio : practiceAudio}}/>);
}
