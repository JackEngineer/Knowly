import React from 'react';
import {AbsoluteFill, Audio, Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import './ranking.css';

const documents = [
  {id: 'A', title: '旧版说明', before: 0.3917, after: 0.3065},
  {id: 'B', title: '新版说明', before: 0.4400, after: 0.3177},
  {id: 'C', title: '标签技巧', before: 0.4343, after: 0.3430},
];

const captions = [
  [0.217, 3.382, '你觉得刚才排第三的 B 会往前走吗？'],
  [6.032, 8.872, '这次顺序变成了 A、B、C。'],
  [9.3395, 12.3345, 'B 升到第二，A 仍然排在第一。'],
  [12.7545, 16, '对比两次结果，换个问法，\n句向量的数值会随之变化，'],
];

export function RankingChart({progress}) {
  const ranked = (field) => [...documents].sort((a, b) => a[field] - b[field]);
  const before = ranked('before');
  const after = ranked('after');
  const y = (rank) => 82 + rank * 166;
  return <section className="chart">
    <div className="chart-label"><b>第一次检索</b><span>余弦距离越小，排名越靠前</span><b>第二次检索</b></div>
    <div className="plot">
      <svg viewBox="0 0 920 496" width="920" height="496" aria-hidden="true">
        {[0, 1, 2].map((i) => <line key={i} x1="0" x2="920" y1={y(i)} y2={y(i)} stroke="#d7d5c7" strokeDasharray="5 8" />)}
        {before.map((doc, i) => {
          const j = after.indexOf(doc);
          const color = doc.id === 'B' ? '#b84e2f' : '#758a7c';
          const path = 'M 238 '+y(i)+' C 405 '+y(i)+' 503 '+y(j)+' 682 '+y(j);
          return <path key={doc.id} d={path} fill="none" stroke={color}
            strokeWidth={doc.id === 'B' ? 11 : 5} strokeLinecap="round"
            pathLength="1" strokeDasharray="1" strokeDashoffset={1-progress} opacity={progress > 0 ? 1 : 0}/>;
        })}
      </svg>
      {['before','after'].map((field) => (field === 'before' ? before : after).map((doc, i) =>
        <div key={field+doc.id} className={'entry '+field+(doc.id === 'B' ? ' emphasis' : '')}
          style={{top: y(i)-51, opacity: field === 'before' ? 1 : Math.max(0,(progress-.66)/.34)}}>
          <b>{doc.id}</b><div>{doc.title}<strong>{doc[field].toFixed(4)}</strong></div>
        </div>))}
      {progress === 0 && <div className="unknown">待揭晓</div>}
    </div>
  </section>;
}

export function RankingChange() {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const sec = frame/fps;
  const progress = interpolate(sec, [6.032, 7.65], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic),
  });
  const cue = captions.find(([start,end]) => sec >= start && sec < end);
  return <AbsoluteFill className="lesson-01-embedding page">
    <Audio src={staticFile('01-embedding/voice.wav')}/>
    <header><b>Knowly</b><span>第 01 课　/　中文句向量</span></header>
    <h1>只换一种问法</h1>
    <aside><Img src={staticFile('01-embedding/offline.png')}/><div><small>第一次</small><p>没网时还能查笔记吗？</p>
      <small>第二次</small><p>断网后能读到笔记<b>正文</b>吗？</p></div></aside>
    <RankingChart progress={progress}/>
    <div className="finding" key={sec >= 9.3395 ? 'result' : 'question'}>
      <span>{sec < 9.3395 ? '观察 B' : '两轮对照'}</span>
      {sec < 9.3395 ? 'B 的排名会变吗？' : <><b>B</b> 从第 3 升到第 2</>}
    </div>
    <div className="caption">{cue?.[2]}</div>
    <footer><span>Embedding 实验手记</span><span>AI 配音 · Tina老师 2.0</span></footer>
  </AbsoluteFill>;
}
