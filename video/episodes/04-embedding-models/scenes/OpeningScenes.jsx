import React from 'react';
import {Img} from 'remotion';
import illustration from '../../../../lessons/04-embedding-models/分镜/笔记与说明书.jpg';
import {cueFrame} from './FullShotStage';

const ink = '#1a342e';
const muted = '#51685e';
const teal = '#17685c';
const red = '#b44527';
const gold = '#c58a46';
const rule = '#c8d3c4';
const card = '#fffaf0';
const lightTeal = '#e2ebe6';
const lightRed = '#f5e3d7';
const highlight = '#fbedd4';
const sans = '"Hiragino Sans GB", "PingFang SC", sans-serif';
const serif = '"Songti SC", "STSong", Georgia, serif';
const candidates = {A: '已下载', B: '笔记正文', C: '标签整理'};
const models = [
  {name: 'Mac 模型', color: teal, tint: lightTeal, label: '简体中文句向量'},
  {name: 'BGE 模型', color: red, tint: lightRed, label: '智源中文模型'},
];

function progress(frame, start, length = 12) {
  const t = Math.max(0, Math.min(1, (frame - start) / length));
  return 1 - (1 - t) ** 3;
}

function In({p, lift = 12, children}) {
  if (p <= 0) return null;
  return <g opacity={p} transform={`translate(0 ${(1 - p) * lift})`}>{children}</g>;
}

function Label({x, y, children, size = 40, color = ink, bold = false, anchor = 'start', book = false}) {
  return <text x={x} y={y} textAnchor={anchor} dominantBaseline="central"
    fontFamily={book ? serif : sans} fontSize={size} fontWeight={bold ? 700 : 400}
    fill={color}>{children}</text>;
}

function Box({x, y, w, h, fill = card, stroke = rule, r = 13, weight = 2}) {
  return <rect x={x} y={y} width={w} height={h} rx={r} fill={fill} stroke={stroke} strokeWidth={weight}/>;
}

function Arrow({from, to, p = 1, color = muted, width = 5, head = 15}) {
  if (p <= 0) return null;
  const [x, y] = from;
  const dx = to[0] - x;
  const dy = to[1] - y;
  const angle = Math.atan2(dy, dx) * 180 / Math.PI;
  const length = Math.hypot(dx, dy) * p;
  const tip = Math.min(head, length);
  return <g transform={`translate(${x} ${y}) rotate(${angle})`}>
    <line x2={Math.max(0, length - tip + 2)} stroke={color} strokeWidth={width}/>
    <path d={`M ${length} 0 l ${-tip} ${-tip * 0.48} v ${tip * 0.96} Z`} fill={color}/>
  </g>;
}

function Underline({x, y, length, p, color = gold, width = 5}) {
  return <line x1={x} x2={x + length * p} y1={y} y2={y}
    stroke={color} strokeWidth={width} strokeLinecap="round" opacity={p}/>;
}

function Opening({frame, cue, durationInFrames}) {
  const question = progress(frame, cue('有人用着新版', 0.37));
  const key = progress(frame, cue('笔记正文', 0.52), 13);
  const setup = progress(frame, cue('问题和资料都照旧', 0.75));
  const hook = progress(frame, cue('只换一个', 0.84));
  const intro = progress(frame, 0, 22);
  const zoom = 1 + 0.045 * Math.max(0, 1 - frame / Math.max(1, durationInFrames - 1));
  return <>
    <In p={question}>
      <Label x={92} y={447} size={35} color={teal} bold>新版用户的问题</Label>
      <Label x={88} y={533} size={69} book>断网后能读到笔记正文吗？</Label>
      <Underline x={88 + 69 * 6} y={575} length={69 * 4} p={key} color={teal}/>
    </In>
    <g opacity={intro}>
      <foreignObject x={90} y={623} width={900} height={600}>
        <div style={{width: 900, height: 600, overflow: 'hidden'}}>
          <Img src={illustration} style={{width: '100%', height: '100%', objectFit: 'cover',
            transform: `scale(${zoom})`, transformOrigin: '49% 56%'}}/>
        </div>
      </foreignObject>
    </g>
    <In p={setup}>
      <line x1="90" y1="1320" x2="990" y2="1320" stroke={rule} strokeWidth="2"/>
      <Label x={92} y={1381} size={39} color={muted}>同一个问题，同一批资料</Label>
    </In>
    <In p={hook}><Label x={88} y={1470} size={66} book>换个模型，谁排第一？</Label></In>
  </>;
}

function DirectionPlot({frame, cue}) {
  const first = cue('问题和资料各有一支箭头', 0.19);
  const near = cue('方向越接近', 0.37);
  const reset = cue('那箭头是怎么来的', 0.48);
  const encode = cue('先把文字算成一组坐标', 0.68);
  const output = cue('有了坐标', 0.81);
  const initial = progress(frame, first, 18) * (1 - progress(frame, reset, 12) * 0.88);
  const stages = [progress(frame, first), progress(frame, encode), progress(frame, output)];
  const rays = [
    {name: '问题', end: [481, 734], color: red},
    {name: '资料', end: [799, 994], color: teal},
  ];
  const arc = Math.max(progress(frame, near) * (1 - progress(frame, reset)), progress(frame, output + 15));
  return <>
    <Label x={90} y={445} size={41} color={teal} bold>问题和资料</Label>
    <In p={stages[1]} lift={0}>
      <Arrow from={[343, 445]} to={[405, 445]}/>
      <Label x={431} y={445} size={41} bold>模型算坐标</Label>
    </In>
    <In p={stages[2]} lift={0}>
      <Arrow from={[663, 445]} to={[720, 445]}/>
      <Label x={753} y={445} size={41} bold>画出箭头</Label>
    </In>
    <Box x={90} y={543} w={900} h={932}/>
    <path d={Array.from({length: 11}, (_, i) =>
      `M ${148 + i * 75} 603 v 785 M 148 ${617 + i * 75} h 784`).join(' ')}
      fill="none" stroke={rule} strokeWidth="2"/>
    <path d="M146 1292H932 M272 603V1388" stroke={muted} strokeWidth="3"/>
    {rays.map(({name, end, color}, i) => {
      const rebuilt = progress(frame, output + i * 5, 18);
      const draw = Math.max(progress(frame, first + i * 8, 20), rebuilt);
      const opacity = Math.max(initial, rebuilt);
      const dot = progress(frame, encode + 8 + i * 9);
      return <g key={name}>
        <g opacity={dot * (1 - rebuilt * 0.65)}>
          <path d={`M 272 ${end[1]} H${end[0]} V1292`} stroke={color} strokeWidth="3"
            opacity="0.58" fill="none" strokeDasharray="8 9"/>
          <circle cx={end[0]} cy={end[1]} r={8 + dot * 4} fill={color}/>
        </g>
        <g opacity={opacity}><Arrow from={[272, 1292]} to={end}
          p={rebuilt > 0 && rebuilt < 1 ? rebuilt : draw} color={color} width={12} head={36}/></g>
        <g opacity={Math.max(opacity, dot)}><Label x={end[0]} y={end[1] - 44} color={color} size={47} bold anchor="middle">{name}</Label></g>
      </g>;
    })}
    <path d="M324.6 1151.5 A150 150 0 0 1 402.6 1218.2" pathLength="1" fill="none"
      stroke={ink} strokeWidth="5" strokeDasharray="1" strokeDashoffset={1 - arc} opacity={arc}/>
    <circle cx="272" cy="1292" r="10" fill={ink}/>
    <Label x={300} y={1342} size={35} color={muted}>共同起点</Label>
    <Label x={963} y={1435} size={30} color={muted} anchor="end">方向示意</Label>
  </>;
}

const documents = [
  {letter: 'A', tag: '旧版说明', cue: 'A 是旧版说明', at: 0.13, key: '已下载', markLine: 0,
    lines: ['离线时可以查看已下载的笔记。']},
  {letter: 'B', tag: '新版说明', cue: 'B 是新版说明', at: 0.4, key: '打开正文需要联网', markLine: 1,
    lines: ['离线时只能看到笔记标题，', '打开正文需要联网。']},
  {letter: 'C', tag: '标签整理', cue: '还有一段 C', at: 0.76, key: '添加标签', markLine: 0,
    lines: ['给笔记添加标签，可以按主题整理。']},
];

function Documents({frame, cue}) {
  return <>
    {documents.map(({letter}, i) => <g key={letter} opacity="0.6">
      <Box x={93} y={501 + i * 320} w={894} h={179}/>
    </g>)}
    {documents.map(({letter, tag, cue: phrase, at, key, markLine, lines}, i) => {
      const y = 424 + i * 320;
      const p = progress(frame, cue(phrase, at), 12);
      const marking = progress(frame, cue(key, at + 0.11), 10);
      return <In key={letter} p={p} lift={22}>
        <Label x={94} y={y + 28} size={57} color={teal} bold>{letter}</Label>
        <Label x={161} y={y + 34} size={39} bold>{tag}</Label>
        <Box x={93} y={y + 77} w={894} h={179}/>
        {lines.map((line, n) => {
          const center = y + (lines.length === 2 ? 143 : 165) + n * 60;
          return <g key={line}>
            {n === markLine && <rect x={121 + 48 * line.indexOf(key)} y={center - 23}
              width={48 * key.length * marking} height={51} rx={5} fill={highlight}/>}
            <Label x={122} y={center} size={48}>{line}</Label>
          </g>;
        })}
      </In>;
    })}
    <In p={progress(frame, cue('按主题整理', 0.9))}>
      <Label x={92} y={1470} size={35} color={muted}>上方为资料标签，纸页内为输入原文。</Label>
    </In>
  </>;
}

function Comparison({frame, cue}) {
  const inputs = cue('同样的问句和三段原文', 0.44);
  const vector = cue('各自算出来的向量', 0.62);
  const cosine = cue('同一个余弦公式', 0.77);
  const rank = cue('从高到低排', 0.91);
  const p = progress(frame, inputs);
  return <>
    <Box x={90} y={431} w={900} h={202}/>
    <Label x={540} y={500} size={49} bold anchor="middle">同一个问句和三段原文</Label>
    <Label x={540} y={578} size={40} color={muted} bold anchor="middle">问句　 ·　 A　 ·　 B　 ·　 C</Label>
    <path d="M540 634V700 M304 700H776" stroke={muted} strokeWidth="4" fill="none" opacity={p}/>
    {models.map(({name, color, tint, label}, i) => {
      const x = i ? 776 : 304;
      const show = progress(frame, i ? cue('智源研究院', 0.19) : 0);
      const travel = progress(frame, inputs, 28);
      const pointX = travel < 0.5 ? 540 + (x - 540) * travel * 2 : x;
      const pointY = travel < 0.5 ? 700 : 700 + (travel - 0.5) * 136;
      return <In key={name} p={show}>
        <Arrow from={[x, 699]} to={[x, 767]} p={p} color={color}/>
        {travel > 0 && travel < 1 && <circle cx={pointX} cy={pointY} r="10" fill={color}/>}
        <Box x={x - 214} y={775} w={428} h={591} stroke={color}/>
        <Box x={x - 195} y={796} w={390} h={178} fill={tint} stroke={tint}/>
        <Label x={x} y={856} color={color} size={55} bold anchor="middle">{name}</Label>
        <Label x={x} y={925} size={36} color={muted} anchor="middle">{label}</Label>
        <In p={progress(frame, vector)}><Label x={x} y={1052} size={39} bold anchor="middle">问句与资料的向量</Label></In>
        <In p={progress(frame, cosine)}>
          <Arrow from={[x, 1090]} to={[x, 1156]} color={color}/>
          <Label x={x} y={1226} size={41} bold color={color} anchor="middle">算余弦相似度</Label>
        </In>
        <In p={progress(frame, rank)}><Label x={x} y={1304} size={36} anchor="middle">分数从高到低排</Label></In>
      </In>;
    })}
    <In p={progress(frame, cosine)}><Label x={540} y={1470} size={40} color={muted} anchor="middle">每套模型在自己的向量里打分。</Label></In>
  </>;
}

function Question({tag, words}) {
  return <>
    <Box x={91} y={420} w={898} h={170}/>
    <rect x="92" y="445" width="8" height="115" fill={teal}/>
    <Label x={125} y={466} size={30} bold color={muted}>{tag}</Label>
    <Label x={124} y={530} size={58} bold>{words}</Label>
  </>;
}

function FirstRound({shot, frame, cue}) {
  const second = shot === 6;
  const top = second ? 1 : progress(frame, cue('A 排在第一', 0.85), 5);
  const mac = second ? progress(frame, cue('C。BGE', 0.32) - 1, 6) : 0;
  const bge = second ? progress(frame, cue('B。假如', 0.6) - 1, 6) : 0;
  const finish = second ? progress(frame, cue('假如页面', 0.69), 8) : 0;
  const cut = second ? progress(frame, cue('前两条', 0.77), 14) : 0;
  const answers = [['A', 'C', 'B'], ['A', 'B', 'C']];
  const centers = [922, 1093, 1294];
  return <>
    <Question tag="第一轮提问" words="没网时还能查笔记吗？"/>
    <Label x={92} y={668} size={32} color={muted} bold>候选资料</Label>
    {Object.entries(candidates).map(([letter, title], i) => <g key={letter}>
      <Box x={269 + i * 246} y={626} w={224} h={85} r={12}/>
      <Label x={290 + i * 246} y={669} size={36} color={teal} bold>{letter}</Label>
      <Label x={337 + i * 246} y={669} size={34}>{title}</Label>
    </g>)}
    {centers.map((y, i) => <Label key={y} x={109} y={y} size={36} color={muted} bold anchor="middle">{i + 1}</Label>)}
    {models.map(({color, tint, name}, i) => {
      const x = i ? 607 : 151;
      return <g key={name}>
        <Box x={x} y={752} w={339} h={78} fill={tint} stroke={tint}/>
        <Label x={x + 169.5} y={791} size={37} bold color={color} anchor="middle">{name}</Label>
        {centers.map((y, j) => {
          const letter = answers[i][j];
          const show = [top, i ? bge : mac, finish][j];
          return <g key={y}>
            <Box x={x} y={y - 67} w={339} h={134} r={17}/>
            {letter === 'B' && <g opacity={cut}><Box x={x} y={y - 67} w={339} h={134} r={17} fill={highlight} stroke={gold}/></g>}
            <rect x={x + 106} y={y - 6} width={127} height={12} rx="6" fill={rule} opacity={1 - show}/>
            <In p={show} lift={8}>
              <Label x={x + 33} y={y} size={65} color={j ? ink : color} bold>{letter}</Label>
              <Label x={x + 108} y={y} size={41} bold={letter === 'B' && cut > 0}>{candidates[letter]}</Label>
            </In>
          </g>;
        })}
      </g>;
    })}
    <In p={cut} lift={0}>
      <path d="M92 1194 H850" stroke={muted} strokeWidth="3" fill="none" strokeDasharray="14 12"/>
      <Label x={962} y={1194} size={29} color={muted} bold anchor="end">前两条</Label>
      <path d="M490 1294 L607 1093" stroke={gold} strokeWidth="5" fill="none"
        pathLength="1" strokeDasharray="1" strokeDashoffset={1 - cut}/>
      <circle cx={490} cy={1294} r="6" fill={gold}/><circle cx={607} cy={1093} r="6" fill={gold}/>
      <Label x={540} y={1467} size={45} bold anchor="middle">页面只显示前两条</Label>
    </In>
  </>;
}

function ReadDocument({frame, cue}) {
  const mark = progress(frame, cue('打开正文需要联网', 0.10), 15);
  const latest = progress(frame, cue('这次用 BGE', 0.36), 12);
  const versions = progress(frame, cue('旧版和新版', 0.55), 12);
  const confirm = progress(frame, cue('还得核对', 0.89), 12);
  const unfold = progress(frame, 0, 16);
  return <>
    <Question tag="回到问句" words="断网后能读到笔记正文吗？"/>
    <In p={latest} lift={0}><Label x={92} y={687} size={34} color={muted} bold>文档来源</Label></In>
    <In p={versions}><Box x={280} y={641} w={316} h={89} fill={lightTeal} stroke={lightTeal}/>
      <Label x={438} y={686} size={41} color={teal} bold anchor="middle">A · 旧版说明</Label></In>
    <In p={latest}><Box x={615} y={641} w={374} h={89} fill={lightRed} stroke={confirm > 0 ? gold : lightRed} weight={3}/>
      <Label x={802} y={686} size={41} color={red} bold anchor="middle">B · 新版说明</Label>
      <line x1="802" x2="802" y1="730" y2={730 + 92 * latest} stroke={gold} strokeWidth="4"/>
    </In>
    <g opacity={0.45 + unfold * 0.55} transform={`translate(935 842) scale(${0.66 + 0.34 * unfold} ${0.25 + 0.75 * unfold}) translate(-935 -842)`}>
      <Box x={91} y={822} w={898} h={526}/>
      <Label x={132} y={902} size={34} bold color={muted}>交给模型的原文</Label>
      <line x1="132" x2="946" y1="947" y2="947" stroke={rule} strokeWidth="2"/>
      <Label x={131} y={1052} size={60}>离线时只能看到笔记标题，</Label>
      <rect x="124" y="1126" width={542 * mark} height="86" fill={highlight} rx="10"/>
      <Label x={131} y={1180} size={65} bold>打开正文需要联网。</Label>
      <Underline x={131} y={1219} length={520} p={mark} color={red}/>
    </g>
    <In p={confirm}><Label x={540} y={1468} size={44} bold anchor="middle">回答前，先核对适用版本</Label></In>
  </>;
}

function Scores({frame, cue}) {
  const summary = progress(frame, cue('在各自那张榜单', 0.93));
  const scores = [
    {digits: '0.9495', number: 2, reveal: cue('零点九五', 0.38), rank: cue('排第二', 0.45)},
    {digits: '0.6826', number: 1, reveal: cue('零点六八', 0.59), rank: cue('最高分', 0.78)},
  ];
  return <>
    <Question tag="第二轮提问" words="断网后能读到笔记正文吗？"/>
    <Box x={91} y={643} w={898} h={146} fill={highlight} stroke={gold}/>
    <Label x={126} y={715} size={41} bold>资料 B</Label>
    <line x1="304" x2="304" y1="672" y2="760" stroke={gold} strokeWidth="2"/>
    <Label x={341} y={715} size={45} bold>打开正文需要联网</Label>
    {models.map(({color, tint, name}, i) => {
      const x = i ? 555 : 91;
      const cx = x + 217;
      const {digits, number, reveal, rank} = scores[i];
      return <g key={name}>
        <Box x={x} y={856} w={434} h={536}/>
        <Box x={x + 16} y={872} w={402} h={81} fill={tint} stroke={tint}/>
        <Label x={cx} y={912} size={40} bold color={color} anchor="middle">{name}</Label>
        <Label x={cx} y={1043} size={32} color={muted} anchor="middle">余弦相似度</Label>
        <In p={progress(frame, reveal, 4)} lift={4}>
          <Label x={cx} y={1143} size={86} bold color={color} anchor="middle">{digits}</Label>
        </In>
        <line x1={x + 42} x2={x + 392} y1="1221" y2="1221" stroke={rule} strokeWidth="2"/>
        <In p={progress(frame, rank, 8)}><Label x={cx} y={1307} size={58} bold anchor="middle">第 {number} 名</Label></In>
        <ellipse cx={cx} cy={1308} rx="145" ry="56" fill="none" stroke={gold} strokeWidth="4"
          pathLength="1" strokeDasharray="1" strokeDashoffset={1 - summary} opacity={summary}/>
      </g>;
    })}
    <In p={summary}><Label x={540} y={1481} size={42} bold anchor="middle">名次来自各自的榜单</Label></In>
  </>;
}

const scenes = {1: Opening, 2: DirectionPlot, 3: Documents, 4: Comparison,
  5: FirstRound, 6: FirstRound, 9: ReadDocument, 11: Scores};

export function OpeningScenes({shot, frame, durationInFrames, captions, fps}) {
  const Scene = scenes[shot];
  const cue = (phrase, fraction) => cueFrame(captions, phrase, fps, Math.round(durationInFrames * fraction));
  return <svg width="1080" height="1920" viewBox="0 0 1080 1920"
    style={{position: 'absolute', left: 0, top: 0}}>
    <Scene shot={shot} frame={frame} cue={cue} durationInFrames={durationInFrames}/>
  </svg>;
}
