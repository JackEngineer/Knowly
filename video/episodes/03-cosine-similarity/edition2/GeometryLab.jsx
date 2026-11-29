import React from 'react';
import {OffthreadVideo, Sequence, useCurrentFrame} from 'remotion';
import drawing from './geometry-table.mp4';
import normalization from './unit-normalization.mp4';

const ink = 'var(--space-ink, #143e39)';
const red = 'var(--space-red, #bd4a2e)';
const brass = 'var(--space-gold, #bc8b4e)';
const paper = 'var(--space-surface, #f8f2e6)';
const rule = 'var(--space-rule, #c9c4af)';

function GeometryFilm({frame, firstFrame, src, name}) {
  // The same diagram can be placed in the full lesson or in the standalone sample.
  const parentFrame = useCurrentFrame();
  return <Sequence from={parentFrame - (frame - firstFrame)} layout="none" name={name}>
    <OffthreadVideo src={src} muted style={{position: 'absolute', left: 75, top: 388,
      width: 930, height: 534.75, display: 'block', borderRadius: 7}}/>
  </Sequence>;
}

export function UnitLab({frame, at, progress}) {
  const coordinates = progress('unitcalc', 14);
  const direction = progress('direction', 16);
  return <>
    <GeometryFilm frame={frame} firstFrame={at('unit')} src={normalization} name="Manim · 单位圆"/>
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" fill={ink}
      dominantBaseline="central" style={{position: 'absolute', inset: 0, pointerEvents: 'none',
        fontFamily: '"Hiragino Sans GB", "PingFang SC", sans-serif'}}>
      <g fontSize="34" fill="var(--space-muted, #5a675a)">
        <text x="269" y="1017">原坐标</text>
        <text x="671" y="1017" opacity={coordinates}>新坐标</text>
      </g>
      <path d="M75 1067 H1005 M75 1221 H1005 M75 1375 H1005" stroke={rule} strokeWidth="2"/>
      {[['问题', '(3, 4)', '÷ 5', '(3/5, 4/5)', red], ['资料 B', '(3, 0)', '÷ 3', '(1, 0)', ink]].map(
        ([label, before, divisor, after, color], i) => {
          const y = 1144 + 154 * i;
          return <g key={label} fontSize="50" fontWeight="650">
            <text x="85" y={y} fontSize="42" fill={color}>{label}</text>
            <text x="269" y={y}>{before}</text>
            <g opacity={coordinates}>
              <text x="502" y={y - 30} fontSize="31" fill={brass}>{divisor}</text>
              <path d={`M480 ${y + 11} h109 l-10 -6 m10 6 l-10 6`}
                stroke={brass} strokeWidth="3" fill="none"/>
              <text x={659 + 15*(1 - coordinates)} y={y} fill={color}>{after}</text>
            </g>
          </g>;
        })}
      <text x="540" y="1482" fontSize="43" textAnchor="middle" fontWeight="650"
        opacity={direction}>两支箭头之间的夹角保持不变</text>
    </svg>
  </>;
}

function MovingResult({value, start, destination, travel, visible}) {
  // The receipt keeps a faint copy while its number travels into the fraction.
  const [x, y] = start;
  const [endX, endY] = destination;
  // Pass along the empty right margin before entering the numerator/denominator.
  const bend = Math.sin(travel * Math.PI);
  const currentX = x + (endX - x) * travel + 81 * bend;
  const currentY = y + (endY - y) * travel;
  return <g textAnchor="middle" fontWeight="700">
    <text x={x} y={y} fontSize="65" fill={ink} opacity={visible * (1 - travel * 0.60)}>{value}</text>
    {travel > 0 && <text x={currentX} y={currentY} fontSize={65 + 9 * travel}
      fill={ink} stroke={paper} strokeWidth="9" paintOrder="stroke">{value}</text>}
  </g>;
}

export function GeometryLab({frame, at, progress}) {
  const appear = key => frame < at(key) ? 0 : Math.min(1, .67 + (frame - at(key)) / 9);
  const fractionTravel = Math.min(32, at('result') - at('quotient') - 2);
  const nineTravel = progress('quotient', fractionTravel * 0.74);
  const fifteenTravel = progress('quotient', fractionTravel * 0.68, fractionTravel * 0.32);

  return <>
    <GeometryFilm frame={frame} firstFrame={at('example')} src={drawing} name="Manim · 坐标与长度量尺"/>
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{
      position: 'absolute', inset: 0, pointerEvents: 'none',
      fontFamily: '"Hiragino Sans GB", "PingFang SC", sans-serif', fontVariantNumeric: 'tabular-nums',
    }} fill={ink} dominantBaseline="central">
      <g fill="none" stroke={rule} strokeWidth="2">
        <path d="M75 951 H1005 M75 1069 H1005 M75 1187 H1005"/>
      </g>
      <g fontSize="37" fontWeight="600">
        <text x="93" y="1010" opacity={progress('three', 5)}>点积</text>
        <text x="93" y="1127" opacity={progress('fifteen', 5)}>长度乘积</text>
      </g>
      <g fontSize="57" textAnchor="middle" fontWeight="650">
        <text x="421" y="1010" opacity={progress('three', 5)}>3 × 3</text>
        <text x="648" y="1010" opacity={progress('four', 5)}>+ 4 × 0</text>
        <text x="817" y="1010" opacity={appear('nineValue')}>=</text>
        <text x="418" y="1127" opacity={progress('fifteen', 5)}>5</text>
        <text x="545" y="1127" opacity={progress('fifteen', 5, 3)}>× 3</text>
        <text x="817" y="1127" opacity={appear('fifteenValue')}>=</text>
      </g>
      <text x="93" y="1319" fontSize="43" fontWeight="600" opacity={progress('quotient', 7)}>B 的得分</text>
      <path d="M413 1327 H562" fill="none" stroke={brass} strokeWidth="5"
        pathLength="1" strokeDasharray="1" strokeDashoffset={1 - progress('quotient', 14)}/>
      <MovingResult value="9" start={[917, 1010]} destination={[488, 1267]}
        visible={appear('nineValue')} travel={nineTravel}/>
      <MovingResult value="15" start={[917, 1127]} destination={[488, 1389]}
        visible={appear('fifteenValue')} travel={fifteenTravel}/>
      <g textAnchor="middle" fontWeight="700">
        <text x="641" y="1326" fontSize="66" opacity={progress('result', 5)}>=</text>
        {frame >= at('decimal') && <text x="831" y="1324" fill={red} fontSize="120"
          opacity={appear('decimal')}>0.6</text>}
      </g>
      <g fontSize="48" fontWeight="650" textAnchor="middle">
        <text x="379" y="1491" opacity={appear('oneValue')}>A（1）</text>
        <text x="530" y="1491" fill={brass} opacity={progress('rank', 7)}>&gt;</text>
        <text x="730" y="1491" opacity={progress('rank', 7)}>B（0.6）</text>
      </g>
    </svg>
  </>;
}
