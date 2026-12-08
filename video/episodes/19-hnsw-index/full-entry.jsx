import React from 'react';
import {Audio, Composition, registerRoot} from 'remotion';
import {Lesson19FullAnimation} from './FullAnimation';
import timing from './full-build/timing.json';
import fullAudio from './full-build/voice-full.wav';

function Lesson19FullWithAudio() {
  return (
    <>
      <Lesson19FullAnimation />
      <Audio src={fullAudio} />
    </>
  );
}

function Root() {
  return (
    <>
      <Composition
        id="Lesson19Full"
        component={Lesson19FullWithAudio}
        width={1920}
        height={1080}
        fps={timing.fps}
        durationInFrames={timing.durationInFrames}
      />
      <Composition
        id="Lesson19FullSilent"
        component={Lesson19FullAnimation}
        width={1920}
        height={1080}
        fps={timing.fps}
        durationInFrames={timing.durationInFrames}
      />
    </>
  );
}

registerRoot(Root);
