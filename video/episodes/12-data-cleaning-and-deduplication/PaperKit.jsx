import React from 'react';

export const C = {
  ink: '#203c34', teal: '#17685c', rust: '#a54024', mute: '#52695f',
  rule: '#c4cfc0', paper: '#faf5e9', white: '#fffdf7', green: '#e4efe6',
  rose: '#f7e6da', dark: '#203c34',
};

export function reached(motion, event) {
  return !motion || motion.frame >= motion.events[event];
}

export function Panel({x, y, w, h, fill = C.white, stroke = C.rule, children, style}) {
  return <div data-paper-panel style={{position: 'absolute', left: x, top: y, width: w, height: h,
    boxSizing: 'border-box', background: fill, border: `2px solid ${stroke}`,
    borderRadius: 16, ...style}}>{children}</div>;
}

export function Text({x, y, w, size = 42, color = C.ink, weight = 500, children, style}) {
  return <div data-paper-text style={{position: 'absolute', left: x, top: y, width: w,
    color, fontSize: size, lineHeight: 1.35, fontWeight: weight,
    whiteSpace: 'pre-wrap', overflowWrap: 'break-word', ...style}}>{children}</div>;
}

export function Tag({x, y, children, tone = 'green'}) {
  const colors = {green: [C.green, C.teal], rust: [C.rose, C.rust], gray: ['#ecece3', C.mute]};
  const [background, color] = colors[tone];
  return <div data-paper-tag style={{position: 'absolute', left: x, top: y, padding: '5px 16px',
    background, color, borderRadius: 8, whiteSpace: 'nowrap', fontSize: 30,
    lineHeight: 1.3, fontWeight: 650}}>{children}</div>;
}
