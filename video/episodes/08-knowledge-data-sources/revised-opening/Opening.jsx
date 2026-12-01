import React from 'react';
import {Img, useCurrentFrame} from 'remotion';
import LessonPaper from '../../06-tokens-and-context-window/scenes/LessonPaper';
import experiment from '../../../../lessons/08-knowledge-data-sources/实验/实验输出.json';
import boards from '../../../../lessons/08-knowledge-data-sources/分镜/重审版/镜头数据.json';
import {magnification, markerProgress, pageFold} from './motion-effects.mjs';

const INK = '#203c34', GREEN = '#17685c', RUST = '#a54024', MUTED = '#52695f';
const LINE = '#c9d3c4', SHEET = '#fffcf4', SOFT = '#eef2e9', WARM = '#f3e4d6';
const [quoteHead, quoteTail] = experiment.records[0].raw_text.split('\n');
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

function PageSwap({second, elapsed, pages}) {
  const fold = second ? pageFold(elapsed) : {phase: 'before'};
  const fullPage = {...at(0, 0, '100%', '100%'), objectFit: 'contain', background: '#fff'};
  const clipPath = fold.phase === 'turn'
    ? 'polygon(' + fold.rest.map(([x, y]) => x * 100 / 539 + '% ' + y * 100 / 208 + '%').join(', ') + ')'
    : undefined;
  return <div data-pdf-page={second ? 'second' : 'first'} data-page-curl={fold.phase}
    style={{...at(122, 536, 836, 334), overflow: 'hidden', background: '#fff'}}>
    {second && <Img src={pages.image} alt="第二份 PDF 的完整原页" style={fullPage}/>}
    {(fold.phase === 'before' || (fold.phase === 'turn' && fold.rest.length >= 3)) &&
      <Img src={pages.text} alt="第一份 PDF 的完整原页" style={{...fullPage, clipPath}}/>}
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
    <Text x={145} y={1195} w={786} size={48}>{quoteHead}</Text>
    <svg aria-label={quoteTail} style={at(145, 1290, 785, 93)} viewBox="0 0 785 93">
      <rect data-marker-width={mark} x={0} y={baseline - size * 8 / 20}
        width={width * mark} height={size * 11 / 20} fill="#c5dfb6"/>
      <text x={0} y={baseline} fontSize={size} fontWeight={700}
        fill={emphasized ? GREEN : INK} textLength={width} lengthAdjust="spacingAndGlyphs">{quoteTail}</text>
    </svg>
  </div>;
}

function Reading({shot, frame, timing, pages}) {
  const second = Number(shot.id) === 2;
  const {events, fps} = timing;
  const emptyShown = second && frame >= events.empty;
  const tone = emptyShown ? RUST : second ? MUTED : GREEN;
  // “你看”若单独成句，维持问号到“一个字”真正起音的那一帧。
  const cueForResult = timing.cues.find(c => c.from < timing.shots[1].from && c.text.includes('程序'));
  return <>
    <Box x={108} y={458} w={864} h={422}/>
    <Text x={134} y={478} w={573} size={37} weight={700}>{second ? '第二份 PDF' : '第一份 PDF'}</Text>
    <Text x={771} y={485} w={170} size={30} align="right" color={MUTED}>原页</Text>
    <PageSwap second={second} elapsed={(frame - shot.from) / fps} pages={pages}/>
    <svg aria-hidden="true" style={at(517, 908, 46, 98)} viewBox="0 0 46 98">
      <path d="M23 0V89 M12 76 L23 92 L34 76" fill="none" stroke={MUTED} strokeWidth="3.5"/>
    </svg>
    <Box x={108} y={1032} w={864} h={390} fill={emptyShown ? WARM : second ? SHEET : SOFT}
      border={second && !emptyShown ? LINE : 'transparent'}/>
    <Text x={147} y={1068} w={760} size={32} color={tone} weight={700}>程序取出的文字</Text>
    <div style={{...at(146, 1141, 789, 2), background: LINE}}/>
    {!second && frame >= (cueForResult?.from ?? shot.from) &&
      <FirstResult mark={markerProgress((frame - events.quote) / fps)} emphasized={frame >= events.quote}/>}
    {second && (emptyShown ? <div data-reading-result="empty">
      <Text x={145} y={1200} w={770} size={73} color={RUST} weight={700}>未取到文字</Text>
      <Text x={147} y={1335} w={765} size={37} color={MUTED}>原页上仍能看到这句话。</Text>
    </div> : <div data-reading-result="pending">
      <Text x={147} y={1198} w={740} size={84} color={MUTED}>？</Text>
      {frame >= events.question && <Text x={147} y={1335} w={760} size={37} color={MUTED}>还能读出来吗？</Text>}
    </div>)}
  </>;
}

function PixelDetail({page, seconds}) {
  // 真实 1200×480 栅格页第一个字的采样中心；终点等于分镜的 36×36 像素窗口。
  const cx = 100, cy = 180, endZoom = 8 / 2.2;
  const sampleSize = 36 * endZoom / magnification(seconds);
  const scale = 155 / sampleSize;
  const pageScale = 552 / 1200;
  return <>
    <div style={{...at(140 + (cx - sampleSize / 2) * pageScale,
      1151 + (cy - sampleSize / 2) * pageScale, sampleSize * pageScale, sampleSize * pageScale),
      border: '2px solid ' + RUST, boxSizing: 'border-box'}}/>
    <Text x={744} y={1152} w={185} size={29} align="center" color={MUTED}>局部放大</Text>
    <Box x={737} y={1202} w={175} h={176} radius={5} fill={SOFT}/>
    <div data-pixel-detail style={{...at(747, 1212, 155, 155), overflow: 'hidden', background: 'white'}}>
      <Img src={page} alt="取自第二份 PDF 的原始字形像素"
        style={{...at(77.5 - cx * scale, 77.5 - cy * scale, 1200 * scale, 480 * scale),
          imageRendering: 'pixelated', maxWidth: 'none'}}/>
    </div>
  </>;
}

function Storage({frame, timing, pages}) {
  const textReady = frame >= timing.events.textStored;
  const imageReady = frame >= timing.events.imageStored;
  return <>
    <Box x={108} y={449} w={864} h={432} fill={textReady ? SOFT : SHEET} border={textReady ? SOFT : LINE}/>
    <Text x={145} y={480} w={760} size={32} color={GREEN} weight={700}>第一份 PDF</Text>
    {textReady ? <div data-storage="text">
      <Text x={145} y={552} w={775} size={63} weight={700}>按文字保存</Text>
      <Box x={148} y={709} w={761} h={99} radius={8}/>
      <div style={{...at(176, 725, 705), fontSize: 47, lineHeight: 1.3, color: GREEN}}>
        {quoteTail}<span aria-hidden="true" style={{borderRight: '3px solid ' + GREEN}}/>
      </div>
    </div> : <Img src={pages.text} alt="第一份 PDF 原页" style={{...at(145, 565, 672, 262), objectFit: 'contain'}}/>}
    <Box x={108} y={938} w={864} h={477}/>
    <Text x={145} y={967} w={760} size={32} color={imageReady ? RUST : MUTED} weight={700}>第二份 PDF</Text>
    {imageReady ? <div data-storage="image">
      <Text x={145} y={1038} w={778} size={63} weight={700}>整页存成图片</Text>
      <Box x={138} y={1149} w={556} h={224} radius={4}/>
      <Img src={pages.image} alt="第二份 PDF 完整原页" style={at(140, 1151, 552, 221)}/>
      <PixelDetail page={pages.image} seconds={(frame - timing.events.imageStored) / timing.fps}/>
    </div> : <Img src={pages.image} alt="第二份 PDF 原页" style={{...at(145, 1054, 672, 268), objectFit: 'contain'}}/>}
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
      {number === 3 ? <Storage frame={frame} timing={timing} pages={pages}/> :
        <Reading shot={shot} frame={frame} timing={timing} pages={pages}/>}
    </div>
  </LessonPaper>;
}
