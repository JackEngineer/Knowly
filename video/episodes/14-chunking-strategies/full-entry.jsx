import React from 'react';
import {Composition, registerRoot} from 'remotion';
import FullFilm from './FullFilm';

function Root() {
  return <Composition id="Knowly14-FullNewShots" component={FullFilm}
    width={1080} height={1920} fps={30} durationInFrames={30}
    defaultProps={{sample: {fps: 30, frames: 30, shots: []}, images: {}}}
    calculateMetadata={({props}) => ({fps: props.sample.fps, durationInFrames: props.sample.frames})}/>;
}

registerRoot(Root);
