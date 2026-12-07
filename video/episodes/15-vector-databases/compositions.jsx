import React from 'react';
import {Audio, Composition} from 'remotion';
import {Lesson15FullAnimation} from './FullAnimation';
import timing from './full-build/timing.json';
import fullAudio from './full-build/voice.wav';

export function Lesson15FullWithAudio() {
  return (
    <>
      <Lesson15FullAnimation />
      <Audio src={fullAudio} />
    </>
  );
}

export function Lesson15Compositions() {
  return (
    <>
      <Composition
        id="Lesson15Full"
        component={Lesson15FullWithAudio}
        width={1080}
        height={1920}
        fps={timing.fps}
        durationInFrames={timing.durationInFrames}
      />
      <Composition
        id="Lesson15FullSilent"
        component={Lesson15FullAnimation}
        width={1080}
        height={1920}
        fps={timing.fps}
        durationInFrames={timing.durationInFrames}
      />
    </>
  );
}
