import React from 'react';
import {spring} from 'remotion';

export const C = {
  ink: '#203c34',
  teal: '#17685c',
  tealSoft: '#e2efe7',
  tealLine: '#8ec0ac',
  rust: '#a54024',
  rustSoft: '#fbe9e2',
  amber: '#f6d265',
  amberSoft: '#fef3cc',
  muted: '#52695f',
  rule: '#c9d3c4',
  card: '#fffdf7',
  paperWarm: '#f6f0e0',
  codeBg: '#1c2b26',
  codeText: '#ecf3ee',
};

export const mono = '"SF Mono", Menlo, Monaco, Consolas, monospace';
export const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));

export function springProgress(frame, startFrame, fps, config = {damping: 16, stiffness: 150, mass: 0.85}) {
  if (frame < startFrame) return 0;
  return spring({frame: frame - startFrame, fps, config});
}

export function CountdownBar({frame, startFrame, durationFrames = 120, fps = 30}) {
  if (frame < startFrame) return null;
  const elapsed = clamp(frame - startFrame, 0, durationFrames);
  const remain = Math.max(1, Math.ceil((durationFrames - elapsed) / fps));
  const ratio = 1 - elapsed / durationFrames;
  return (
    <div
      style={{
        marginTop: 10,
        padding: '10px 18px',
        borderRadius: 14,
        background: C.amberSoft,
        border: `2px solid ${C.amber}`,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
      }}
    >
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
        <span style={{fontSize: 22, fontWeight: 800, color: C.ink}}>先想一想，马上揭晓实测结果</span>
        <span style={{fontSize: 26, fontWeight: 850, fontFamily: mono, color: C.rust}}>{remain}s</span>
      </div>
      <div style={{height: 10, borderRadius: 5, background: '#efe0ae', overflow: 'hidden'}}>
        <div style={{width: `${ratio * 100}%`, height: '100%', background: C.rust, borderRadius: 5}} />
      </div>
    </div>
  );
}

export function HighlightSpan({children, progress, color = C.amber}) {
  const p = clamp(progress, 0, 1);
  return (
    <span style={{position: 'relative', display: 'inline', padding: '0 4px'}}>
      <span
        style={{
          position: 'absolute',
          left: 0,
          bottom: 2,
          height: '86%',
          width: `${p * 100}%`,
          background: color,
          borderRadius: 6,
          zIndex: 0,
        }}
      />
      <span style={{position: 'relative', zIndex: 1, fontWeight: 800}}>{children}</span>
    </span>
  );
}

/**
 * 精密机械旋钮 SVG：支持真实角度旋转（刻度 10=-120°, 20=-45°, 40=+35°, 100=+120°）。
 */
export function RotaryKnob({angleDeg, valueLabel, size = 210, accent = C.teal}) {
  const cx = 110;
  const cy = 110;
  const ticks = [
    {label: '10', deg: -120, color: C.rust},
    {label: '20', deg: -45, color: '#b56c24'},
    {label: '40', deg: 35, color: C.teal},
    {label: '100', deg: 120, color: '#0f7a5c'},
  ];

  const polar = (r, deg) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
  };

  return (
    <svg viewBox="0 0 220 220" width={size} height={size} style={{display: 'block'}}>
      <defs>
        <radialGradient id="knobMetal" cx="38%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#465852" />
          <stop offset="65%" stopColor="#22312c" />
          <stop offset="100%" stopColor="#131c19" />
        </radialGradient>
      </defs>
      {/* 外环刻度底座 */}
      <circle cx={cx} cy={cy} r="96" fill={C.paperWarm} stroke={C.rule} strokeWidth="2.5" />
      <path
        d="M 42 162 A 84 84 0 1 1 178 162"
        fill="none"
        stroke="#d8dfd5"
        strokeWidth="8"
        strokeLinecap="round"
      />
      {ticks.map(t => {
        const [x1, y1] = polar(70, t.deg);
        const [x2, y2] = polar(82, t.deg);
        const [tx, ty] = polar(98, t.deg);
        const active = Math.abs(angleDeg - t.deg) < 18;
        return (
          <g key={t.label}>
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={active ? t.color : '#8da097'}
              strokeWidth={active ? 4.5 : 2.5}
              strokeLinecap="round"
            />
            <text
              x={tx}
              y={ty + 5}
              textAnchor="middle"
              fontFamily={mono}
              fontSize={active ? 18 : 14}
              fontWeight={active ? 900 : 700}
              fill={active ? t.color : C.muted}
            >
              {t.label}
            </text>
          </g>
        );
      })}
      {/* 旋钮金属盖 */}
      <circle cx={cx} cy={cy} r="58" fill="url(#knobMetal)" stroke={accent} strokeWidth="4" />
      <circle cx={cx} cy={cy} r="46" fill="none" stroke="#627870" strokeWidth="1.5" strokeDasharray="4 4" />
      {/* 旋转指针槽 */}
      <g transform={`rotate(${angleDeg} ${cx} ${cy})`}>
        <rect x={cx - 4.5} y={cy - 52} width="9" height="30" rx="4.5" fill={C.amber} />
        <circle cx={cx} cy={cy - 44} r="3.5" fill="#fff" />
      </g>
      <circle cx={cx} cy={cy} r="10" fill="#18231f" stroke={C.amber} strokeWidth="2" />
      {/* 底部实时数字窗 */}
      <rect x="64" y="176" width="92" height="30" rx="8" fill={C.codeBg} stroke={accent} strokeWidth="2" />
      <text x={cx} y="197" textAnchor="middle" fontFamily={mono} fontSize="18" fontWeight="900" fill={C.amber}>
        {valueLabel}
      </text>
    </svg>
  );
}

/**
 * 模拟半圆指针仪表盘 SVG：ratio ∈ [0, 1] 控制指针从左(-80°)到右(+80°)。
 */
export function AnalogGauge({title, valueText, statusText, ratio, accent = C.teal, width = 320, invertColors = false}) {
  const cx = 160;
  const cy = 148;
  const r = 104;
  const deg = -80 + clamp(ratio, 0, 1) * 160;
  const rad = ((deg - 90) * Math.PI) / 180;
  const nx = cx + (r - 18) * Math.cos(rad);
  const ny = cy + (r - 18) * Math.sin(rad);
  const leftArcColor = invertColors ? '#e6a695' : C.tealLine;
  const rightArcColor = invertColors ? C.tealLine : '#e6a695';

  return (
    <div
      style={{
        borderRadius: 20,
        background: C.card,
        border: `2.5px solid ${accent}`,
        padding: '14px 18px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
      }}
    >
      <div style={{fontFamily: mono, fontSize: 18, fontWeight: 850, color: C.muted}}>{title}</div>
      <svg viewBox="0 0 320 175" width={width} height={Math.round(width * 0.54)} style={{display: 'block'}}>
        <path
          d="M 56 148 A 104 104 0 0 1 264 148"
          fill="none"
          stroke="#e2e8e2"
          strokeWidth="18"
          strokeLinecap="round"
        />
        <path
          d="M 56 148 A 104 104 0 0 1 124 50"
          fill="none"
          stroke={leftArcColor}
          strokeWidth="18"
          strokeLinecap="round"
          opacity="0.7"
        />
        <path
          d="M 196 50 A 104 104 0 0 1 264 148"
          fill="none"
          stroke={rightArcColor}
          strokeWidth="18"
          strokeLinecap="round"
          opacity="0.7"
        />
        <line x1={cx} y1={cy} x2={nx} y2={ny} stroke={accent} strokeWidth="6" strokeLinecap="round" />
        <circle cx={cx} cy={cy} r="10" fill={C.ink} stroke={accent} strokeWidth="3" />
      </svg>
      <div style={{fontFamily: mono, fontSize: 34, fontWeight: 900, color: accent, marginTop: -8}}>{valueText}</div>
      <div
        style={{
          fontSize: 19,
          fontWeight: 800,
          color: accent,
          background: accent === C.rust ? C.rustSoft : C.tealSoft,
          padding: '4px 14px',
          borderRadius: 99,
          marginTop: 6,
        }}
      >
        {statusText}
      </div>
    </div>
  );
}
