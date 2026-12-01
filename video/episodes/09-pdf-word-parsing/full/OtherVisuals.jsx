import React from "react";
import { Img, useCurrentFrame } from "remotion";
const COLORS = { ink: "#203c34", green: "#17685c", rust: "#a54024", muted: "#52695f", line: "#c9d3c4", sheet: "#fffdfa", soft: "#e7efe4", warm: "#f3e4d6" };
const FONT = '"Hiragino Sans GB", "PingFang SC", sans-serif';
const position = (left, top, width, height) => ({ position: "absolute", left, top, width, height });
const ROWS = [["版本", "能否离线查看标题", "能否离线打开正文"], ["新版", "能", "不能"]];
const LINES = ["新版说明", "下表适用于新版笔记应用。", "离线功能表", "版本 能否离线查看标题 能否离线打开正文", "新版 能 不能"];
const ease = (f, cue, n = 12) => {
  const p = Math.max(0, Math.min(1, (f - cue) / n));
  return 1 - (1 - p) ** 3;
};
const DEFAULT_EVENTS = {
  4: { word: 0, pdf: 70, open: 125, select: 200, extract: 265 },
  5: { table: 0, title: 0, description: 18, name: 44, header: 67, last: 112, noCells: 330 },
  6: { source: 0, select: 55, cell00: 75, cell01: 93, cell02: 111, cell10: 129, cell11: 147, cell12: 165, row: 215, header: 245, title: 265, body: 300, citation: 345, verify: 400 },
  11: { user: 0, answerTitle: 60, answerBody: 120, source: 185, file: 210, table: 230, row: 275, column: 315, save: 360 },
  12: { original: 0, changed: 95, realign: 145, columns: 210, order: 260, extracted: 320 }
};
function Text({ x, y, width = 810, size = 42, color = COLORS.ink, bold = false, align = "left", children, style = {}, ...rest }) {
  return <div {...rest} style={{ ...position(x, y, width), fontFamily: FONT, fontSize: size, fontWeight: bold ? 700 : 450, color, lineHeight: 1.35, whiteSpace: "pre-line", textAlign: align, ...style }}>{children}</div>;
}
function Card({ y, height, title, right, fill = COLORS.sheet, children }) {
  return <>
  <div style={{ ...position(108, y, 864, height), background: fill, border: `2px solid ${COLORS.line}`, borderRadius: 16, boxSizing: "border-box" }} />
  {title && <Text x={142} y={y + 25} size={34} color={COLORS.green} bold>{title}</Text>}
  {right && <Text x={660} y={y + 30} width={278} size={28} color={COLORS.muted} align="right">{right}</Text>}{children}
</>;
}
function Reveal({ frame, cue, children }) {
  return frame >= cue ? <div style={{ opacity: ease(frame, cue, 9), transform: `translateY(${8 * (1 - ease(frame, cue, 9))}px)` }}>{children}</div> : null;
}
function Arrow({ x = 145, y, end = 70, color = COLORS.green, opacity = 1 }) {
  return <svg style={{ ...position(x - 14, y, 28, end + 15), overflow: "visible", opacity }} viewBox={`0 0 28 ${end + 15}`}><path d={`M14 0 V${end}`} stroke={color} strokeWidth="4" fill="none" /><path d={`M4 ${end - 1} L14 ${end + 15} L24 ${end - 1}`} fill={color} /></svg>;
}
function RealPage({ src, x = 134, y, width = 812, crop = [0, 0, 1130, 600], selection = null, selectionColor = COLORS.rust, selectionOpacity = 1 }) {
  const scale = width / crop[2];
  return <div data-real-page style={{ ...position(x, y, width, crop[3] * scale), overflow: "hidden", background: "#fff" }}>
    <Img src={src} style={{ ...position(-crop[0] * scale, -crop[1] * scale, 1130 * scale, 600 * scale) }} />
    {selection && <div data-source-selection style={{ ...position((selection[0] - crop[0]) * scale, (selection[1] - crop[1]) * scale, (selection[2] - selection[0]) * scale, (selection[3] - selection[1]) * scale), border: `${4 / scale}px solid ${selectionColor}`, boxSizing: "border-box", borderRadius: 4, opacity: selectionOpacity, background: `${selectionColor}10` }} />}
  </div>;
}
function Table({ y, rows = ROWS, frame = 0, cues = {}, showAll = true, row = false, column = false, active = null }) {
  const col = [109, 282, 620, 971];
  return <div data-editable-table>
    {rows.map((rr, r) => rr.map((value, c) => {
    const on = showAll || frame >= cues[`cell${r}${c}`];
    const selected = active?.[0] === r && active?.[1] === c;
    const text = value.startsWith("能否离线") ? value.slice(0, 4) + "\n" + value.slice(4) : value;
    return <div key={`${r}-${c}`} data-cell={`${r}-${c}`} data-cell-visible={on ? "true" : "false"} style={{ ...position(col[c], y + (r ? 110 : 0), col[c + 1] - col[c], r ? 125 : 110), border: `1.5px solid ${COLORS.line}`, boxSizing: "border-box", background: selected ? COLORS.warm : r === 0 ? COLORS.soft : COLORS.sheet, display: "flex", alignItems: "center", justifyContent: "center" }}>
        {on && <div style={{ fontFamily: FONT, fontSize: c && r === 0 ? 36 : selected ? 52 : 43, fontWeight: 700, lineHeight: 1.25, whiteSpace: "pre-line", textAlign: "center", color: selected ? COLORS.rust : COLORS.ink, opacity: showAll ? 1 : ease(frame, cues[`cell${r}${c}`], 8) }}>{text}</div>}
      </div>;
  }))}
    {row && <div data-row-highlight style={{ ...position(109, y + 110, 862, 125), border: `4px solid ${COLORS.green}`, boxSizing: "border-box" }} />}
    {column && <div data-column-highlight style={{ ...position(620, y, 351, 235), border: `4px solid ${COLORS.green}`, boxSizing: "border-box" }} />}
  </div>;
}
function Shot4({ frame, cues, page }) {
  return <>
  <Card y={416} height={183} title="原文件" right="Word"><Text x={142} y={494} size={55} bold>新版说明.docx</Text></Card>
  {frame >= cues.pdf && <Arrow y={623} end={48} opacity={ease(frame, cues.pdf)} />}
  <Reveal frame={frame} cue={cues.pdf}><Card y={711} height={510} title="导出后的新版说明.pdf" right="第 1 页">
    {frame >= cues.open && <RealPage src={page} y={782} selection={frame >= cues.select ? [685, 471, 753, 511] : null} selectionOpacity={ease(frame, cues.select)} />}
  </Card></Reveal>
  <Reveal frame={frame} cue={cues.extract}><Text x={142} y={1292} size={48} color={COLORS.green} bold>从 PDF 第 1 页直接取字</Text></Reveal>
</>;
}
function Shot5({ frame, cues, page, pdfLines }) {
  return <>
  <Card y={424} height={328} title="PDF 原页里的表" right="第 1 页"><RealPage src={page} y={504} crop={[0, 298, 1130, 288]} selection={frame >= cues.last ? [30, 444, 1098, 563] : null} selectionOpacity={ease(frame, cues.last)} /></Card>
  <Arrow y={779} end={48} />
  <Card y={877} height={487} title="取出的整页文字 · 实测" fill={COLORS.soft}>
    {pdfLines.map((line, i) => <Reveal key={i} frame={frame} cue={[cues.title, cues.description, cues.name, cues.header, cues.last][i]}><Text data-output-line={i + 1} x={142} y={961 + 65 * i} size={i === 3 ? 34 : 43} bold={i === 4} color={i === 4 ? COLORS.rust : COLORS.ink}>{line}</Text></Reveal>)}
  </Card>
</>;
}
function Shot6({ frame, cues, page, rows }) {
  const keys = ["cell00", "cell01", "cell02", "cell10", "cell11", "cell12"];
  const latest = keys.reduce((selected, key, index2) => frame >= cues[key] ? index2 : selected, -1);
  const index = Math.max(0, latest);
  const r = index > 2 ? 1 : 0, c = index % 3;
  const sourceX = [30, 252, 675, 1099], sourceY = [324, 444, 564];
  const targetX = [109, 282, 620, 971], targetY = [1060, 1170, 1295];
  const cellCue = latest < 0 ? cues.select : cues[keys[index]];
  const p = ease(frame, cellCue, 15);
  const scale = 812 / 1130;
  const sourceRect = [134 + sourceX[c] * scale, 472 + sourceY[r] * scale, (sourceX[c + 1] - sourceX[c]) * scale, 120 * scale];
  const targetRect = [targetX[c], targetY[r], targetX[c + 1] - targetX[c], r ? 125 : 110];
  const transfer = latest >= 0 && p < 1;
  const rect = sourceRect.map((v, i) => v + (targetRect[i] - v) * p);
  return <>
    <Card y={401} height={505} title="新版说明.pdf" right="第 1 页 · 原页选区"><RealPage src={page} y={472} selection={frame >= cues.select ? [sourceX[c] + 6, sourceY[r] + 6, sourceX[c + 1] - 6, sourceY[r + 1] - 6] : null} /></Card>
    {frame >= cues.select && <Arrow x={792} y={919} end={62} />}
    <Text x={111} y={979} size={35} color={COLORS.green} bold>按行列排回 · 实测</Text>
    <Table y={1060} rows={rows} frame={frame} cues={cues} showAll={false} row={frame >= cues.row} column={frame >= cues.header} active={frame >= cues.body ? [1, 2] : null} />
    {transfer && <div data-cell-transfer style={{ ...position(...rect), border: `3px solid ${COLORS.rust}`, boxSizing: "border-box", pointerEvents: "none", opacity: 0.7 }} />}
    <Reveal frame={frame} cue={cues.citation}><Text data-source-citation x={111} y={1370} size={39} color={COLORS.muted}>出处  新版说明.pdf · 第 1 页</Text></Reveal>
    {frame >= cues.verify && <svg data-source-return style={position(0, 0, 1080, 1510)} viewBox="0 0 1080 1510"><path d="M 948 1395 H 986 V 850 H 948" fill="none" stroke={COLORS.green} strokeWidth="3" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - ease(frame, cues.verify, 22)} /><path d="M948 841 L930 850 L948 859" fill={COLORS.green} /></svg>}
  </>;
}
function Shot11({ frame, cues }) {
  return <>
  <Card y={398} height={177} title="用户 · 新版笔记应用"><Text x={144} y={485} size={46} bold>没网时，能打开正文吗？</Text></Card>
  <Card y={625} height={307} title="客服回复" fill={COLORS.soft}>
    <Reveal frame={frame} cue={cues.answerTitle}><Text data-answer-title x={145} y={727} size={46} bold>新版没网时能看笔记标题。</Text></Reveal>
    <Reveal frame={frame} cue={cues.answerBody}><Text data-answer-body x={145} y={817} size={54} color={COLORS.green} bold>打开正文需要联网。</Text></Reveal>
  </Card>
  {frame >= cues.source && <Arrow y={949} end={48} />}
  <Reveal frame={frame} cue={cues.source}><Card y={1038} height={342} title="可以回到原表核对">
    <Reveal frame={frame} cue={cues.file}><Text x={144} y={1115} size={40}>新版说明.docx<span style={{ opacity: frame >= cues.table ? 1 : 0 }}>  /  离线功能表</span></Text></Reveal>
    <Reveal frame={frame} cue={cues.row}><Text data-source-row x={144} y={1202} size={36} color={COLORS.green} bold>行  新版</Text></Reveal>
    <Reveal frame={frame} cue={cues.column}><Text data-source-column x={144} y={1287} size={36} color={COLORS.green} bold>列  能否离线打开正文</Text></Reveal>
  </Card></Reveal>
</>;
}
function DiagramTable({ shift = 0 }) {
  return <svg style={position(0, 0, 1080, 860)} viewBox="0 0 1080 860"><g transform={`translate(${shift},0)`} fill="none" stroke={COLORS.line} strokeWidth="4"><path d="M267 552 H796 V753 H267 Z M487 552 V753 M641 552 V753 M267 634 H796" /></g></svg>;
}
function Shot12({ frame, cues }) {
  const moved = ease(frame, cues.changed, 22), aligned = ease(frame, cues.realign, 18);
  const shift = -65 * (1 - moved);
  const selectionX = 648 - 65 * (1 - aligned);
  return <>
    <Card y={420} height={412} title={frame >= cues.changed ? "表格位置变了" : "这张表的格线"} right="版式示意" />
    <DiagramTable shift={shift} />
    <div data-layout-selection style={{ ...position(selectionX, 642, 141, 105), border: `5px solid ${COLORS.rust}`, boxSizing: "border-box", borderRadius: 4, opacity: frame >= cues.changed && frame < cues.realign ? 0.3 : 1 }} />
    <Reveal frame={frame} cue={cues.columns}><Card y={887} height={520} title="有两栏文字" right="版式示意">
      <div style={{ ...position(540, 993, 2, 315), background: COLORS.line }} />
      {[1, 2, 3, 4].map((n) => {
    const x = n < 3 ? 162 : 581, y = n % 2 ? 1010 : 1164;
    const active = frame >= cues.order + (n - 1) * 12;
    return <React.Fragment key={n}>
        <Text x={x} y={y} width={60} size={47} bold color={active ? COLORS.rust : COLORS.muted}>{n}</Text>
        <div style={{ ...position(x + 67, y + 23, 230, 4), background: active ? COLORS.green : COLORS.line }} /><div style={{ ...position(x + 67, y + 58, 178, 4), background: COLORS.line }} />
      </React.Fragment>;
  })}
      {frame >= cues.order && <svg data-column-reading-order style={position(0, 0, 1080, 1400)} viewBox="0 0 1080 1400"><path d="M183 1080 V1150 M205 1250 H495 V1030 H565 M604 1080 V1150" fill="none" stroke={COLORS.rust} strokeWidth="3" strokeDasharray="6 5" opacity={ease(frame, cues.order, 40)} /></svg>}
      <Reveal frame={frame} cue={cues.extracted}><Text x={142} y={1321} size={36}>对照原页，核对句子的先后顺序。</Text></Reveal>
    </Card></Reveal>
  </>;
}
function OtherVisuals({ shot, events = {}, images = {} }) {
  const frame = useCurrentFrame();
  const number = Number(shot);
  const cues = { ...DEFAULT_EVENTS[number], ...events };
  const props = { frame, cues, page: images.page, rows: images.rows || ROWS, pdfLines: images.pdfLines || LINES };
  return <div data-other-shot={number} style={{ ...position(0, 0, 1080, 1510), fontFamily: FONT, color: COLORS.ink }}>
    {number === 4 && <Shot4 {...props} />}{number === 5 && <Shot5 {...props} />}{number === 6 && <Shot6 {...props} />}{number === 11 && <Shot11 {...props} />}{number === 12 && <Shot12 {...props} />}
  </div>;
}
export {
  DEFAULT_EVENTS,
  OtherVisuals as default
};
