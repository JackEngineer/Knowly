import React from 'react';
import {Audio, Composition, registerRoot} from 'remotion';
import {Lesson16SampleAnimation} from './SampleAnimation';
import timing from './sample-build/timing.json';
import sampleAudio from './sample-build/voice.wav';

function Lesson16SampleWithAudio() {
  return (
    <>
      <Lesson16SampleAnimation />
      <Audio src={sampleAudio} />
    </>
  );
}

function Root() {
  return (
    <>
      <Composition
        id="Lesson16Sample"
        component={Lesson16SampleWithAudio}
        width={1080}
        height={1920}
        fps={timing.fps}
        durationInFrames={timing.durationInFrames}
      />
      <Composition
        id="Lesson16SampleSilent"
        component={Lesson16SampleAnimation}
        width={1080}
        height={1920}
        fps={timing.fps}
        durationInFrames={timing.durationInFrames}
      />
    </>
  );
}

registerRoot(Root);
