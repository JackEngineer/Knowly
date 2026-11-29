import React from 'react';

const green='#143e39', red='#bc4a2e', brass='#a9834d', quiet='#68766b';
const legendInk = 'var(--space-ink, #143e39)';
const legendRed = 'var(--space-red, #bc4a2e)';
const legendTeal = 'var(--space-teal, #397d71)';
const step=72, ox=245, oy=1150;
const point=(x,y)=>[ox+step*x,oy-step*y];

function Vector({end, fraction, color, weight, opacity=1}) {
  const length=Math.hypot(end[0]-ox,end[1]-oy)*fraction;
  if (length < 2) return null;
  const degrees=Math.atan2(end[1]-oy,end[0]-ox)*180/Math.PI;
  const tip=Math.min(length,weight+14);
  return <g transform={`translate(${ox} ${oy}) rotate(${degrees})`} opacity={opacity}>
    <path d={`M0 0 H${length-tip+3}`} stroke={color} strokeWidth={weight}/>
    <path d={`M${length} 0 l-${tip} -${tip*.47} v${tip*.94} z`} fill={color}/>
  </g>;
}
function PlanBoard() {
  return <>
    <rect x="92" y="410" width="904" height="842" rx="13" fill="#c5bfa9"/>
    <rect x="84" y="400" width="904" height="842" rx="13" fill="#edf0e4" stroke="#b1bdac" strokeWidth="3"/>
    <rect x="115" y="443" width="840" height="753" fill="none" stroke="#aab9a6" strokeWidth="3"/>
    <g stroke="#ced7c7" strokeWidth="2">
      {Array.from({length:11},(_,i)=><path key={i} d={`M${ox+(i-1)*step} 506 V1192`}/>)}
      {Array.from({length:10},(_,i)=><path key={i} d={`M119 ${oy-i*step} H951`}/>)}
    </g>
    {[[157,638],[197,638],[786,768],[827,768],[868,768]].map(([x,y])=><g key={x} fill="#d1d9c8">
      <rect x={x} y={y} width="27" height="133" rx="3" stroke="#b4c1ac" strokeWidth="2"/>
      {Array.from({length:11},(_,i)=><path key={i} d={`M${x+4} ${y+9+10*i} h19`} stroke="#bdc9b6" strokeWidth="2"/>)}
    </g>)}
    <rect x="119" y="448" width="211" height="55" fill="#edf0e4"/>
    <text x="135" y="486" fontSize="34" fill={quiet}>图书馆平面图</text>
    <text x="926" y="487" fontSize="32" fill={quiet} textAnchor="end">每格 1 米</text>
    <path d={`M${ox} 532 V${oy} H923`} stroke={quiet} strokeWidth="3" fill="none"/>
    <path d={`M${ox} 522 l-6 12 h12 z M935 ${oy} l-13 -6 v12 z`} fill={quiet}/>
    <text x="211" y="553" fill={quiet} fontSize="31">前</text>
    <text x="919" y="1191" fill={quiet} fontSize="31">右</text>
  </>;
}
function UnitMeasure({start,end,label,appearance,fade,labelX,labelY}) {
  const [x,y]=start, [ex,ey]=end;
  return <g opacity={appearance*fade}>
    <path d={`M${x} ${y} L${x+(ex-x)*appearance} ${y+(ey-y)*appearance}`} fill="none"
      stroke={brass} strokeWidth="5" strokeDasharray="10 6"/>
    <circle cx={x} cy={y} r="5" fill={brass}/><circle cx={ex} cy={ey} r="5" fill={brass}/>
    <text x={labelX} y={labelY} fontSize="40" fill={green} fontWeight="650">{label}</text>
  </g>;
}
export function LibraryPlan({shot,progress}) {
  const initial=shot===3, quiz=shot===4, answer=shot===5;
  const grow=(word)=>initial ? progress(word,13) : 1;
  const qx=grow('右边三米'), qy=grow('前方四米'), ax=grow('右边六米'), ay=grow('前方八米'), bx=grow('向右三米');
  const extend=answer ? progress('s05-03',30,1) : 0;
  const chosen=answer ? progress('A',9) : 0;
  const showAngle=answer ? progress('s05-06',14) : 0;
  const quizFocus=quiz ? progress('s04-03',13) : 0;
  const q=point(3,4), a=point(6,8), b=point(3,0);
  return <svg viewBox="0 0 1080 1920" style={{position:'absolute',inset:0,width:'100%',height:'100%'}} fill={green}>
    <PlanBoard/>
    {initial && [[3,4,qx,qy,red],[6,8,ax,ay,green]].map(([x,y,h,v,color])=><g key={x}>
      <path d={`M${ox} ${oy} h${x*step*h} M${ox+x*step} ${oy} v${-y*step*v}`}
        fill="none" stroke={color} strokeWidth="3" strokeDasharray="7 6" opacity=".47"/>
      <circle cx={ox+x*step*h} cy={oy-y*step*v} r="7" fill={color} opacity={h*(1-v)}/>
    </g>)}
    <Vector end={a} fraction={ay} color={green} weight={16} opacity={1-chosen*.76}/>
    {answer && <Vector end={point(3*(1+extend),4*(1+extend))} fraction={1} color={green} weight={16} opacity={chosen}/>}
    <Vector end={q} fraction={qy} color={red} weight={8}/>
    <Vector end={b} fraction={bx} color="#397d71" weight={10}/>
    <circle cx={ox} cy={oy} r="10" fill={green} stroke="#edf0e4" strokeWidth="3"/>
    <text x={ox-10} y={oy+44} textAnchor="end" fontSize="33" fill={quiet}>入口</text>
    <g fontSize="43" fontWeight={650}>
      <text x={q[0]-16} y={q[1]-14} textAnchor="end" fill={red} opacity={qy}>问题</text>
      <text x={a[0]+18} y={a[1]+4} opacity={ay}>A</text>
      <text x={b[0]+13} y={b[1]-14} opacity={bx}>B</text>
    </g>
    {quiz && <>
      <UnitMeasure start={[q[0]-30,q[1]-22]} end={[a[0]-30,a[1]-22]} label="5 米"
        appearance={progress('s04-01',15)} fade={1-quizFocus*.55} labelX={462} labelY={708}/>
      <UnitMeasure start={[b[0]+60,b[1]]} end={[q[0]+60,q[1]]} label="4 米"
        appearance={progress('s04-02',15)} fade={1-quizFocus*.55} labelX={543} labelY={1017}/>
    </>}
    {answer && <path d={`M${ox+88} ${oy} A88 88 0 0 0 ${ox+52.8} ${oy-70.4}`} fill="none"
      stroke={brass} strokeWidth="6" pathLength="1" strokeDasharray="1" strokeDashoffset={1-showAngle} opacity={showAngle}/>}
    {initial && [['问题','(3, 4)',qy,legendRed],['资料 A','(6, 8)',ay,legendInk],['资料 B','(3, 0)',bx,legendTeal]].map(([label,coords,p,color],i)=>
      <g key={label} transform={`translate(${86+312*i} 1318)`} opacity={p} fill={legendInk}>
        <path d="M0 0 h265" stroke={color} strokeWidth="3"/>
        <text x="0" y="67" fill={color} fontSize="42">{label}</text>
        <text x="0" y="170" fontSize="75" fontWeight="700" fontFamily="Georgia,serif">{coords}</text>
      </g>)}
    {quiz && <g opacity={quizFocus} fill={legendInk}>
      <text x="86" y="1362" fontSize="56" fontWeight="650">只看方向，你会选谁？</text>
      {['资料 A','资料 B'].map((name,i)=><g key={name} transform={`translate(${92+i*469} 1410)`} opacity={progress('s04-04',12)}>
        <rect width="420" height="113" rx="4" fill="none" stroke="var(--space-rule, #92a999)" strokeWidth="3"/>
        <circle cx="62" cy="56" r="14" fill="none" stroke={legendInk} strokeWidth="3"/>
        <text x="105" y="75" fontSize="52">{name}</text>
      </g>)}
    </g>}
    {answer && <g opacity={chosen} fill={legendInk}>
      <text x="87" y="1348" fontSize="41" fill={legendRed}>问题</text>
      <text x="870" y="1348" textAnchor="end" fontSize="41">资料 A</text>
      <text x="83" y="1464" fontSize="84" fontFamily="Georgia,serif">(3, 4)</text>
      <g opacity={extend}>
        <text x="483" y="1448" textAnchor="middle" fontSize="54" fill="var(--space-gold, #a9834d)">× 2 →</text>
        <text x="877" y="1464" textAnchor="end" fontSize="84" fontFamily="Georgia,serif">(6, 8)</text>
      </g>
      <text x="87" y="1552" fontSize="43" fill="var(--space-muted, #68766b)" opacity={progress('s05-04',10)}>问题和 A 同向，夹角为 0°</text>
    </g>}
  </svg>;
}
