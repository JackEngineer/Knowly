import React from 'react';
import {Easing, interpolate} from 'remotion';

export const C = {
  ink: '#203c34', teal: '#17685c', blue: '#255a82', rust: '#a54024',
  amber: '#85520a', paper: '#fffdf7', line: '#c9d3c4',
  tealTint: '#e4efe7', blueTint: '#e8eff4', rustTint: '#f7e8df', amberTint: '#f8edce',
};
export const mono = '"SF Mono", Menlo, Monaco, monospace';
const options = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)};
export const move = (frame, start, frames = 35) => interpolate(frame - start, [0, frames], [0, 1], options);
export const number = (n, digits = 0) => n.toLocaleString('en-US', {
  minimumFractionDigits: digits, maximumFractionDigits: digits,
});

export function Reveal({p, children, x = 0, y = 16, style}) {
  return <div style={{...style, opacity: p, transform: `translate(${x * (1 - p)}px,${y * (1 - p)}px)`}}>
    {children}
  </div>;
}

export function Bench({children, style}) {
  return <div style={{height: '100%', display: 'flex', flexDirection: 'column', gap: 16,
    fontSize: 26, fontWeight: 650, ...style}}>{children}</div>;
}

export function Panel({children, tone = 'teal', style}) {
  return <div style={{background: C[tone + 'Tint'], border: `2px solid ${C[tone]}50`,
    borderRadius: 18, color: C.ink, padding: '20px 26px', minWidth: 0, ...style}}>
    {children}
  </div>;
}

export function Chip({children, tone = 'teal', style}) {
  return <span style={{display: 'inline-block', padding: '7px 14px', fontFamily: mono, fontSize: 24,
    color: C[tone], border: `1.5px solid ${C[tone]}70`, background: C.paper,
    borderRadius: 8, whiteSpace: 'nowrap', ...style}}>{children}</span>;
}

export function Bar({p, label, detail, ratio = 1, tone = 'teal'}) {
  return <div style={{opacity: p, minWidth: 0, marginTop: 12}}>
    <div style={{display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 24}}>
      <strong>{label}</strong><span style={{fontFamily: mono, color: C[tone], whiteSpace: 'nowrap'}}>{detail}</span>
    </div>
    <div style={{height: 14, marginTop: 7, borderRadius: 5, background: '#203c3420'}}>
      <div style={{height: '100%', width: `${p * ratio * 100}%`, borderRadius: 5, background: C[tone]}} />
    </div>
  </div>;
}

export function Rows({p, tone = 'teal', columns = 8, count = 32}) {
  return <div style={{display: 'grid', gridTemplateColumns: `repeat(${columns}, 1fr)`, gap: 6}}>
    {Array.from({length: count}, (_, i) => {
      const heat = Math.min(1, Math.max(0, p * count - i));
      return <div key={i} style={{height: 14, borderRadius: 3, background: C[tone],
        opacity: 0.13 + heat * 0.78, transform: `translateY(${-3 * heat}px)`}} />;
    })}
  </div>;
}

export function Conveyor({p, children, tone = 'blue', reverse = false, count}) {
  const spread = Math.min(1, p * 1.45);
  return <div style={{position: 'relative', overflow: 'hidden', minHeight: 53,
    borderBottom: `3px solid ${C[tone]}80`, padding: '0 0 7px', opacity: p}}>
    <div style={{display: 'flex', gap: 10, width: 'max-content',
      transform: `translateX(${(1 - spread) * (reverse ? 400 : -400)}px)`}}>
      {children}
    </div>
    {count && <div aria-hidden="true" style={{position: 'absolute', bottom: -1, left: 0, right: 0,
      height: 7, background: `repeating-linear-gradient(90deg, ${C[tone]}55 0 8px, transparent 8px 34px)`,
      backgroundPositionX: p * 220}} />}
  </div>;
}
