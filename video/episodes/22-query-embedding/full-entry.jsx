import React from 'react';
import {Audio, Composition, registerRoot} from 'remotion';
import {Lesson22FullAnimation} from './FullAnimation';
import timing from './full-build/timing.json';
import fullAudio from './full-build/voice-full.wav';

function Lesson22FullWithAudio() {
  return (
    <>
      <Lesson22FullAnimation />
      <Audio src={fullAudio} />
    </>
  );
}

function Root() {
  return (
    <>
      <Composition
        id="Lesson22Full"
        component={Lesson22FullWithAudio}
        width={1920}
        height={1080}
        fps={timing.fps}
        durationInFrames={timing.durationInFrames}
      />
      <Composition
        id="Lesson22FullSilent"
        component={Lesson22FullAnimation}
        width={1920}
        height={1080}
        fps={timing.fps}
        durationInFrames={timing.durationInFrames}
      />
    </>
  );
}

registerRoot(Root);
