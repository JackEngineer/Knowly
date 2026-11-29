import React from 'react';

const ink = 'var(--space-ink, #1a342e)';
const muted = 'var(--space-muted, #51685e)';
const teal = 'var(--space-teal, #17685c)';
const red = 'var(--space-red, #b44527)';
const grid = 'var(--space-rule, #c8d3c4)';

function Arrow({x, y, direction = 0, length, color}) {
  return <g transform={`translate(${x} ${y}) rotate(${direction})`}>
    <path d={`M0 0 H${length - 19}`} fill="none" stroke={color} strokeWidth={9}/>
    <path d={`M${length} 0 l-23 -10 v20 z`} fill={color}/>
  </g>;
}

export function ClosingExercise({progress}) {
  const multiply = progress('乘以二', 13);
  const question = progress('s15-04', 12);
  const stretch = progress('s15-05', 38, 6);
  const arc = progress('s15-05', 18, 22);
  const next = progress('s15-06', 18);
  const nextQuestion = progress('s15-07', 12);
  return <svg width="1080" height="1920" viewBox="0 0 1080 1920"
    style={{position: 'absolute', inset: 0}} fill={ink}>
    <g opacity={1 - next}>
      <text x={90} y={470} fontSize={43} fill={red}>问题</text>
      <text x={90} y={590} fontSize={83} fontWeight={700} fill={red}>(3, 4)</text>
      <Arrow x={550} y={659} direction={-53.130102} length={240} color={red}/>
      <Arrow x={550} y={659} length={144 * (1 + stretch)} color={teal}/>
      <circle cx={550} cy={659} r={8} fill={ink}/>
      <text x={716} y={473} fill={red} fontSize={37}>问题</text>
      <text x={705 + 144 * stretch} y={668} fill={teal} fontSize={37}>资料 B</text>
      <circle cx={694} cy={659} r={9} fill="var(--space-surface, #faf5e9)" stroke={teal}
        strokeWidth={4} opacity={stretch}/>
      <path d="M610 659 A60 60 0 0 0 586 611" stroke={red} strokeWidth={5}
        fill="none" opacity={arc} pathLength="1" strokeDasharray="1" strokeDashoffset={1 - arc}/>
      <path d="M86 731 H995 M86 1078 H995" fill="none" stroke={grid} strokeWidth={3}/>
      <text x={90} y={826} fill={teal} fontSize={45}>资料 B</text>
      <text x={90} y={977} fontSize={89} fontWeight={700}>(3, 0)</text>
      <g opacity={multiply}>
        <path d={`M423 948 h${194 * multiply}`} fill="none" stroke={teal} strokeWidth={6}/>
        <path d="M638 948 l-23 -11 v22 z" fill={teal}/>
        <text x={523} y={892} textAnchor="middle" fontSize={53} fill={teal}>× 2</text>
        <text x={686} y={977} fontSize={89} fontWeight={700}>(6, 0)</text>
      </g>
      <g opacity={question}>
        <text x={90} y={1255} fontSize={78} fontWeight={700}
          fontFamily={'"Songti SC", "STSong", serif'}>相似度会变吗？</text>
        {['会变', '不变'].map((label, i) => <g key={label} transform={`translate(${148 + 400 * i},1427)`}>
          <circle r={15} fill="none" stroke={teal} strokeWidth={4}/>
          <text x={45} y={15} fontSize={49} fill={teal}>{label}</text>
        </g>)}
      </g>
    </g>
    <g opacity={next} transform={`translate(0,${(1 - next) * 22})`}>
      <text x={90} y={675} fill={teal} fontSize={45}>下一课　/　第 04 课</text>
      <path d="M92 739 H983" stroke={grid} strokeWidth={3}/>
      <text x={87} y={914} fontSize={98} fontWeight={700}
        fontFamily={'Georgia, "Songti SC", serif'}>Embedding 模型</text>
      <g opacity={nextQuestion} fontSize={58}>
        <text x={92} y={1140}>换一个模型，</text>
        <text x={92} y={1234}>检索结果会怎样变？</text>
      </g>
    </g>
  </svg>;
}
