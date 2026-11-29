import React from 'react';
import {cueFrame} from './FullShotStage';

const ink = '#1a342e';
const muted = '#51685e';
const teal = '#17685c';
const red = '#b44527';
const gold = '#c58a46';
const rule = '#c8d3c4';
const sheet = '#fffcf5';
const pale = '#e2ebe6';
const rust = '#f5e3d7';
const serif = '"Songti SC", "STSong", Georgia, serif';

function progress(frame, start, length = 10) {
  const t = Math.max(0, Math.min(1, (frame - start) / Math.max(1, length)));
  return 1 - (1 - t) ** 3;
}

function Appear({frame, at = 0, rise = 10, children}) {
  const p = progress(frame, at - 1, 10);
  if (p === 0) return null;
  return <g opacity={p} transform={`translate(0 ${(1 - p) * rise})`}>{children}</g>;
}

function Panel({x, y, w, h, fill = sheet, stroke = rule, radius = 12, strokeWidth = 2, ...rest}) {
  return <rect x={x} y={y} width={w} height={h} rx={radius} fill={fill}
    stroke={stroke} strokeWidth={strokeWidth} {...rest}/>;
}

function Label({x, y, size = 40, color = ink, weight = 600, align = 'start', book = false, children}) {
  return <text x={x} y={y} fontSize={size} fontWeight={weight} fill={color} textAnchor={align}
    fontFamily={book ? serif : undefined}>{children}</text>;
}

function Arrow({from, to, color, p, width = 6, head = 20}) {
  if (p <= 0) return null;
  const dx = to[0] - from[0], dy = to[1] - from[1];
  const length = Math.hypot(dx, dy);
  const x = from[0] + dx * p, y = from[1] + dy * p;
  const h = Math.min(head, length * p * 0.65);
  const ux = dx / length, uy = dy / length;
  return <g>
    <line x1={from[0]} y1={from[1]} x2={x - h * ux * 0.8} y2={y - h * uy * 0.8}
      stroke={color} strokeWidth={width} strokeLinecap="round"/>
    <polygon points={`${x},${y} ${x-h*ux-0.5*h*uy},${y-h*uy+0.5*h*ux} ${x-h*ux+0.5*h*uy},${y-h*uy-0.5*h*ux}`}
      fill={color}/>
  </g>;
}

const maps = [
  {left: 90, name: 'Mac 模型', color: teal, tint: pale, winner: 'A', question: [202, 904], A: [126, 846], B: [332, 1095]},
  {left: 558, name: 'BGE 模型', color: red, tint: rust, winner: 'B', question: [158, 877], A: [336, 1111], B: [258, 946]},
];
const arrowColors = {question: ink, A: '#536979', B: '#9b5b22'};

function DirectionMap({map, frame, at, reveal, build}) {
  const origin = [67, 1172];
  const [ox, oy] = origin;
  const angle = ([x,y]) => Math.atan2(y - oy, x - ox);
  const start = angle(map.question);
  const arc = progress(frame, reveal, 14);
  const end = start + (angle(map[map.winner]) - start) * arc;
  const point = a => [ox + 129 * Math.cos(a), oy + 129 * Math.sin(a)];
  const sector = `M ${ox} ${oy} L ${point(start).join(' ')} A 129 129 0 0 ${end > start ? 1 : 0} ${point(end).join(' ')} Z`;
  return <g transform={`translate(${map.left} 0)`}>
    <Appear frame={frame} at={at}>
      <Panel x={0} y={498} w={432} h={828}/>
      <Panel x={16} y={514} w={400} h={90} fill={map.tint} stroke="none"/>
      <Label x={216} y={579} size={46} color={map.color} align="middle">{map.name}</Label>
      {Array.from({length: 8}, (_, i) => <line key={'v'+i} x1={36+i*51} x2={36+i*51} y1={665} y2={1215} stroke={rule} strokeWidth={2}/>)}
      {Array.from({length: 11}, (_, i) => <line key={'h'+i} x1={35} x2={398} y1={665+55*i} y2={665+55*i} stroke={rule} strokeWidth={2}/>)}
    </Appear>
    {arc > 0 && <path d={sector} fill={map.color} fillOpacity={0.13} stroke={map.color} strokeWidth={4}/>}
    {['question','A','B'].map((key, i) => <g key={key}>
      <Arrow from={origin} to={map[key]} color={arrowColors[key]} p={progress(frame, build + i * 3, 13)} width={8} head={24}/>
      <Appear frame={frame} at={build + i * 3 + 9} rise={3}>
        <Label x={map[key][0]} y={map[key][1]-26} size={38} align="middle" color={arrowColors[key]}>{key === 'question' ? '问题' : key}</Label>
      </Appear>
    </g>)}
    <Appear frame={frame} at={build} rise={0}><circle cx={ox} cy={oy} r={8} fill={ink}/></Appear>
    <Appear frame={frame} at={reveal} rise={5}>
      <Label x={216} y={1283} size={35} align="middle" color={map.color}>问题和 {map.winner} 的夹角更小</Label>
    </Appear>
  </g>;
}

function Directions({frame, cue}) {
  const intro = cue('不同模型', 0.10);
  return <>
    {maps.map((map, i) => <DirectionMap key={map.name} map={map} frame={frame}
      at={i*4} build={i ? cue('在 BGE 里', 0.57) : intro}
      reveal={i ? cue('和 B 的夹角更小', 0.66) : cue('和 A 的夹角更小', 0.49)}/>)}
    <Appear frame={frame} at={intro}>
      <Label x={540} y={1464} size={35} weight={400} color={muted} align="middle">二维方向示意，位置和角度为教学示例。</Label>
    </Appear>
  </>;
}

function DimensionRow({y, frame, isQuery, showLabel, showItems, mismatch}) {
  const color = isQuery ? red : teal;
  const tint = isQuery ? rust : pale;
  const values = isQuery ? ['1','2','…','512'] : ['1','2','…','512','…','640'];
  return <>
    <Appear frame={frame} at={showLabel}><Label x={90} y={y+47} color={color} size={44}>{isQuery ? '新问句向量 · BGE' : '旧资料向量 · Mac'}</Label></Appear>
    <Appear frame={frame} at={showItems}>
      <Label x={986} y={y+48} color={color} size={54} align="end">{isQuery ? '512 项' : '640 项'}</Label>
    </Appear>
    {values.map((v,i) => <Appear key={i} frame={frame} at={showItems + i*2} rise={4}>
      <Panel x={90+153*i} y={y+83} w={130} h={110} fill={tint} stroke={color}/>
      <Label x={155+153*i} y={y+157} size={46} color={color} align="middle">{v}</Label>
    </Appear>)}
    {isQuery && <Appear frame={frame} at={mismatch}>
      {[4,5].map(i => <Panel key={i} x={90+153*i} y={y+83} w={130} h={110}
        strokeDasharray="11 13" strokeWidth={3} fill="none" stroke={gold}/>)}
      <Label x={844} y={y+269} size={37} color={red} align="middle">没有对应项</Label>
    </Appear>}
  </>;
}

function Dimensions({frame, cue}) {
  const mismatch = cue('对不上', 0.64);
  return <>
    <DimensionRow y={434} frame={frame} showLabel={0} showItems={cue('六百四十',0.23)} mismatch={mismatch}/>
    <DimensionRow y={751} frame={frame} isQuery showLabel={cue('BGE 给',0.32)} showItems={cue('五百一十二',0.35)} mismatch={mismatch}/>
    <Appear frame={frame} at={cue('六百四十',0.23)}><Label x={90} y={1020} color={muted} size={31} weight={400}>方格标的是第几项</Label></Appear>
    <Appear frame={frame} at={mismatch} rise={4}>
      <path d="M90 693h232 M758 693h232" fill="none" stroke={rule} strokeWidth={2}/>
      <Label x={540} y={707} size={34} color={red} align="middle">两组向量无法逐项比较</Label>
    </Appear>
    <Appear frame={frame} at={cue('就算数字个数一样',0.72)}>
      <path d="M90 1096h900" stroke={rule} strokeWidth={3}/>
      <Label x={90} y={1210} size={44} color={muted}>就算个数一样</Label>
    </Appear>
    <Appear frame={frame} at={cue('确认两边',0.84)}>
      <Label x={87} y={1330} size={67} book>也要确认是同一套坐标</Label>
      <path d="M92 1395h312" stroke={gold} strokeWidth={5}/>
    </Appear>
  </>;
}

function FlowCard({frame, at, x, y, title, note, output = false}) {
  return <Appear frame={frame} at={at}>
    <Panel x={x} y={y} w={426} h={output ? 173 : 224}/>
    <Label x={output ? x+213 : x+29} y={y+(output ? 76 : 83)} size={45}
      align={output ? 'middle' : 'start'}>{title}</Label>
    <Label x={output ? x+213 : x+29} y={y+(output ? 142 : 143)} size={35} color={output ? red : muted}
      weight={output ? 600 : 400} align={output ? 'middle' : 'start'}>{note}</Label>
  </Appear>;
}

function Rebuild({frame, cue}) {
  const documents = cue('每段原文', 0.18);
  const recompute = cue('新模型',0.29);
  const results = cue('重新算',0.42);
  const search = cue('以后就用',0.56);
  const query = cue('用户的新问题',0.73);
  const same = cue('同一个模型',0.85);
  return <>
    <FlowCard frame={frame} at={0} x={90} y={430} title="资料原文" note="逐段算向量"/>
    <FlowCard frame={frame} at={query} x={564} y={430} title="以后来的问题" note="提问时再算"/>
    <Appear frame={frame} at={recompute}>
      <Panel x={90} y={754} w={900} h={202} fill={rust} stroke={red}/>
      <Label x={540} y={843} size={33} color={red} align="middle">同一个新模型</Label>
      <Label x={540} y={927} size={71} color={red} align="middle">BGE</Label>
    </Appear>
    <Arrow from={[303,662]} to={[303,747]} color={red} p={progress(frame,recompute,9)} width={4} head={18}/>
    <Arrow from={[303,967]} to={[303,1049]} color={red} p={progress(frame,results,9)} width={4} head={18}/>
    <FlowCard frame={frame} at={results} x={90} y={1056} title="新资料向量" note="每组 512 项" output/>
    {['A','B','C'].map((ch,i) => {
      const start = recompute + i*4;
      const p = progress(frame,start,Math.max(12,results - recompute + 3));
      const x = 329+i*58;
      return <g key={ch}>
        <Appear frame={frame} at={documents+i*4}>
          <Panel x={x-23} y={580} w={47} h={49} fill={pale} radius={6}/>
          <Label x={x} y={617} size={29} color={teal} align="middle">{ch}</Label>
        </Appear>
        {p > 0 && p < 1 && <g opacity={Math.sin(Math.PI*p)} transform={`translate(${x+(303-x)*p} ${633+420*p})`}>
          <circle r={19} fill={teal}/><Label x={0} y={9} size={25} color={sheet} align="middle">{ch}</Label>
        </g>}
      </g>;
    })}
    <Arrow from={[777,662]} to={[777,747]} color={red} p={progress(frame,query+5,10)} width={4} head={18}/>
    <Arrow from={[777,967]} to={[777,1049]} color={red} p={progress(frame,same,10)} width={4} head={18}/>
    <FlowCard frame={frame} at={same} x={564} y={1056} title="新问题向量" note="每组 512 项" output/>
    <Appear frame={frame} at={search} rise={0}>
      <path d="M303 1230v51h237" fill="none" stroke={red} strokeWidth={4}/>
      <Arrow from={[540,1282]} to={[540,1332]} color={red} p={1} width={4} head={18}/>
      <Panel x={253} y={1340} w={574} h={122} fill={ink} stroke={ink}/>
      <Label x={540} y={1419} size={49} color={sheet} align="middle">用新向量搜资料</Label>
    </Appear>
    <Appear frame={frame} at={same+6} rise={0}><path d="M777 1230v51H540" fill="none" stroke={red} strokeWidth={4}/></Appear>
  </>;
}

function Evaluate({frame, cue}) {
  const mark = cue('先给每道题',0.25);
  const example = cue('比如用户问',0.39);
  const target = cue('写清联网条件',0.51);
  const rank = cue('只展示前两条',0.67);
  const hit = cue('就数一数',0.74);
  const total = cue('有多少道题',0.84);
  return <>
    <Panel x={90} y={424} w={900} h={275}/>
    <Label x={117} y={486} size={35} color={teal}>要测试的问题</Label>
    {frame < example && <Appear frame={frame} at={cue('十来个',0.11)}>
      <Label x={117} y={568} size={48}>十来个你真会问的问题</Label>
    </Appear>}
    <Appear frame={frame} at={example}><Label x={117} y={568} size={51}>断网后能读到笔记正文吗？</Label></Appear>
    <Appear frame={frame} at={mark}>
      <path d="M116 588h847" stroke={rule} strokeWidth={2}/>
      <Label x={200} y={654} size={33} weight={400} color={muted}>先标要找的原文</Label>
    </Appear>
    <Appear frame={frame} at={target}>
      <Panel x={116} y={612} w={61} h={58} fill={rust} stroke={gold} radius={8}/>
      <Label x={147} y={655} size={37} color={red} align="middle">B</Label>
      <Label x={519} y={657} size={38}>打开正文需要联网</Label>
    </Appear>
    <Appear frame={frame} at={rank}>
      <Label x={92} y={817} size={39}>查看各自的前两条</Label>
      <Label x={988} y={815} size={31} color={muted} align="end" weight={400}>计数示例</Label>
    </Appear>
    {[[90,'Mac',teal,['A','B']],[564,'BGE',red,['B','A']]].map(([x,model,color,rows]) => <Appear key={model} frame={frame} at={rank + (model==='BGE'?3:0)}>
      <Panel x={x} y={846} w={426} h={394}/>
      <Label x={x+29} y={921} size={43} color={color}>{model}</Label>
      <path d={`M${x+25} 950h376`} stroke={color} strokeWidth={3}/>
      {rows.map((ch,i) => {
        const y = 965+122*i;
        return <g key={ch}>
          {ch === 'B' && <Appear frame={frame} at={hit} rise={0}>
            <Panel x={x+21} y={y} w={384} h={100} fill={rust} stroke={gold}/>
            <Label x={x+378} y={y+66} size={34} color={red} align="end">命中</Label>
          </Appear>}
          <Label x={x+48} y={y+68} size={38} weight={400} color={muted}>{i+1}</Label>
          <Label x={x+134} y={y+75} size={54}>{ch}</Label>
        </g>;
      })}
    </Appear>)}
    <Appear frame={frame} at={total}>
      <path d="M90 1310h900" stroke={rule} strokeWidth={3}/>
      <Label x={90} y={1396} color={muted} size={38}>每道题都这样查</Label>
      <Label x={87} y={1478} size={56} book>分别数有多少道题命中</Label>
    </Appear>
  </>;
}

function Exercise({frame, cue}) {
  const pair = cue('两个模型',0.12);
  const first = cue('一个排第一',0.37);
  const second = cue('一个排第二',0.47);
  const onlyFirst = cue('只会点开第一条',0.64);
  const ask = cue('该按前几条',0.81);
  return <>
    {[90,564].map((x,j) => <Appear key={x} frame={frame} at={j ? pair+2 : 0}>
      <Panel x={x} y={441} w={426} h={525}/>
      <Label x={x+29} y={527} size={44}>{j ? '模型二' : '模型一'}</Label>
      <path d={`M${x+25} 573h376`} stroke={rule} strokeWidth={3}/>
      {[0,1].map(i => {
        const target = i === j;
        const y = 622+i*143;
        const at = j ? second : first;
        const dim = i ? 1 - 0.16*progress(frame,onlyFirst) : 1;
        return <g key={i} opacity={dim}>
          {target && <Appear frame={frame} at={at} rise={0}>
            <Panel x={x+24} y={y-8} w={378} h={106} fill={pale} stroke={teal}/>
          </Appear>}
          <Label x={x+47} y={y+64} size={46} color={muted}>{i+1}</Label>
          <Appear frame={frame} at={at} rise={3}>
            <Label x={x+121} y={y+61} size={41} color={target ? teal : muted} weight={target ? 650 : 400}>{target ? '目标原文' : '另一段资料'}</Label>
          </Appear>
        </g>;
      })}
    </Appear>)}
    <Appear frame={frame} at={onlyFirst}>
      <Label x={540} y={1082} color={muted} size={43} align="middle">如果用户只会点开第一条</Label>
    </Appear>
    <Appear frame={frame} at={ask}>
      <Label x={540} y={1193} size={67} align="middle" book>你会按前几条比较？</Label>
      {[90,564].map((x,i) => <g key={x}>
        <Panel x={x} y={1320} w={426} h={134}/>
        <circle cx={x+82} cy={1386} r={16} strokeWidth={4} stroke={teal} fill="none"/>
        <Label x={x+130} y={1405} size={46}>前 {i+1} 条</Label>
      </g>)}
    </Appear>
  </>;
}

function NextLesson({frame, cue}) {
  const topic = cue('我们来对比',0.73);
  return <>
    {[[90,456,'问题里写','没网',teal,pale],[596,642,'原文里写','离线',red,rust]].map(([x,y,label,word,color,tint],i) => <Appear
      key={word} frame={frame} at={i ? cue('和离线',0.27) : 0} rise={15}>
      <Panel x={x+5} y={y+8} w={389} h={281} fill={rule} stroke="none" radius={22}/>
      <Panel x={x} y={y} w={389} h={281} stroke={color} radius={22}/>
      <Label x={x+32} y={y+64} size={35} color={color}>{label}</Label>
      <Panel x={x+30} y={y+103} w={329} h={140} fill={tint} stroke="none"/>
      <Label x={x+194} y={y+209} book size={98} color={color} align="middle">{word}</Label>
    </Appear>)}
    <Appear frame={frame} at={cue('用的词不一样',0.4)} rise={0}>
      <path d="M487 705h24 M566 705h24" stroke={gold} strokeWidth={3}/>
      <Label x={540} y={725} size={56} color={red} align="middle">?</Label>
    </Appear>
    <Appear frame={frame} at={topic} rise={15}>
      <path d="M90 1030h900" stroke={rule} strokeWidth={3}/>
      <Label x={90} y={1151} size={43} color={red}>第 05 课</Label>
      <Label x={85} y={1278} size={87} book>语义检索</Label>
    </Appear>
    <Appear frame={frame} at={cue('关键词检索',0.9)} rise={12}>
      <Label x={85} y={1400} size={87} book>与关键词检索</Label>
      <path d="M91 1472h215" stroke={teal} strokeWidth={5}/>
    </Appear>
  </>;
}

const components = {10: Directions, 12: Dimensions, 13: Rebuild, 14: Evaluate, 15: Exercise, 16: NextLesson};

export function ClosingScenes({shot, frame, durationInFrames, captions, fps}) {
  const Scene = components[shot];
  const speaking = captions.at(-1)?.end * fps || durationInFrames;
  const cue = (phrase, fallback) => cueFrame(captions, phrase, fps, Math.round(speaking*fallback));
  return <svg width={1080} height={1920} viewBox="0 0 1080 1920"
    style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
    <Scene frame={frame} cue={cue}/>
  </svg>;
}
