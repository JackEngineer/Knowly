import React from 'react';
import {AbsoluteFill, Easing, Html5Audio, interpolate, useCurrentFrame} from 'remotion';
import {NarrationCaption} from '../../../src/components/NarrationCaption';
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

export function CosineCalculationSample() {
  const frame = useCurrentFrame();
  const {number, title, label, View} = scenes.findLast(scene => frame >= scene.start);
  const progress = (id, length = 10, offset = 0) => {
    const start = at(id) + offset;
    return interpolate(frame, [start, start + length], [0, 1], {
      easing: Easing.inOut(Easing.cubic),
      extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
    });
  };
  return <AbsoluteFill style={{
    backgroundColor: '#faf5e9', color: '#1a342e',
    fontFamily: '"Hiragino Sans GB", "PingFang SC", sans-serif',
  }}>
    <Html5Audio src={voice}/>
    <header style={{position: 'absolute', top: 66, left: 82, right: 82}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 26}}>
        <strong style={{fontFamily: 'Georgia, serif', fontSize: 52}}>Knowly</strong>
        <div style={{flex: 1, height: 2, background: '#c8d3c4'}}/>
        <span style={{fontSize: 29, color: '#51685e'}}>知识库实战学习　/　第 03 课</span>
      </div>
      <div style={{marginTop: 47, color: '#b44527', fontSize: 35, fontWeight: 650}}>{label}</div>
      <div style={{marginTop: 12, fontFamily: '"Songti SC", "STSong", serif', fontSize: 77,
        fontWeight: 700, lineHeight: 1.18}}>{title}</div>
      <div style={{marginTop: 21, width: 144, height: 5, background: '#b44527'}}/>
    </header>
    <View frame={frame} at={at} progress={progress}/>
    <div style={{position: 'absolute', left: 82, right: 82, top: 1626,
      borderTop: '2px solid #c8d3c4', paddingTop: 62, textAlign: 'center',
      fontSize: 43, lineHeight: 1.42, fontWeight: 500, textWrap: 'balance'}}>
      <NarrationCaption cues={subtitleCues}/>
    </div>
    <div style={{position: 'absolute', right: 83, bottom: 57, color: '#51685e', fontSize: 26}}>
      {number} / 15
    </div>
  </AbsoluteFill>;
}
