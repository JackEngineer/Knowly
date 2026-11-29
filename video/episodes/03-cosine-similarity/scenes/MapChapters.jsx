import React from 'react';
import {Img} from 'remotion';
import drawerImage from '../../../../lessons/03-cosine-similarity/分镜/资料抽屉.jpg';

const ink = 'var(--space-ink, #1a342e)';
const muted = 'var(--space-muted, #51685e)';
const teal = 'var(--space-teal, #17685c)';
const red = 'var(--space-red, #b44527)';
const grid = 'var(--space-rule, #c8d3c4)';
const paper = '#faf5e9';
const origin = [225, 1152];
const gridStep = 78;
const point = (x, y) => [origin[0] + gridStep * x, origin[1] - gridStep * y];
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = value => Math.max(0, Math.min(1, value));

function Text({x, y, size = 42, color = ink, anchor = 'start', weight = 550, children, ...props}) {
  return <text x={x} y={y} fill={color} fontSize={size} fontWeight={weight}
    textAnchor={anchor} dominantBaseline="central" {...props}>{children}</text>;
}

function Vector({start, end, p = 1, color = teal, width = 12, head = 32, opacity = 1}) {
  const dx = end[0] - start[0], dy = end[1] - start[1];
  const length = Math.hypot(dx, dy) * p;
  const tip = Math.min(head, length * 0.72);
  const angle = Math.atan2(dy, dx) * 180 / Math.PI;
  return <g opacity={opacity} transform={`translate(${start}) rotate(${angle})`}>
    <line x2={Math.max(0, length - tip + 1)} stroke={color} strokeWidth={width}/>
    <path d={`M${length} 0 l-${tip} -${tip * .42} v${tip * .84} z`} fill={color}/>
  </g>;
}

function Stroke({d, p = 1, color = teal, width = 4, opacity = 1}) {
  return <path d={d} pathLength="1" strokeDasharray="1 1" strokeDashoffset={1-p}
    stroke={color} strokeWidth={width} fill="none" strokeLinecap="round" opacity={opacity}/>;
}

function Drawer({progress}) {
  const appear = progress('s01-01', 18);
  const question = progress('s01-04', 15);
  const open = progress('s01-05', 28);
  // Separate paper cutouts let the drawer body slide past its own contents.
  // Paths are in the source illustration's 770 × 433 reference coordinates.
  const cards = [
    'M310 83L316 56Q319 45 339 44L516 51Q544 52 544 75L541 132L516 157L493 94Z',
    'M261 119L265 96Q265 79 282 78L495 82Q517 82 519 106L517 160L477 217L456 132Z',
    'M213 240L221 139Q222 117 241 116L399 120L408 112L470 114Q485 116 486 129L485 210L450 256Z',
  ];
  return <>
    <g opacity={appear}>
      <Text x={86} y={436} size={38} color={teal} opacity={question}>我的问题</Text>
      <g transform={`translate(0 ${17*(1-question)})`} opacity={question}>
        <Text x={84} y={541} size={74} weight={650} fontFamily='"Songti SC", serif'>没网时还能查笔记吗？</Text>
        <Stroke d="M86 599 H230" p={progress('没网', 12, 4)} color={red} width={6}/>
      </g>
      <g transform={`translate(55 ${664 + 18*(1-appear)}) scale(1.26)`}>
        <defs>
          <image id="cosine-drawer-source" href={drawerImage} width="770" height="433.4"/>
          {cards.map((d, i) => <clipPath id={`cosine-card-${i}`} key={i}><path d={d}/></clipPath>)}
          <clipPath id="cosine-drawer-front"><path d="M152 230L455 241L577 109Q585 105 585 113L585 251L470 366L449 389Q446 392 430 390L157 375Q151 374 151 364Z"/>
            <path d="M337 201Q338 168 373 154Q404 144 436 163Q460 178 458 218L448 243L503 354Q515 376 493 383Q478 389 468 373L422 273Q373 285 346 252Q333 232 337 201Z"/></clipPath>
        </defs>
        <ellipse cx="389" cy="372" rx="234" ry="17" fill={ink} opacity=".075"/>
        <g transform={`translate(${22*(1-open)} ${-17*(1-open)})`}>
          <path d="M152 230L280 103L584 109L455 249Z" fill="#134b44"/>
          <path d="M160 227L284 110L571 115L450 241Z" fill="#0e3936"/>
        </g>
        {cards.map((d, i) => {
          const rise = progress('s01-05', 18, i*5);
          return <g key={d} transform={`translate(${12*(1-open)} ${51*(1-rise)})`}>
            <path d={d} fill="#eee1bc"/><use href="#cosine-drawer-source" clipPath={`url(#cosine-card-${i})`}/>
          </g>;
        })}
        <g transform={`translate(${21*(1-open)} ${-15*(1-open)})`}>
          <use href="#cosine-drawer-source" clipPath="url(#cosine-drawer-front)"/>
        </g>
      </g>
      <g opacity={open}><Text x={84} y={1296} color={muted} size={39}>三段资料</Text>
        <line x1="84" x2="995" y1="1355" y2="1355" stroke={grid} strokeWidth="3"/></g>
      {['已下载的笔记','笔记正文','笔记标签'].map((name, i) => {
        const p = progress('s01-05', 16, i*6);
        return <g key={name} transform={`translate(${[93,432,740][i]} ${20*(1-p)})`} opacity={p}>
          <Text x={0} y={1423} size={57} color={teal} weight={700}>{'ABC'[i]}</Text>
          <Text x={0} y={1505} size={37}>{name}</Text>
        </g>;
      })}
    </g>
  </>;
}

function Recap({progress}) {
  const model = progress('s02-01', 12), coord = progress('s02-02', 18);
  const intoPoint = progress('s02-03', 24), common = progress('s02-04', 12);
  const focus = progress('s02-06', 20);
  const o = [300,1325];
  return <>
    <Text x={90} y={445} color={teal} size={45} opacity={model}>同一个模型</Text>
    <Stroke d="M88 521 H991" p={model} color={grid}/>
    <g opacity={model}>
      {Array.from({length:9}, (_,i) => <path key={i} d={`M${183+90*i} 763V1408`} stroke={grid} strokeWidth="2"/>)}
      {Array.from({length:8}, (_,i) => <path key={i} d={`M145 ${775+90*i}H936`} stroke={grid} strokeWidth="2"/>)}
    </g>
    {[[270,484,878,red,'问题','没网时还能查笔记吗？'],[792,813,1070,teal,'资料','离线笔记说明']].map(([sx,x,y,col,name,note], i) => {
      const grow = progress('s02-05', 22, i*6);
      return <g key={name} opacity={coord}>
        <Text x={sx} y={587} size={46} color={col} anchor="middle">{name}的坐标</Text>
        <Text x={sx} y={665} size={33} color={muted} anchor="middle" opacity={1-intoPoint}>{note}</Text>
        <circle cx={lerp(sx,x,intoPoint)} cy={lerp(712,y,intoPoint)} r={lerp(8,12,intoPoint)} fill={col}/>
        <Vector start={o} end={[x,y]} color={col} p={grow}/>
        <Text x={x} y={y-44} size={41} color={col} anchor="middle" opacity={intoPoint}>{name}</Text>
      </g>;
    })}
    <g opacity={common}><circle cx={o[0]} cy={o[1]} r="13" fill={ink}/>
      <Text x={o[0]} y={o[1]+60} size={41} anchor="middle">共同起点</Text></g>
    <Stroke d="M333 1245 A86 86 0 0 1 377 1286" p={focus} color={red} width={5}/>
    <Text x={990} y={1507} size={34} anchor="end" color={muted} opacity={intoPoint}>方向示意</Text>
  </>;
}

function GridMap({labels, brightness=1}) {
  return <g opacity={brightness}>
    <Text x={87} y={421} size={43} weight={700}>图书馆平面图</Text>
    <Text x={984} y={423} size={34} color={muted} anchor="end">每格 1 米</Text>
    <path d="M88 476H988" stroke={grid} strokeWidth="3"/>
    {Array.from({length:10},(_,i) => <path key={i} d={`M${point(i,0)}V490`} stroke={grid} strokeWidth="2"/>)}
    {Array.from({length:9},(_,i) => <path key={i} d={`M${point(0,i)}H928`} stroke={grid} strokeWidth="2"/>)}
    {[[287,584],[335,584],[803,845],[851,845]].map(([x,y]) => <g key={x} stroke="#c6d4c9" fill="#e4e8dc">
      <rect x={x} y={y} width="29" height="127" strokeWidth="2"/>
      {Array.from({length:10},(_,i) => <path key={i} d={`M${x+4} ${y+8+i*12}h22`} strokeWidth="2.5"/>)}
    </g>)}
    <Vector start={origin} end={point(9.2,0)} color={muted} width={3} head={13}/>
    <Vector start={origin} end={point(0,8.55)} color={muted} width={3} head={13}/>
    <g opacity={labels}><Text x={935} y={1192} size={32} color={muted}>右</Text>
      <Text x={148} y={510} size={32} color={muted}>前</Text>
      {[3,6].map(v=><Text key={v} x={point(v,0)[0]} y={1195} anchor="middle" color={muted} size={31}>{v}</Text>)}
      {[4,8].map(v=><Text key={v} x={199} y={point(0,v)[1]} anchor="end" color={muted} size={31}>{v}</Text>)}
    </g>
  </g>;
}

function Measure({a,b,offset,p,label,labelAt,opacity}) {
  const [dx,dy]=offset;
  return <g opacity={opacity*p}>
    <g transform={`translate(${dx} ${dy})`} stroke={ink} fill="none" strokeWidth="3">
      <line x1={a[0]} y1={a[1]} x2={lerp(a[0],b[0],p)} y2={lerp(a[1],b[1],p)} strokeDasharray="10 8"/>
      {[a,b].map(([x,y],i)=><path key={i} opacity={i?p:1} d={`M${x-dx*.2} ${y-dy*.2}l${dx*.4} ${dy*.4}`}/>)}
    </g>
    <Text x={labelAt[0]} y={labelAt[1]} size={41} weight={700}>{label}</Text>
  </g>;
}

function Library({shot,progress}) {
  const placing = shot === 3, voting = shot === 4, answer = shot === 5;
  const graph = placing ? progress('s03-01',15) : 1;
  const entrance = placing ? progress('s03-02',10) : 1;
  const pos = key => placing ? progress(key,12) : 1;
  const qx=pos('右边三米'), qy=pos('前方四米');
  const ax=pos('右边六米'), ay=pos('前方八米');
  const bx=pos('向右三米');
  const qArrow=placing ? progress('前方四米',14,8) : 1;
  const aArrow=placing ? progress('前方八米',14,8) : 1;
  const bArrow=placing ? progress('向右三米',14,8) : 1;
  const chose=answer ? progress('A',10) : 0;
  const double=answer ? progress('s05-03',26,3) : 0;
  const same=answer ? progress('s05-04',10) : 0;
  const bAngle=answer ? progress('s05-06',14) : 0;
  const q=point(3,4), a=point(6,8), b=point(3,0);
  return <>
    <GridMap labels={entrance} brightness={graph}/>
    {placing && [[3,4,qx,qy,red],[6,8,ax,ay,teal],[3,0,bx,0,teal]].map(([x,y,px,py,col],i)=><g key={i}>
      <Stroke d={`M${origin}H${point(x,0)[0]}`} p={px} color={col} width={3} opacity={0.55}/>
      {y>0 && <Stroke d={`M${point(x,0)}V${point(x,y)[1]}`} p={py} color={col} width={3} opacity={0.55}/>}
      <circle cx={point(x*px,0)[0]} cy={point(0,y*py)[1]} r="6" fill={col} opacity={px*(1-[qArrow,aArrow,bArrow][i])}/>
    </g>)}
    <Vector start={origin} end={a} p={aArrow} width={16} opacity={answer? .28+.72*(1-chose):1}/>
    {answer && <Vector start={origin} end={point(3*(1+double),4*(1+double))} width={16} opacity={chose}/>}
    <Vector start={origin} end={b} p={bArrow} width={16}/>
    <Vector start={origin} end={q} p={qArrow} color={red} width={7} head={27}/>
    <Text x={q[0]-22} y={q[1]-5} size={42} color={red} anchor="end" opacity={placing ? progress('s03-03',10) : 1}>问题</Text>
    <Text x={a[0]+24} y={a[1]-9} size={51} color={teal} weight={700} opacity={placing ? progress('s03-05',10) : 1}>A</Text>
    <Text x={b[0]+5} y={b[1]-48} size={51} color={teal} weight={700} opacity={placing ? progress('s03-07',10) : 1}>B</Text>
    <g opacity={entrance}><circle cx={origin[0]} cy={origin[1]} r="11" fill={paper} stroke={ink} strokeWidth="4"/>
      <Text x={origin[0]-5} y={origin[1]+49} size={36} anchor="middle">入口</Text></g>
    <path d="M87 1280H993" stroke={grid} strokeWidth="3"/>
    {placing && [[212,'问题','(3, 4)',qArrow,red],[541,'资料 A','(6, 8)',aArrow,teal],[869,'资料 B','(3, 0)',bArrow,teal]].map(([x,name,pair,p,col])=><g key={name} opacity={p}>
      <Text x={x} y={1367} size={39} color={col} anchor="middle">{name}</Text>
      <Text x={x} y={1460} size={64} anchor="middle" weight={650}>{pair}</Text>
    </g>)}
    {voting && <>
      <Measure a={q} b={a} offset={[-50,-38]} label="5 米" labelAt={[384,697]}
        p={progress('s04-01',17)} opacity={1-.72*progress('s04-03',12)}/>
      <Measure a={b} b={q} offset={[70,0]} label="4 米" labelAt={[552,997]}
        p={progress('s04-02',15)} opacity={1-.72*progress('s04-03',12)}/>
      <g opacity={progress('s04-03',12)}><Text x={540} y={1369} size={51} anchor="middle" weight={650}>只看方向，你选哪支箭头？</Text></g>
      {[['资料 A',350],['资料 B',728]].map(([s,x])=><g key={s} opacity={progress('s04-04',12)}>
        <circle cx={x-85} cy={1483} r="11" stroke={teal} strokeWidth="4" fill="none"/>
        <Text x={x+17} y={1483} size={42} anchor="middle" color={teal}>{s}</Text></g>)}
    </>}
    {answer && <>
      <g opacity={chose}><Text x={94} y={1352} color={red}>问题</Text><Text x={575} y={1352} color={teal}>资料 A</Text>
        <Text x={94} y={1440} size={62}>(3, 4)</Text><Text x={575} y={1440} size={62} opacity={double}>(6, 8)</Text>
        <Vector start={[304,1439]} end={[511,1439]} p={double} color={muted} width={4} head={16}/>
        <Text x={404} y={1376} size={42} anchor="middle" color={red} opacity={double}>× 2</Text>
        <Text x={984} y={1514} anchor="end" color={teal} opacity={same}>同向 · 夹角 0°</Text></g>
      <Stroke d="M326 1152 A101 101 0 0 0 285.6 1071.2" p={bAngle} color={red} width={7}/>
      <Text x={349} y={1111} color={red} size={33} opacity={bAngle}>夹角</Text>
    </>}
  </>;
}

function AngleDiagram({center, angle, length=154}) {
  const [x,y]=center;
  const rad=angle*Math.PI/180;
  const head=[x+Math.cos(rad)*length,y-Math.sin(rad)*length];
  return <g>
    <Vector start={center} end={head} width={15}/>
    <Vector start={center} end={[x+112,y]} color={red} width={7} head={23}/>
    {angle>1 && (Math.abs(angle-90)<.1
      ? <path d={`M${x} ${y-33}h33v33`} fill="none" stroke={muted} strokeWidth="3"/>
      : <path d={`M${x+48} ${y}a48 48 0 0 0 ${48*(Math.cos(rad)-1)} ${-48*Math.sin(rad)}`} fill="none" stroke={muted} strokeWidth="3"/>)}
    <circle cx={x} cy={y} r="8" fill={paper} stroke={ink} strokeWidth="3"/>
  </g>;
}

function Angles({progress}) {
  const introduce=progress('s06-01',19), formula=progress('s06-03',15);
  const readAngle=progress('s06-02',17);
  const closer=progress('s06-04',30);
  const turns=[progress('s06-05',15),progress('s06-06',15),progress('s06-07',16)];
  return <>
    <g opacity={introduce}>
      <Vector start={[94,425]} end={[162,425]} color={red} width={7} head={19}/><Text x={181} y={425} size={35} color={red}>问题</Text>
      <Vector start={[359,425]} end={[427,425]} width={8} head={19}/><Text x={446} y={425} size={35} color={teal}>资料</Text>
      <Text x={979} y={425} size={35} anchor="end" color={muted} opacity={formula}>余弦相似度</Text>
      <path d="M88 484H990" stroke={grid} strokeWidth="3"/>
    </g>
    {[['同向',0,'1'],['直角',90,'0'],['反向',180,'−1']].map(([name,deg,score],i)=>{
      const y=655+359*i, p=turns[i];
      const angle=i===0 ? 57*(1-closer) : (i-1)*90+90*p;
      const visible=i===0 ? introduce : clamp(p*4);
      const number=progress(['一','零','负一'][i],6);
      return <g key={name} opacity={visible}>
        {i===0 ? <g transform={`translate(${lerp(430,287,closer)} ${lerp(982,y,closer)}) scale(${lerp(2.0,1,closer)})`}>
          <AngleDiagram center={[0,0]} angle={angle}/>
          <Text x={61} y={-28} size={20} color={red} opacity={readAngle*(1-closer)}>夹角</Text>
        </g> : <AngleDiagram center={[287,y]} angle={angle}/>}
        <g opacity={p}><Text x={535} y={y-23} size={54} weight={650}>{name}</Text>
          <Text x={537} y={y+52} size={38} color={muted}>夹角 {deg}°</Text></g>
        <Text x={965} y={y} size={107} color={teal} weight={700} anchor="end" opacity={number}>{score}</Text>
        {i<2 && <path d={`M88 ${y+166}H990`} stroke={grid} strokeWidth="3" opacity={p}/>}
      </g>;
    })}
  </>;
}

export function MapChapters({shot, progress}) {
  return <>
    {shot===1 && <Img src={drawerImage} style={{position:'absolute',width:1,height:1,opacity:0}}/>}
    <svg viewBox="0 0 1080 1920" style={{position:'absolute',inset:0,width:'100%',height:'100%'}}
    fontFamily={'"Hiragino Sans GB", "PingFang SC", Arial, sans-serif'}>
    {shot===1 && <Drawer progress={progress}/>}
    {shot===2 && <Recap progress={progress}/>}
    {shot>=3 && shot<=5 && <Library shot={shot} progress={progress}/>}
    {shot===6 && <Angles progress={progress}/>}
    </svg>
  </>;
}
