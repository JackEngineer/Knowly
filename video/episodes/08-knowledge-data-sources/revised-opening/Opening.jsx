import React from 'react';
import {Img, useCurrentFrame} from 'remotion';
import LessonPaper from '../../06-tokens-and-context-window/scenes/LessonPaper';
import experiment from '../../../../lessons/08-knowledge-data-sources/实验/实验输出.json';
import boards from '../../../../lessons/08-knowledge-data-sources/分镜/重审版/镜头数据.json';
import StorageComparison from './StorageComparison';
import {markerProgress, pageFold} from './motion-effects.mjs';

const INK = '#203c34', GREEN = '#17685c', RUST = '#a54024', MUTED = '#52695f';
const LINE = '#c9d3c4', SHEET = '#fffcf4', SOFT = '#eef2e9', WARM = '#f3e4d6';
const [textRecord, imageRecord] = experiment.records;
const [quoteHead, quoteTail] = textRecord.raw_text.split('\n');
const at = (left, top, width, height) => ({position: 'absolute', left, top, width, height});
const points = vertices => vertices.map(([x, y]) => x + ',' + y).join(' ');

function Box({x, y, w, h, fill = SHEET, border = LINE, radius = 16}) {
  return <div style={{...at(x, y, w, h), background: fill, border: '2px solid ' + border,
    borderRadius: radius, boxSizing: 'border-box'}}/>;
}

function Text({x, y, w, size, color = INK, weight = 450, align = 'left', children}) {
  return <div style={{...at(x, y, w), fontSize: size, lineHeight: 1.27, color,
    fontWeight: weight, textAlign: align, whiteSpace: 'nowrap'}}>{children}</div>;
}

function FileBadge({second, selected = true, size = 56}) {
  const tone = selected ? (second ? RUST : GREEN) : MUTED;
  return <span style={{display: 'inline-grid', placeItems: 'center', flexShrink: 0, color: 'white',
    width: size, height: size, background: tone, borderRadius: second ? '50%' : 5,
    fontFamily: 'Arial, sans-serif', fontWeight: 700, fontSize: size * 0.72}}>
    {second ? '2' : '1'}
  </span>;
}

function FileTabs({second}) {
  return <div style={{...at(108, 405, 864, 93), display: 'flex', gap: 18}}>
    {['第一份 PDF', '第二份 PDF'].map((name, index) => {
      const isSecond = index === 1;
      const selected = isSecond === second;
      const tone = isSecond ? RUST : GREEN;
      return <div key={name} style={{display: 'flex', alignItems: 'center', gap: 23, flex: 1,
        paddingLeft: 27, boxSizing: 'border-box', fontSize: 47, fontWeight: selected ? 750 : 450,
        background: selected ? (isSecond ? WARM : SOFT) : SHEET, color: selected ? tone : MUTED,
        border: (selected ? '4px solid ' + tone : '2px solid ' + LINE), borderRadius: 13}}>
        <FileBadge second={isSecond} selected={selected}/>{name}
      </div>;
    })}
  </div>;
}

function PageCrop({src, clipPath}) {
  // 两份原页按完全相同的坐标放大，只裁去原件四周的留白。
  return <div style={{...at(0, 0, '100%', '100%'), overflow: 'hidden', background: '#fff', clipPath}}>
    <Img src={src} alt="《新版说明》第一页的两行原文"
      style={{...at(-18, -161, 1524, 609.6), maxWidth: 'none'}}/>
  </div>;
}

function PageSwap({second, elapsed, pages}) {
  const fold = second ? pageFold(elapsed) : {phase: 'before'};
  const clipPath = fold.phase === 'turn'
    ? 'polygon(' + fold.rest.map(([x, y]) => x * 100 / 539 + '% ' + y * 100 / 208 + '%').join(', ') + ')'
    : undefined;
  return <div data-pdf-page={second ? 'second' : 'first'} data-page-curl={fold.phase}
    style={{...at(130, 600, 820, 250), overflow: 'hidden', background: '#fff'}}>
    {second && <PageCrop src={pages.image}/>}
    {(fold.phase === 'before' || (fold.phase === 'turn' && fold.rest.length >= 3)) &&
      <PageCrop src={pages.text} clipPath={clipPath}/>}
    {fold.phase === 'turn' && <svg aria-hidden="true" viewBox="0 0 539 208"
      preserveAspectRatio="none" style={at(0, 0, '100%', '100%')}>
      <defs>
        <linearGradient id="opening-fold-edge" gradientUnits="userSpaceOnUse"
          x1={fold.shade[0]} y1={fold.shade[1]} x2={fold.shade[2]} y2={fold.shade[3]}>
          <stop offset="0" stopColor="#2b342e" stopOpacity=".35"/>
          <stop offset="1" stopColor="#2b342e" stopOpacity="0"/>
        </linearGradient>
        <filter id="opening-fold-shadow" filterUnits="userSpaceOnUse" x="-20" y="-20" width="580" height="250">
          <feDropShadow dx="4" dy="4" stdDeviation="7" floodColor="#000" floodOpacity=".35"/>
        </filter>
      </defs>
      <polygon points={points(fold.corner)} fill="url(#opening-fold-edge)"/>
      <polygon points={points(fold.flap)} fill="#e6e1d5" filter="url(#opening-fold-shadow)"/>
      <polygon points={points(fold.flap)} fill="none" stroke="white" strokeOpacity=".8" strokeWidth="2"/>
    </svg>}
  </div>;
}

function FirstResult({mark, emphasized}) {
  // 标记在基线之上 8/20 em 起笔，高 11/20 em，始终绘在文字后方。
  const size = 62, baseline = 68, width = quoteTail.length * size;
  return <div data-reading-result="text">
    <Text x={145} y={1110} w={786} size={48}>{quoteHead}</Text>
    <svg aria-label={quoteTail} style={at(145, 1187, 785, 93)} viewBox="0 0 785 93">
      <rect data-marker-width={mark} x={0} y={baseline - size * 8 / 20}
        width={width * mark} height={size * 11 / 20} fill="#c5dfb6"/>
      <text x={0} y={baseline} fontSize={size} fontWeight={700}
        fill={emphasized ? GREEN : INK} textLength={width} lengthAdjust="spacingAndGlyphs">{quoteTail}</text>
    </svg>
  </div>;
}

function ExtractionCounts({firstReady, second, emptyShown}) {
  const values = [
    firstReady ? textRecord.non_whitespace_character_count : '—',
    emptyShown ? imageRecord.non_whitespace_character_count : second ? '？' : '—',
  ];
  return <div data-extraction-counts style={at(108, 1348, 864, 189)}>
    <div style={{fontSize: 31, lineHeight: 1.4, color: MUTED}}>取出的字符数（含标点，不计空白）</div>
    <div style={{display: 'flex', gap: 22, marginTop: 11}}>
      {values.map((value, i) => <div key={i} style={{flex: 1, display: 'flex', gap: 17,
        alignItems: 'center', boxSizing: 'border-box', padding: '7px 22px', borderTop: '2px solid ' + LINE}}>
        <FileBadge second={i === 1} selected={i === 0 || second} size={44}/>
        <span style={{fontSize: 38, color: INK}}>{i === 0 ? '第一份' : '第二份'}</span>
        <strong style={{marginLeft: 'auto', fontFamily: 'Arial, sans-serif', fontSize: 69,
          lineHeight: 1.18, color: i === 0 && firstReady ? GREEN : emptyShown ? RUST : MUTED}}>{value}</strong>
      </div>)}
    </div>
  </div>;
}

function Reading({shot, frame, timing, pages}) {
  const second = Number(shot.id) === 2;
  const {events, fps} = timing;
  const emptyShown = second && frame >= events.empty;
  const firstResultCue = timing.cues.find(c => c.from < timing.shots[1].from && c.text.includes('程序'));
  const firstReady = frame >= (firstResultCue?.from ?? 0);
  const tone = emptyShown ? RUST : second ? MUTED : GREEN;
  return <>
    <FileTabs second={second}/>
    <Box x={108} y={523} w={864} h={350}/>
    <Text x={134} y={541} w={550} size={36} weight={650}>《新版说明》 · 第 1 页</Text>
    <Text x={740} y={547} w={197} size={30} align="right" color={MUTED}>原页局部</Text>
    <PageSwap second={second} elapsed={(frame - shot.from) / fps} pages={pages}/>
    <svg aria-hidden="true" style={at(518, 890, 44, 71)} viewBox="0 0 44 71">
      <path d="M22 0V63 M11 51 L22 65 L33 51" fill="none" stroke={MUTED} strokeWidth="4"/>
    </svg>
    <Box x={108} y={981} w={864} h={325} fill={emptyShown ? WARM : second ? SHEET : SOFT}
      border={second && !emptyShown ? LINE : 'transparent'}/>
    <Text x={147} y={1008} w={760} size={37} color={tone} weight={700}>同一程序取出的文字</Text>
    <div style={{...at(146, 1076, 789, 2), background: LINE}}/>
    {!second && firstReady &&
      <FirstResult mark={markerProgress((frame - events.quote) / fps)} emphasized={frame >= events.quote}/>}
    {second && (emptyShown ? <div data-reading-result="empty">
      <Text x={145} y={1111} w={770} size={75} color={RUST} weight={700}>未取到文字</Text>
      <Text x={148} y={1222} w={765} size={36} color={MUTED}>上面那句话，人眼依然看得见。</Text>
    </div> : <div data-reading-result="pending">
      <Text x={147} y={1091} w={740} size={83} color={MUTED}>？</Text>
      {frame >= events.question && <Text x={147} y={1222} w={760} size={38} color={MUTED}>还能读出来吗？</Text>}
    </div>)}
    <ExtractionCounts firstReady={firstReady} second={second} emptyShown={emptyShown}/>
  </>;
}

export default function Opening({timing, pages}) {
  const frame = useCurrentFrame();
  const shot = timing.shots.find(s => frame >= s.from && frame < s.to);
  if (!shot) throw new Error('开场样片时间线没有覆盖第 ' + frame + ' 帧');
  const number = Number(shot.id);
  const cue = timing.cues.find(c => frame >= c.from && frame < c.to);
  return <LessonPaper frame={frame} fps={timing.fps} shot={number} lessonNumber="08"
    totalShots={12} section="PDF 读取实验" heading={boards[number - 1].title} caption={cue?.text ?? ''}>
    <div data-opening-shot={number}>
      {number === 3 ? <StorageComparison frame={frame} timing={timing} pages={pages}/> :
        <Reading shot={shot} frame={frame} timing={timing} pages={pages}/>}
    </div>
  </LessonPaper>;
}
