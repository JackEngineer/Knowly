import React from 'react';
import {Img, useCurrentFrame} from 'remotion';

const INK = '#203c34', GREEN = '#17685c', RUST = '#a54024';
const MUTED = '#52695f', LINE = '#c9d3c4', SHEET = '#fffdfa';
const SOFT = '#e7efe4', WARM = '#f3e4d6';
const FONT = '"Hiragino Sans GB", "PingFang SC", sans-serif';
const DEFAULT_ROWS = [['版本', '能否离线查看标题', '能否离线打开正文'], ['新版', '能', '不能']];
const at = (left, top, width, height) => ({position: 'absolute', left, top, width, height});
const progress = (frame, cue, length = 12) => {
  const t = Math.max(0, Math.min(1, (frame - cue) / length));
  return 1 - (1 - t) ** 3;
};
const cueOf = (events, key, fallback) => Number.isFinite(events?.[key]) ? events[key] : fallback;

function Text({x, y, width = 810, size = 42, color = INK, bold = false, children, style = {}, ...props}) {
  return <div {...props} style={{...at(x, y, width), fontFamily: FONT, fontSize: size,
    lineHeight: 1.35, color, fontWeight: bold ? 700 : 450, whiteSpace: 'pre-line', ...style}}>{children}</div>;
}
function Reveal({frame, cue, children, lift = 12, ...props}) {
  const p = progress(frame, cue);
  return <div {...props} style={{opacity: p, translate: `0px ${(1 - p) * lift}px`}}>{children}</div>;
}
function Card({y, height, title, right, fill = SHEET, children}) {
  return <>
    <div style={{...at(108, y, 864, height), border: `2px solid ${LINE}`, borderRadius: 16,
      boxSizing: 'border-box', background: fill}}/>
    {title && <Text x={142} y={y + 25} size={34} color={GREEN} bold>{title}</Text>}
    {right && <Text x={610} y={y + 29} width={330} size={28} color={MUTED}
      style={{textAlign: 'right'}}>{right}</Text>}
    {children}
  </>;
}
function DownArrow({frame, cue, x, y, length = 70, color = GREEN}) {
  const p = progress(frame, cue, 16);
  return <svg aria-hidden="true" style={at(x - 12, y, 24, length + 18)} viewBox={`0 0 24 ${length + 18}`}>
    <path d={`M12 0 V${length}`} stroke={color} strokeWidth="4" fill="none"
      pathLength="1" strokeDasharray="1" strokeDashoffset={1 - p}/>
    <path d={`M2 ${length - 3} L12 ${length + 16} L22 ${length - 3} Z`} fill={color} opacity={p}/>
  </svg>;
}
function Outline({frame, cue, x, y, width, height, color = RUST}) {
  return <div style={{...at(x, y, width, height), border: `4px solid ${color}`, borderRadius: 6,
    boxSizing: 'border-box', opacity: progress(frame, cue, 10), pointerEvents: 'none'}}/>;
}

function Intro({frame, events}) {
  const question = cueOf(events, 'question', 0), manual = cueOf(events, 'manual', 110);
  const imported = cueOf(events, 'import', 205), task = cueOf(events, 'task', 280);
  return <>
    <Reveal frame={frame} cue={question} data-first-question>
      <Card y={440} height={245} title="用户 · 新版笔记应用" fill={SOFT}>
        <Text x={145} y={548} size={60} bold>没网时，能打开正文吗？</Text>
      </Card>
    </Reveal>
    <Reveal frame={frame} cue={manual} data-first-manual>
      <Card y={753} height={233} title="客服手里的说明书" right="PDF / Word">
        <Text x={145} y={851} size={64} bold>《新版说明》</Text>
      </Card>
    </Reveal>
    <DownArrow frame={frame} cue={imported} x={145} y={1013} length={64} color={RUST}/>
    <Reveal frame={frame} cue={imported} data-first-import>
      <Card y={1117} height={226} title="导入知识库" fill={WARM}>
        <Reveal frame={frame} cue={task} lift={0}>
          <Text x={145} y={1215} size={59} color={RUST} bold>答案会一起读进去吗？</Text>
        </Reveal>
      </Card>
    </Reveal>
  </>;
}

function Definition({frame, events, images}) {
  const title = cueOf(events, 'title', 0), definition = cueOf(events, 'definition', 190);
  const text = cueOf(events, 'text', 250), paragraph = cueOf(events, 'paragraph', 272);
  const table = cueOf(events, 'table', 294), searchable = cueOf(events, 'searchable', 375);
  const lines = Array.isArray(images.pdfLines) ? images.pdfLines : String(images.pdfLines || '').split('\n');
  const items = [
    {label: '文字', value: lines[0] || '新版说明', cue: text},
    {label: '段落', value: lines[1] || '下表适用于新版笔记应用。', cue: paragraph},
    {label: '表格', value: '离线功能表 · 保留行和列', cue: table},
  ];
  return <>
    <Reveal frame={frame} cue={title} data-definition-document>
      <Card y={421} height={518} title="文档里的内容" right="新版说明">
        {images.page && <Img src={images.page} style={at(134, 491, 812, 431.15)}/>}
      </Card>
    </Reveal>
    {frame >= text && <Outline frame={frame} cue={text} x={148} y={502} width={793} height={73} color={GREEN}/>}
    {frame >= paragraph && <Outline frame={frame} cue={paragraph} x={148} y={589} width={793} height={49} color={GREEN}/>}
    {frame >= table && <Outline frame={frame} cue={table} x={150} y={720} width={780} height={177} color={GREEN}/>}
    <DownArrow frame={frame} cue={definition} x={540} y={963} length={55}/>
    <Reveal frame={frame} cue={definition} data-definition-extraction>
      <Card y={1056} height={366} title={frame >= searchable ? '读出来，整理成可以搜索的资料' : '读出文件里的内容'} fill={SOFT}>
        {items.map((item, index) => <Reveal key={item.label} frame={frame} cue={item.cue} lift={0}>
          <Text x={146} y={1149 + index * 75} width={150} size={36} color={GREEN} bold>{item.label}</Text>
          <Text x={334} y={1149 + index * 75} width={610} size={36}>{item.value}</Text>
        </Reveal>)}
      </Card>
    </Reveal>
    {frame >= searchable && <Outline frame={frame} cue={searchable} x={108} y={1056} width={864} height={366} color={GREEN}/>}
  </>;
}

function Origin({frame, events, images}) {
  const question = cueOf(events, 'question', 0), quote = cueOf(events, 'quote', 90);
  const bodyClause = cueOf(events, 'bodyClause', 175), organize = cueOf(events, 'organize', 245);
  const newRow = cueOf(events, 'newRow', 315), titleCell = cueOf(events, 'titleCell', 345);
  const bodyCell = cueOf(events, 'bodyCell', 375);
  const rows = images.rows || DEFAULT_ROWS;
  const cols = [109, 282, 620, 971];
  return <>
    <Reveal frame={frame} cue={question} data-origin-question>
      <Card y={404} height={171} title="用户问客服" fill={SOFT}>
        <Text x={140} y={499} size={44} bold>新版没网时，能打开正文吗？</Text>
      </Card>
    </Reveal>
    <Reveal frame={frame} cue={quote} data-origin-quote>
      <Card y={622} height={343} title="《新版说明》" right="第八课 · 第 1 页">
        {images.quote && <Img src={images.quote} style={at(134, 692, 812, 255.2)}/>}
      </Card>
    </Reveal>
    {frame >= bodyClause && <Outline frame={frame} cue={bodyClause} x={150} y={839} width={790} height={83}/>}
    <DownArrow frame={frame} cue={organize} x={540} y={988} length={43}/>
    <Reveal frame={frame} cue={organize} data-origin-table>
      <Text x={110} y={1085} size={37} color={GREEN} bold>客服整理的离线功能表</Text>
      {rows.map((row, r) => row.map((value, c) => {
        const active = r === 1 && ((c === 0 && frame >= newRow) || (c === 1 && frame >= titleCell) || (c === 2 && frame >= bodyCell));
        const wrapped = value.startsWith('能否离线') ? value.slice(0, 4) + '\n' + value.slice(4) : value;
        return <div key={`${r}-${c}`} data-origin-cell={`${r}-${c}`} style={{...at(cols[c], 1160 + (r ? 110 : 0),
          cols[c + 1] - cols[c], r ? 125 : 110), background: active ? WARM : r ? SHEET : SOFT,
          border: `1.5px solid ${LINE}`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
          <div style={{fontFamily: FONT, fontSize: value.startsWith('能否离线') ? 36 : active && c > 0 ? 56 : 43,
            fontWeight: 700, lineHeight: 1.25, whiteSpace: 'pre-line', textAlign: 'center', color: active && c > 0 ? RUST : INK}}>{wrapped}</div>
        </div>;
      }))}
      {frame >= newRow && <Outline frame={frame} cue={newRow} x={109} y={1270} width={862} height={125} color={GREEN}/>}
      {frame >= titleCell && <Outline frame={frame} cue={titleCell} x={282} y={1160} width={338} height={235} color={GREEN}/>}
      {frame >= bodyCell && <Outline frame={frame} cue={bodyCell} x={620} y={1160} width={351} height={235}/>}
    </Reveal>
  </>;
}

export default function FirstVisuals({shot, events = {}, images = {}}) {
  const frame = useCurrentFrame();
  return <div data-first-visuals={shot} style={{...at(0, 0, 1080, 1920), fontFamily: FONT, color: INK}}>
    {Number(shot) === 1 && <Intro frame={frame} events={events}/>}
    {Number(shot) === 2 && <Definition frame={frame} events={events} images={images}/>}
    {Number(shot) === 3 && <Origin frame={frame} events={events} images={images}/>}
  </div>;
}
