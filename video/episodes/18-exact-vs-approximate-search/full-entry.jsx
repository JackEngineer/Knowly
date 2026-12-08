import React from 'react';
import {Audio, Composition, registerRoot} from 'remotion';
import {Lesson18FullAnimation} from './FullAnimation';
import timing from './full-build/timing.json';
import fullAudio from './full-build/voice-with-countdown.wav';

function Lesson18FullWithAudio() {
  return (
    <>
      <Lesson18FullAnimation />
      <Audio src={fullAudio} />
    </>
  );
}

function Root() {
  return (
    <>
      <Composition
        id="Lesson18Full"
        component={Lesson18FullWithAudio}
        width={1920}
        height={1080}
        fps={timing.fps}
        durationInFrames={timing.durationInFrames}
      />
      <Composition
        id="Lesson18FullSilent"
        component={Lesson18FullAnimation}
        width={1920}
        height={1080}
        fps={timing.fps}
        durationInFrames={timing.durationInFrames}
      />
    </>
  );
}

registerRoot(Root);
