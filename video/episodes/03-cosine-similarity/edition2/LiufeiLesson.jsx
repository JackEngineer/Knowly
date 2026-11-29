import React from 'react';
import {AbsoluteFill, Html5Audio, OffthreadVideo, Sequence, useCurrentFrame} from 'remotion';
import approvedPicture from '../../../../dist/Knowly-第03课-余弦相似度-底层空间审片-v4.mp4';
import narration from '../assets/lesson-liufei.m4a';
import timing from '../assets/lesson-liufei-timing.json';
import source from '../assets/full-timeline.json';
import {pictureFrames} from './picture-frames.mjs';

const frames = pictureFrames(timing, source.durationFrames);

export function LiufeiLesson() {
  const frame = useCurrentFrame();
  return <AbsoluteFill>
    <Sequence from={frame - frames[frame]} layout="none" name="底层空间定稿画面">
      <OffthreadVideo src={approvedPicture} muted style={{width: '100%', height: '100%'}}/>
    </Sequence>
    <Html5Audio src={narration} name="刘飞 2.0"/>
  </AbsoluteFill>;
}
