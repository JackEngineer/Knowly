import React from 'react';
import {Audio, Composition, registerRoot} from 'remotion';
import {Lesson17SampleAnimation} from './SampleAnimation';
import timing from './sample-build/timing.json';
import sampleAudio from './sample-build/voice.wav';

function Lesson17SampleWithAudio() {
  return (
    <>
      <Lesson17SampleAnimation />
      <Audio src={sampleAudio} />
    </>
  );
}

function Root() {
  return (
    <>
      <Composition
        id="Lesson17Sample"
        component={Lesson17SampleWithAudio}
        width={1920}
        height={1080}
        fps={timing.fps}
        durationInFrames={timing.durationInFrames}
      />
      <Composition
        id="Lesson17SampleSilent"
        component={Lesson17SampleAnimation}
        width={1920}
        height={1080}
        fps={timing.fps}
        durationInFrames={timing.durationInFrames}
      />
    </>
  );
}

registerRoot(Root);
