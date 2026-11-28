import React from 'react';
import {Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';

const ink = 'var(--k2-ink, #183b35)';
const paper = 'var(--k2-paper, #f8f0dd)';
const line = 'var(--k2-line, #baaa85)';
const red = 'var(--k2-red, #b84631)';
const green = 'var(--k2-green, #2d685e)';
const serif = 'var(--k2-serif, "Songti SC", "STSong", serif)';
const sans = 'var(--k2-sans, "PingFang SC", "Hiragino Sans GB", sans-serif)';
const measurements = [2, 5];
const xOrigin = 151;
const yOrigin = 278;
const cell = 40;
const gridMax = 6;
const ticks = Array.from({length: gridMax}, (_, index) => index + 1);

export function mapCueTiming(cues) {
  return {
    otherMap: cues['other-map'],
    otherAxis: cues['other-axis'],
    samePair: cues['same-pair'],
    routes: cues.routes,
    differentEnds: cues['different-ends'],
    sceneEnd: cues.sceneEnd,
  };
}

function progress(time, start, end) {
  return interpolate(time, [start, Math.max(start + 0.01, end)], [0, 1], {
    easing: Easing.inOut(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
}

function Guide({axis, number, active, color}) {
  return <span style={{
    display: 'inline-flex', alignItems: 'center', gap: 10, padding: '8px 15px',
    color: active ? color : ink, background: active ? 'color-mix(in srgb, currentColor 12%, transparent)' : 'transparent',
    fontSize: 31, fontWeight: active ? 700 : 500, borderRadius: 4, whiteSpace: 'nowrap',
  }}><span style={{fontSize: 22, fontWeight: 550}}>第 {number} 项</span>{axis === 'x' ? '左右' : '前后'}</span>;
}

function MapCard({name, color, axes, ruleActive, pair, first, second, arrival}) {
  const turnX = axes[0] === 'x' ? xOrigin + measurements[0] * cell : xOrigin;
  const turnY = axes[0] === 'y' ? yOrigin - measurements[0] * cell : yOrigin;
  const right = measurements[axes.indexOf('x')];
  const forward = measurements[axes.indexOf('y')];
  const endX = xOrigin + right * cell;
  const endY = yOrigin - forward * cell;
  const markerX = xOrigin + (turnX - xOrigin) * first + (endX - turnX) * second;
  const markerY = yOrigin + (turnY - yOrigin) * first + (endY - turnY) * second;
  const firstStage = first > 0 && second === 0;
  const secondStage = second > 0 && second < 1;
  const highlight = firstStage ? 0 : secondStage ? 1 : ruleActive;
  const drawing = first > 0;

  return <div style={{
    border: `2px solid ${line}`, borderRadius: 10, overflow: 'hidden',
    backgroundColor: 'rgba(255, 249, 235, .38)', boxShadow: '0 8px 22px rgba(74, 52, 24, .08)',
  }}>
    <div style={{
      height: 71, boxSizing: 'border-box', padding: '0 23px', display: 'flex',
      alignItems: 'center', justifyContent: 'space-between', borderBottom: `2px solid ${line}`,
    }}>
      <strong style={{fontSize: 35, fontWeight: 720, letterSpacing: 1}}>地图 {name}</strong>
      <div style={{display: 'flex', gap: 11}}>
        <Guide axis={axes[0]} number={1} color={color} active={highlight === 0}/>
        <Guide axis={axes[1]} number={2} color={color} active={highlight === 1}/>
      </div>
    </div>
    <svg viewBox="0 0 900 335" width="100%" height="335" style={{display: 'block'}}
      role="img" aria-label={`地图 ${name}。入口在原点，右 ${right} 米、前 ${forward} 米是落点。`}>
      <g stroke={line} strokeWidth="1.6" opacity=".64">
        {ticks.map((tick) => <React.Fragment key={tick}>
          <path d={`M${xOrigin + tick * cell} ${yOrigin}v${-gridMax * cell}`}/>
          <path d={`M${xOrigin} ${yOrigin - tick * cell}h${gridMax * cell}`}/>
        </React.Fragment>)}
      </g>
      <g fill="none" stroke={ink} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
        <path d={`M${xOrigin} 13V${yOrigin}H421 M409 ${yOrigin - 7}l12 7-12 7 M${xOrigin - 7} 25l7-12 7 12`}/>
      </g>
      <g fill={ink} fontSize="26">
        <text x="110" y="31" textAnchor="middle">前</text>
        <text x="436" y={yOrigin + 9}>右</text>
        <text x={xOrigin - 20} y={yOrigin + 38} textAnchor="end">入口</text>
        {measurements.map((tick) => <React.Fragment key={tick}>
          <text x={xOrigin + tick * cell} y={yOrigin + 37} textAnchor="middle">{tick}</text>
          <text x={xOrigin - 27} y={yOrigin - tick * cell + 9} textAnchor="middle">{tick}</text>
        </React.Fragment>)}
      </g>
      <path d={`M${xOrigin} ${endY}H${endX}V${yOrigin}`} fill="none" stroke={color}
        strokeDasharray="6 7" strokeWidth="2.5" opacity={arrival * 0.6}/>
      {drawing && <g fill="none" stroke={color} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round">
        <path d={`M${xOrigin} ${yOrigin} L${markerX} ${markerY}`}
          opacity={second > 0 ? 0 : 1}/>
        <path d={`M${xOrigin} ${yOrigin} L${turnX} ${turnY} L${markerX} ${markerY}`}
          opacity={second > 0 ? 1 : 0}/>
      </g>}
      <circle cx={xOrigin} cy={yOrigin} r="9" fill={ink} stroke={paper} strokeWidth="3"/>
      {drawing && <circle cx={markerX} cy={markerY} r={9 + 4 * arrival}
        fill={color} stroke={paper} strokeWidth="4"/>}
      <g opacity={pair}>
        <text x="529" y="82" fill={ink} fontSize="26" fontWeight="500">输入</text>
        <text x="612" y="86" fill={ink} fontSize="53" fontWeight="760">
          (<tspan fill={firstStage ? color : ink}>2</tspan>, <tspan fill={secondStage ? color : ink}>5</tspan>)
        </text>
      </g>
      {axes.map((axis, index) => {
        const amount = index === 0 ? first : second;
        const active = index === 0 ? firstStage : secondStage;
        const action = axis === 'x' ? '向右' : '往前';
        return <g key={axis} opacity={Math.min(1, amount * 8)}>
          <rect x="525" y={112 + index * 57} width="249" height="49" rx="5"
            fill={color} opacity={active ? 0.13 : 0.05}/>
          <text x="541" y={145 + index * 57} fill={active ? color : ink} fontSize="29">
            {index === 0 ? '先' : '再'}{action} <tspan fontWeight="720">{measurements[index]}</tspan> 米
          </text>
        </g>;
      })}
      <g opacity={arrival}>
        <path d="M527 245H846" stroke={line} strokeWidth="1.5"/>
        <text x="529" y="292" fill={color} fontSize="33" fontWeight="710">落点&nbsp; 右 {right} · 前 {forward}</text>
      </g>
    </svg>
  </div>;
}

export function MapComparison({timing}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const now = frame / fps;
  const firstRuleStart = timing.otherMap + Math.min(0.9, (timing.otherAxis - timing.otherMap) * 0.45);
  const ruleActive = now >= timing.samePair ? -1 : now >= timing.otherAxis ? 1 : now >= firstRuleStart ? 0 : -1;
  const pair = progress(now, timing.samePair + 0.16, timing.samePair + 0.48);
  const travelStart = Math.max(timing.samePair + 0.55, timing.routes - 0.18);
  const travelEnd = Math.min(timing.sceneEnd - 0.55, Math.max(travelStart + 1.32, timing.differentEnds + 0.38));
  const travelTime = travelEnd - travelStart;
  const turn = travelStart + travelTime * 0.43;
  const leaveTurn = turn + Math.min(0.23, travelTime * 0.12);
  const first = progress(now, travelStart, turn);
  const second = progress(now, leaveTurn, travelEnd);
  const arrival = progress(now, travelEnd, travelEnd + 0.4);

  return <section style={{fontFamily: sans, color: ink}}>
    <div style={{fontSize: 29, lineHeight: '36px', fontWeight: 720, letterSpacing: 3, color: red}}>对照两张地图</div>
    <h1 style={{font: `700 73px/1.08 ${serif}`, margin: '12px 0 0'}}>同一组数，两套规则</h1>
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 52,
      paddingBottom: 8, fontSize: 23, letterSpacing: 2,
    }}>
      <div style={{width: 124, height: 4, background: red, borderRadius: '50%'}}/>
      <span>同一个入口 · 同一朝向</span>
    </div>
    <div style={{display: 'grid', gap: 20}}>
      <MapCard name="A" axes={['x', 'y']} color={red} ruleActive={-1}
        pair={pair} first={first} second={second} arrival={arrival}/>
      <MapCard name="B" axes={['y', 'x']} color={green} ruleActive={ruleActive}
        pair={pair} first={first} second={second} arrival={arrival}/>
    </div>
    <div style={{
      marginTop: 29, textAlign: 'center', font: `700 44px/1.22 ${serif}`, opacity: arrival,
    }}>同一组数，落点不同</div>
  </section>;
}
