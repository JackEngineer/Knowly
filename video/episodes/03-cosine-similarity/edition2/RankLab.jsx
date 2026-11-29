import React, {useMemo} from 'react';
import {gsap} from 'gsap';
import narration from '../assets/full-timeline.json';

const paper = '#f8f2e6';
const dark = '#143e39';
const red = '#bd4a2e';
const brass = '#bc8b4e';
const line = '#c9c4aa';
const secondary = '#526962';
const firstQuestion = '没网时还能查笔记吗？';
const newQuestion = '断网后能读到笔记正文吗？';
const oldRows = [
  {key: 'A', topic: '离线查看', score: '0.9233'},
  {key: 'C', topic: '笔记标签', score: '0.9057'},
  {key: 'B', topic: '笔记正文', score: '0.9032'},
];

function choreography(shot, at) {
  const timeline = gsap.timeline({paused: true, defaults: {ease: 'power2.inOut', lazy: false}});
  // Only Remotion's frame selects the playhead. Detaching the paused timeline also
  // keeps abandoned React renders out of GSAP's global timeline.
  timeline.parent.remove(timeline);
  const state = {};
  const sec = n => n / narration.fps;
  const cue = (name, key) => timeline.addLabel(name, sec(at(key)));
  const animate = (property, start, frames, ease = 'power2.inOut') => {
    state[property] = 0;
    timeline.fromTo(state, {[property]: 0}, {
      [property]: 1, duration: sec(frames), ease, immediateRender: false,
    }, start);
  };
  if (shot === 13) {
    cue('question', 's13-02');
    cue('compare', 's13-03');
    cue('select', '这次 B');
    cue('move', '升到了第二');
    cue('finish', 's13-05');
    animate('question', 'question', 17);
    animate('underline', 'question+=0.95', 14);
    animate('rack', 'compare', 15);
    animate('select', 'select', 10);
    animate('lift', 'select+=0.17', 13);
    animate('transfer', 'move', 19, 'power2.inOut');
    animate('land', 'move+=0.79', 9, 'back.out(1.25)');
    animate('score', 'move+=0.79', 10);
    animate('a', 'finish', 13, 'power3.out');
    animate('c', 'finish+=0.29', 14, 'power3.out');
  } else {
    cue('old', 's14-01');
    cue('oldPhrase', 's14-02');
    cue('question', 's14-03');
    cue('newPage', 's14-04');
    cue('rank', 's14-05');
    cue('read', '打开正文需要联网');
    cue('compare', 's14-07');
    cue('focus', 's14-08');
    animate('old', 'old', 17, 'power3.out');
    animate('oldPhrase', 'oldPhrase', 17);
    animate('question', 'question', 15);
    animate('fileOld', 'newPage', 25);
    animate('newPage', 'newPage', 24, 'power3.out');
    animate('rank', 'rank', 12, 'back.out(1.2)');
    animate('read', 'read', 13, 'power2.out');
    animate('compare', 'compare', 16);
    animate('focus', 'focus', 23);
  }
  return frame => {
    timeline.seek(sec(frame), true);
    return {...state};
  };
}

function Type({x, y, children, size = 44, color = dark, bold = false, anchor, serif, ...more}) {
  return <text x={x} y={y} fontSize={size} fill={color} textAnchor={anchor}
    dominantBaseline="central" fontWeight={bold ? 700 : 450}
    fontFamily={serif ? '"Songti SC", "STSong", Georgia, serif' : undefined} {...more}>{children}</text>;
}

function Underline({x,y,width,p,color=red}) {
  return <path d={`M${x} ${y} h${width}`} fill="none" stroke={color} strokeWidth="5"
    opacity={p > 0 ? 1 : 0} pathLength="1" strokeDasharray="1 1" strokeDashoffset={1 - p}/>;
}

function QueryStrip({y, label, question, active, p=1, underline=0}) {
  return <g transform={`translate(${-45 * (1-p)} ${y})`} opacity={p}>
    <rect x="76" y="0" width="924" height="112" fill={active ? dark : '#e5e3d3'}/>
    <path d="M224 16 v80" stroke={active ? '#99a89a' : '#a5af9f'} strokeWidth="2"/>
    <Type x={151} y={55} size={32} anchor="middle" color={active ? '#e7d7b4' : secondary} bold>{label}</Type>
    <Type x={248} y={54} size={48} color={active ? paper : dark} bold>{question}</Type>
    <Underline x={440} y={89} width={288} p={underline} color="#e6b46d"/>
  </g>;
}

const rackX = [101, 584];
const slotY = index => 849 + index * 215;

function Pocket({x, y, rank, imprint = 1}) {
  return <g transform={`translate(${x} ${y})`}>
    <rect x="-8" y="-9" width="412" height="165" rx="4" fill="#dcdac9"/>
    <rect x="-6" y="-7" width="408" height="159" fill="none" stroke={line} strokeWidth="2"/>
    <Type x={193} y={65} anchor="middle" size={45} serif color="#89968b" opacity={imprint}>{rank}</Type>
    <path d="M-9 139 h414 l-10 21 h-396 z" fill="#b7b6a2"/>
    <path d="M-8 140 h409" stroke="#71817a" strokeWidth="3"/>
  </g>;
}

function Ticket({x, y, rank, record, selected = false, tilt = 0, lift = 0, score = record.score,
  newScore, swap = 0, opacity = 1}) {
  const tint = selected ? red : dark;
  return <g transform={`translate(${x} ${y}) rotate(${tilt} 195 64)`} opacity={opacity}>
    <rect x={3 + lift * 7} y={5 + lift * 6} width="393" height="134" rx="2" fill="#152e26" opacity={.12 + lift * .12}/>
    <path d="M0 0 h376 l17 16 v117 H0 z" fill={selected ? '#fff0d9' : '#fff9ea'} stroke="#969782" strokeWidth="2"/>
    <path d="M376 0 v16 h17" stroke="#b8ae91" strokeWidth="2" fill="none"/>
    <path d="M14 0 v132" stroke={selected ? red : brass} strokeWidth="6"/>
    <path d="M104 16 v100" stroke={line} strokeDasharray="4 6" strokeWidth="2"/>
    <Type x={60} y={51} size={60} bold serif anchor="middle" color={tint}>{record.key}</Type>
    <Type x={61} y={104} size={27} anchor="middle" color={secondary}>{rank}</Type>
    <Type x={122} y={34} size={29} color={secondary}>{record.topic}</Type>
    <Type x={119} y={91 - swap * 11} size={62} bold color={tint} opacity={1 - swap}>{score}</Type>
    {newScore && swap > 0 && <Type x={119} y={91 + 15 * (1-swap)} size={62} bold color={tint} opacity={swap}>{newScore}</Type>}
  </g>;
}

function Ledger({m}) {
  const b = oldRows[2];
  const pull = m.lift * (1 - m.land);
  const x = rackX[0] + (rackX[1] - rackX[0]) * m.transfer;
  const y = slotY(2) - 215 * m.transfer - 35 * pull - Math.sin(Math.PI * m.transfer) * 62;
  return <>
    <QueryStrip y={397} label="原问" question={firstQuestion}/>
    <QueryStrip y={529} label="新问" question={newQuestion} p={m.question} active underline={m.underline}/>
    <Type x={93} y={726} size={32} color="var(--space-muted, #526962)">余弦相似度</Type>
    <path d="M290 730 H988" stroke="var(--space-rule, #c9c4aa)" strokeWidth="2"/>
    {rackX.map((rx, col) => <g key={rx} opacity={col ? m.rack : 1}>
      <Type x={rx} y={793} size={38} color={col ? 'var(--space-red, #bd4a2e)' : 'var(--space-ink, #143e39)'} bold>{col ? '新问排名' : '原问排名'}</Type>
      {oldRows.map((r,i)=><Pocket key={r.key} x={rx} y={slotY(i)}
        rank={['第一','第二','第三'][i]} imprint={col === 0 && i === 2 ? 0 : 1}/>)}
    </g>)}
    {oldRows.slice(0,2).map((r,i)=><Ticket key={r.key} x={rackX[0]} y={slotY(i)}
      rank={i+1} record={r}/>)}
    {m.lift > 0 && <g opacity={m.lift * .75}>
      <Type x={rackX[0]+24} y={slotY(2)+61} size={43} bold color={secondary}>3　B　0.9032</Type>
    </g>}
    {m.a > 0 && <Ticket x={rackX[1]} y={slotY(0) - 24*(1-m.a)} record={oldRows[0]}
      rank={1} score="0.9530" opacity={m.a}/>}
    {m.c > 0 && <Ticket x={rackX[1]} y={slotY(2) - 24*(1-m.c)} record={oldRows[1]}
      rank={3} score="0.9412" opacity={m.c}/>}
    <Ticket x={x} y={y} record={b} rank={m.transfer === 1 ? 2 : 3}
      selected={m.select > 0} tilt={-3.6 * pull + 2.2 * Math.sin(m.transfer*Math.PI)}
      lift={Math.max(0, pull)} newScore="0.9495" swap={m.score}/>
  </>;
}

function Sheet({x, y, scale=1, rotation=0, tag, rank, newer, focus=0, dim=1, appear=1, stamp=1}) {
  const accent = newer ? red : dark;
  return <g transform={`translate(${x} ${y}) rotate(${rotation} 420 130) scale(${scale})`} opacity={dim * appear}>
    <path d="M13 15 h830 l18 20 v365 H13 z" fill="#4d493b" opacity=".17"/>
    <path d="M0 0 h833 l24 23 v366 H0 z" fill={newer ? '#fff7e6' : '#edead8'} stroke="#a5a58c" strokeWidth="3"/>
    <path d="M833 0 v23 h24" fill="#e6d9ba" stroke="#aba38a" strokeWidth="2"/>
    <path d="M19 0 v388" stroke={newer ? red : brass} strokeWidth="8"/>
    <Type x={46} y={61} size={64} bold serif color={accent}>{newer ? 'B' : 'A'}</Type>
    <Type x={129} y={61} size={43} bold>{tag}</Type>
    <g opacity={stamp} transform={`translate(630 23) rotate(-5 80 33) scale(${.91+.09*stamp})`}>
      <rect width="179" height="68" fill="none" stroke={accent} strokeWidth="3" rx="3"/>
      <Type x={89} y={34} size={32} bold anchor="middle" color={accent}>检索第{rank}名</Type>
    </g>
    <path d="M46 116 H810" stroke={line} strokeWidth="2"/>
    <Type x={50} y={208} size={51} serif>{newer ? '离线时只能看到笔记标题，' : '离线时可以查看'}</Type>
    <Type x={50} y={292} size={57} bold={newer ? false : focus > 0} serif opacity={newer ? focus : 1}
      color={newer ? red : dark}>{newer ? '打开正文需要联网。' : '已下载的笔记。'}</Type>
    <Underline x={50} y={335} width={newer ? 456 : 342} p={focus} color={accent}/>
  </g>;
}

function Evidence({m}) {
  return <>
    <QueryStrip y={396} label="核对" question={newQuestion} active underline={m.question}/>
    <g transform={`translate(0,${30 * (1-m.old)})`} opacity={m.old}>
      <path d="M91 675 h220 l17 -26 H900 l44 38 v694 H91 z" fill="#d5c29a" stroke="#b4a37e" strokeWidth="3"/>
      <path d="M104 691 h822" stroke="#ac976b" strokeWidth="2"/>
    </g>
    <Sheet x={111 - 12*m.fileOld} y={789 - 141*m.fileOld} scale={1-.08*m.fileOld}
      rotation={-1.4 - 1.3*m.fileOld} tag="旧版说明" rank="一"
      focus={m.oldPhrase} stamp={1-.54*m.focus} dim={1-.21*m.focus} appear={m.old}/>
    {m.newPage > 0 && <Sheet x={133 + 70*(1-m.newPage)} y={1003 + 213*(1-m.newPage) - 15*m.focus}
      rotation={2.5*(1-m.newPage)+.85-.85*m.focus} tag="新版说明" rank="二" newer
      focus={m.read} stamp={m.rank*(1-.52*m.focus)} appear={m.newPage}/>}
    <g opacity={m.compare}>
      <path d="M117 1475 h855" stroke="var(--space-gold, #bc8b4e)" strokeWidth="2"/>
      <Type x={121} y={1515} size={37} color="var(--space-muted, #526962)">检索排序</Type>
      <path d="M305 1516 h98 l-12 -7 m12 7 -12 7" stroke="var(--space-gold, #bc8b4e)" strokeWidth="3" fill="none"/>
      <Type x={440} y={1515} size={37} bold={m.focus > 0} color={m.focus > 0 ? 'var(--space-red, #bd4a2e)' : 'var(--space-muted, #526962)'}>核对新版原文</Type>
    </g>
  </>;
}

export function RankLab({shot, frame, at}) {
  const seek = useMemo(() => choreography(shot, at), [shot, at]);
  const model = seek(frame);
  return <svg viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}}
    fontFamily={'"Hiragino Sans GB", "PingFang SC", sans-serif'} aria-hidden="true">
    <defs><clipPath id={`rank-lab-${shot}`}><rect x="70" y="380" width="940" height="1170"/></clipPath></defs>
    <g clipPath={`url(#rank-lab-${shot})`}>
      {shot === 13 ? <Ledger m={model}/> : <Evidence m={model}/>}
    </g>
  </svg>;
}
