import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';

export function NarrationCaption({cues, className}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const caption = cues.find(({start, end}) =>
    frame >= Math.round(start * fps) && frame < Math.round(end * fps));
  return <div className={className}>{caption?.text}</div>;
}
