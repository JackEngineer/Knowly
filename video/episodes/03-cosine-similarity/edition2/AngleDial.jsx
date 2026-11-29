import React from 'react';

const ink = 'var(--space-ink, #143e39)';
const red = 'var(--space-red, #bd4a2e)';
const brass = 'var(--space-gold, #ab824e)';
const muted = 'var(--space-muted, #596b5e)';
const origin = {x: 540, y: 963};
const rad = Math.PI / 180;
function point(degrees, radius) {
  return [origin.x + Math.cos(degrees * rad) * radius, origin.y - Math.sin(degrees * rad) * radius];
}
function arrow(degrees, length, color, width) {
  return <g transform={`translate(${origin.x} ${origin.y}) rotate(${-degrees})`} fill={color}>
    <path d={`M0 0 H${length-23}`} stroke={color} strokeWidth={width}/>
    <path d={`M${length} 0 l-29 -12 v24 z`}/>
  </g>;
}

export function AngleDial({progress}) {
  const close = progress('s06-04', 38);
  const right = progress('s06-06', 24);
  const back = progress('s06-07', 36);
  const angle = 53.13 * (1 - close) + 90 * right + 90 * back;
  const tip = point(angle, 301);
  const projection = progress('s06-02', 20);
  return <svg viewBox="0 0 1080 1920" style={{position:'absolute',inset:0,width:'100%',height:'100%'}} fill={ink}>
    <g fontSize={36} fontWeight={650}>
      <path d="M97 449 h73" stroke={red} strokeWidth={6}/><text x="188" y="461">问题</text>
      <path d="M355 449 h73" stroke={ink} strokeWidth={10}/><text x="446" y="461">资料</text>
      <text x="984" y="461" textAnchor="end" fill={muted}>共同起点</text>
    </g>
    <path d="M166 963 A374 374 0 0 1 914 963" stroke={brass} strokeWidth="3" fill="none"/>
    <path d="M211 963 A329 329 0 0 1 869 963" stroke="var(--space-rule, #d5d1b4)" strokeWidth="2" fill="none"/>
    {Array.from({length:37}, (_,i) => {
      const major = i % 6 === 0, a=point(i*5,374), b=point(i*5,major ? 345 : 361);
      return <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={major ? brass : 'var(--space-muted, #b5b49e)'} strokeWidth={major ? 4 : 2}/>;
    })}
    {[0,90,180].map(d => {
      const [x,y]=point(d,409);
      return <text key={d} x={x} y={y+10} textAnchor="middle" fontFamily="Georgia, serif" fontSize="41" fill={muted}>{d}°</text>;
    })}
    <line x1="170" y1="963" x2="910" y2="963" stroke="var(--space-rule, #a9b3a3)" strokeWidth="3"/>
    <g opacity={projection}>
      <line x1={tip[0]} x2={tip[0]} y1={tip[1]} y2={origin.y} stroke={brass} strokeWidth="4" strokeDasharray="8 8"/>
      <line x1={origin.x} y1="996" x2={tip[0]} y2="996" stroke={brass} strokeWidth="7"/>
      <circle cx={tip[0]} cy="996" r="8" fill={brass}/>
    </g>
    {arrow(angle,301,ink,16)}{arrow(0,222,red,7)}
    <circle cx={origin.x} cy={origin.y} r="13" stroke={ink} strokeWidth="4" fill="var(--space-surface, #f8f2e6)"/>
    <path d="M90 1114 H990" stroke="var(--space-rule, #c7ccb9)" strokeWidth="2"/>
    <text x={90} y={1196} fontSize={45} fontWeight={650}>余弦相似度</text>
    {[['同向','一','1'],['直角','零','0'],['反向','负一','−1']].map(([label,key,value],i)=>{
      const x=90 + 307*i, reveal=progress(key,6,-1);
      return <g key={key}>
        <path d={`M${x} 1274 h271`} stroke="var(--space-rule, #b5bdab)" strokeWidth={3}/>
        <text x={x} y={1355} fontSize="43" fill={muted} opacity={reveal}>{label}</text>
        <text x={x} y={1482} fontFamily="Georgia, serif" fontSize="111" fontWeight="bold" fill={i===2 ? red : ink} opacity={reveal}>{value}</text>
      </g>;
    })}
  </svg>;
}
