import React from 'react';

const width = 1080;
const cellSeconds = 5.5;
const focalDistance = 3.8;
const farScale = 0.13;

// A ring is a cross section of a rectangular corridor. Increasing its
// distance moves all four edges towards the same vanishing point.
export function DepthGrid({frame, fps, height, placement}) {
  const eyeX = 578;
  const eyeY = height * (placement === 'top' ? 0.54 : 0.47);
  const left = -66, right = width + 66, top = -26, bottom = height + 26;
  const corners = [[left, top], [right, top], [right, bottom], [left, bottom]];
  const wallColors = ['#1d1d1d', '#252525', '#242424', '#202020'];
  const prefix = `corridor-${placement}`;
  const phase = (frame / (fps * cellSeconds)) % 1;
  const project = ([x, y], scale) => [eyeX + (x - eyeX) * scale, eyeY + (y - eyeY) * scale];

  return <svg aria-hidden="true" width="100%" height={height} viewBox={`0 0 ${width} ${height}`}
    style={{position:'absolute', inset:0, display:'block', pointerEvents:'none'}}>
    <rect width={width} height={height} fill="#090909"/>
    {corners.map((start, wall) => {
      const end = corners[(wall + 1) % corners.length];
      const midX = (start[0] + end[0]) / 2;
      const midY = (start[1] + end[1]) / 2;
      const verticalWall = wall % 2 === 1;
      const axis = {x1:eyeX, y1:eyeY, x2:verticalWall ? midX : eyeX, y2:verticalWall ? eyeY : midY};
      const divisions = verticalWall ? 7 : 20;
      const id = `${prefix}-${wall}`;
      return <g key={wall}>
        <defs>
          <linearGradient id={`${id}-shade`} gradientUnits="userSpaceOnUse" {...axis}>
            <stop offset="10%" stopColor="#090909"/><stop offset="55%" stopColor="#121212"/>
            <stop offset="100%" stopColor={wallColors[wall]}/>
          </linearGradient>
          <linearGradient id={`${id}-rail`} gradientUnits="userSpaceOnUse" {...axis}>
            <stop offset="13%" stopColor="#121212" stopOpacity="0"/>
            <stop offset="48%" stopColor="#393939" stopOpacity=".7"/>
            <stop offset="100%" stopColor="#626262"/>
          </linearGradient>
        </defs>
        <path d={`M${eyeX},${eyeY} L${start} L${end} Z`} fill={`url(#${id}-shade)`}/>
        {Array.from({length:divisions}, (_, i) => {
          const p = i / divisions;
          const x = start[0] + (end[0] - start[0]) * p;
          const y = start[1] + (end[1] - start[1]) * p;
          return <line key={i} x1={eyeX} y1={eyeY} x2={x} y2={y}
            stroke={`url(#${id}-rail)`} strokeWidth={i % 4 === 0 ? 2.1 : 1.6}/>;
        })}
      </g>;
    })}
    {Array.from({length: Math.ceil(focalDistance / farScale)}, (_, i) => {
      const scale = focalDistance / (i + 1 + phase);
      const visibility = Math.min(1, Math.max(0, (scale - farScale) / 0.65));
      const [x, y] = project(corners[0], scale);
      return <rect key={i} x={x} y={y} width={(right-left)*scale} height={(bottom-top)*scale}
        fill="none" stroke="#686868" strokeOpacity={visibility * .83}
        strokeWidth={0.8 + 1.35 * Math.min(1.5, scale)}/>;
    })}
  </svg>;
}
