// Motion Prompt #001-024 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#001
// Motion Prompt #073-096 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#073
import React from 'react';
import {markerProgress} from '../08-knowledge-data-sources/revised-opening/motion-effects.mjs';
import {C} from './PaperKit';

const progress = (t, from, to) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const cubicInOut = p => p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;

// Motion Prompt #005 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#005
export function RevealVersion({source, seconds}) {
  const lineWidth = 380 * cubicInOut(progress(seconds, 0.1, 0.5));
  const up = 120 * (1 - progress(seconds, 0.35, 1)) ** 5;
  const down = -60 * (1 - progress(seconds, 0.55, 1.15)) ** 5;
  const clip = 'version-' + source.mark;
  return <svg viewBox="0 0 539 208" width="380" height="147"
    style={{position:'absolute', left:5, top:0, display:'block'}} aria-label={source.version}>
    <defs>
      <clipPath id={clip + '-top'}><rect x="0" y="8" width="539" height="111"/></clipPath>
      <clipPath id={clip + '-bottom'}><rect x="0" y="129" width="539" height="52"/></clipPath>
    </defs>
    <g clipPath={`url(#${clip}-top)`}>
      <text x="269.5" y={110 + up} textAnchor="middle" fill={C.ink}
        fontSize="98" fontWeight="800">{source.version}</text>
    </g>
    <g clipPath={`url(#${clip}-bottom)`}>
      <text x="269.5" y={168 + down} textAnchor="middle" fill={C.teal}
        fontSize="36" fontWeight="700">{source.mark} · {source.page}</text>
    </g>
    <rect x={(539 - lineWidth) / 2} y="121" width={lineWidth} height="6" rx="3" fill={C.rust}/>
  </svg>;
}

// Motion Prompt #080 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#080
export function MarkScore({seconds, children}) {
  const width = markerProgress(seconds) * 100;
  return <span style={{position:'relative', isolation:'isolate', whiteSpace:'nowrap'}}>
    <span aria-hidden="true" style={{display:'inline-block', width:0, height:0, verticalAlign:'baseline'}}>
      <span style={{position:'absolute', left:0, transform:'translateY(-0.4em)', height:'0.55em',
        width:`${width}%`, background:'#ffe36b', zIndex:-1}}/>
    </span>{children}
  </span>;
}
