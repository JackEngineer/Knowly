import React from 'react';
import {Composition, registerRoot} from 'remotion';
import Opening, {openingDefaults} from './PovOpening';

function Root() {
  return <Composition id="Knowly14-PovOpening" component={Opening}
    width={1080} height={1920} fps={30} durationInFrames={openingDefaults.frames}
    defaultProps={openingDefaults}
    calculateMetadata={({props}) => ({durationInFrames: props.frames})}/>;
}

registerRoot(Root);
