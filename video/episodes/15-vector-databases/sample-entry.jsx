import React from 'react';
import {Audio, Composition, registerRoot} from 'remotion';
import {Lesson15SampleAnimation} from './SampleAnimation';
import timing from './sample-build/timing.json';
import sampleAudio from './sample-build/voice.wav';

function Lesson15SampleWithAudio() {
  return (
    <>
      <Lesson15SampleAnimation />
      <Audio src={sampleAudio} />
    </>
  );
}

function Root() {
  return (
    <>
      <Composition
        id="Lesson15Sample"
        component={Lesson15SampleWithAudio}
        width={1080}
        height={1920}
        fps={timing.fps}
        durationInFrames={timing.durationInFrames}
      />
      <Composition
        id="Lesson15SampleSilent"
        component={Lesson15SampleAnimation}
        width={1080}
        height={1920}
        fps={timing.fps}
        durationInFrames={timing.durationInFrames}
      />
    </>
  );
}

registerRoot(Root);
