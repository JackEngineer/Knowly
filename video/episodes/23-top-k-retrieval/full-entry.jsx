import React from 'react';
import {Composition, registerRoot} from 'remotion';
import Film from './FullAnimation';
import timing from './full-build/timing.json';

registerRoot(() => (
  <Composition
    id="TopK"
    component={Film}
    width={1920}
    height={1080}
    fps={timing.fps}
    durationInFrames={timing.durationInFrames}
  />
));
