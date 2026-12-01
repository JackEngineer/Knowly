import React from 'react';
import {useCurrentFrame} from 'remotion';

const INK = '#203c34';
const GREEN = '#17685c';
const RUST = '#a54024';
const MUTED = '#52695f';
const LINE = '#c9d3c4';
const SHEET = '#fffdfa';
const SOFT = '#e7efe4';
const WARM = '#f3e4d6';
const FONT = '"Hiragino Sans GB", "PingFang SC", sans-serif';
const WORD_ROWS = [['版本', '能否离线查看标题', '能否离线打开正文'], ['新版', '能', '不能']];
const PRACTICE_ROWS = [['版本', '导出单篇', '导出全部'], ['基础版', '支持', '不支持'], ['专业版', '支持', '支持']];
const PARAGRAPHS = ['新版说明', '下表适用于新版笔记应用。', '离线功能表'];
const COLS = [109, 282, 620, 971];
const pos = (left, top, width, height) => ({position: 'absolute', left, top, width, height});
const amount = (frame, cue, duration = 12) => {
  const t = Math.max(0, Math.min(1, (frame - cue) / duration));
  return 1 - (1 - t) ** 3;
};

function Text({x, y, width = 810, size = 42, color = INK, bold = false, align = 'left', children, style = {}, ...rest}) {
  return <div {...rest} style={{...pos(x, y, width), color, fontSize: size,
    fontFamily: FONT, fontWeight: bold ? 700 : 450, lineHeight: 1.35,
    whiteSpace: 'pre-line', textAlign: align, ...style}}>{children}</div>;
}

function Card({y, height, title, fill = SHEET, children, ...rest}) {
  return <div {...rest}>
    <div style={{...pos(108, y, 864, height), border: `2px solid ${LINE}`,
      background: fill, borderRadius: 16, boxSizing: 'border-box'}}/>
    {title && <Text x={142} y={y + 25} size={34} color={GREEN} bold>{title}</Text>}
    {children}
  </div>;
}

function Table({y, rows, cellVisible = () => true, accents = [], rowCue, colCue, frame,
  answerCue, arrows = false, testId = 'table'}) {
  const rowTop = index => y + (index === 0 ? 0 : 110 + (index - 1) * 125);
  const active = (r, c) => accents.some(([ar, ac]) => ar === r && ac === c);
  const rowOn = frame >= rowCue;
  const colOn = frame >= colCue;
  return <div data-visual-table={testId}>
    {rows.map((row, r) => row.map((value, c) => {
      const isAnswer = r === 1 && c === 2;
      const answerOn = frame >= answerCue;
      const fill = active(r, c) || (isAnswer && answerOn) ? WARM :
        ((r === 1 && rowOn) || (c === 2 && colOn)) ? '#eef1e4' : r === 0 ? SOFT : SHEET;
      const show = cellVisible(r, c);
      const wrapped = value.startsWith('能否离线') ? value.slice(0, 4) + '\n' + value.slice(4) : value;
      return <div key={`${r}-${c}`} data-cell={`${r}-${c}`} data-cell-visible={show ? 'true' : 'false'}
        style={{...pos(COLS[c], rowTop(r), COLS[c + 1] - COLS[c], r === 0 ? 110 : 125),
          boxSizing: 'border-box', border: `1.5px solid ${LINE}`, background: fill,
          display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        {show && <div data-cell-text={`${r}-${c}`} style={{fontFamily: FONT,
          fontSize: value.startsWith('能否离线') ? 36 : 43, lineHeight: 1.28,
          fontWeight: 700, color: isAnswer && answerOn ? RUST : INK,
          textAlign: 'center', whiteSpace: 'pre-line'}}>{wrapped}</div>}
      </div>;
    }))}
    {rowOn && <div data-row-highlight style={{...pos(109, y + 110, 862, 125),
      boxSizing: 'border-box', border: `4px solid ${GREEN}`, pointerEvents: 'none',
      opacity: 0.5 + 0.5 * amount(frame, rowCue)}}/>}
    {colOn && <div data-column-highlight style={{...pos(620, y, 351, 110 + (rows.length - 1) * 125),
      boxSizing: 'border-box', border: `4px solid ${GREEN}`, pointerEvents: 'none',
      opacity: 0.5 + 0.5 * amount(frame, colCue)}}/>}
    {frame >= answerCue && <div data-answer-highlight style={{...pos(620, y + 110, 351, 125),
      boxSizing: 'border-box', border: `5px solid ${RUST}`, pointerEvents: 'none'}}/>}
    {arrows && <svg aria-hidden="true" style={{...pos(0, 0, 1080, 1920), overflow: 'visible'}} viewBox="0 0 1080 1920">
      <defs><marker id={`left-${testId}`} markerWidth="9" markerHeight="9" refX="7" refY="4" orient="auto"><path d="M1 1 L7 4 L1 7" fill="none" stroke={GREEN} strokeWidth="1.8"/></marker></defs>
      {rowOn && <path data-row-arrow d={`M788 ${y + 220} H194`} fill="none" stroke={GREEN} strokeWidth="4"
        markerEnd={`url(#left-${testId})`} pathLength="1" strokeDasharray="1" strokeDashoffset={1 - amount(frame, rowCue, 18)}/>}
      {colOn && <path data-column-arrow d={`M990 ${y + 172} V${y + 40}`} fill="none" stroke={GREEN} strokeWidth="4"
        markerEnd={`url(#left-${testId})`} pathLength="1" strokeDasharray="1" strokeDashoffset={1 - amount(frame, colCue, 18)}/>}
    </svg>}
  </div>;
}

function WordComparison({shot, frame, cues}) {
  const original = shot === 8 || frame >= cues.labels;
  return <>
    <Card y={397} height={164} title="刚才的 PDF 结果 · 最后一行">
      <Text x={142} y={468} size={47} bold>新版　能　<span style={{color: RUST}}>不能</span></Text>
    </Card>
    {original && <div data-word-original>
      <Text x={112} y={616} size={42} bold>新版说明.docx</Text>
      <Text x={610} y={628} width={356} size={30} color={MUTED} align="right">Word 原表 · 放大排版</Text>
      <Table y={703} rows={WORD_ROWS} frame={frame} answerCue={shot === 8 ? cues.miss : Infinity} testId="word-original"/>
    </div>}
    <Card y={1001} height={350} title="Word 读取结果">
      {shot === 7 && frame >= cues.question && <Text data-prediction-question x={142} y={1100} size={80} color={MUTED} bold>？</Text>}
      {shot === 8 && PARAGRAPHS.map((line, i) => frame >= cues[`line${i + 1}`] &&
        <Text key={line} data-output-line={i + 1} x={142} y={1081 + 76 * i} size={i === 1 ? 40 : 43} bold={i === 0}>
          {line}
        </Text>)}
    </Card>
  </>;
}

function ReadingPath({frame, cues}) {
  const traceCues = [cues.trace1, cues.trace2, cues.trace3];
  return <>
    <Card y={408} height={461} title="本次程序读过的段落" fill={SOFT}/>
    <svg aria-hidden="true" style={pos(0, 0, 1080, 1920)} viewBox="0 0 1080 1920">
      <path d="M161 564 V774" stroke={LINE} strokeWidth="5" fill="none"/>
      {traceCues.slice(1).map((cue, i) => frame >= cue && <path key={i}
        d={`M161 ${564 + i * 105} V${669 + i * 105}`} stroke={GREEN} strokeWidth="5" fill="none"
        pathLength="1" strokeDasharray="1" strokeDashoffset={1 - amount(frame, cue, 15)}/>)}
      {traceCues.map((cue, i) => <circle key={i} cx="161" cy={564 + i * 105} r="12"
        fill={frame >= cue ? GREEN : LINE}/>)}
    </svg>
    {PARAGRAPHS.map((line, i) => <Text key={line} data-read-step={i + 1}
      x={214} y={535 + i * 105} width={700} size={i === 1 ? 40 : 43}
      color={frame >= traceCues[i] ? INK : MUTED} bold={frame >= traceCues[i]}>{line}</Text>)}
    <Text x={112} y={938} size={38} bold>原文件里的表格</Text>
    {frame >= cues.skip && <Text data-skipped-table x={700} y={944} width={264} size={34} color={RUST} bold align="right">这次跳过</Text>}
    <Table y={1017} rows={WORD_ROWS} frame={frame} answerCue={Infinity} testId="skipped"/>
    {frame >= cues.skip && <div style={{...pos(100, 1008, 880, 253), border: `3px dashed ${RUST}`,
      borderRadius: 8, boxSizing: 'border-box', pointerEvents: 'none'}}/>}
  </>;
}

function ReadTable({frame, cues}) {
  return <>
    <Text x={111} y={451} size={39} color={GREEN} bold>读回 Word 表格 · 实测</Text>
    <Table y={549} rows={WORD_ROWS} frame={frame} answerCue={cues.reveal}
      rowCue={cues.row} colCue={cues.column} arrows testId="word-readback"
      cellVisible={(r, c) => r === 0 ? frame >= cues.table : c === 2 ? frame >= cues.reveal : frame >= cues.data}/>
    <Card y={912} height={294} title="按表头整理出的答案" fill={SOFT}>
      {frame >= cues.row && <Text x={145} y={1011} size={46} bold>新版笔记应用</Text>}
      {frame >= cues.column && <Text data-word-answer x={145} y={1094} size={52} color={RUST} bold>不能离线打开正文。</Text>}
    </Card>
  </>;
}

function Practice({shot, frame, cues}) {
  const answer = shot === 14;
  return <>
    {(answer || frame >= cues.question) && <Card y={402} height={178} title="用户问">
      <Text x={143} y={497} size={49} bold>基础版能导出全部笔记吗？</Text>
    </Card>}
    {(answer || frame >= cues.table) && <div data-practice-material>
      <Text x={111} y={620} size={40} color={GREEN} bold>导出功能表</Text>
      <Text x={660} y={630} width={304} size={31} color={MUTED} align="right">新 Word 练习</Text>
      <Table y={698} rows={PRACTICE_ROWS} frame={frame} answerCue={answer ? cues.reveal : Infinity}
        rowCue={answer ? cues.row : Infinity} colCue={answer ? cues.column : Infinity}
        arrows={answer} testId="practice"/>
    </div>}
    {!answer && frame >= cues.record && <Card y={1103} height={181} title="假设记录只写了" fill={WARM}>
      <Text x={142} y={1181} size={55} color={RUST} bold>支持</Text>
    </Card>}
    {!answer && frame >= cues.practice && <Text data-practice-question x={113} y={1344} size={46} bold>你会查哪一行、哪一列？</Text>}
    {answer && frame < cues.reveal && <Card y={1103} height={181} title="假设记录只写了" fill={WARM}>
      <Text x={142} y={1181} size={55} color={RUST} bold>支持</Text>
    </Card>}
    {answer && frame >= cues.reveal && <Card y={1103} height={181} title="核对结果" fill={SOFT}>
      <Text data-practice-answer x={142} y={1190} size={45} bold>基础版不支持导出全部笔记。</Text>
    </Card>}
    {answer && frame >= cues.record && frame < cues.practice && <Text data-record-context x={113} y={1334} size={37} color={MUTED}>只写“支持”，少了版本和功能。</Text>}
    {answer && frame >= cues.practice && <Text data-practice-entry x={113} y={1334} size={36} color={GREEN} bold>课程笔记 · 原 Word 文件与读取命令</Text>}
    {answer && frame >= cues.next && <Text data-next-lesson x={113} y={1421} size={36} color={MUTED}>下一课 · 从网页里提取正文</Text>}
  </>;
}

export default function Visuals({shot, events: cues}) {
  const frame = useCurrentFrame();
  return <div data-shot-visuals={shot} style={{...pos(0, 0, 1080, 1920), fontFamily: FONT, color: INK}}>
    {(shot === 7 || shot === 8) && <WordComparison shot={shot} frame={frame} cues={cues}/>}
    {shot === 9 && <ReadingPath frame={frame} cues={cues}/>}
    {shot === 10 && <ReadTable frame={frame} cues={cues}/>}
    {(shot === 13 || shot === 14) && <Practice shot={shot} frame={frame} cues={cues}/>}
  </div>;
}
