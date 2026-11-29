import React from 'react';

const ink = 'var(--space-ink, #143e39)';
const green = 'var(--space-teal, #143e39)';
const red = 'var(--space-red, #bd4a2e)';
const brass = 'var(--space-gold, #aa814b)';
const gray = 'var(--space-muted, #627467)';
const rows=[
  {name:'A', similarity:'0.9233', distance:'0.3917', cue:'s12-02'},
  {name:'C', similarity:'0.9057', distance:'0.4343', cue:'s12-04'},
  {name:'B', similarity:'0.9032', distance:'0.4400', cue:'s12-05'},
];

function Scale({x,y,width,ends,fraction,value,tone,visible}) {
  const end=x+width*fraction;
  return <g opacity={visible}>
    <path d={`M${x} ${y} h${width}`} stroke="var(--space-rule, #cbd0bd)" strokeWidth="4"/>
    {[0,.25,.5,.75,1].map(t=><path key={t} d={`M${x+width*t} ${y-7} v14`} stroke="var(--space-muted, #a8b2a0)" strokeWidth="2"/>)}
    <path d={`M${x} ${y} H${x+(end-x)*visible}`} stroke={tone} strokeWidth="5"/>
    <circle cx={x+(end-x)*visible} cy={y} r="10" fill={tone}/>
    <text x={x} y={y-35} fill={tone} fontSize={59} fontWeight={700} fontFamily="Georgia, serif">{value}</text>
    {ends && [0,1].map((t)=><text key={t} x={x+width*t} y={y+46} fill={gray}
      textAnchor={t?'end':'start'} fontSize={30} fontFamily="Georgia, serif">{ends[t]}</text>)}
  </g>;
}

export function ScoreScales({progress}) {
  const distances=progress('s12-06',15);
  const matching=progress('s12-09',15);
  return <svg viewBox="0 0 1080 1920" style={{position:'absolute',inset:0,width:'100%',height:'100%'}} fill={ink}>
    <text x="85" y="458" fontSize="36" fill={gray}>问题原句</text>
    <text x="82" y="559" fontSize="67" fontFamily='"Songti SC", serif' fontWeight="bold">没网时还能查笔记吗？</text>
    <path d="M83 623 H998" stroke={brass} strokeWidth="2"/>
    <text x="84" y="720" fontSize="38" fill={gray}>名次</text>
    <text x="268" y="720" fontSize="46" fontWeight={700}>余弦相似度</text>
    <text x="268" y="779" fontSize="35" fill={gray}>从大到小</text>
    <g opacity={distances}>
      <text x="665" y="720" fontSize="46" fontWeight={700} fill={red}>系统距离</text>
      <text x="665" y="779" fontSize="35" fill={gray}>从小到大</text>
    </g>
    {rows.map(({name,similarity,distance,cue},i)=>{
      const y=956+i*211;
      const shown=progress(cue,10);
      const value=i===0 ? progress('零点九二三三',10,-1) : shown;
      return <g key={name}>
        <path d={`M82 ${y-115} H998`} stroke="var(--space-rule, #c4c9b8)" strokeWidth="2"/>
        <g opacity={shown}>
          <text x="85" y={y-26} fontSize="43" fill={gray} fontFamily="Georgia, serif">{i+1}</text>
          <text x="154" y={y-25} fontSize="68" fontWeight={700}>{name}</text>
        </g>
        <Scale x={270} y={y} width={297} ends={i===0 && ['0.90','0.93']}
          fraction={(Number(similarity)-.90)/.03} value={similarity} tone={green} visible={value}/>
        <Scale x={665} y={y} width={300} ends={i===0 && ['0.38','0.45']}
          fraction={(Number(distance)-.38)/.07} value={distance} tone={red} visible={progress('s12-06',15,7*i)}/>
      </g>;
    })}
    <text x="84" y="1539" fontSize="41" fill={green} fontWeight={650} opacity={matching}>两列排序相同　 A → C → B</text>
  </svg>;
}
