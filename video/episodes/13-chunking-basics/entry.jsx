import React, {useLayoutEffect} from 'react';
import {Composition, registerRoot, useCurrentFrame} from 'remotion';
import {ChunkingScene} from './Scene';
import {checkLayout} from './check-layout';
import story from './story.json';

function Board({practice}) {
  const frame = useCurrentFrame();
  const shot = story[Math.floor(frame / 3)];
  const step = frame % 3;
  useLayoutEffect(() => checkLayout(shot.id, step), [shot.id, step]);
  return <ChunkingScene shot={shot} step={step} caption={shot.states[step].caption}
    gridFrame={frame * 10} practice={practice}/>;
}

registerRoot(() => <Composition id="ChunkingBoard" component={Board}
  width={1080} height={1920} fps={30} durationInFrames={story.length * 3}
  defaultProps={{practice: []}}/>);
