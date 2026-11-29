import React from 'react';

const ink = 'var(--space-ink, #1a342e)';
const muted = 'var(--space-muted, #51685e)';
const teal = 'var(--space-teal, #17685c)';
const red = 'var(--space-red, #b44527)';
const grid = 'var(--space-rule, #c8d3c4)';
const overlay = {position: 'absolute', inset: 0, width: '100%', height: '100%'};

function Diagram({label, children}) {
  return <svg style={overlay} viewBox="0 0 1080 1920" role="img" aria-label={label}
    fontFamily={'"Hiragino Sans GB", "PingFang SC", sans-serif'}
    textAnchor="middle" dominantBaseline="central" fill={ink}>
    {children}
  </svg>;
}

function CoordinateColumn({x, index, question, passage, pairing, reveal, focus}) {
  const productY = 925;
  return <g>
    <rect x={x - 112} y="491" width="224" height="321" rx="16"
      fill={teal} fillOpacity={focus * 0.075}/>
    <text x={x} y="445" fill={muted} fontSize="40">第 {index} 项</text>
    <path d={`M ${x - 95} 486 h 190`} stroke={grid} strokeWidth="3"/>
    <text x={x} y="554" fill={red} fontSize="86" fontWeight="650">{question}</text>
    <text x={x} y="660" fill={muted} opacity={pairing} fontSize="51">×</text>
    <text x={x} y="757" fill={teal} fontSize="86" fontWeight="650">{passage}</text>
    <path d={`M ${x - 95} 831 h 190`} stroke={teal} strokeWidth="4"
      pathLength="1" strokeDasharray="1" strokeDashoffset={1 - reveal}/>
    <g opacity={reveal} fontSize="65" fontWeight="650">
      <text x={x - 62 * reveal} y={554 + (productY - 554) * reveal}
        fill={red}>{question}</text>
      <text x={x} y={productY}>×</text>
      <text x={x + 62 * reveal} y={757 + (productY - 757) * reveal}
        fill={teal}>{passage}</text>
    </g>
  </g>;
}

export function FormulaScene({progress, at}) {
  const pair = progress('pair', 12);
  const first = progress('first', 15);
  const second = progress('second', 15);
  const add = progress('add', 10);
  const dot = progress('dot', 9);
  const travel = progress('dot', 17, 5);
  const lengthSpan = Math.max(8, at('divide') - at('lengths'));
  const lengthOne = progress('lengths', 10);
  const lengthTwo = progress('lengths', 9, Math.max(5, Math.floor(lengthSpan * 0.42)));
  const divide = progress('divide', 14);
  return <Diagram label="问题和 B 的坐标逐项相乘并求和，再除以两支箭头长度的乘积">
    <g fontSize="49" fontWeight="650" textAnchor="start">
      <text x="104" y="554">问题</text>
      <text x="104" y="757">资料 B</text>
    </g>
    <CoordinateColumn x={458} index={1} question={3} passage={3} pairing={pair}
      reveal={first} focus={first * (1 - second)}/>
    <CoordinateColumn x={770} index={2} question={4} passage={0} pairing={pair}
      reveal={second} focus={second * (1 - add)}/>
    <text x="614" y="925" fontSize="66" fill={red} opacity={add}>+</text>
    <text x="104" y="925" fontSize="49" textAnchor="start" fontWeight="650"
      fill={red} opacity={dot}>点积</text>
    <g opacity={travel}>
      <path d="M104 1022 H976" stroke={grid} strokeWidth="3"/>
      <text x="540" y="1103" fontSize="49" fontWeight="650">余弦相似度</text>
    </g>
    <g opacity={dot}>
      <text x={155 + 385 * travel} y={925 + 300 * travel}
        fill={red} fontSize={49 + 17 * travel} fontWeight="650">点积</text>
    </g>
    <path d="M207 1303 H873" stroke={ink} strokeWidth="5" opacity={Math.max(lengthOne * 0.36, divide)}
      pathLength="1" strokeDasharray="1" strokeDashoffset={1 - lengthOne}/>
    <g fontSize="48" fontWeight="650">
      <text x="380" y="1397" fill={red} opacity={lengthOne}>问题箭头长</text>
      <text x="545" y="1397" opacity={lengthTwo}>×</text>
      <text x="698" y="1397" fill={teal} opacity={lengthTwo}>B 箭头长</text>
    </g>
  </Diagram>;
}

// Diagram coordinates are in pixels, with one metre spanning 150 pixels on both axes.
const origin = {x: 365, y: 1110};
const metre = 150;

function Vector({dx, dy, color, shrink, label}) {
  const originalLength = Math.hypot(dx, dy);
  const ux = dx / originalLength;
  const uy = -dy / originalLength;
  const pixels = metre * (originalLength + (1 - originalLength) * shrink);
  const full = originalLength * metre;
  const rotation = Math.atan2(uy, ux) * 180 / Math.PI;
  return <g>
    <g transform={`translate(${origin.x} ${origin.y}) rotate(${rotation})`}>
      <g opacity={shrink} fill="none" stroke={muted} strokeWidth="4">
        <path d={`M ${pixels} 0 H ${full - 5}`} strokeDasharray="13 10"/>
        <path d={`M ${full - 20} -9 L ${full} 0 l -20 9`}/>
      </g>
      <path d={`M0 0 H ${pixels - 14}`} stroke={color} strokeWidth="9"/>
      <path d={`M ${pixels} 0 l -24 -11 v 22 z`} fill={color}/>
    </g>
    <text x={origin.x + full * ux} y={origin.y + full * uy + (dy ? -44 : 54)}
      fill={color} fontSize="42" fontWeight="650">{label}</text>
  </g>;
}

export function UnitScene({progress, at}) {
  const unitSpan = Math.max(20, at('unitcalc') - at('unit'));
  const shrinkDelay = Math.floor(unitSpan * 0.26);
  const shrink = progress('unit', Math.max(15, Math.floor(unitSpan * 0.62)), shrinkDelay);
  const circle = progress('unit', Math.min(18, shrinkDelay + 3));
  const coordinates = progress('unitcalc', 14);
  const angle = progress('direction', 18);
  return <Diagram label="两根箭头沿原方向缩到同一个单位圆上，长度都变成一米">
    <g stroke={grid} strokeWidth="2">
      {[-1, 0, 1, 2, 3].map(k => <path key={k} d={`M ${origin.x + k * metre} 472 V 1272`}/>)}
      {[-1, 0, 1, 2, 3, 4].map(k => <path key={k} d={`M181 ${origin.y - k * metre} H918`}/>)}
    </g>
    <circle cx={origin.x} cy={origin.y} r={metre} fill="none" stroke={teal} strokeWidth="4"
      pathLength="1" strokeDasharray="1" strokeDashoffset={1 - circle}
      transform={`rotate(-90 ${origin.x} ${origin.y})`}/>
    <Vector dx={3} dy={4} color={red} shrink={shrink} label="问题 · 5 米"/>
    <Vector dx={3} dy={0} color={teal} shrink={shrink} label="B · 3 米"/>
    <g opacity={shrink ** 5} fontSize="41" fontWeight="650" textAnchor="start">
      <path d="M468 987 H548" fill="none" stroke={red} strokeWidth="3"/>
      <text x="563" y="987" fill={red}>1 米</text>
      <path d="M516 1123 V1158 H554" fill="none" stroke={teal} strokeWidth="3"/>
      <text x="565" y="1158" fill={teal}>1 米</text>
    </g>
    <circle cx={origin.x} cy={origin.y} r="8" fill={ink}/>
    <text x="304" y="1151" fill={muted} fontSize="35">入口</text>
    <path d="M426 1110 A61 61 0 0 0 401.6 1061.2" stroke={ink} strokeWidth="4"
      fill="none" opacity={angle} pathLength="1" strokeDasharray="1" strokeDashoffset={1 - angle}/>
    <g opacity={coordinates}>
      <path d="M101 1314 H979" stroke={grid} strokeWidth="3"/>
      <text x="100" y="1380" textAnchor="start" fontSize="39" fill={muted}>新坐标</text>
      <text x="294" y="1470" fontSize="48" fontWeight="650" fill={red}>问题 (3/5, 4/5)</text>
      <text x="766" y="1470" fontSize="48" fontWeight="650" fill={teal}>B (1, 0)</text>
    </g>
  </Diagram>;
}
