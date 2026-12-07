import React from 'react';
import { AbsoluteFill, Img, useCurrentFrame } from 'remotion';
const C = {
  ink: '#203c34',
  teal: '#17685c',
  rust: '#a54024',
  muted: '#52695f',
  rule: '#c9d3c4',
  paper: '#faf5e9',
  gold: '#FFE36B'
};
const at = (left, top, width, height) => ({
  position: 'absolute',
  left,
  top,
  width,
  height
});
const clamp = n => Math.max(0, Math.min(1, n));
// Motion Prompt #025-048 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#025
// Motion Prompt #073-096 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#073
// Kit camera/lp: cubic in/out and cubic out, pure frame evaluation.
const cubic = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
const out = p => 1 - Math.pow(1 - p, 3);
// Motion Prompt #028 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#028
// Fixed optical axis, exponential 330→1200 focal-length ratio; 0.5–3.4s cubic in/out.
// Single play: hold final framing rather than library demo's reset dissolve.
const opticalZoom = t => Math.pow(8 / 2.2, cubic(clamp((t - .5) / 2.9))) / (8 / 2.2);
// Motion Prompt #080 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#080
// Yellow #FFE36B, 0.8s cubic-out reveal left→right; trigger by spoken frame instead of scroll.
function Mark({
  children,
  frame,
  from,
  fps
}) {
  return <span style={{
    position: 'relative',
    display: 'inline-block'
  }}><span style={{
      ...at(0, '61%', `${100 * out(clamp((frame - from + 1) / (fps * .8)))}%`, '35%'),
      background: C.gold,
      transform: 'rotate(-1deg)'
    }} /><span style={{
      position: 'relative'
    }}>{children}</span></span>;
}
export const openingDefaults = {
  frames: 476,
  fps: 30,
  events: {
    remember: 12,
    restore: 114,
    limit: 168,
    under: 278,
    split: 411
  },
  cues: [],
  images: {}
};
function Copy({
  top,
  children,
  size = 46,
  color = C.ink,
  left = 100,
  width = 880,
  style = {}
}) {
  return <div style={{
    ...at(left, top, width),
    fontSize: size,
    fontWeight: 650,
    lineHeight: 1.45,
    color,
    whiteSpace: 'pre-line',
    ...style
  }}>{children}</div>;
}
function Grid() {
  return <svg width="1080" height="1920" style={at(0, 0, 1080, 1920)}><g stroke="#536457" opacity=".3" strokeWidth="1.5">{Array.from({
        length: 14
      }, (_, i) => <path key={i} d={`M540 500 L${-900 + i * 220} 1920`} />)}{[740, 900, 1100, 1350, 1640, 1890].map(y => <path key={y} d={`M0 ${y}H1080`} />)}</g></svg>;
}
function Shell({
  caption,
  children
}) {
  return <AbsoluteFill style={{
    background: '#141a19',
    fontFamily: '"Hiragino Sans GB", "PingFang SC", sans-serif',
    fontVariantNumeric: 'tabular-nums',
    color: C.ink
  }}><Grid /><div style={{
      ...at(46, 45, 978, 1543),
      background: C.paper,
      borderRadius: 13,
      border: '2px solid #dfdcca',
      boxShadow: '5px 9px 0 #0d1712'
    }} /><div style={{
      ...at(90, 80),
      font: '700 55px Georgia, serif'
    }}>Knowly</div><div style={{
      ...at(580, 94, 399),
      textAlign: 'right',
      fontSize: 30,
      color: C.muted,
      fontWeight: 650
    }}>知识库实战学习 / 第 14 课</div>{children}<div data-caption style={{
      ...at(76, 1623, 928, 190),
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      textAlign: 'center',
      color: '#fff9eb',
      fontSize: 44,
      lineHeight: 1.48,
      whiteSpace: 'pre-line'
    }}>{caption}</div><div style={{
      ...at(90, 1844, 899),
      borderTop: '2px solid #536457'
    }} /></AbsoluteFill>;
}
// Original SVG illustration. Narrative reconstruction, never presented as application evidence.
function Desk({
  frame,
  fps,
  remember
}) {
  const p = out(clamp(frame / (fps * .65)));
  const recall = out(clamp((frame - remember + 1) / (fps * .65)));
  return <svg viewBox="0 0 960 1030" style={{
    ...at(60, 420, 960, 1030),
    overflow: 'visible'
  }}>
 <ellipse cx="480" cy="705" rx="398" ry="98" fill="#e6dfce" />
 <path d="M72 635 L480 490 L906 638 L480 875Z" fill="#eee8d7" stroke={C.ink} strokeWidth="4" />
 <path d="M72 635V669L480 914L906 668V638M480 875V914" fill="none" stroke={C.ink} strokeWidth="4" />
 <path d="M140 670L128 927M823 680L839 927" stroke={C.ink} strokeWidth="11" />
 <g transform={`translate(${410 + 120 * p} ${350 + 180 * p}) rotate(${p * 16})`} opacity={1 - p * .75}>
 <rect x="-135" y="-145" width="266" height="306" rx="7" fill="#fffaf0" stroke={C.ink} strokeWidth="4" />
 <path d="M-92 -78H80M-92 -31H80M-92 16H50M-92 63H77" stroke={C.muted} strokeWidth="5" />
 <path d="M-82 -94L88 101M85 -95L-84 102" stroke={C.rust} strokeWidth="7" opacity={p} />
 </g>
 <g transform="translate(686 578)"><path d="M-82 -40H82L59 145H-58Z" fill="#d6dfcf" stroke={C.ink} strokeWidth="4" /><path d="M-94 -43H94M-37 -57H37M-34 -8L-25 111M0 -8V111M35 -8L25 111" fill="none" stroke={C.ink} strokeWidth="4" /><path d="M-80 7L67 75M-74 59L60 118" stroke={C.muted} opacity=".25" strokeWidth="3" /></g>
 <g transform="translate(228 470) rotate(-7)"><rect x="-100" y="-140" width="224" height="252" rx="8" fill="#fffaf0" stroke={C.ink} strokeWidth="4" /><path d="M-100 -84H124M-49 -160V-118M69 -160V-118" stroke={C.rust} strokeWidth="8" /><text x="12" y="25" textAnchor="middle" fill={C.ink} fontSize="100" fontWeight="750" opacity={recall}>25</text><text x="12" y="80" textAnchor="middle" fill={C.muted} fontSize="31" opacity={recall}>天后</text></g>
 <g transform={`translate(0 ${20 * (1 - recall)})`} opacity={recall}><path d="M315 220 Q446 95 560 178 Q650 88 765 183 Q862 177 851 269 Q890 359 777 372 H430 Q327 382 339 311 Q280 297 315 220Z" fill="#fffaf0" stroke={C.ink} strokeWidth="4" /><circle cx="373" cy="409" r="15" fill="#fffaf0" stroke={C.ink} strokeWidth="3" /><circle cx="350" cy="448" r="8" fill="#fffaf0" stroke={C.ink} strokeWidth="3" /><path d="M464 206H703M464 243H724M464 280H646" stroke={C.muted} strokeWidth="5" /><text x="587" y="334" fill={C.rust} fontSize="31" textAnchor="middle">那条笔记……</text></g>
 <path d="M-18 1001L139 829Q175 797 209 826L338 910L406 931Q438 956 412 977L301 980L209 934L132 1030Z" fill="#e6cbb2" stroke={C.ink} strokeWidth="4" /><path d="M978 1001L825 832Q789 800 755 829L625 913L557 935Q525 958 551 979L662 983L755 936L830 1030Z" fill="#e6cbb2" stroke={C.ink} strokeWidth="4" /><path d="M0 1011L136 873L202 973L147 1030M960 1011L827 877L760 976L814 1030" fill={C.teal} stroke={C.ink} strokeWidth="4" />
 <text x="480" y="1010" fill={C.muted} fontSize="27" textAnchor="middle">情景演绎</text>
 </svg>;
}
function Evidence({
  frame,
  fps,
  events,
  image,
  start
}) {
  const zoom = opticalZoom((frame - start) / fps);
  const fullScale = 940 / 630;
  const w = 940 * zoom;
  const h = 294 * fullScale * zoom;
  return <>
 <div style={{
      ...at(70 + (940 - w) / 2, 505 + (439 - h) / 2, w, h),
      overflow: 'hidden',
      border: '2px solid ' + C.rule,
      borderRadius: 8,
      background: '#fff'
    }}>
 <div style={{
        ...at(0, 0, 630, 294),
        transform: `scale(${fullScale * zoom})`,
        transformOrigin: '0 0'
      }}><Img src={image} style={{
          width: 630,
          height: 294,
          display: 'block'
        }} />{frame >= events.split && <div data-split-line style={{
          ...at(4, 177, 620, 0),
          borderTop: `4px solid ${C.rust}`,
          boxShadow: '0 0 0 3px #faf5e9'
        }} />}</div>
 </div>
 <div style={{
      ...at(100, 1023, 880),
      borderTop: '2px solid ' + C.rule
    }} />
 {frame >= events.restore && <>
      <Copy top={1064} size={30} color={C.teal}>第 4 块</Copy>
      <Copy top={1110} size={41}>
        打开回收站，选中误删的笔记，{'\n'}再点「<Mark frame={frame} from={events.restore} fps={fps}>恢复</Mark>」。
      </Copy>
    </>}
 {frame >= events.limit && <>
      <Copy top={1260} size={30} color={C.teal}>第 5 块</Copy>
      <Copy top={1306} size={40}>
        回收站只保留删除<Mark frame={frame} from={events.limit} fps={fps}>未满 30 天</Mark>的笔记。
      </Copy>
    </>}
 {frame >= events.split && <Copy top={1450} size={45} color={C.rust}>怎么就分开了？</Copy>}
 </>;
}
export default function Opening(props) {
  const {
    fps = 30,
    cues = [],
    images = {}
  } = props;
  const events = {
    ...openingDefaults.events,
    ...props.events
  };
  const frame = useCurrentFrame();
  const start = props.proofFrom ?? Math.max(0, events.restore - Math.round(fps * .63));
  const proof = frame >= start;
  const dissolve = out(clamp((frame - start + 1) / (fps * .22)));
  const cue = cues.find(c => frame >= c.from && frame < c.to);
  return <Shell caption={cue?.text || ''}>
 {!proof && <><Copy top={206} size={35} color={C.teal}>你误删了一条笔记</Copy><Copy top={273} size={77} style={{
        fontFamily: '"Songti SC",serif'
      }}>25 天后，才想起来。</Copy><Desk frame={frame} fps={fps} remember={events.remember} /></>}
 {proof && <div style={{
      opacity: dissolve
    }}><Copy top={205} size={34} color={C.teal}>《知笺使用说明》 · 100 字符组</Copy><Copy top={275} size={66} style={{
        fontFamily: '"Songti SC",serif'
      }}>{frame >= events.under ? <Mark frame={frame} from={events.under} fps={fps}>两句合计不到 100 字符</Mark> : '恢复步骤和保留期限'}</Copy><Evidence frame={frame} fps={fps} events={events} image={images.boundary100} start={start} /></div>}
 </Shell>;
}
