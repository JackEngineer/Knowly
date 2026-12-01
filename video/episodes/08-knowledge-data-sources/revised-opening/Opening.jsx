import React from 'react';
import {Img, useCurrentFrame} from 'remotion';
import LessonPaper from '../../06-tokens-and-context-window/scenes/LessonPaper';
import experiment from '../../../../lessons/08-knowledge-data-sources/实验/实验输出.json';
import boards from '../../../../lessons/08-knowledge-data-sources/分镜/重审版/镜头数据.json';
import StorageComparison from './StorageComparison';
import extractedImage from '../../../../lessons/08-knowledge-data-sources/实验/图片核验/图像对象.png';
import {imageInsertion, markerProgress, pageFold} from './motion-effects.mjs';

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

function PageCrop({src}) {
  return <div style={{...at(0, 0, '100%', '100%'), overflow: 'hidden', background: '#fff'}}>
    <Img src={src} alt="《新版说明》第一页的两行原文"
      style={{...at(-18, -161, 1524, 609.6), maxWidth: 'none'}}/>
  </div>;
}

function SourcePicture({elapsed, original}) {
  const fold = pageFold(elapsed);
  const clipPath = fold.phase === 'turn'
    ? 'polygon(' + fold.rest.map(([x, y]) => x * 100 / 539 + '% ' + y * 100 / 208 + '%').join(', ') + ')'
    : undefined;
  return <div data-page-curl={fold.phase} style={{...at(0, 0, '100%', '100%'), overflow: 'hidden'}}>
    <Img src={extractedImage} style={at(0, 0, '100%', '100%')}/>
    {(fold.phase === 'before' || (fold.phase === 'turn' && fold.rest.length >= 3)) &&
      <Img src={original} style={{...at(0, 0, '100%', '100%'), clipPath}}/>}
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

function ImageIcon() {
  return <svg viewBox="0 0 49 39" width="43" height="36" fill="none" aria-hidden="true">
    <rect x="2" y="2" width="45" height="35" rx="5" stroke="currentColor" strokeWidth="3"/>
    <circle cx="15" cy="13" r="4" fill="currentColor"/>
    <path d="m5 32 13-12 7 6 8-11 12 16" stroke="currentColor" strokeWidth="3"/>
  </svg>;
}

function BuildImagePdf({elapsed, original}) {
  const inserted = imageInsertion(elapsed);
  const sourceX = 139, targetX = 596, previewY = 731, imageW = 342, imageH = imageW * 0.4;
  const matte = {border: '2px solid #b5bcb3', borderRadius: 7, boxSizing: 'border-box',
    background: '#fff'};
  return <div data-build-image-pdf>
    <Box x={108} y={519} w={864} h={587}/>
    <Text x={139} y={555} w={382} size={40} weight={700}>整页存成图片</Text>
    <Text x={591} y={555} w={369} size={40} weight={700}>放入第二份 PDF</Text>
    <div style={{...at(sourceX - 9, 635, imageW + 18, 249), ...matte}}/>
    <div style={{...at(sourceX - 8, 638, imageW + 16, 73), display: 'flex', alignItems: 'center',
      gap: 13, paddingLeft: 20, boxSizing: 'border-box', background: '#dfede4', color: GREEN,
      fontSize: 36, fontWeight: 650}}><ImageIcon/>图片</div>
    <div style={at(sourceX, previewY, imageW, imageH)}><SourcePicture elapsed={elapsed} original={original}/></div>
    <svg aria-hidden="true" viewBox="0 0 74 46" style={at(504, 753, 68, 44)}>
      <path d="M4 23h57m-17-17 18 17-18 17" fill="none" stroke={RUST} strokeWidth="5"/>
    </svg>
    <svg aria-hidden="true" viewBox="0 0 364 253" style={at(targetX - 11, 633, 364, 253)}>
      <path d="M2 2h312l48 48v201H2z" fill="#f9f4ec" stroke="#977665" strokeWidth="3"/>
      <path d="M314 2v49h48" fill="#ecdbca" stroke="#977665" strokeWidth="3"/>
    </svg>
    <div style={{...at(targetX + 1, 648, 100, 53), background: RUST, borderRadius: 5,
      textAlign: 'center', color: 'white', font: 'bold 34px/53px Arial, sans-serif'}}>PDF</div>
    <div style={{...at(targetX, previewY, imageW, imageH), border: '2px dashed #b7a394',
      boxSizing: 'border-box'}}/>
    {inserted > 0 && <div data-inserted={inserted} style={{
      ...at(sourceX + (targetX - sourceX) * inserted, previewY - 31 * Math.sin(Math.PI * inserted), imageW, imageH),
      background: 'white', outline: '2px solid #ccab92',
      boxShadow: inserted < 1 ? '0 6px 18px #2c271f45' : 'none'}}>
      <Img src={extractedImage} alt="装入第二份 PDF 的整张原图" style={at(0, 0, '100%', '100%')}/>
      <span style={{position: 'absolute', right: 0, bottom: '100%', padding: '1px 9px',
        display: 'flex', alignItems: 'center', gap: 5, borderRadius: '4px 4px 0 0',
        color: GREEN, background: '#dfede4', fontSize: 30, fontWeight: 650}}>
        <ImageIcon/>图片
      </span>
    </div>}
    <div style={{...at(141, 919, 796, 2), background: LINE}}/>
    <Text x={142} y={939} w={695} size={33} color={MUTED}>图片里的字 · 放大看</Text>
    <div style={{...at(141, 998, 799, 80), overflow: 'hidden', background: '#fff'}}>
      <Img src={extractedImage} alt="图片第二行的原句，打开正文需要联网。"
        style={{...at(-98, -322, 1644, 657.6), maxWidth: 'none'}}/>
    </div>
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

function ExtractionCounts({firstReady, second, emptyShown, asked = false}) {
  const values = [
    firstReady ? textRecord.non_whitespace_character_count : '—',
    emptyShown ? imageRecord.non_whitespace_character_count : asked ? '？' : '—',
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
  const asked = second && frame >= events.question;
  const firstResultCue = timing.cues.find(c => c.from < timing.shots[1].from && c.text.includes('程序'));
  const firstReady = frame >= (firstResultCue?.from ?? 0);
  if (second) {
    return <>
      <FileTabs second/>
      <BuildImagePdf original={pages.text} elapsed={(frame - shot.from) / fps}/>
      <Box x={108} y={1136} w={864} h={171} fill={emptyShown ? WARM : SHEET}/>
      <Text x={140} y={1156} w={780} size={36} color={MUTED}>
        {asked ? '同一程序取字 · 未使用图片识字' : '本次读取方式'}
      </Text>
      <Text x={140} y={1210} w={794} size={54} color={emptyShown ? RUST : INK} weight={700}>
        {emptyShown ? '未取到文字' : (asked ? '还能读出来吗？' : '只取文字，未使用图片识字')}
      </Text>
      <ExtractionCounts firstReady={firstReady} second emptyShown={emptyShown} asked={asked}/>
    </>;
  }
  return <>
    <FileTabs second={second}/>
    <Box x={108} y={523} w={864} h={350}/>
    <Text x={134} y={541} w={550} size={36} weight={650}>《新版说明》 · 第 1 页</Text>
    <Text x={740} y={547} w={197} size={30} align="right" color={MUTED}>原页局部</Text>
    <div style={{...at(130, 600, 820, 250), overflow: 'hidden'}}><PageCrop src={pages.text}/></div>
    <svg aria-hidden="true" style={at(518, 890, 44, 71)} viewBox="0 0 44 71">
      <path d="M22 0V63 M11 51 L22 65 L33 51" fill="none" stroke={MUTED} strokeWidth="4"/>
    </svg>
    <Box x={108} y={981} w={864} h={325} fill={SOFT} border="transparent"/>
    <Text x={147} y={1008} w={760} size={37} color={GREEN} weight={700}>这个程序只取 PDF 自带的文字</Text>
    <div style={{...at(146, 1076, 789, 2), background: LINE}}/>
    {firstReady &&
      <FirstResult mark={markerProgress((frame - events.quote) / fps)} emphasized={frame >= events.quote}/>}
    <ExtractionCounts firstReady={firstReady} second={second} emptyShown={emptyShown}/>
  </>;
}

export default function Opening({timing, pages}) {
  const frame = useCurrentFrame();
  const shot = timing.shots.find(s => frame >= s.from && frame < s.to);
  if (!shot) throw new Error('开场样片时间线没有覆盖第 ' + frame + ' 帧');
  const number = Number(shot.id);
  const cue = timing.cues.find(c => frame >= c.from && frame < c.to);
  const heading = number === 2 && frame < timing.events.question ? '第二份是这样做的' : boards[number - 1].title;
  return <LessonPaper frame={frame} fps={timing.fps} shot={number} lessonNumber="08"
    totalShots={12} section="PDF 读取实验" heading={heading} caption={cue?.text ?? ''}>
    <div data-opening-shot={number}>
      {number === 3 ? <StorageComparison frame={frame} timing={timing} pages={pages}/> :
        <Reading shot={shot} frame={frame} timing={timing} pages={pages}/>}
    </div>
  </LessonPaper>;
}
