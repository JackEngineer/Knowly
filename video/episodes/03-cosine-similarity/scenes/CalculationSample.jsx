import React from 'react';
import {Easing, Html5Audio, interpolate, useCurrentFrame} from 'remotion';
import {LessonFrame} from './LessonFrame';
import voice from '../assets/sample.m4a';
import cues from '../assets/sample-cues.json';
import {FormulaScene, UnitScene} from './FormulaAndUnit';
import {WorkedExample} from './WorkedExample';

export const sampleFps = 24;
// The review audio holds the last result for 25 frames after the final caption.
export const sampleDuration = cues[cues.length - 1].endFrame + 25;

const byId = Object.fromEntries(cues.map(cue => [cue.id, cue]));
const valueCues = {
  fiveValue: 'five', threeValue: 'bthree', nineValue: 'nine',
  fifteenValue: 'fifteen', decimal: 'result', oneValue: 'one',
};
function at(id) {
  const valueCue = byId[valueCues[id]];
  if (valueCue) {
    const {startFrame, endFrame, valueFrame} = valueCue;
    return valueFrame ?? Math.round(startFrame + 0.6 * (endFrame - startFrame));
  }
  return byId[id].startFrame;
}

const subtitleCues = cues.flatMap(({id, text, startFrame, endFrame, valueFrame}) => {
  const start = startFrame / sampleFps;
  const end = endFrame / sampleFps;
  if (id !== 'result') return [{text, start, end}];
  const reveal = valueFrame / sampleFps;
  const split = text.indexOf('零点六');
  return [
    {text: text.slice(0, split), start, end: reveal},
    {text: text.slice(split), start: reveal, end},
  ];
});

const scenes = [
  {start: 0, number: '07', title: '坐标怎样算成分数？', label: '点积与长度', View: FormulaScene},
  {start: at('unit'), number: '08', title: '把箭头调到一样长', label: '单位长度', View: UnitScene},
  {start: at('example'), number: '09', title: 'B 的分数是多少？', label: '二维算例', View: WorkedExample},
];

export function CosineCalculationSample({withAudio = true, Frame = LessonFrame, views = {}}) {
  const frame = useCurrentFrame();
  const scene = scenes.findLast(scene => frame >= scene.start);
  const {number, title, label} = scene;
  const View = views[Number(number)] ?? scene.View;
  const progress = (id, length = 10, offset = 0) => {
    const start = at(id) + offset;
    return interpolate(frame, [start, start + length], [0, 1], {
      easing: Easing.inOut(Easing.cubic),
      extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
    });
  };
  return <>
    {withAudio && <Html5Audio src={voice}/>}
    <Frame number={number} title={title} label={label} captions={subtitleCues}
      sceneFrame={frame - scene.start}>
      <View frame={frame} at={at} progress={progress}/>
    </Frame>
  </>;
}
