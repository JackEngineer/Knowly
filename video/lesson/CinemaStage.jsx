import React from 'react';
import {AbsoluteFill, Easing, interpolate} from 'remotion';

export const CINEMA_PALETTE = {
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

export const CINEMA_MONO = '"SF Mono", Menlo, Monaco, monospace';

const easeOut = Easing.out(Easing.cubic);

export function cinemaProgress(frame, start, dur = 24) {
  return interpolate(frame - start, [0, dur], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: easeOut,
  });
}

/** 物理冲击微震（在关键翻转/雪崩帧触发短促高频衰减震动） */
export function cameraShake(frame, triggerFrame, amp = 10, duration = 16) {
  const dt = frame - triggerFrame;
  if (dt < 0 || dt > duration) return {dx: 0, dy: 0};
  const decay = Math.exp(-dt * 0.25);
  return {
    dx: Math.sin(dt * 2.9) * amp * decay,
    dy: Math.cos(dt * 3.7) * amp * 0.7 * decay,
  };
}

/** 无边框全屏电影舞台：动态视差网格 + 可选暗角 + 极简角标 + 高对比电影字幕条 */
export function CinemaCanvas({
  camera = {zoom: 1, x: 0, y: 0},
  vignette = 0,
  vignetteColor = 'rgba(165,64,36,0.34)',
  subtitle = '',
  cornerTag = '',
  children,
}) {
  return (
    <AbsoluteFill style={{
      background: 'radial-gradient(circle at 50% 42%, #fffdf6 0%, #f3ecdc 72%, #e6dcc6 100%)',
      overflow: 'hidden',
      fontFamily: '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',
      color: CINEMA_PALETTE.ink,
    }}>
      {/* 随虚拟摄像机产生真实视差的细微坐标网格 */}
      <div style={{
        position: 'absolute',
        inset: -260,
        backgroundImage: 'linear-gradient(to right, rgba(23,104,92,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(23,104,92,0.06) 1px, transparent 1px)',
        backgroundSize: '72px 72px',
        transform: `translate(${camera.x * 0.35}px, ${camera.y * 0.35}px) scale(${0.92 + camera.zoom * 0.08})`,
        pointerEvents: 'none',
      }} />

      {children}

      {/* 警示或聚焦电影暗角 */}
      {vignette > 0.01 && (
        <AbsoluteFill style={{
          pointerEvents: 'none',
          opacity: vignette,
          background: `radial-gradient(circle at center, transparent 48%, ${vignetteColor} 100%)`,
        }} />
      )}

      {/* 极简半透明课标（不占页眉空间，仅作轻身份提示） */}
      {cornerTag && (
        <div style={{
          position: 'absolute',
          right: 44,
          top: 32,
          padding: '6px 16px',
          borderRadius: 999,
          background: 'rgba(255,253,247,0.72)',
          border: '1px solid rgba(32,60,52,0.14)',
          fontFamily: CINEMA_MONO,
          fontSize: 18,
          fontWeight: 750,
          color: 'rgba(32,60,52,0.68)',
          pointerEvents: 'none',
        }}>
          {cornerTag}
        </div>
      )}

      {/* 电影感高对比极简字幕条 */}
      {subtitle && (
        <div style={{
          position: 'absolute',
          left: 110,
          right: 110,
          bottom: 40,
          display: 'flex',
          justifyContent: 'center',
          pointerEvents: 'none',
        }}>
          <div style={{
            padding: '10px 26px',
            borderRadius: 12,
            background: 'rgba(20, 32, 28, 0.84)',
            color: '#fffdf7',
            fontSize: 34,
            fontWeight: 700,
            letterSpacing: '0.02em',
            boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
          }}>
            {subtitle}
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
}
