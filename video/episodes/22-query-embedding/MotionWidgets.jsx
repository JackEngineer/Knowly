import React from 'react';
import {Easing, interpolate} from 'remotion';

export const C = {
  ink: '#203c34',
  teal: '#17685c',
  blue: '#255a82',
  rust: '#a54024',
  amber: '#85520a',
  paper: '#fffdf7',
  line: '#c9d3c4',
  tealTint: '#e4efe7',
  blueTint: '#e8eff4',
  rustTint: '#f7e8df',
  amberTint: '#f8edce',
};

export const mono = '"SF Mono", Menlo, Monaco, monospace';
const options = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)};
export const move = (frame, start, frames = 26) => interpolate(frame - start, [0, frames], [0, 1], options);
export const number = (n, digits = 3) => n.toLocaleString('en-US', {
  minimumFractionDigits: digits,
  maximumFractionDigits: digits,
});

/**
 * 单镜多幕舞台容器：在 [start, exitAt) 期间占满主舞台演出，
 * 到达 exitAt 时平滑淡出并轻微上移退场，绝不将旧幕残留在屏上挤占空间。
 */
export function ActStage({frame, start = 0, exitAt = Infinity, enterFrames = 16, exitFrames = 14, children, style}) {
  if (frame < start - 2 || frame > exitAt + exitFrames + 2) return null;
  const enterP = start === 0 ? 1 : move(frame, start, enterFrames);
  const exitP = Number.isFinite(exitAt) ? move(frame, exitAt, exitFrames) : 0;
  const opacity = enterP * (1 - exitP);
  const dy = (1 - enterP) * 20 - exitP * 18;
  const scale = 0.985 + 0.015 * enterP - 0.015 * exitP;
  return (
    <div style={{
      position: 'absolute',
      inset: 0,
      opacity,
      transform: `translateY(${dy}px) scale(${scale})`,
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      gap: 18,
      ...style,
    }}>
      {children}
    </div>
  );
}

export function Reveal({p, children, x = 0, y = 16, style}) {
  return (
    <div style={{...style, opacity: p, transform: `translate(${x * (1 - p)}px,${y * (1 - p)}px)`}}>
      {children}
    </div>
  );
}

export function Panel({children, tone = 'teal', style}) {
  return (
    <div style={{
      background: C[tone + 'Tint'],
      border: `2px solid ${C[tone]}55`,
      borderRadius: 20,
      color: C.ink,
      padding: '22px 28px',
      minWidth: 0,
      ...style,
    }}>
      {children}
    </div>
  );
}

export function Chip({children, tone = 'teal', style}) {
  return (
    <span style={{
      display: 'inline-block',
      padding: '6px 15px',
      fontFamily: mono,
      fontSize: 22,
      color: C[tone],
      border: `1.5px solid ${C[tone]}70`,
      background: C.paper,
      borderRadius: 9,
      whiteSpace: 'nowrap',
      ...style,
    }}>
      {children}
    </span>
  );
}

export function ScoreBar({p, label, value, max = 1, tone = 'teal', badge, barHeight = 20}) {
  const ratio = Math.max(0, Math.min(1, value / max));
  return (
    <div style={{opacity: p, minWidth: 0, marginTop: 12}}>
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, fontSize: 26}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 12, minWidth: 0}}>
          {badge}
          <strong style={{whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{label}</strong>
        </div>
        <span style={{fontFamily: mono, color: C[tone], fontWeight: 850, fontSize: 30, whiteSpace: 'nowrap'}}>
          {number(value, 3)}
        </span>
      </div>
      <div style={{height: barHeight, marginTop: 8, borderRadius: 8, background: '#203c341f', overflow: 'hidden'}}>
        <div style={{height: '100%', width: `${p * ratio * 100}%`, borderRadius: 8, background: C[tone]}} />
      </div>
    </div>
  );
}

export function CountdownRing({frame, start, totalFrames = 90}) {
  if (frame < start) return null;
  const elapsed = Math.min(totalFrames, Math.max(0, frame - start));
  const progress = elapsed / totalFrames;
  const secLeft = Math.max(1, Math.ceil((totalFrames - elapsed) / 30));
  const r = 52;
  const circ = 2 * Math.PI * r;
  return (
    <div style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 20,
      padding: '14px 28px',
      borderRadius: 999,
      background: C.amberTint,
      border: `2.5px solid ${C.amber}`,
    }}>
      <svg width="120" height="120" viewBox="0 0 120 120">
        <circle cx="60" cy="60" r={r} fill="none" stroke="#85520a28" strokeWidth="9" />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke={C.amber}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ * progress}
          transform="rotate(-90 60 60)"
        />
        <text x="60" y="72" textAnchor="middle" fontSize="40" fontWeight="900" fill={C.amber} fontFamily={mono}>
          {secLeft}
        </text>
      </svg>
      <div style={{fontSize: 28, color: C.amber, fontWeight: 850}}>3 秒思考倒计时</div>
    </div>
  );
}
