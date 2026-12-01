import React from 'react';
import {Img} from 'remotion';
import experiment from '../../../../lessons/08-knowledge-data-sources/实验/实验输出.json';
import evidence from '../../../../lessons/08-knowledge-data-sources/实验/图片核验/证据.json';
import extractedImage from '../../../../lessons/08-knowledge-data-sources/实验/图片核验/图像对象.png';
import remainingPage from '../../../../lessons/08-knowledge-data-sources/实验/图片核验/剩余页面.png';
import {magnification} from './motion-effects.mjs';

const ink = '#203c34', teal = '#17685c', rust = '#a54024', muted = '#52695f';
const [textRecord] = experiment.records;
const imageRecord = evidence.records[1];
const line = textRecord.raw_text.split('\n')[1];
const excerpt = line.slice(0, 4);
const at = (left, top, width, height) => ({position: 'absolute', left, top, width, height});
const progress = (value, from, to) => Math.max(0, Math.min(1, (value - from) / (to - from)));

function Panel({number, top, height, revealed, detail, children}) {
  const first = number === 1;
  const accent = first ? teal : rust;
  return <section style={{...at(104, top, 872, height), boxSizing: 'border-box',
    color: ink, background: '#fffcf4', border: '2px solid #cfcec1', borderRadius: 16}}>
    <div style={{...at(28, 24, 61, 61), background: accent, borderRadius: first ? 8 : '50%',
      display: 'grid', placeItems: 'center', color: '#fff', font: 'bold 39px Georgia, serif'}}>{number}</div>
    <div style={{...at(109, 26), fontSize: 42, fontWeight: 700}}>
      {first ? '第一份 PDF' : '第二份 PDF'}
    </div>
    {revealed && <div style={{...at(423, 30, 412), textAlign: 'right', fontWeight: 700,
      fontSize: 39, color: accent}}>{detail}</div>}
    <div style={{...at(31, 104, 806, 2), background: '#d9dacd'}}/>
    {children}
  </section>;
}

function TextExample({seconds}) {
  const size = 57, advance = 59, startX = 53, startY = 194;
  const targetX = 472, targetY = 355;
  const travel = progress(seconds, 0.82, 1.88);
  const eased = travel * travel * (3 - 2 * travel);
  const groupX = startX + (targetX - startX) * eased;
  const groupY = startY + 29 + (targetY - startY - 29) * eased;
  return <svg data-storage="text" viewBox="0 0 868 420" style={at(0, 0, 868, 420)}>
    <text x="40" y="147" fill={muted} fontSize="29">从原句选字</text>
    <rect x="32" y="298" width="804" height="92" rx="12" fill="#e2efe2"/>
    <text x="53" y="356" fill={teal} fontWeight="650" fontSize="36">取出的文字（节选）</text>
    {Array.from(line).map((character, index) => {
      const selected = index < excerpt.length && seconds >= index * 0.15;
      return <g key={index} transform={`translate(${startX + index * advance} ${startY})`}>
        {selected && <rect data-selected-character={character} x="-3" y="-25" width="56" height="69"
          rx="5" fill="#c5e1ce" stroke={teal} strokeWidth="2"/>}
        <text y="29" fontSize={size} fill={selected ? teal : ink} fontWeight={selected ? 700 : 450}>{character}</text>
      </g>;
    })}
    {travel > 0 && <g transform={`translate(${groupX} ${groupY})`}
      stroke="#fffcf4" strokeWidth="5" paintOrder="stroke" fill={teal} fontSize={size} fontWeight="700">
      {Array.from(excerpt).map((character, index) =>
        <text data-copied-character={character} key={index} x={index * advance}>{character}</text>)}
    </g>}
  </svg>;
}

function OriginalPage({src}) {
  return <Img src={src} alt="说明书原页" style={{...at(31, 122, 514, 206), objectFit: 'contain'}}/>;
}

const smooth = value => value * value * (3 - 2 * value);
const paperWidth = 804;
const pageRatio = evidence.image.height / evidence.image.width;
const paperHeight = paperWidth * pageRatio;

function PaperView({src, alt, left, top, width, style}) {
  return <Img src={src} alt={alt} style={{...at(left, top, width, width * pageRatio),
    boxSizing: 'border-box', outline: '2px solid #b9b8a9', background: 'white', ...style}}/>;
}

function ImageDetail({seconds}) {
  // 从取出的 PNG 取景，终点保留第二行从“打”到句号的全部原像素。
  const width = 583, height = 101;
  const scale = width / 411 * magnification(seconds) / (8 / 2.2);
  return <div style={{...at(136, 1374, 810, 118), display: 'flex', alignItems: 'center',
    justifyContent: 'space-between', borderTop: '2px solid #d3d4c8', fontSize: 38, color: muted}}>
    <span>图片局部</span>
    <div style={{width, height, position: 'relative', overflow: 'hidden', background: 'white'}}>
      <Img src={extractedImage} alt="内嵌图片上写着“打开正文需要联网。”"
        style={{...at(width / 2 - 274 * scale, height / 2 - 267 * scale, 1200 * scale, 480 * scale),
          maxWidth: 'none', imageRendering: 'pixelated'}}/>
    </div>
  </div>;
}

function ImageExtraction({original, seconds}) {
  const travel = smooth(progress(seconds, 0.62, 2.32));
  const split = smooth(progress(seconds, 2.57, 3.22));
  const lift = Math.sin(travel * Math.PI);
  const x = 138, y = 563, destinationY = 978, thumbWidth = 380;
  const small = paperWidth - (paperWidth - thumbWidth) * split;
  const beforeOpacity = progress(split, 0.86, 1);
  const info = {fontSize: 38, color: muted, fontWeight: 650};
  return <section data-storage="image">
    <div style={{...at(108, 410, 864, 74), display: 'flex', alignItems: 'center',
      gap: 20, fontSize: 47, fontWeight: 700, color: rust}}>
      <b style={{display:'grid', placeItems:'center', width: 61, height: 61,
        background: rust, borderRadius: '50%', color: 'white', fontSize: 41}}>2</b>
      第二份 PDF
      <span style={{marginLeft: 'auto', fontSize: 39}}>取出内嵌图片</span>
    </div>
    <div style={{...at(136, 499, 400), ...info}}>
      {split > 0 ? '移除前' : 'PDF 第 1 页'}
    </div>
    <div style={{...at(561, 499, 380), ...info, opacity: beforeOpacity}}>移除图片后</div>
    {split > 0 && <div style={{opacity: beforeOpacity}}>
      <PaperView src={original} alt="第二份 PDF 移除图片前的第一页" left={x} top={y} width={thumbWidth}/>
    </div>}
    <PaperView src={remainingPage} alt="从副本移除内嵌图片后实际剩余的空白页"
      left={x + (paperWidth - small)} top={y} width={small}/>
    {split > 0 && <div style={{...at(136, 739, 805, 75), opacity: beforeOpacity,
      fontSize: 40, fontWeight: 650, color: rust}}>图片移走，两行字也一起消失了。</div>}

    <div style={{...at(136, destinationY - 72, 810), display: 'flex', alignItems: 'baseline',
      justifyContent: 'space-between', fontSize: 43, color: rust, fontWeight: 700,
      opacity: progress(seconds, 2.05, 2.38)}}>
      <span>从 PDF 取出的图片</span><span style={{fontSize: 36}}>PNG</span>
    </div>
    <div data-extracted-image style={{...at(x + 23 * lift, y + (destinationY - y) * travel, paperWidth, paperHeight),
      transform: 'rotate(' + (-2.8 * lift) + 'deg)', boxShadow: '0 ' + 14 * lift + 'px ' +
        27 * lift + 'px rgba(69,50,38,' + 0.42 * lift + ')'}}>
      <PaperView src={seconds < 0.62 ? original : extractedImage}
        alt="从第二份 PDF 单独取出的整张图，两行原文一起移动" left={0} top={0} width={paperWidth}
        style={{outlineColor: travel > 0 ? rust : '#b9b8a9'}}/>
    </div>

    {travel === 1 && <div style={{opacity: progress(seconds, 2.32, 2.62)}}>
      <div style={{...at(137, 1314, 807), color: rust, fontSize: 38, fontWeight: 650}}>
        取出 {imageRecord.image_count} 张图片　·　取出 {imageRecord.text_count} 个字符
      </div>
      <ImageDetail seconds={seconds - 2.32}/>
    </div>}
  </section>;
}

export default function StorageComparison({frame, timing, pages}) {
  const textSeconds = (frame - timing.events.textStored) / timing.fps;
  const secondCue = timing.cues.find(cue => cue.text === '第二份把');
  const secondStart = secondCue?.from ?? timing.events.imageStored;
  if (frame >= secondStart) {
    return <ImageExtraction original={pages.image} seconds={(frame - secondStart) / timing.fps}/>;
  }
  return <>
    <Panel number={1} top={446} height={424} detail="存的是文字" revealed={textSeconds >= 0}>
      {textSeconds >= 0 ? <TextExample seconds={textSeconds}/> : <OriginalPage src={pages.text}/>}
    </Panel>
    <Panel number={2} top={911} height={400} revealed={false}>
      <OriginalPage src={pages.image}/>
    </Panel>
  </>;
}
