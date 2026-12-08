import React from 'react';
import {Audio, Composition, registerRoot} from 'remotion';
import {Lesson20FullAnimation} from './FullAnimation';
import timing from './full-build/timing.json';
import fullAudio from './full-build/voice-full.wav';

function Lesson20FullWithAudio() {
  return (
    <>
      <Lesson20FullAnimation />
      <Audio src={fullAudio} />
    </>
  );
}

function Root() {
  return (
    <>
      <Composition
        id="Lesson20Full"
        component={Lesson20FullWithAudio}
        width={1920}
        height={1080}
        fps={timing.fps}
        durationInFrames={timing.durationInFrames}
      />
      <Composition
        id="Lesson20FullSilent"
        component={Lesson20FullAnimation}
        width={1920}
        height={1080}
        fps={timing.fps}
        durationInFrames={timing.durationInFrames}
      />
    </>
  );
}

registerRoot(Root);
