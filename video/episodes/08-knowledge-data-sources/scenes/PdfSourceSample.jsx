import React from 'react';
import {AbsoluteFill, Img, useCurrentFrame} from 'remotion';
import {DepthGrid} from '../../03-cosine-similarity/edition2/DepthGrid';

/**
 * 第08课已审07—10镜：同源B → 两份完整原页 → 无OCR预测 → 实测揭晓。
 * 1080×1920 / 30fps；沿用系列暖纸、黑色透视网格与宋体标题，不另配音乐。
 * 根合成提供声音、真实时标和素材。本组件不注册合成，也不载入音频。
 *
 * timing: {fps, durationInFrames, shots:[{id,from,to,title,section}],
 *   captions:[{from,to,lines:string[]}], events:{quote,formats,originals,method,
 *   noOcr,question,pauseStart,pauseEnd,textResult,imageResult,caveat}}
 * source: {id,title,quote,creator,version,position}
 * counts: {text,image} — 来自本课实际提取记录；不是在画面中重新计算的字数。
 * assets: {pdfText,pdfImage} — 可直接传给 Remotion Img 的两张完整原页 URL。
 * 所有 from / to / events 均为样片绝对帧，to 不含；不要套逐镜归零的 Sequence。
 */

const INK = '#203c34';
const GREEN = '#17685c';
const RUST = '#a54024';
const MUTED = '#52695f';
const LINE = '#c9d3c4';
const PAPER = '#faf5e9';
const SHEET = '#fffcf4';
const SOFT = '#eef2e9';
const SANS = '"Hiragino Sans GB", "PingFang SC", sans-serif';
const SERIF = '"Songti SC", "Songti TC", "STSong", serif';
const at = (left, top, width, height) => ({position: 'absolute', left, top, width, height});
const surface = {background: SHEET, border: '2px solid ' + LINE,
  borderRadius: 15, boxSizing: 'border-box'};
const clamp01 = value => Math.max(0, Math.min(1, value));

// 只规定短强调的运动长度；内容起点全部由根合成的音轨事件帧决定。
function progress(frame, cue, fps, seconds = 0.28) {
  const t = clamp01((frame - cue) / Math.max(1, Math.round(fps * seconds)));
  return 1 - (1 - t) ** 3;
}

// 固定纸卡内缩字号而非截字；关键条件永远保持一个完整行盒。
function fitFont(text, width, preferred) {
  const ems = Array.from(String(text)).reduce((sum, c) =>
    sum + (/[^\x00-\x7f]/u.test(c) ? 1 : 0.63), 0);
  return Math.min(preferred, Math.floor(width / Math.max(1, ems) * 0.985));
}

function Text({x, y, width, size, color = INK, bold = false, children,
  align = 'left', style = {}, ...props}) {
  return <div {...props} style={{...at(x, y, width), fontSize: size, lineHeight: 1.36,
    fontWeight: bold ? 680 : 450, color, textAlign: align, ...style}}>{children}</div>;
}

function quoteLines(quote) {
  const text = String(quote).replace(/\s*\n\s*/gu, '');
  const comma = text.indexOf('，');
  return comma < 0 ? [text] : [text.slice(0, comma + 1), text.slice(comma + 1)];
}

function PdfIcon() {
  return <svg aria-hidden="true" width="96" height="128" viewBox="0 0 96 128">
    <path d="M2 2 H65 L94 31 V126 H2 Z" fill={PAPER} stroke={LINE} strokeWidth="3"/>
    <path d="M65 2 V31 H94" fill="none" stroke={LINE} strokeWidth="3"/>
    <text x="48" y="85" textAnchor="middle" fill={GREEN}
      fontFamily={SANS} fontSize="30" fontWeight="700">PDF</text>
  </svg>;
}

function SourceOverview({active, frame, fps, events, source}) {
  if (!active) return null;
  const showQuote = frame >= events.quote;
  const showFormats = frame >= events.formats;
  const quoteAmount = progress(frame, events.quote, fps);
  const splitAmount = progress(frame, events.formats, fps, 0.36);
  const lines = quoteLines(source.quote);
  const quoteSize = Math.min(...lines.map(line => fitFont(line, 768, 44)));
  const metadata = [source.creator, source.version, source.position].filter(Boolean).join(' · ');
  return <div data-shot-content="7">
    <div style={{...at(128, 450, 824, 350), ...surface}}/>
    <Text x={156} y={477} width={768} size={32} color={MUTED}>
      本次唯一来源 {source.id} · 虚构教学资料
    </Text>
    <Text x={156} y={540} width={768} size={fitFont(source.title, 768, 44)} bold>
      {source.title}
    </Text>
    {showQuote && <div data-source-quote style={{...at(156, 622, 768),
      fontSize: quoteSize, lineHeight: 1.4}}>
      {lines.map((line, index) => <div key={index} style={{whiteSpace: 'nowrap'}}>
        <span style={{position: 'relative', display: 'inline-block'}}>
          {index === lines.length - 1 && <span aria-hidden="true" style={{
            position: 'absolute', left: 0, right: 0, bottom: 2, height: 5,
            background: GREEN, opacity: 0.56, transformOrigin: 'left center',
            transform: 'scaleX(' + quoteAmount + ')'}}/>}
          <span style={{position: 'relative'}}>{line}</span>
        </span>
      </div>)}
    </div>}
    {showFormats && <>
      <svg aria-hidden="true" style={at(0, 0, 1080, 1920)} viewBox="0 0 1080 1920">
        {[318, 762].map(x => <g key={x} style={{transformOrigin: x + 'px 812px',
          transform: 'scaleY(' + splitAmount + ')'}}>
          <path d={'M' + x + ' 812 V972'} fill="none" stroke={GREEN} strokeWidth="4"/>
          <path d={'M' + (x - 10) + ' 964 L' + x + ' 978 L' + (x + 10) + ' 964'}
            fill="none" stroke={GREEN} strokeWidth="4" strokeLinejoin="round"/>
        </g>)}
      </svg>
      <Text x={369} y={847} width={342} size={38} color={GREEN} bold align="center">
        同一句原文
      </Text>
      <Text x={365} y={909} width={350} size={30} color={MUTED} align="center">
        本次做成两份 PDF
      </Text>
      {[false, true].map((image, index) => <div key={image ? 'image' : 'text'}
        data-representation={image ? 'image' : 'text'}
        style={{...at(index === 0 ? 128 : 572, 1010, 380, 324), ...surface,
          opacity: 0.78 + 0.22 * splitAmount}}>
        <div style={at(140, 30, 96, 128)}><PdfIcon/></div>
        <Text x={12} y={184} width={352} size={38} bold align="center">
          {source.id} · {image ? '纯图像' : '文字层'}
        </Text>
        <Text x={12} y={248} width={352} size={30} color={MUTED} align="center">
          {image ? '模拟扫描页' : '保留可提取文字'}
        </Text>
      </div>)}
    </>}
    <div style={{...at(128, 1437, 824), borderTop: '2px solid ' + LINE}}/>
    <Text x={128} y={1455} width={824} size={32} color={MUTED}>
      虚构教学资料 · 同源内容的两份表示
    </Text>
    {metadata && <Text x={128} y={1508} width={824} size={25} color={MUTED}
      style={{lineHeight: 1.35}}>{metadata}</Text>}
  </div>;
}

function MethodPanel({shotId, frame, fps, events, source, textShown}) {
  if (shotId < 8) return null;
  const methodShown = frame >= events.method;
  const noOcrShown = frame >= events.noOcr;
  const resultAmount = progress(frame, events.textResult, fps);
  return <div data-reading-panel style={{...at(116, 420, 848, 136),
    ...surface, background: SOFT}}>
    {shotId === 8 ? <>
      <Text x={22} y={12} width={800} size={36} color={GREEN} bold>
        同一句原文，保存形态不同
      </Text>
      <Text x={22} y={73} width={800} size={32} color={MUTED}>
        两份均为 {source.id} · 虚构教学资料
      </Text>
    </> : shotId === 9 ? <>
      {methodShown && <Text data-method x={22} y={12} width={800} size={36} color={GREEN} bold>
        只取文件里已有的文字
      </Text>}
      {noOcrShown && <Text data-no-ocr x={22} y={73} width={800} size={32} color={RUST} bold>
        不识别图片里的字 · 不调用 OCR
      </Text>}
    </> : <>
      <Text x={22} y={12} width={800} size={36} color={GREEN} bold>
        本次输出 · 只取已有文字
      </Text>
      {textShown && <Text data-result-quote x={22} y={73} width={800}
        size={fitFont(source.quote, 800, 36)}
        style={{whiteSpace: 'nowrap', opacity: 0.84 + 0.16 * resultAmount}}>
        {source.quote}
      </Text>}
    </>}
  </div>;
}

/** 三镜只有卡头文字改变；原页不裁切、不平移、不重绘，也不因揭晓而缩小。 */
function OriginalPages({active, source, assets, textShown, imageShown, frame, fps, events}) {
  if (!active) return null;
  return <div data-original-pages>
    {[false, true].map(image => {
      const top = image ? 1035 : 615;
      const shown = image ? imageShown : textShown;
      const cue = image ? events.imageResult : events.textResult;
      const color = image ? RUST : GREEN;
      return <div key={image ? 'image' : 'text'} data-page-card={image ? 'image' : 'text'}>
        <div style={{...at(116, top, 848, 390), ...surface}}/>
        <Text x={140} y={top + 12} width={image ? 590 : 470} size={image ? 32 : 34} bold
          style={{whiteSpace: 'nowrap'}}>
          {source.id} · {image ? '纯图像 · 模拟扫描页' : '文字层'}
        </Text>
        <Text data-page-status={shown ? (image ? 'image-result' : 'text-result') : 'original'}
          x={724} y={top + 12} width={216} size={shown ? 34 : 32}
          color={shown ? color : MUTED} bold={shown} align="right"
          style={{whiteSpace: 'nowrap', opacity: shown
            ? 0.84 + 0.16 * progress(frame, cue, fps) : 1}}>
          {shown ? (image ? '未取到文字' : '取出完整原句') : '原页'}
        </Text>
        <Img data-pdf-page={image ? 'image' : 'text'}
          src={image ? assets.pdfImage : assets.pdfText}
          alt={source.id + (image ? ' · 纯图像 PDF 完整原页，模拟扫描页' : ' · 文字层 PDF 完整原页')}
          style={{...at(128, top + 60, 824, 330), objectFit: 'contain', background: '#fff'}}/>
      </div>;
    })}
  </div>;
}

function PageNotes({shotId, frame, fps, events, counts, imageShown, textShown}) {
  if (shotId < 8) return null;
  const questionShown = shotId === 9 && frame >= Math.max(events.method, events.noOcr, events.question);
  const caveatShown = shotId === 10 && imageShown && frame >= events.caveat;
  // 两项主结果先出现，数字才作为次级核验注释出现；不把 null 画成空白原页。
  const countsCue = Math.max(events.textResult, events.imageResult) + Math.max(1, Math.round(fps * 0.28));
  const countsShown = shotId === 10 && textShown && imageShown && frame >= countsCue;
  return <div data-page-notes>
    <div style={{...at(128, 1445, 824), borderTop: '2px solid ' + LINE}}/>
    {questionShown ? <>
      <Text data-prediction-question x={128} y={1455} width={824} size={38} color={GREEN} bold>
        两份都能取出原句吗？
      </Text>
      <Text x={128} y={1512} width={824} size={27} color={MUTED}>
        纯图像页由原页栅格化，非真实扫描件。
      </Text>
    </> : <Text data-result-caveat={caveatShown ? 'visible' : undefined}
      x={128} y={1455} width={824} size={32} color={caveatShown ? INK : MUTED}>
      {caveatShown ? '页面有内容；当前方法未识别图片里的字。'
        : '纯图像页由原页栅格化，非真实扫描件。'}
    </Text>}
    {countsShown && <Text data-result-counts x={128} y={1505} width={824}
      size={fitFont('去空白字符数（含标点）：文字层 ' + counts.text + ' / 纯图像 ' + counts.image, 824, 30)}
      color={MUTED} style={{whiteSpace: 'nowrap'}}>
      去空白字符数（含标点）：文字层 {counts.text} / 纯图像 {counts.image}
    </Text>}
  </div>;
}

function captionAtFrame(frame, timing) {
  const {captions, events} = timing;
  const active = captions.find(c => frame >= c.from && frame < c.to);
  if (frame >= events.pauseStart && frame < events.pauseEnd) {
    // 用供应的最后一条问句字幕延续读屏；不硬编码、重写或提前带出揭晓字幕。
    const questionCaption = captions.filter(c => c.from <= events.pauseStart && c.to > events.question)
      .sort((a, b) => b.from - a.from)[0];
    return questionCaption || active;
  }
  return active;
}

function Caption({caption}) {
  const lines = caption?.lines || [];
  const size = lines.length ? Math.min(...lines.map(line => fitFont(line, 924, 44))) : 44;
  return <div data-caption style={{...at(74, 1623, 932, 195), display: 'flex',
    flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
    textAlign: 'center', color: '#fff9eb', fontSize: size, lineHeight: 1.48}}>
    {lines.map((line, index) => <div key={index} style={{whiteSpace: 'nowrap'}}>{line}</div>)}
  </div>;
}

export default function PdfSourceSample({timing, source, counts, assets}) {
  const frame = useCurrentFrame();
  const {fps, events} = timing;
  const shot = timing.shots.find(s => frame >= s.from && frame < s.to);
  // 不偷偷回落到最后一镜，以免错误的区间在预测停顿时提前泄露结果。
  if (!shot) throw new Error('PdfSourceSample: timing.shots 未覆盖样片帧 ' + frame);
  const inReveal = shot.id === 10 && frame >= events.pauseEnd;
  const textShown = inReveal && frame >= events.textResult;
  const imageShown = inReveal && frame >= events.imageResult;
  const caption = captionAtFrame(frame, timing);
  return <AbsoluteFill data-pdf-source-sample data-shot={shot.id}
    style={{fontFamily: SANS, color: INK, fontVariantNumeric: 'tabular-nums', background: '#141a19'}}>
    {/* 保持一次挂载，并始终使用样片绝对帧；任何切镜和停顿都不重置网格。 */}
    <DepthGrid frame={frame} fps={fps} opacity={0.48}/>
    <div style={{...at(46, 45, 978, 1543), background: PAPER, borderRadius: 13,
      boxShadow: '5px 9px 0 #0d1712', border: '2px solid #dfdcca', boxSizing: 'border-box'}}/>
    <div style={{...at(90, 80), fontFamily: 'Georgia, serif', fontWeight: 700, fontSize: 55}}>Knowly</div>
    <div style={{...at(322, 116, 251), borderTop: '2px solid ' + LINE}}/>
    <div style={{...at(580, 94, 399), textAlign: 'right', fontSize: 30, color: MUTED, fontWeight: 650}}>
      知识库实战学习  /  第 08 课
    </div>
    <Text x={92} y={181} width={896} size={34} color={GREEN} bold>{shot.section}</Text>
    <div style={{...at(88, 238, 914), fontFamily: SERIF, fontWeight: 700,
      fontSize: fitFont(shot.title, 914, 72), whiteSpace: 'nowrap'}}>{shot.title}</div>
    <div style={{...at(93, 351, 132, 6), background: RUST}}/>
    <SourceOverview active={shot.id === 7} frame={frame} fps={fps} events={events} source={source}/>
    <MethodPanel shotId={shot.id} frame={frame} fps={fps} events={events} source={source}
      textShown={textShown}/>
    <OriginalPages active={shot.id >= 8 && frame >= events.originals} source={source} assets={assets}
      textShown={textShown} imageShown={imageShown} frame={frame} fps={fps} events={events}/>
    <PageNotes shotId={shot.id} frame={frame} fps={fps} events={events} counts={counts}
      textShown={textShown} imageShown={imageShown}/>
    <Caption caption={caption}/>
    <div style={{...at(90, 1844, 899), borderTop: '2px solid #536457'}}/>
    <div style={{...at(790, 1861, 193), textAlign: 'right', color: '#d1dccb', fontSize: 27}}>
      {String(shot.id).padStart(2, '0')} / 26
    </div>
  </AbsoluteFill>;
}
