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
export const move = (frame, start, frames = 28) => interpolate(frame - start, [0, frames], [0, 1], options);
export const number = (n, digits = 3) => n.toLocaleString('en-US', {
  minimumFractionDigits: digits,
  maximumFractionDigits: digits,
});

export function Reveal({p, children, x = 0, y = 16, style}) {
  return (
    <div style={{...style, opacity: p, transform: `translate(${x * (1 - p)}px,${y * (1 - p)}px)`}}>
      {children}
    </div>
  );
}

export function Bench({children, style}) {
  return (
    <div style={{
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      gap: 16,
      fontSize: 25,
      fontWeight: 650,
      ...style,
    }}>
      {children}
    </div>
  );
}

export function Panel({children, tone = 'teal', style}) {
  return (
    <div style={{
      background: C[tone + 'Tint'],
      border: `2px solid ${C[tone]}55`,
      borderRadius: 18,
      color: C.ink,
      padding: '18px 24px',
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
      padding: '6px 14px',
      fontFamily: mono,
      fontSize: 22,
      color: C[tone],
      border: `1.5px solid ${C[tone]}70`,
      background: C.paper,
      borderRadius: 8,
      whiteSpace: 'nowrap',
      ...style,
    }}>
      {children}
    </span>
  );
}

export function ScoreBar({p, label, value, max = 1, tone = 'teal', badge}) {
  const ratio = Math.max(0, Math.min(1, value / max));
  return (
    <div style={{opacity: p, minWidth: 0, marginTop: 10}}>
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, fontSize: 23}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 10, minWidth: 0}}>
          {badge}
          <strong style={{whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{label}</strong>
        </div>
        <span style={{fontFamily: mono, color: C[tone], fontWeight: 800, whiteSpace: 'nowrap'}}>
          {number(value, 3)}
        </span>
      </div>
      <div style={{height: 15, marginTop: 7, borderRadius: 6, background: '#203c341f', overflow: 'hidden'}}>
        <div style={{height: '100%', width: `${p * ratio * 100}%`, borderRadius: 6, background: C[tone]}} />
      </div>
    </div>
  );
}

export function VectorStrip({p, count = 16, tone = 'teal', offset = 0}) {
  return (
    <div style={{display: 'grid', gridTemplateColumns: `repeat(${count}, 1fr)`, gap: 5, opacity: p}}>
      {Array.from({length: count}, (_, i) => {
        const wave = 0.25 + 0.75 * Math.abs(Math.sin((i + 1 + offset) * 1.13 + p * 2.2));
        return (
          <div
            key={i}
            style={{
              height: 22,
              borderRadius: 4,
              background: C[tone],
              opacity: 0.16 + wave * 0.78,
              transform: `scaleY(${0.35 + 0.65 * wave})`,
            }}
          />
        );
      })}
    </div>
  );
}

export function CountdownRing({frame, start, totalFrames = 90}) {
  if (frame < start) return null;
  const elapsed = Math.min(totalFrames, Math.max(0, frame - start));
  const progress = elapsed / totalFrames;
  const secLeft = Math.max(1, Math.ceil((totalFrames - elapsed) / 30));
  const r = 34;
  const circ = 2 * Math.PI * r;
  return (
    <div style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 14,
      padding: '8px 18px',
      borderRadius: 999,
      background: C.amberTint,
      border: `2px solid ${C.amber}`,
    }}>
      <svg width="80" height="80" viewBox="0 0 80 80">
        <circle cx="40" cy="40" r={r} fill="none" stroke="#85520a28" strokeWidth="7" />
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          stroke={C.amber}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ * progress}
          transform="rotate(-90 40 40)"
        />
        <text x="40" y="49" textAnchor="middle" fontSize="28" fontWeight="800" fill={C.amber} fontFamily={mono}>
          {secLeft}
        </text>
      </svg>
      <div style={{fontSize: 22, color: C.amber, fontWeight: 750}}>先猜答案 · 3 秒揭晓</div>
    </div>
  );
}
