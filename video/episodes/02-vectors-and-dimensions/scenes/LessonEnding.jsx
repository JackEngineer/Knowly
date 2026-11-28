import React from 'react';
import {Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import experiment from '../assets/embedding-experiment.json';
import {Heading, Reveal} from './LessonFrame';
import './lesson-ending.css';

const [firstQuestion, secondQuestion] = experiment;

function RecapCard({input, startsAt, countStartsAt}) {
  return <Reveal at={startsAt} className="k2-slip k2-recap-card">
    <h2>{input.phrase}</h2>
    <div className="k2-recap-metrics">
      <span>第一项 <strong>{input.values[0]}</strong></span>
      <Reveal at={countStartsAt} drift={0}><span>共 <b>{input.dimensions}</b> 项</span></Reveal>
    </div>
  </Reveal>;
}

function RevisitingMap() {
  const origin = [64, 242];
  const cell = 34;
  const coordinates = [[2, 5], [5, 2]];
  const colors = ['var(--k2-red)', 'var(--k2-green)'];
  return <div className="k2-recap-map">
    <svg viewBox="0 0 348 280" role="img" aria-label="在同一张地图上，右 2 前 5 和右 5 前 2 是两个位置示例">
      <g stroke="#baaa8585" strokeWidth="1.5">
        {Array.from({length: 6}, (_, index) => {
          const n = index + 1;
          const x = origin[0] + n * cell;
          const y = origin[1] - n * cell;
          return <React.Fragment key={n}>
            <path d={`M${x} ${origin[1]}v-${6 * cell}`}/>
            <path d={`M${origin[0]} ${y}h${6 * cell}`}/>
          </React.Fragment>;
        })}
      </g>
      <path d="M64 29v213h232M289 235l7 7-7 7M58 37l6-8 6 8" fill="none"
        stroke="var(--k2-ink)" strokeWidth="2.5" strokeLinejoin="round"/>
      <circle cx={origin[0]} cy={origin[1]} r="6" fill="var(--k2-ink)"/>
      <g fill="var(--k2-ink)" fontSize="23">
        <text x="27" y="36">前</text><text x="310" y="249">右</text>
      </g>
      {coordinates.map(([right, forward], index) => {
        const x = origin[0] + right * cell;
        const y = origin[1] - forward * cell;
        return <g key={right} fill={colors[index]}>
          <circle cx={x} cy={y} r="10" stroke="var(--k2-paper)" strokeWidth="3"/>
          <text x={x + 14} y={y - 10} fontSize="25" fontWeight="650">({right}, {forward})</text>
        </g>;
      })}
    </svg>
    <div><strong>同一套坐标规则</strong><span>两个示意位置</span></div>
  </div>;
}

export function Recap({timing}) {
  return <section>
    <Heading label="回到开头">换句话，坐标值变了</Heading>
    <div className="k2-recap-cards">
      <RecapCard input={firstQuestion} startsAt={0} countStartsAt={timing.count}/>
      <RecapCard input={secondQuestion} startsAt={timing.value} countStartsAt={timing.count}/>
    </div>
    <div className="k2-recap-summary">
      <Reveal at={timing.value} className="k2-value-change">取值变了</Reveal>
      <Reveal at={timing.count} className="k2-count-stays">仍是 {firstQuestion.dimensions} 项</Reveal>
    </div>
    <Reveal at={timing.map}><RevisitingMap/></Reveal>
  </section>;
}

const zero = [127, 571];
const question = [537, 166];
const document = [690, 340];
const gridStyle = {fill: 'none', stroke: '#baaa8578', strokeWidth: 1.5};

function ArrowDiagram({timing}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const now = frame / fps;
  const ramp = (start, width) => interpolate(now, [start, start + width], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic),
  });
  const progress = ramp(timing.arrows, 1.7);
  const [x, y] = zero;
  const questionAngle = Math.atan2(question[1] - y, question[0] - x);
  const documentAngle = Math.atan2(document[1] - y, document[0] - x);
  const radius = 200;
  const arcX = (angle) => x + radius * Math.cos(angle);
  const arcY = (angle) => y + radius * Math.sin(angle);
  const direction = questionAngle + ramp(timing.direction, 1.3) * (documentAngle - questionAngle);

  return <svg className="k2-direction-chart" viewBox="0 0 900 683" role="img" aria-label="方向示意。问题和资料分别由同一个原点连出一支箭头。">
    <defs>
      <marker id="k2-question-tip" viewBox="0 0 12 12" refX="11" refY="6"
        markerWidth="23" markerHeight="23" markerUnits="userSpaceOnUse" orient="auto">
        <path d="M1 1l10 5L1 11" fill="none" stroke="var(--k2-red)" strokeWidth="2.7" strokeLinecap="round"/>
      </marker>
      <marker id="k2-document-tip" viewBox="0 0 12 12" refX="11" refY="6"
        markerWidth="23" markerHeight="23" markerUnits="userSpaceOnUse" orient="auto">
        <path d="M1 1l10 5L1 11" fill="none" stroke="var(--k2-green)" strokeWidth="2.7" strokeLinecap="round"/>
      </marker>
    </defs>
    <g style={gridStyle}>
      {Array.from({length: 7}, (_, i) => <path key={i} d={`M${x + (i + 1) * 88} 76V${y}`}/>)}
      {Array.from({length: 5}, (_, i) => <path key={i} d={`M${x} ${y - (i + 1) * 88}H765`}/>)}
    </g>
    <path d="M127 58v513h669M119 69l8-11 8 11M786 563l10 8-10 8" fill="none"
      stroke="var(--k2-ink)" strokeWidth="2.8" strokeLinejoin="round"/>
    <g fill="var(--k2-ink)">
      <circle cx={x} cy={y} r="10"/>
      <text x={x - 57} y={y + 56} fontSize="32">起点 0</text>
    </g>
    {[
      {label: '问题', pos: question, color: 'var(--k2-red)', marker: 'k2-question-tip'},
      {label: '资料', pos: document, color: 'var(--k2-green)', marker: 'k2-document-tip'},
    ].map(({label, pos: [endX, endY], color, marker}) => <g key={label}>
      {progress > 0 && <line x1={x} y1={y} x2={x + (endX - x) * progress} y2={y + (endY - y) * progress}
        stroke={color} strokeWidth="8" strokeLinecap="round" markerEnd={`url(#${marker})`}/>}
      <circle cx={endX} cy={endY} r="11" fill={color} stroke="var(--k2-paper)" strokeWidth="3"
        opacity={1 - progress}/>
      <text x={endX + 22} y={endY + 8} fill={color} fontSize="49" fontWeight="720">{label}</text>
    </g>)}
    <path d={`M${arcX(questionAngle)} ${arcY(questionAngle)} A${radius} ${radius} 0 0 1 ${arcX(direction)} ${arcY(direction)}`}
      fill="none" stroke="#a47b40" strokeWidth="6" strokeLinecap="round"/>
  </svg>;
}

export function NextLesson({timing}) {
  return <section>
    <Heading label="从同一个起点出发">怎么比较箭头方向？</Heading>
    <div className="k2-direction-key"><b>从同一个起点画箭头</b><span>方向示意</span></div>
    <ArrowDiagram timing={timing}/>
    <Reveal at={timing.next} className="k2-next-card">
      <span>第 03 课</span><b>余弦相似度</b>
    </Reveal>
  </section>;
}
