import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {ConceptScene} from './ConceptScenes';
import {ExperimentScene} from './ExperimentScenes';
import timeline from './full-timeline.json';
import './full-lesson.css';

const chapters = [
  '文本嵌入', '语义检索', '人工编号', '匹配训练', '句子编码',
  '本机实验', '预测排名', '检索结果', '更换问法', '回顾与小测',
];

export const lessonFrames = Math.round(timeline.duration * timeline.fps);
export const lessonFps = timeline.fps;

export function FullLesson() {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const starts = timeline.scenes.map(({start}) => Math.round(start * fps));
  const current = starts.findLastIndex((start) => frame >= start);
  const caption = timeline.cues.find((cue) =>
    frame >= Math.round(cue.start * fps) && frame < Math.round(cue.end * fps));

  return <AbsoluteFill className="full-lesson">
    <Audio src={staticFile('full/voice.wav')}/>
    <div className="lesson-masthead"><span>Knowly</span><div>第 01 课　/　文本嵌入</div></div>
    <div className="lesson-stage">
      {timeline.scenes.map(({id, start, end}, i) => {
        const Scene = i < 5 ? ConceptScene : ExperimentScene;
        return <Sequence key={id} name={chapters[i]} from={starts[i]}
          durationInFrames={Math.round(end * fps) - starts[i]}>
          <Scene id={id} start={start} cues={timeline.cues}/>
        </Sequence>;
      })}
    </div>
    <div className="lesson-subtitles">{caption?.text}</div>
    <div className="lesson-colophon">
      <div className="lesson-progress">{chapters.map((chapter, i) =>
        <i key={chapter} className={i <= current ? 'read' : ''}/>)}</div>
      <div className="lesson-folio"><span>{String(current + 1).padStart(2, '0')}　/　{chapters[current]}</span>
        <span>AI 配音 · Tina老师 2.0</span></div>
    </div>
  </AbsoluteFill>;
}
