import React from 'react';

const ink = '#1A342E';
const red = '#B44527';
const teal = '#17685C';
const muted = '#51685E';
const grid = '#C8D3C4';
const paper = '#FAF5E9';

function Vector({x, y, color, width = 8, opacity = 1}) {
  const length = Math.hypot(x, y);
  if (length < 1) return null;
  const tip = Math.min(23, length / 4);
  const shaft = length - tip;
  const degrees = Math.atan2(y, x) * 180 / Math.PI;
  return <g transform={`rotate(${degrees})`} opacity={opacity} fill={color}>
    <path d={`M 0,0 H ${shaft + 1}`} stroke={color} strokeWidth={width}/>
    <path d={`M ${length},0 L ${shaft},${tip * 0.46} v ${-tip * 0.92} Z`}/>
  </g>;
}

function Diagram({progress, valueFade}) {
  // Make room for A's endpoint by scaling the complete drawing about the common origin.
  const same = progress('same', 16);
  const unit = 79 - 31 * same;
  const right = 3 * unit;
  const forward = -4 * unit;
  const entrance = progress('example', 9);
  const extension = progress('same', 18, 6);
  const measure = progress('measure', 18);
  const three = progress('bthree', 10);
  return <g transform="translate(252,789)" opacity={entrance}>
    <line x1={right} y1={0} x2={right} y2={forward} stroke={grid}
      strokeDasharray="9 8" strokeWidth={3}/>
    <Vector x={right * (1 + extension)} y={forward * (1 + extension)}
      color={teal} width={13} opacity={extension}/>
    <Vector x={right} y={forward} color={red}/>
    <Vector x={right} y={0} color={teal}/>
    <circle r={8} fill={ink}/>
    <text x={-24} y={52} fill={muted} fontSize={35} textAnchor="end">入口</text>
    <g fontSize={46} fontWeight={650}>
      <text x={right + 29} y={forward + 10} fill={red}>问题 (3, 4)</text>
      <text x={right + 29} y={12} fill={teal}>B (3, 0)</text>
      <text x={2 * right + 28} y={2 * forward + 9} fill={teal}
        opacity={progress('same', 10, 16)}>A (6, 8)</text>
    </g>
    <g opacity={measure}>
      <line x1={-14} y1={-12} x2={-14 + right * measure} y2={-12 + forward * measure}
        stroke={red} strokeWidth={3} strokeDasharray="8 6"/>
      <circle cx={-14 + right * measure} cy={-12 + forward * measure} r={4} fill={red}/>
    </g>
    <text x={right * 0.48 - 31} y={forward * 0.48 - 20} textAnchor="end"
      fill={red} fontSize={43} fontWeight={650} opacity={valueFade('fiveValue')}>5 米</text>
    <line x1={0} y1={18} x2={right * three} y2={18} stroke={teal}
      strokeWidth={3} strokeDasharray="8 6" opacity={three}/>
    <text x={right * 0.55} y={63} textAnchor="middle" fill={teal}
      fontSize={41} fontWeight={650} opacity={valueFade('threeValue')}>3 米</text>
  </g>;
}

// The numerator travels down the clear right margin; the denominator has a shorter path.
function carryNine(t) {
  const bend = 0.44;
  if (t < bend) {
    const a = t / bend;
    return [887 + 62 * Math.sin(a * Math.PI / 2), 973 + 185 * a];
  }
  const a = (t - bend) / (1 - bend);
  return [949 - 550 * a, 1158 + 128 * a];
}

export function WorkedExample({frame, at, progress}) {
  const available = Math.max(6, at('decimal') - at('quotient') - 2);
  const moveFrames = Math.min(25, available);
  const nineMove = progress('quotient', Math.max(5, Math.round(moveFrames * 0.79)));
  const delay = Math.round(moveFrames * 0.57);
  const fifteenMove = progress('quotient', Math.max(4, moveFrames - delay), delay);
  const [nineX, nineY] = carryNine(nineMove);
  const fifteenX = 732 - 130 * fifteenMove;
  const fifteenY = 1100 + 186 * fifteenMove;
  // The first visible frame coincides with the number in the narration.
  const valueFade = id => Math.max(0, Math.min(1, (frame - at(id) + 1) / 6));
  const nineFade = valueFade('nineValue');
  const fifteenFade = valueFade('fifteenValue');
  return <svg width={1080} height={1920} viewBox="0 0 1080 1920"
    style={{position: 'absolute', inset: 0, fontFamily: '"Hiragino Sans GB", "PingFang SC", sans-serif',
      fontVariantNumeric: 'tabular-nums', pointerEvents: 'none'}}>
    <Diagram progress={progress} valueFade={valueFade}/>
    <g opacity={progress('example', 9)} stroke={grid} strokeWidth={3}>
      <path d="M104 884 H976"/>
      <path d="M104 1171 H976"/>
    </g>
    <g fontSize={44} fill={muted}>
      <text x={104} y={973} opacity={progress('three', 5)}>点积</text>
      <text x={104} y={1100} opacity={progress('five', 6)}>长度乘积</text>
      <text x={104} y={1286} opacity={progress('quotient', 7)}>B 的得分</text>
    </g>
    <g fill={ink} fontSize={56} fontWeight={650} textAnchor="middle">
      <text x={456} y={973} opacity={progress('three', 6)}>3 × 3</text>
      <text x={668} y={973} opacity={progress('four', 6)}>+ 4 × 0</text>
      <text x={815} y={973} opacity={nineFade}>=</text>
      <text x={887} y={973} opacity={nineFade * (1 - nineMove * 0.5)}>9</text>
      <text x={411} y={1100} opacity={progress('fifteen', 4)}>5</text>
      <text x={538} y={1100} opacity={progress('fifteen', 5, 3)}>× 3</text>
      <text x={645} y={1100} opacity={fifteenFade}>=</text>
      <text x={732} y={1100}
        opacity={fifteenFade * (1 - fifteenMove * 0.5)}>15</text>
    </g>
    <g textAnchor="middle" fontSize={67} fontWeight={700} fill={red}>
      {frame >= at('quotient') && <>
        <text x={nineX} y={nineY} stroke={paper} strokeWidth={6} paintOrder="stroke"
          fontSize={56 + 11 * nineMove}>9</text>
        <text x={495} y={1286} opacity={progress('quotient', 6, delay)}>÷</text>
      </>}
      {fifteenMove > 0 && <text x={fifteenX} y={fifteenY} stroke={paper} strokeWidth={6}
        paintOrder="stroke" fontSize={56 + 11 * fifteenMove}>15</text>}
      <text x={724} y={1286} opacity={progress('result', 5)}>=</text>
      <text x={861} y={1286} fontSize={84} opacity={valueFade('decimal')}>0.6</text>
    </g>
    <g fill={teal} fontWeight={650} textAnchor="middle" fontSize={63}>
      <text x={339} y={1474} opacity={valueFade('oneValue')}>A (1)</text>
      <text x={525} y={1474} opacity={progress('rank', 7)}>&gt;</text>
      <text x={723} y={1474} opacity={progress('rank', 7)}>B (0.6)</text>
    </g>
  </svg>;
}
