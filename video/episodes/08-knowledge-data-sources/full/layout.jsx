import React from 'react';

export const at = (left, top, width, height) => ({position: 'absolute', left, top, width, height});
export const cueProgress = (frame, start, frames = 15) => Math.max(0, Math.min(1, (frame - start) / frames));
const spoken = text => text.normalize('NFKC').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();

export function cueFrame(shot, phrase) {
  const parts = shot.words?.length ? shot.words : shot.cues;
  const spans = parts.map(part => spoken(part.text));
  let offset = spans.join('').indexOf(spoken(phrase));
  if (offset < 0) return shot.to;
  for (let i = 0; i < spans.length; i++) {
    if (offset < spans[i].length) return parts[i].from;
    offset -= spans[i].length;
  }
  return shot.to;
}

export function Text({x, y, w, size = 44, color = '#203c34', weight = 450, children, style}) {
  return <div style={{...at(x, y, w), fontSize: size, color, fontWeight: weight,
    lineHeight: 1.32, whiteSpace: 'pre-line', ...style}}>{children}</div>;
}

export function Panel({x, y, w, h, fill = '#fffcf4', border = '#c9d3c4', children, style}) {
  return <div style={{...at(x, y, w, h), background: fill, border: '2px solid ' + border,
    borderRadius: 15, boxSizing: 'border-box', ...style}}>{children}</div>;
}
