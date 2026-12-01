import React from 'react';
import {Audio, Composition} from 'remotion';
import text from '../../../../lessons/08-knowledge-data-sources/分镜/素材/B-文字层.png';
import image from '../../../../lessons/08-knowledge-data-sources/分镜/素材/B-纯图像.png';
import Opening from './Opening';
import narration from './narration.wav';
import timing from './timing.json';

const pages = {text, image};

export function OpeningWithVoice() {
  return <>
    <Opening timing={timing} pages={pages}/>
    <Audio src={narration}/>
  </>;
}

export function RevisedOpeningComposition() {
  return <Composition id="KnowlySourcesOpening" component={OpeningWithVoice}
    width={1080} height={1920} fps={timing.fps} durationInFrames={timing.durationInFrames}/>;
}
