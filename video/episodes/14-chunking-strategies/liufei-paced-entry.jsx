import React from 'react';
import {AbsoluteFill, Composition, Sequence, registerRoot} from 'remotion';
import FullFilm from './FullFilm';
import FocusSample from './FocusSample';
import Opening from './PovOpening';

function Film({sample, images}) {
  const opening = sample.shots.find(shot => shot.id === 1);
  const closing = sample.shots.find(shot => shot.id === 23);
  return <AbsoluteFill>
    {opening && <Sequence from={opening.from} durationInFrames={opening.length} layout="none">
      <Opening fps={sample.fps} frames={opening.length} cues={opening.cues}
        events={opening.events} proofFrom={opening.events.evidence} images={images}/>
    </Sequence>}
    <FullFilm sample={{...sample, shots: sample.shots.filter(shot => shot.id !== 1)}} images={images}/>
    <FocusSample sample={{...sample, shots: sample.shots.filter(shot => shot.id >= 4 && shot.id <= 11)}} images={images}/>
    {closing && <Sequence from={closing.from} durationInFrames={closing.length} layout="none">
      <div style={{position: 'absolute', left: 104, top: 1485, width: 872, textAlign: 'center',
        fontFamily: '"Hiragino Sans GB", "PingFang SC", sans-serif', fontSize: 29,
        color: '#52695f', lineHeight: 1.5}}>旁白由 AI 合成 · 刘飞 2.0</div>
    </Sequence>}
  </AbsoluteFill>;
}

registerRoot(() => <Composition id="Knowly14-LiufeiPaced" component={Film}
  width={1080} height={1920} fps={30} durationInFrames={30}
  defaultProps={{sample: {fps: 30, frames: 30, shots: []}, images: {}}}
  calculateMetadata={({props}) => ({fps: props.sample.fps, durationInFrames: props.sample.frames})}/>);
