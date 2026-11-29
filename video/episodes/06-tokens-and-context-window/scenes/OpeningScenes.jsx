import React from 'react';
import {Img} from 'remotion';
import illustration from '../../../../lessons/06-tokens-and-context-window/分镜/窗口与资料.jpg';

const ink = '#203c34';
const teal = '#17685c';
const rust = '#a54024';
const muted = '#52695f';
const rule = '#c9d3c4';
const sheet = '#fffcf5';
const mint = '#d9e9df';
const peach = '#f4ddcd';
const serif = '"Songti SC", "STSong", Georgia, serif';
const mono = '"SFMono-Regular", Menlo, monospace';

function progress(frame, cue, duration = 10) {
  const p = Math.min(1, Math.max(0, (frame - cue) / duration));
  return 1 - (1 - p) ** 3;
}

function Enter({frame, at = 0, dy = 13, children}) {
  if (frame < at) return null;
  const eased = progress(frame, at);
  return <g opacity={0.58 + 0.42 * eased} transform={`translate(0 ${(1 - eased) * dy})`}>{children}</g>;
}

function Frame({children}) {
  return <svg width="1080" height="1920" viewBox="0 0 1080 1920"
    style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>{children}</svg>;
}

function Text({x, y, size = 42, color = ink, weight = 550, family, anchor, children}) {
  return <text x={x} y={y} fontSize={size} fill={color} fontWeight={weight}
    fontFamily={family} textAnchor={anchor}>{children}</text>;
}

function Box({x, y, w, h, fill = sheet, stroke = rule, rx = 17, border = 2}) {
  return <rect x={x} y={y} width={w} height={h} rx={rx} fill={fill} stroke={stroke} strokeWidth={border}/>;
}

function Line({x1, y1, x2, y2, color = rule, width = 3}) {
  return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={width}/>;
}

function TokenTile({x, y, w, label, id, fill = mint, height = 156, color = ink}) {
  return <g>
    <Box x={x} y={y} w={w} h={height} fill={fill} rx={12}/>
    <Text x={x + w / 2} y={y + height * .49} size={50} color={color} weight={700} anchor="middle">{label}</Text>
    <Text x={x + w / 2} y={y + height * .81} size={30} color={muted} family={mono} anchor="middle">{id}</Text>
  </g>;
}

function TitleCard({frame, cues}) {
  const enter = progress(frame, 0, 19);
  const settle = progress(frame, cues.title, 21);
  return <>
    <div style={{position: 'absolute', left: 94, top: 430, width: 888, height: 592,
      transform: `translateY(${(1-enter)*27}px) scale(${.98+.02*enter})`,
      opacity: .45 + .55*enter, overflow: 'hidden', borderRadius: 6,
      boxShadow: '8px 12px 0 #d8ceba'}}>
      <Img src={illustration} alt="纸雕的上下文窗口、文档和回答气泡" style={{display: 'block',
        width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${1.025-.025*settle})`}}/>
    </div>
    <Frame>
      <Line x1={96} y1={1095} x2={981} y2={1095}/>
      <Enter frame={frame} at={4}>
        <Text x={98} y={1240} size={90} weight={650} family={serif}>找回的资料，</Text>
      </Enter>
      <Enter frame={frame} at={cues.title}>
        <Text x={98} y={1360} size={90} color={teal} weight={650} family={serif}>能一次全发吗？</Text>
      </Enter>
    </Frame>
  </>;
}

function Conversation({frame, cues}) {
  const asking = frame >= cues.question;
  const focused = frame >= cues.refocus;
  const version = frame >= cues.version;
  return <Frame>
    {frame < cues.history && <Enter frame={frame}>
      <Text x={106} y={522} color={muted} size={34}>上一课</Text>
      <Box x={103} y={568} w={849} h={166}/>
      <Text x={147} y={671} size={52} family={serif}>从笔记应用的帮助文档找资料</Text>
    </Enter>}
    <Enter frame={frame} at={cues.history}>
      <Text x={106} y={506} color={muted} size={36}>上一轮</Text>
      <Box x={104} y={549} w={854} h={214} fill={mint}/>
      {version && <rect x={343} y={618} width={100*progress(frame,cues.version,7)} height={62} rx={5} fill="#b9d8c6"/>}
      <Text x={143} y={666} size={50}>我用的是<tspan fill={version ? teal : ink} fontWeight={version ? 750 : 550}>新版</tspan>笔记应用。</Text>
      <Line x1={153} y1={786} x2={153} y2={875} color={teal}/>
      <circle cx={153} cy={880} r={5} fill={teal}/>
    </Enter>
    <Text x={106} y={952} color={muted} size={36}>这一轮</Text>
    <Box x={104} y={990} w={855} h={317} stroke={focused ? teal : rule}/>
    {asking ? <Enter frame={frame} at={cues.question}>
      <Text x={149} y={1123} size={73} family={serif}>没网时能打开</Text>
      <Text x={149} y={1228} size={73} family={serif}>笔记正文吗？</Text>
      <Line x1={152} y1={1267} x2={152 + 308*progress(frame, cues.refocus, 10)} y2={1267} color={rust} width={6}/>
    </Enter> : <Text x={149} y={1173} size={66} color={muted} family={serif}>接着问一句…</Text>}
  </Frame>;
}

const docs = [['old','旧版说明'], ['newer','新版说明'], ['tag','标签说明']];
function PaperPage({x, y, title, h = 247, w = 255}) {
  return <g>
    <Box x={x+7} y={y+9} w={w} h={h} fill="#ddd6c7" stroke="none" rx={8}/>
    <Box x={x} y={y} w={w} h={h} rx={8}/>
    <Text x={x+24} y={y+78} size={45} weight={700}>{title}</Text>
    {[.92,.7,.85,.57].map((s,i) => <Line key={i} x1={x+24} y1={y+119+i*23}
      x2={x+24+(w-43)*s} y2={y+119+i*23} width={4}/>)}
  </g>;
}

function Retrieval({frame, cues}) {
  const sending = frame >= cues.send;
  const picked = progress(frame,cues.choose,26);
  return <Frame>
    <Text x={101} y={482} size={39} weight={700} color={teal}>搜索找回的原文</Text>
    {docs.map(([key,title],i) => <Enter key={key} at={cues[key]} frame={frame}>
      <PaperPage x={103+i*306} y={560} title={title}/>
    </Enter>)}
    <Enter frame={frame} at={cues.choose}>
      <path d="M229 837 v74 H843 V837 M536 837 V998" fill="none" stroke={teal} strokeWidth={3}/>
      <path d="m527 984 9 15 9-15" fill="none" stroke={teal} strokeWidth={3}/>
      <g opacity={1-picked} transform={`translate(536 ${899+117*picked})`}>
        <rect x="-18" y="-5" width="25" height="33" fill={mint} stroke={teal} strokeWidth="2"/>
        <rect x="-10" width="25" height="33" fill={sheet} stroke={teal} strokeWidth="2"/>
      </g>
    </Enter>
    <Box x={101} y={1034} w={875} h={232} fill={sending ? mint : sheet}/>
    <Text x={140} y={1115} size={33} color={teal}>这次交给模型</Text>
    <Text x={138} y={1210} size={61} family={serif}>问题{sending && <tspan> ＋ 选中的原文</tspan>}</Text>
    <Enter frame={frame} at={cues.room}>
      <Text x={104} y={1409} size={43} color={rust}>还要给回答留多少空间？</Text>
    </Enter>
  </Frame>;
}

function ArrowDown({y, end, amount}) {
  const tip = y + (end-y)*amount;
  if (amount <= 0) return null;
  return <g stroke={teal} strokeWidth={4} fill="none">
    <path d={`M540 ${y} V${tip}`}/>
    <path d={`M530 ${tip-14} l10 14 10-14`} opacity={amount}/>
  </g>;
}

function Tokenizer({frame, cues}) {
  const cutting = frame >= cues.chunks;
  return <Frame>
    <Text x={102} y={492} size={37} color={muted}>文字</Text>
    <Text x={540} y={701} size={139} family={serif} anchor="middle">知识库</Text>
    <ArrowDown y={755} end={846} amount={progress(frame,cues.tokenizer,9)}/>
    <Enter frame={frame} at={cues.tokenizer}>
      <Box x={276} y={867} w={528} h={150} fill={teal} stroke="none"/>
      <Text x={540} y={963} size={66} color={sheet} weight={700} anchor="middle">分词器</Text>
    </Enter>
    {cutting && <Enter at={cues.chunks} frame={frame}>
      <Text x={540} y={1086} size={35} color={teal} anchor="middle">
        {frame >= cues.token ? '每一个小块叫一个 Token' : '按规则切成小块'}
      </Text>
    </Enter>}
    <ArrowDown y={1120} end={1209} amount={progress(frame,cues.ids,10)}/>
    <Enter frame={frame} at={cues.ids}>
      <Box x={137} y={1240} w={806} h={196} stroke={frame >= cues.sequence ? teal : rule}/>
      <Text x={540} y={1363} size={64} weight={700} anchor="middle">Token 编号序列</Text>
    </Enter>
  </Frame>;
}

function CompareTokens({frame, cues}) {
  if (frame < cues.rules) {
    const wait = frame >= cues.questionEnd
      ? Math.min(1,(frame-cues.questionEnd)/Math.max(1,cues.rules-cues.questionEnd)) : 0;
    return <Frame>
      <Text x={540} y={767} size={144} family={serif} anchor="middle">知识库</Text>
      <Line x1={101} y1={893} x2={977} y2={893}/>
      <Text x={103} y={1072} size={56}>Token 数</Text>
      <Box x={713} y={951} w={260} h={173}/>
      <Text x={841} y={1067} size={113} color={teal} anchor="middle">?</Text>
      {frame >= cues.questionEnd && <g>
        <Text x={102} y={1332} size={35} color={muted}>想一想</Text>
        <Line x1={102} y1={1365} x2={973} y2={1365}/>
        <Line x1={102} y1={1365} x2={102+871*wait} y2={1365} color={teal} width={5}/>
      </g>}
    </Frame>;
  }
  const count = frame >= cues.four;
  const singles = frame >= cues.singles;
  const center = frame >= cues.center;
  const bytes = frame >= cues.bytes;
  const split = frame >= cues.split;
  return <Frame>
    <Text x={103} y={506} size={42} family={mono} color={teal}>o200k_base</Text>
    <Text x={975} y={506} size={44} weight={720} color={teal} anchor="end">
      {frame >= cues.two ? '2 个 Token' : '？'}
    </Text>
    {frame < cues.first && <Text x={105} y={690} size={84} family={serif}>知识库</Text>}
    <Enter frame={frame} at={cues.first}><TokenTile x={103} y={570} w={512} label="知识" id="89447"/></Enter>
    <Enter frame={frame} at={cues.last}><TokenTile x={633} y={570} w={340} label="库" id="22376"/></Enter>
    <Line x1={102} y1={798} x2={976} y2={798}/>
    <Enter frame={frame} at={cues.other}>
      <Text x={103} y={902} size={42} family={mono}>cl100k_base</Text>
      <Text x={975} y={902} size={44} weight={720} anchor="end" color={rust}>{count ? '4 个 Token' : '？'}</Text>
      {!singles && <Text x={105} y={1100} size={84} family={serif}>知识库</Text>}
    </Enter>
    <Enter frame={frame} at={cues.singles}>
      <TokenTile x={103} y={965} w={182} label="知" id="53283" fill={sheet}/>
      <TokenTile x={757} y={965} w={214} label="库" id="46056" fill={sheet}/>
      {!bytes && <Text x={520} y={1063} size={68} color={center ? rust : ink} family={serif} anchor="middle">识</Text>}
    </Enter>
    {bytes && !split && <Enter frame={frame} at={cues.bytes}>
      {['E8','AF','86'].map((b,i) => <g key={b}>
        <Box x={312+i*142} y={985} w={119} h={100} fill={peach} rx={8}/>
        <Text x={371+i*142} y={1050} size={45} color={rust} family={mono} anchor="middle">{b}</Text>
      </g>)}
    </Enter>}
    {split && <Enter frame={frame} at={cues.split} dy={4}>
      <TokenTile x={303} y={965} w={253} label="E8 AF" id="6744" fill={peach}/>
      <TokenTile x={574} y={965} w={165} label="86" id="228" fill={peach}/>
    </Enter>}
    {center && <g>
      <path d="M303 1162 v24 H739 v-24" fill="none" stroke={rust} strokeWidth={4}/>
      <Text x={521} y={1256} size={38} color={rust} anchor="middle">{bytes ? '“识”的三个 UTF-8 字节' : '中间的“识”'}</Text>
    </g>}
    <Enter frame={frame} at={cues.conclusion}>
      <Text x={103} y={1433} size={38} color={muted}>每格一个 Token，格内小字为编号。</Text>
    </Enter>
  </Frame>;
}

function Punctuation({frame, cues}) {
  const dotted = frame >= cues.period;
  return <Frame>
    <Text x={103} y={506} size={42} color={teal} family={mono}>o200k_base</Text>
    <TokenTile x={103} y={570} w={512} label="知识" id="89447"/>
    <TokenTile x={633} y={570} w={dotted ? 155 : 340} label="库" id="22376"/>
    <Enter frame={frame} at={cues.period}><TokenTile x={806} y={570} w={167} label="。" id="788" fill={peach}/></Enter>
    <Line x1={104} y1={793} x2={976} y2={793}/>
    <Text x={540} y={960} size={112} family={serif} anchor="middle">知识库{dotted && <tspan fill={rust}>。</tspan>}</Text>
    <Text x={540} y={1122} size={74} color={teal} weight={700} anchor="middle">
      {frame >= cues.three ? '3 个 Token' : dotted ? '？' : '2 个 Token'}
    </Text>
    <Enter frame={frame} at={cues.full}>
      <Box x={99} y={1221} w={880} h={259}/>
      <Text x={142} y={1291} size={32} color={muted}>整段文字一起计数</Text>
      <Text x={142} y={1361} size={39}>规则：只根据资料回答<tspan fill={rust}>。</tspan>
        {frame >= cues.newline && <tspan fill={teal}> ↵</tspan>}
      </Text>
      <Text x={142} y={1435} size={39}>问题：没网时能打开笔记正文吗？</Text>
      {frame >= cues.newline && <Text x={906} y={1361} size={29} color={teal} anchor="end">换行</Text>}
    </Enter>
  </Frame>;
}

function WindowSpec({frame, cues}) {
  const general = frame >= cues.some;
  const knownSize = frame >= cues.size;
  const shared = frame >= cues.share;
  return <Frame>
    <Box x={100} y={432} w={880} h={405} fill="#173f36" stroke="none" rx={22}/>
    {!general ? <>
      <Text x={148} y={525} size={44} color="#e0eee3" weight={700}>
        {frame >= cues.model ? 'GPT-4o' : '模型一次能处理多少内容？'}
      </Text>
      {frame >= cues.model && <Text x={933} y={521} size={30} color="#d2ddc8" anchor="end">接口规格</Text>}
      <Text x={143} y={701} size={knownSize ? 141 : 102} color={sheet} weight={700}>
        {knownSize ? '128,000' : '？'}
      </Text>
      <Enter frame={frame} at={cues.window}>
        <Text x={148} y={783} size={41} color="#d1e2d4">上下文窗口 · Token</Text>
      </Enter>
    </> : <Enter frame={frame} at={cues.some}>
      <Text x={149} y={533} size={43} color="#d1e2d4">部分模型</Text>
      <Text x={145} y={675} size={79} color={sheet} family={serif}>生成的内容</Text>
      <Text x={149} y={775} size={38} color="#d1e2d4">
        {frame >= cues.reasoning ? '可能包含内部推理' : '模型用 Token 生成回答'}
      </Text>
    </Enter>}
    {shared && <Enter frame={frame} at={cues.share}>
      <Text x={104} y={927} size={38} color={muted}>同一次作答，共用一个窗口</Text>
      <Box x={100} y={978} w={878} h={467}/>
      <Line x1={145} y1={1204} x2={932} y2={1204}/>
      <Line x1={146} y1={1039} x2={146} y2={1140} color={teal} width={8}/>
      <Text x={182} y={1116} size={66} family={serif} color={teal}>输入</Text>
      {[[cues.question,'问题',362,124],[cues.history,'聊天记录',501,190],[cues.docs,'参考资料',705,192]].map(([cue,label,x,w]) =>
        <Enter frame={frame} at={cue} key={label}>
          <Box x={x} y={1047} w={w} h={84} fill={mint} stroke="none" rx={9}/>
          <Text x={x+w/2} y={1102} size={34} color={teal} anchor="middle">{label}</Text>
        </Enter>)}
      <Line x1={146} y1={1273} x2={146} y2={1374} color={rust} width={8}/>
      <Text x={182} y={1350} size={66} family={serif} color={rust}>生成</Text>
      <Enter frame={frame} at={cues.answer}>
        <Box x={362} y={1275} w={206} h={84} fill={peach} stroke="none" rx={9}/>
        <Text x={465} y={1331} size={35} anchor="middle" color={rust}>可见回答</Text>
      </Enter>
      <Enter frame={frame} at={cues.reasoning}>
        <Text x={600} y={1331} size={38} color={rust} anchor="middle">＋</Text>
        <Box x={633} y={1275} w={258} h={84} fill={peach} stroke="none" rx={9}/>
        <Text x={762} y={1331} size={35} color={rust} anchor="middle">内部推理</Text>
      </Enter>
    </Enter>}
  </Frame>;
}

function Allocate({frame, cues}) {
  const total = frame >= cues.total;
  const reserve = frame >= cues.reserve;
  const budget = frame >= cues.max;
  // 与已通过的第 09–10 镜共用相同的画布坐标和 100 格宽度。
  const left = 96, top = 975, width = 888, barHeight = 116;
  const x = value => left + width * value / 100;
  const fraction = progress(frame,cues.reserve,12);
  const working = x(100-25*fraction);
  return <Frame>
    <Text x={100} y={493} size={39} color={muted}>本地纯文本 · 教学窗口</Text>
    <Text x={100} y={687} size={147} weight={700}>{total ? '100' : '？'}</Text>
    {total && <Text x={459} y={680} size={51} color={muted}>Token</Text>}
    {reserve && <Text x={977} y={921} color={rust} size={39} anchor="end">生成预留</Text>}
    {budget && <Text x={99} y={921} color={teal} size={39}>输入预算</Text>}
    <rect x={left} y={top} width={width} height={barHeight} fill="#e6e8dd"/>
    {reserve && <rect x={working} y={top} width={x(100)-working} height={barHeight} fill={peach}/>}
    {budget && <rect x={left} y={top} width={x(75)-left} height={barHeight} fill={teal}/>}
    <rect x={left} y={top} width={width} height={barHeight} fill="none" stroke={ink} strokeWidth={2}/>
    {reserve && <Text x={x(87.5)} y={top+79} size={58} color={rust} weight={720} anchor="middle">25</Text>}
    {budget && <Text x={x(37.5)} y={top+79} size={58} color={sheet} weight={720} anchor="middle">75</Text>}
    {Array.from({length:21},(_,i) => <Line key={i} x1={x(i*5)} y1={top+121} x2={x(i*5)}
      y2={top+((i%5===0)?140:132)} width={2} color={muted}/>)}
    <Text x={left} y={top+180} size={29} color={muted}>0</Text>
    {total && <Text x={x(100)} y={top+180} size={29} color={muted} anchor="end">100</Text>}
    {budget && <Text x={x(75)} y={top+180} size={30} color={teal} anchor="middle">75</Text>}
    <Enter frame={frame} at={cues.subtract}>
      <Box x={96} y={1233} w={888} h={281}/>
      <Line x1={128} y1={1281} x2={128} y2={1460} width={7} color={teal}/>
      <Text x={171} y={1383} size={80} weight={600} family={serif}>100 − 25 =</Text>
      <Text x={762} y={1383} size={100} color={teal} weight={700} anchor="middle">
        {budget ? '75' : '？'}
      </Text>
      <Text x={171} y={1464} size={35} color={muted}>可用于整份输入的 Token 数</Text>
    </Enter>
  </Frame>;
}

const scenes = [TitleCard, Conversation, Retrieval, Tokenizer, CompareTokens, Punctuation, WindowSpec, Allocate];

export default function OpeningScenes({shot, frame, cues}) {
  const Scene = scenes[shot-1];
  return <Scene frame={frame} cues={cues}/>;
}
