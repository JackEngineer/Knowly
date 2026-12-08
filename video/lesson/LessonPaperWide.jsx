import React from 'react';
import {AbsoluteFill} from 'remotion';

const W = 1920;
const H = 1080;
const ink = '#203c34';
const teal = '#17685c';
const rust = '#a54024';
const paper = '#faf5e9';
const muted = '#52695f';
const rule = '#c9d3c4';
const sans = '"Hiragino Sans GB", "PingFang SC", sans-serif';
const serif = '"Songti SC", "Songti TC", "STSong", serif';
const mono = '"SF Mono", Menlo, Monaco, Consolas, monospace';

const at = (left, top, width, height) => ({position: 'absolute', left, top, width, height});

/**
 * 16:9 横屏版黑色透视网格，与竖版 DepthGrid 保持同源视觉风格与节奏。
 */
export function DepthGridWide({frame, fps, opacity = 0.48}) {
  const cellSeconds = 5.5;
  const focalDistance = 3.8;
  const farScale = 0.13;
  const eyeX = 960;
  const eyeY = 505;
  const left = -80;
  const right = W + 80;
  const top = -40;
  const bottom = H + 40;
  const corners = [[left, top], [right, top], [right, bottom], [left, bottom]];
  const wallColors = ['#1b1b1b', '#242424', '#202020', '#202020'];
  const travel = frame / (fps * cellSeconds);
  const phase = travel - Math.floor(travel);
  const project = ([x, y], scale) => [eyeX + (x - eyeX) * scale, eyeY + (y - eyeY) * scale];

  return (
    <svg
      aria-hidden="true"
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      style={{position: 'absolute', inset: 0, display: 'block', opacity, pointerEvents: 'none'}}
    >
      <rect width={W} height={H} fill="#090909" />
      {corners.map((start, wall) => {
        const end = corners[(wall + 1) % corners.length];
        const midX = (start[0] + end[0]) / 2;
        const midY = (start[1] + end[1]) / 2;
        const verticalWall = wall % 2 === 1;
        const axis = {x1: eyeX, y1: eyeY, x2: verticalWall ? midX : eyeX, y2: verticalWall ? eyeY : midY};
        const divisions = verticalWall ? 16 : 26;
        const id = `lesson-wide-corridor-wall-${wall}`;
        return (
          <g key={wall}>
            <defs>
              <linearGradient id={`${id}-shade`} gradientUnits="userSpaceOnUse" {...axis}>
                <stop offset="10%" stopColor="#090909" />
                <stop offset="55%" stopColor="#121212" />
                <stop offset="100%" stopColor={wallColors[wall]} />
              </linearGradient>
              <linearGradient id={`${id}-rail`} gradientUnits="userSpaceOnUse" {...axis}>
                <stop offset="13%" stopColor="#121212" stopOpacity="0" />
                <stop offset="48%" stopColor="#393939" stopOpacity=".7" />
                <stop offset="100%" stopColor="#575757" />
              </linearGradient>
            </defs>
            <path d={`M${eyeX},${eyeY} L${start} L${end} Z`} fill={`url(#${id}-shade)`} />
            {Array.from({length: divisions}, (_, i) => {
              const p = i / divisions;
              const x = start[0] + (end[0] - start[0]) * p;
              const y = start[1] + (end[1] - start[1]) * p;
              return (
                <line
                  key={i}
                  x1={eyeX}
                  y1={eyeY}
                  x2={x}
                  y2={y}
                  stroke={`url(#${id}-rail)`}
                  strokeWidth={i % 4 === 0 ? 2.0 : 1.5}
                />
              );
            })}
          </g>
        );
      })}
      {Array.from({length: Math.ceil(focalDistance / farScale)}, (_, i) => {
        const scale = focalDistance / (i + 1 + phase);
        const visibility = Math.min(1, Math.max(0, (scale - farScale) / 0.65));
        const [x, y] = project(corners[0], scale);
        return (
          <rect
            key={i}
            x={x}
            y={y}
            width={(right - left) * scale}
            height={(bottom - top) * scale}
            fill="none"
            stroke="#606060"
            strokeOpacity={visibility * 0.79}
            strokeWidth={0.8 + 1.35 * Math.min(1.5, scale)}
          />
        );
      })}
    </svg>
  );
}

/**
 * 16:9 横屏课程纸张画布（1920×1080）：支持各平台竖屏悬浮零遮挡与点击全屏观看。
 * 舞台安全区域：left=88, top=198, width=1744, height=682。
 */
export default function LessonPaperWide({
  frame,
  fps,
  shot,
  section,
  heading,
  showLesson = true,
  lessonNumber = '17',
  totalShots = 12,
  accentRust = false,
  caption,
  children,
}) {
  return (
    <AbsoluteFill
      style={{
        fontFamily: sans,
        color: ink,
        fontVariantNumeric: 'tabular-nums',
        background: '#141a19',
      }}
    >
      <DepthGridWide frame={frame} fps={fps} opacity={0.48} />

      {/* 纸张主画布 */}
      <div
        style={{
          ...at(44, 28, 1832, 882),
          background: paper,
          borderRadius: 14,
          boxShadow: '5px 8px 0 #0d1712',
          border: '2px solid #dfdcca',
        }}
      />

      {/* 顶部品牌、小节标签、课号与页码同行 */}
      <div
        style={{
          ...at(88, 50, 1744, 48),
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 22}}>
          <span style={{fontFamily: 'Georgia, serif', fontWeight: 700, fontSize: 40, color: ink}}>Knowly</span>
          <span style={{width: 2, height: 26, background: rule}} />
          <span
            style={{
              fontSize: 24,
              fontWeight: 750,
              color: accentRust ? rust : teal,
              background: accentRust ? '#fbe9e2' : '#e2efe7',
              padding: '4px 14px',
              borderRadius: 8,
            }}
          >
            {section}
          </span>
        </div>

        <div style={{display: 'flex', alignItems: 'center', gap: 20}}>
          <span style={{fontSize: 24, color: muted, fontWeight: 650}}>
            知识库实战学习{showLesson ? `  /  第 ${lessonNumber} 课` : ''}
          </span>
          <span
            style={{
              fontFamily: mono,
              fontSize: 22,
              fontWeight: 750,
              color: muted,
              background: '#efe8d5',
              border: `1.5px solid ${rule}`,
              padding: '3px 12px',
              borderRadius: 8,
            }}
          >
            {String(shot).padStart(2, '0')} / {totalShots}
          </span>
        </div>
      </div>

      {/* 宋体大标题 + 锈红下划线 */}
      <div
        style={{
          ...at(88, 108, 1744, 62),
          fontFamily: serif,
          fontWeight: 700,
          fontSize: 50,
          lineHeight: 1.15,
          whiteSpace: 'nowrap',
        }}
      >
        {heading}
      </div>
      {heading && <div style={{...at(90, 174, 118, 5), background: rust}} />}

      {/* 宽屏舞台内容区 */}
      {children}

      {/* 底部独立宽屏字幕带 */}
      <div
        data-caption
        style={{
          ...at(110, 922, 1700, 138),
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          color: '#fff9eb',
          fontSize: 42,
          lineHeight: 1.4,
          whiteSpace: 'pre-line',
          overflowWrap: 'anywhere',
        }}
      >
        {caption}
      </div>
    </AbsoluteFill>
  );
}
