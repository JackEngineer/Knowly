import React from 'react';
import {AbsoluteFill, interpolate, useVideoConfig} from 'remotion';
import {DepthGrid} from '../../03-cosine-similarity/edition2/DepthGrid';

const PAPER = '#faf5e9';
const CARD = '#fffaf0';
const INK = '#1a342e';
const MUTED = '#51685e';
const RULE = '#c8d3c4';
const TEAL = '#17685c';
const RED = '#b44527';
const GOLD = '#c58a46';
const GOLD_PAPER = '#fbedd4';
const SANS = '"Hiragino Sans GB", "PingFang SC", sans-serif';
const SERIF = '"Songti SC", "STSong", Georgia, serif';

const PASSAGES = {A: '已下载', B: '笔记正文', C: '标签整理'};
const ROW_CENTERS = [922, 1093, 1294];
const COLUMN_WIDTH = 339;
const MODELS = [
  {name: 'Mac 模型', left: 151, color: TEAL, tint: '#e2ebe6'},
  {name: 'BGE 模型', left: 607, color: RED, tint: '#f5e3d7'},
];

function enter(frame, start, duration, settledBy = Infinity) {
  const end = Math.min(start + duration, settledBy);
  if (end <= start) return Number(frame >= end);
  return interpolate(frame, [start, end], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
}

export function LessonPaper({section, title}) {
  return <>
    <div style={{
      position: 'absolute', left: 53, top: 48, width: 972, height: 1546,
      boxSizing: 'border-box', borderRadius: 12, background: PAPER,
      border: '1px solid #cfd2bf', boxShadow: '6px 8px 0 #0c100f',
    }}/>
    <header>
      <strong style={{
        position: 'absolute', left: 89, top: 73, fontFamily: 'Georgia, serif', fontSize: 50,
        lineHeight: 1.2,
      }}>Knowly</strong>
      <div style={{position: 'absolute', left: 305, top: 113, width: 269, height: 2, background: RULE}}/>
      <div style={{
        position: 'absolute', right: 95, top: 93, fontSize: 30, fontWeight: 700, color: MUTED,
      }}>知识库实战学习 &nbsp;/&nbsp; 第 04 课</div>
      <div style={{
        position: 'absolute', left: 92, top: 163, color: TEAL, fontSize: 35, fontWeight: 700,
      }}>{section}</div>
      <div style={{position: 'absolute', left: 88, top: 223, fontFamily: SERIF, fontSize: 73}}>
        {title}
      </div>
      <div style={{position: 'absolute', left: 92, top: 347, width: 129, height: 5, background: RED}}/>
    </header>
  </>;
}

function Question({emphasized}) {
  return <div style={{
    position: 'absolute', left: 91, top: 420, width: 898, height: 170,
    boxSizing: 'border-box', border: `2px solid ${RULE}`, borderRadius: 12, background: CARD,
  }}>
    <div style={{position: 'absolute', left: 0, top: 25, width: 8, height: 115, background: TEAL}}/>
    <div style={{
      position: 'absolute', left: 33, top: 18, fontSize: 30, fontWeight: 700, color: MUTED,
    }}>第二轮提问</div>
    <div style={{
      position: 'absolute', left: 32, top: 67, fontSize: 58, fontWeight: 700, whiteSpace: 'nowrap',
    }}>
      断网后能读到<span style={{
        color: emphasized ? TEAL : INK,
        background: emphasized ? 'linear-gradient(transparent 72%, #e7d8b6 72%)' : undefined,
      }}>笔记正文</span>吗？
    </div>
  </div>;
}

function Candidates({progress}) {
  return <div style={{
    position: 'absolute', inset: 0, opacity: progress, transform: `translateY(${(1 - progress) * 9}px)`,
  }}>
    <div style={{
      position: 'absolute', left: 92, top: 646, fontSize: 32, fontWeight: 700, color: MUTED,
    }}>候选资料</div>
    {Object.entries(PASSAGES).map(([letter, title], index) => <div key={letter} style={{
      position: 'absolute', left: 269 + 246 * index, top: 626, width: 224, height: 85,
      boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 18, paddingLeft: 19,
      border: `2px solid ${RULE}`, borderRadius: 12, background: CARD, whiteSpace: 'nowrap',
    }}>
      <strong style={{fontSize: 36, color: TEAL}}>{letter}</strong>
      <span style={{fontSize: 34}}>{title}</span>
    </div>)}
  </div>;
}

function RankCell({left, row, color, answer, tracked}) {
  return <div style={{
    position: 'absolute', left, top: ROW_CENTERS[row] - 67, width: COLUMN_WIDTH, height: 134,
    display: 'flex', alignItems: 'center', boxSizing: 'border-box', borderRadius: 17,
    border: `2px solid ${tracked ? GOLD : RULE}`, background: tracked ? GOLD_PAPER : CARD,
  }}>
    {answer ? <>
      <strong style={{
        flex: '0 0 109px', fontSize: 65, paddingLeft: 30, boxSizing: 'border-box',
        color: row === 0 ? color : INK,
      }}>{answer}</strong>
      <span style={{
        fontSize: 41, fontWeight: tracked ? 700 : 400, whiteSpace: 'nowrap',
      }}>{PASSAGES[answer]}</span>
    </> : row === 0 ? (
      <strong style={{
        width: '100%', textAlign: 'center', fontSize: 71, lineHeight: 1,
      }}>？</strong>
    ) : <div style={{width: 127, height: 12, margin: 'auto', borderRadius: 6, background: RULE}}/>}
  </div>;
}

function Ranking({frame, cues}) {
  const full = frame >= cues.complete;
  const tracked = frame >= cues.trackB;
  const answers = [
    [frame >= cues.macFirst ? 'A' : null, frame >= cues.macSecond ? 'B' : null, full ? 'C' : null],
    [frame >= cues.bgeFirst ? 'B' : null, full ? 'A' : null, full ? 'C' : null],
  ];
  const trackProgress = enter(frame, cues.trackB, 12);
  const x1 = MODELS[0].left + COLUMN_WIDTH;
  const x2 = MODELS[1].left;
  const y1 = ROW_CENTERS[1];
  const y2 = ROW_CENTERS[0];
  return <>
    {ROW_CENTERS.map((y, row) => <div key={y} style={{
      position: 'absolute', left: 89, top: y - 28, width: 40, height: 56,
      display: 'grid', placeItems: 'center', fontSize: 36, color: MUTED, fontWeight: 700,
    }}>{row + 1}</div>)}
    {MODELS.map(({name, left, color, tint}, column) => <React.Fragment key={name}>
      <div style={{
        position: 'absolute', top: 752, left, width: COLUMN_WIDTH, height: 78,
        borderRadius: 12, display: 'grid', placeItems: 'center', background: tint,
        color, fontSize: 37, fontWeight: 700,
      }}>{name}</div>
      {answers[column].map((answer, row) => <RankCell
        key={row} left={left} row={row} color={color} answer={answer}
        tracked={tracked && answer === 'B'}
      />)}
    </React.Fragment>)}
    {tracked && <svg aria-hidden="true" width="1080" height="1920"
      style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
      <line x1={x1} y1={y1} x2={x1 + (x2 - x1) * trackProgress}
        y2={y1 + (y2 - y1) * trackProgress} stroke={GOLD} strokeWidth="5"/>
      <circle cx={x1} cy={y1} r="7" fill={GOLD}/>
      {trackProgress === 1 && <circle cx={x2} cy={y2} r="7" fill={GOLD}/>}
    </svg>}
  </>;
}

export function RankingRound({frame, cues}) {
  const {fps} = useVideoConfig();
  const revealing = frame >= cues.revealStart;
  return <AbsoluteFill style={{background: '#141a19', color: INK, fontFamily: SANS}}>
    <DepthGrid frame={frame} fps={fps} opacity={0.48}/>
    <LessonPaper section="第二轮" title={revealing ? '第二轮排名' : '猜猜谁排第一'}/>
    <Question emphasized={frame >= cues.questionEmphasis}/>
    <Candidates progress={enter(frame, cues.candidates, 12, cues.pauseStart)}/>
    <Ranking frame={frame} cues={cues}/>
    {frame >= cues.prediction && !revealing && <div style={{
      position: 'absolute', top: 1436, left: 90, right: 90, textAlign: 'center',
      fontSize: 48, fontWeight: 700,
    }}>两边还会都把 A 排第一吗？</div>}
    <div aria-hidden="true" style={{
      position: 'absolute', top: 1660, left: 66, right: 66, height: 158, boxSizing: 'border-box',
      border: '2px solid #3a4b40', borderRadius: 19, background: '#151d1a',
    }}/>
    <div style={{position: 'absolute', top: 1844, right: 92, color: '#c7cfc2', fontSize: 27}}>
      {revealing ? '08' : '07'} / 16
    </div>
  </AbsoluteFill>;
}
