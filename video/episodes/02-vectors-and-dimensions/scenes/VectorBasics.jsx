import React from 'react';
import {Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import experiment from '../assets/embedding-experiment.json';
import './vector-basics.css';

const [original, changed, documentExample] = experiment;
const questions = [original, changed];
const dimensions = original.dimensions;

function useSceneTime() {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return frame / fps;
}

function progress(time, at, duration = 0.42) {
  return interpolate(time, [at, at + duration], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
}

function Enter({time, at, children, className = '', drift = 16}) {
  const amount = progress(time, at);
  return <div className={className} style={{
    opacity: amount,
    translate: `0 ${(1 - amount) * drift}px`,
  }}>{children}</div>;
}

function Heading({label, children}) {
  return <header className="k2-heading">
    <div>{label}</div>
    <h1>{children}</h1>
  </header>;
}

function DownArrow() {
  return <svg className="vb-down" width="40" height="51" viewBox="0 0 40 51" aria-hidden="true">
    <path d="M20 1v42m-10-10 10 10 10-10" fill="none" stroke="currentColor" strokeWidth="2.8"
      strokeLinecap="round" strokeLinejoin="round"/>
  </svg>;
}

function QuestionCard({example}) {
  return <div className="vb-question k2-slip">
    <div className="vb-label">{example.label}</div>
    <div className="vb-phrase">{example.phrase}</div>
  </div>;
}

export function OpeningQuestion({timing}) {
  const time = useSceneTime();
  const introduction = timing.intro !== undefined;
  const questionVisible = introduction ? progress(time, timing.lead, 0.45) : 1;
  const introVisible = introduction ? 1 - progress(time, timing.lead - 0.45, 0.45) : 0;
  return <section className="vb-scene vb-opening">
    {introduction && <div className="vb-introduction" style={{opacity: introVisible}}>
      <div className="vb-introduction-series">知识库实战学习</div>
      <div className="vb-introduction-title">向量与维度</div>
      <div className="vb-introduction-name">吗喽小李 <span>· 第 02 课</span></div>
    </div>}
    <div style={{opacity: questionVisible}}>
    <Heading label="向量与维度">换个问法，什么会变？</Heading>
    <div className="vb-questions">
      <Enter time={time} at={timing.original}><QuestionCard example={original}/></Enter>
      <Enter time={time} at={timing.changed}><QuestionCard example={changed}/></Enter>
    </div>
    <Enter time={time} at={timing['same-model']} className="vb-model-branch">
      <DownArrow/>
      <div className="k2-model">同一个模型</div>
    </Enter>
    <div className="vb-options">
      {['数字的取值', '数字的个数', '两样都变'].map((option, index) => <Enter
        key={option} time={time} at={timing.ask + 0.7 + index * 1.24} className="vb-option">
        <i aria-hidden="true"/>{option}
      </Enter>)}
    </div>
    </div>
  </section>;
}

function ExperimentRow({example, time, showRow, showValues, showCount, markAt, clearAt}) {
  const marked = markAt !== undefined && time >= markAt && time < clearAt;
  return <Enter time={time} at={showRow} className="vb-experiment-row k2-slip">
    <div className="vb-label">{example.label}</div>
    <div className="vb-phrase">{example.phrase}</div>
    <div className="vb-output">
      <Enter time={time} at={showValues} drift={0}>
        <code className="vb-values">
          {'['}<span className={marked ? 'vb-marked' : undefined}>{example.values[0]}</span>
          {', '}{example.values[1]}{', '}{example.values[2]}{', …]'}
        </code>
      </Enter>
      <Enter time={time} at={showCount} className="vb-output-count" drift={0}>
        <strong>{example.dimensions}</strong><span>项</span>
      </Enter>
    </div>
  </Enter>;
}

export function EmbeddingResults({timing}) {
  const time = useSceneTime();
  const first = timing['first-value'];
  const next = timing['next-value'];
  const both = timing['both-counts'];
  const doc = timing.document;
  const third = timing['third-count'];

  return <section className="vb-scene">
    <Heading label="Mac 句向量实验">换个问法，实测一次</Heading>
    <div className="vb-results-heading">
      <strong>简体中文句向量模型</strong><span>实测输出</span>
    </div>
    <div className="vb-results">
      <ExperimentRow example={original} time={time} showRow={0.3} showValues={first}
        markAt={first} clearAt={next} showCount={both}/>
      <ExperimentRow example={changed} time={time} showRow={1.12} showValues={next}
        markAt={next} clearAt={both} showCount={both}/>
      <ExperimentRow example={documentExample} time={time} showRow={doc} showValues={third}
        showCount={third}/>
    </div>
    <Enter time={time} at={first + 0.25} className="vb-result-note" drift={0}>每组摘录前三项</Enter>
  </section>;
}

const indexPreview = [1, 2, 3, '…', dimensions - 2, dimensions - 1, dimensions];

export function VectorDimensions({timing}) {
  const time = useSceneTime();
  const bracket = progress(time, timing.dimension, 0.66);
  return <section className="vb-scene">
    <Heading label="坐标个数">数一数，有多少维？</Heading>
    <div className="vb-input-widths">
      {experiment.map((example, index) => <Enter className="vb-input-row" key={example.label}
        time={time} at={0.35 + index * 0.32} drift={8}>
        <b>{example.label}</b>
        <span>{example.characters} 个字符</span>
        <Enter time={time} at={timing.fixed} className="vb-output-count" drift={0}>
          <strong>{example.dimensions}</strong><span>项</span>
        </Enter>
      </Enter>)}
    </div>
    <div className="vb-token-note">字符数包含句末标点</div>
    <Enter time={time} at={timing.coordinate} className="vb-indices">
      <div className="vb-label">坐标序号</div>
      <div className="vb-index-row">
        {indexPreview.map((index) => <div key={index}
          className={index === '…' ? 'vb-index-gap' : `vb-index${index === 1 ? ' vb-selected' : ''}`}>{index}</div>)}
      </div>
      <div className="vb-ruler">
        <svg viewBox="0 0 860 54" preserveAspectRatio="none" aria-hidden="true">
          <path d="M1 1 V23 Q1 34 12 34 H848 Q859 34 859 23 V1" fill="none"
            stroke="currentColor" strokeWidth="2.6" pathLength="1" strokeDasharray="1"
            strokeDashoffset={1 - bracket}/>
        </svg>
        <Enter time={time} at={timing.dimension + 0.55} className="vb-brace-label" drift={0}>
          {dimensions} 个坐标
        </Enter>
      </div>
    </Enter>
    <Enter time={time} at={timing.dimension + 1.05} className="vb-dimension-answer">
      <strong>{dimensions}</strong><span>维</span>
    </Enter>
    <Enter time={time} at={timing.locate} className="vb-locate-note">
      这些坐标在给什么定位？
    </Enter>
  </section>;
}

export function VectorPoint({timing}) {
  const time = useSceneTime();
  const slots = [
    {index: 1, label: '第一维', at: timing.first},
    {index: 2, label: '第二维', at: timing.second},
    {index: '…'},
    {index: dimensions, label: `第 ${dimensions} 维`, at: timing.last},
  ];
  const activeSlot = slots.findLast(({at}) => at !== undefined && time >= at);
  const together = time >= timing.place;

  return <section className="vb-scene">
    <Heading label="坐标和位置">一组坐标，确定一个点</Heading>
    <Enter time={time} at={0.25}><QuestionCard example={original}/></Enter>
    <Enter time={time} at={timing.ordered}>
      <DownArrow/>
      <div className={`vb-mapping${together ? ' vb-mapping-together' : ''}`}>
        <div className="vb-label">坐标序号</div>
        <div className="vb-mapping-row">
          {slots.map((slot) => <div key={slot.index}>
            <div className={slot.label
              ? `vb-index${together || slot === activeSlot ? ' vb-selected' : ''}`
              : 'vb-index-gap'}>{slot.index}</div>
            {slot.label && <Enter time={time} at={slot.at} className="vb-mapping-label" drift={5}>
              <span aria-hidden="true">↓</span>{slot.label}
            </Enter>}
          </div>)}
        </div>
      </div>
    </Enter>
    <Enter time={time} at={timing.place} className="vb-point-group">
      <DownArrow/>
      <div className="vb-position">
        <i aria-hidden="true"/>
        <div className="vb-label">位置示意</div>
        <strong>这个问题在向量空间里的位置</strong>
      </div>
    </Enter>
    <Enter time={time} at={timing.compare + 0.7} className="vb-compare-note">
      检索时比较完整的向量
    </Enter>
  </section>;
}
