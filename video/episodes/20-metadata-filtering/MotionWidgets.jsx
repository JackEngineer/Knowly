import React from 'react';
import {spring} from 'remotion';

/** Knowly 16:9 横屏视觉系统统一调色板 */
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

/** 物理弹簧进度：未到达触发帧前恒为 0，确保未讲到不剧透 */
export function springProgress(frame, startFrame, fps, config = {damping: 16, stiffness: 150, mass: 0.85}) {
  if (startFrame === undefined || startFrame === null || frame < startFrame) return 0;
  return spring({frame: frame - startFrame, fps, config});
}

/** 荧光笔横扫高亮文本 */
export function HighlightSpan({children, progress, color = C.amber}) {
  const p = clamp(progress, 0, 1);
  return (
    <span style={{position: 'relative', display: 'inline', padding: '0 5px'}}>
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
      <span style={{position: 'relative', zIndex: 1, fontWeight: 850}}>{children}</span>
    </span>
  );
}

/**
 * 半圆模拟指针仪表盘：支持语义色向（higherIsBetter=true 召回率右绿左红；false 延迟左绿右红）。
 */
export function AnalogGauge({
  valueRatio,
  label,
  valueText,
  higherIsBetter = true,
  size = 240,
}) {
  const r = clamp(valueRatio, 0, 1);
  const angleDeg = -90 + r * 180;
  const cx = 130;
  const cy = 122;
  const radius = 92;

  const arcPath = (startDeg, endDeg) => {
    const toXY = deg => {
      const rad = ((deg - 90) * Math.PI) / 180;
      return [cx + radius * Math.cos(rad), cy + radius * Math.sin(rad)];
    };
    const [x1, y1] = toXY(startDeg);
    const [x2, y2] = toXY(endDeg);
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${radius} ${radius} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  };

  const leftColor = higherIsBetter ? C.rust : C.teal;
  const rightColor = higherIsBetter ? C.teal : C.rust;
  const statusGood = higherIsBetter ? r >= 0.8 : r <= 0.25;
  const accent = statusGood ? C.teal : C.rust;

  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const nx = cx + 74 * Math.cos(rad);
  const ny = cy + 74 * Math.sin(rad);

  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
      <svg viewBox="0 0 260 154" width={size} height={Math.round(size * 154 / 260)}>
        <path d={arcPath(-90, -30)} fill="none" stroke={leftColor} strokeWidth="18" strokeLinecap="round" opacity="0.88" />
        <path d={arcPath(-28, 28)} fill="none" stroke={C.amber} strokeWidth="18" opacity="0.9" />
        <path d={arcPath(30, 90)} fill="none" stroke={rightColor} strokeWidth="18" strokeLinecap="round" opacity="0.88" />
        <line x1={cx} y1={cy} x2={nx} y2={ny} stroke={C.ink} strokeWidth="6" strokeLinecap="round" />
        <circle cx={cx} cy={cy} r="10" fill={accent} stroke={C.card} strokeWidth="3" />
      </svg>
      <div style={{fontFamily: mono, fontSize: 34, fontWeight: 950, color: accent, marginTop: -10}}>
        {valueText}
      </div>
      <div style={{fontSize: 18, fontWeight: 800, color: C.muted, marginTop: 2}}>{label}</div>
    </div>
  );
}

/** 物理拨动开关：演示 hnsw.iterative_scan 从 off 拨向 relaxed_order */
export function ModeToggleSwitch({progress, offLabel = 'off（默认）', onLabel = 'relaxed_order'}) {
  const p = clamp(progress, 0, 1);
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 14,
        padding: '10px 18px',
        borderRadius: 99,
        background: p > 0.5 ? C.tealSoft : C.rustSoft,
        border: `2.5px solid ${p > 0.5 ? C.teal : C.rust}`,
      }}
    >
      <span style={{fontFamily: mono, fontSize: 19, fontWeight: 900, color: p < 0.5 ? C.rust : C.muted}}>
        {offLabel}
      </span>
      <div
        style={{
          width: 68,
          height: 34,
          borderRadius: 99,
          background: p > 0.5 ? C.teal : C.rust,
          position: 'relative',
          padding: 4,
        }}
      >
        <div
          style={{
            width: 26,
            height: 26,
            borderRadius: '50%',
            background: '#fff',
            transform: `translateX(${p * 34}px)`,
            boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
          }}
        />
      </div>
      <span style={{fontFamily: mono, fontSize: 19, fontWeight: 900, color: p > 0.5 ? C.teal : C.muted}}>
        {onLabel}
      </span>
    </div>
  );
}
