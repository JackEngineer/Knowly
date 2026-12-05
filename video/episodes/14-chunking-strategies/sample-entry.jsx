import React from 'react';
import {Composition, registerRoot} from 'remotion';
import FocusSample from './FocusSample';

const defaultSample={fps:30,frames:30,shots:[]};
function ChunkingSample() {
  return <Composition id="Knowly14-ChunkingSample" component={FocusSample}
    width={1080} height={1920} fps={30} durationInFrames={30}
    defaultProps={{sample:defaultSample,images:{}}}
    calculateMetadata={({props})=>({fps:props.sample.fps,durationInFrames:props.sample.frames})}/>;
}
registerRoot(ChunkingSample);
