import React from 'react';
import {Audio, Composition, registerRoot} from 'remotion';
import {Lesson16FullAnimation} from './FullAnimation';
import timing from './full-build/timing.json';
import fullAudio from './full-build/voice-with-countdown.wav';

function Lesson16FullWithAudio() {
  return (
    <>
      <Lesson16FullAnimation />
      <Audio src={fullAudio} />
    </>
  );
}

function Root() {
  return (
    <>
      <Composition
        id="Lesson16Full"
        component={Lesson16FullWithAudio}
        width={1080}
        height={1920}
        fps={timing.fps}
        durationInFrames={timing.durationInFrames}
      />
      <Composition
        id="Lesson16FullSilent"
        component={Lesson16FullAnimation}
        width={1080}
        height={1920}
        fps={timing.fps}
        durationInFrames={timing.durationInFrames}
      />
    </>
  );
}

registerRoot(Root);
