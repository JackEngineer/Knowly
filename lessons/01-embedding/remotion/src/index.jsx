import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {RankingChange} from './RankingChange';

const Root = () => <Composition id="RankingChange" component={RankingChange}
  width={1080} height={1920} fps={24} durationInFrames={384} />;

registerRoot(Root);
