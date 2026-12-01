import React from 'react';
import {useCurrentFrame} from 'remotion';

const INK = '#203c34';
const GREEN = '#17685c';
const RUST = '#a54024';
const MUTED = '#52695f';
const FAINT = '#9aa89f';
const LINE = '#c9d3c4';
const SHEET = '#fffdfa';
const SOFT = '#e7efe4';
const WARM = '#f3e4d6';
const FONT = '"Hiragino Sans GB", "PingFang SC", sans-serif';
const pos = (left, top, width, height) => ({position: 'absolute', left, top, width, height});
const amount = (frame, cue, duration = 12) => {
  const t = Math.max(0, Math.min(1, (frame - cue + 1) / duration));
  return 1 - (1 - t) ** 3;
};
const enter = (frame, cue) => ({opacity: amount(frame, cue), transform: `translateY(${18 * (1 - amount(frame, cue))}px)`});

function Text({x, y, width = 810, size = 42, color = INK, bold = false, align = 'left', children, style = {}, ...rest}) {
  return <div {...rest} style={{...pos(x, y, width), color, fontSize: size,
    fontFamily: FONT, fontWeight: bold ? 700 : 450, lineHeight: 1.35,
    whiteSpace: 'pre', textAlign: align, ...style}}>{children}</div>;
}

function Card({y, height, title, right, fill = SHEET, children, ...rest}) {
  return <div {...rest}>
    <div style={{...pos(108, y, 864, height), border: `2px solid ${LINE}`,
      background: fill, borderRadius: 16, boxSizing: 'border-box'}}/>
    {title && <Text x={142} y={y + 22} size={34} color={GREEN} bold>{title}</Text>}
    {right && <Text x={560} y={y + 28} width={380} size={28} color={MUTED} align="right">{right}</Text>}
    {children}
  </div>;
}

const BROWSER_PARTS = {nav: [130, 74, 460, 52], title: [130, 126, 330, 70], tabs: [130, 196, 310, 76],
  panel: [130, 252, 820, 128]};

function Browser({y, page, selected, mark, frame, markCue = 0, clickCue, ...rest}) {
  return <div {...rest} data-browser-selected={page.tabs[selected]}>
    <div style={{...pos(108, y, 864, 400), background: SHEET, border: `2px solid ${LINE}`,
      borderRadius: 16, boxSizing: 'border-box'}}/>
    {[0, 1, 2].map(i => <div key={i} style={{...pos(136 + i * 30, y + 24, 16, 16), borderRadius: 8, background: LINE}}/>)}
    <Text x={500} y={y + 16} width={440} size={26} color={MUTED} align="right">{page.host}</Text>
    <div style={{...pos(108, y + 62, 864, 2), background: LINE}}/>
    <Text x={142} y={y + 80} size={28} color={MUTED}>{'首页    帮助中心    下载    登录'}</Text>
    <Text x={142} y={y + 130} size={44} bold>{page.title}</Text>
    {page.tabs.map((label, i) => <div key={label} style={{...pos(142 + i * 150, y + 206, 136, 56),
      boxSizing: 'border-box', border: `2px solid ${INK}`, background: i === selected ? INK : SHEET,
      color: i === selected ? SHEET : INK, fontSize: 30, fontWeight: 700, display: 'flex',
      alignItems: 'center', justifyContent: 'center'}}>{label}</div>)}
    <div style={{...pos(142, y + 262, 796, 108), boxSizing: 'border-box', border: `2px solid ${INK}`, background: SHEET}}/>
    <Text data-browser-sentence x={172} y={y + 293} size={34}>{page.sentences[selected]}</Text>
    {clickCue !== undefined && frame >= clickCue && frame < clickCue + 24 && <div data-click style={{
      ...pos(292 + 68 - 30 * (1 + amount(frame, clickCue, 24)), y + 234 - 30 * (1 + amount(frame, clickCue, 24)),
        60 * (1 + amount(frame, clickCue, 24)), 60 * (1 + amount(frame, clickCue, 24))),
      borderRadius: '50%', border: `4px solid ${RUST}`, opacity: 1 - amount(frame, clickCue, 24)}}/>}
    {mark && (() => {
      const [x, dy, width, height] = BROWSER_PARTS[mark];
      return <div data-browser-mark={mark} style={{...pos(x, y + dy - 4, width, height), boxSizing: 'border-box',
        border: `4px solid ${RUST}`, borderRadius: 8, opacity: amount(frame, markCue)}}/>;
    })()}
  </div>;
}

function latest(frame, cues, names) {
  return names.filter(name => frame >= cues[name]).at(-1);
}

function BrowserTour({page, frame, cues}) {
  const beforeClick = frame < cues.click;
  const target = latest(frame, cues, ['nav', 'title', 'tabs', 'newText']);
  const markMap = {nav: 'nav', title: 'title', tabs: 'tabs', newText: 'panel'};
  return <>
    <Text x={112} y={396} size={34} color={GREEN} bold>选中新版</Text>
    <Browser y={452} page={page} selected={0} frame={frame}
      mark={beforeClick && target ? markMap[target] : undefined} markCue={target ? cues[target] : 0}/>
    {frame >= cues.click && <div data-old-tab-state style={enter(frame, cues.click)}>
      <Text x={112} y={896} size={34} color={GREEN} bold>点一下旧版</Text>
      <Browser y={952} page={page} selected={1} frame={frame} clickCue={cues.click}
        mark="panel" markCue={cues.click + 6}/>
    </div>}
    {frame >= cues.recap && <Text data-recap x={112} y={1400} size={36} color={MUTED} style={enter(frame, cues.recap)}>
      两句都是前几课见过的原句
    </Text>}
  </>;
}

function Prediction({page, frame, cues}) {
  const steps = [['noClick', '不点按钮'], ['strip', '去掉全部标签'], ['text', '只留文字']];
  return <>
    <Text x={112} y={396} size={34} color={GREEN} bold>浏览器 · 切回新版</Text>
    <Browser y={452} page={page} selected={0} frame={frame}/>
    {frame >= cues.read && <div style={enter(frame, cues.read)}>
      <Text x={112} y={896} size={34} color={GREEN} bold>程序的读法</Text>
      <Text data-method x={112} y={954} size={40} bold>
        {steps.map(([cue, label], i) => <span key={cue} style={{opacity: frame >= cues[cue] ? 1 : 0.18}}>
          {(i ? ' · ' : '') + label}
        </span>)}
      </Text>
      <Card y={1060} height={300} title="读出来的文字 · 实测" fill={SOFT}>
        {frame >= cues.question && <Text data-prediction-question x={142} y={1150} size={80} color={RUST} bold>？</Text>}
      </Card>
    </div>}
    {frame >= cues.question && <Text data-question x={112} y={1410} size={46} bold style={enter(frame, cues.question)}>
      有旧版那句话吗？
    </Text>}
  </>;
}

function AllText({page, frame, cues}) {
  const lines = page.allText;
  const [newSentence, oldSentence] = page.sentences;
  const tail = lines.length - 3;
  const cueFor = index => index < 4 ? cues.nav : index < 6 ? cues.title : index < 8 ? cues.tabs
    : lines[index] === newSentence ? cues.new : lines[index] === oldSentence ? cues.old : cues.tail;
  return <Card y={398} height={1150} title="去掉标签后的全部文字 · 实测" right={`${lines.length} 行`} fill={SOFT}>
    {lines.map((line, index) => {
      const cue = cueFor(index);
      if (frame < cue) return null;
      const isOld = line === oldSentence;
      const quiet = index < 4 || index >= tail;
      return <div key={index} data-output-line={index + 1} style={isOld ? undefined : enter(frame, cue)}>
        {isOld && <div data-old-highlight style={{...pos(196, 476 + index * 80, 752, 60), borderRadius: 8, background: WARM}}/>}
        <Text x={142} y={486 + index * 80} size={28} color={FAINT} bold>{String(index + 1).padStart(2, '0')}</Text>
        <Text x={210} y={482 + index * 80} width={740} size={36} bold={line === newSentence || isOld}
          color={isOld ? RUST : quiet ? FAINT : INK}>{line}</Text>
      </div>;
    })}
  </Card>;
}

export default function Visuals({shot, events: cues, page}) {
  const frame = useCurrentFrame();
  return <div data-shot-visuals={shot} style={{...pos(0, 0, 1080, 1920), fontFamily: FONT, color: INK}}>
    {shot === 3 && <BrowserTour page={page} frame={frame} cues={cues}/>}
    {shot === 4 && <Prediction page={page} frame={frame} cues={cues}/>}
    {shot === 5 && <AllText page={page} frame={frame} cues={cues}/>}
  </div>;
}
