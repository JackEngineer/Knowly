import React from 'react';
import {Audio, Composition, registerRoot} from 'remotion';
import {Lesson17FullAnimation} from './FullAnimation';
import timing from './full-build/timing.json';
import fullAudio from './full-build/voice-with-countdown.wav';

function Lesson17FullWithAudio() {
  return (
    <>
      <Lesson17FullAnimation />
      <Audio src={fullAudio} />
    </>
  );
}

function Root() {
  return (
    <>
      <Composition
        id="Lesson17Full"
        component={Lesson17FullWithAudio}
        width={1920}
        height={1080}
        fps={timing.fps}
        durationInFrames={timing.durationInFrames}
      />
      <Composition
        id="Lesson17FullSilent"
        component={Lesson17FullAnimation}
        width={1920}
        height={1080}
        fps={timing.fps}
        durationInFrames={timing.durationInFrames}
      />
    </>
  );
}

registerRoot(Root);
