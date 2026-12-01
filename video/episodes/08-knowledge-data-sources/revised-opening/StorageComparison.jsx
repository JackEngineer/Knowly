import React from 'react';
import {Img} from 'remotion';
import experiment from '../../../../lessons/08-knowledge-data-sources/实验/实验输出.json';
import {magnification} from './motion-effects.mjs';

const ink = '#203c34', teal = '#17685c', rust = '#a54024', muted = '#52695f';
const [textRecord, imageRecord] = experiment.records;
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

function ImageExample({page, seconds}) {
  const width = 514, height = width * 480 / 1200, left = 31, top = 138;
  // 对准实际 1200×480 原图第二行“打开正文”的几何中心，两行正文和完整页边始终保留。
  const centerX = 171, centerY = 267, sampleScale = width / 1200;
  const zoom = magnification(seconds), lensWidth = 259, lensHeight = 116;
  // 镜框内留白，终点的可见原图 x=79..263；“文”最后一笔到 260，“需”从 264 起。
  const lensInset = 14, viewWidth = lensWidth - 2 * lensInset;
  const lensScale = viewWidth / 184 * zoom / (8 / 2.2);
  const centerOnPageX = centerX * sampleScale, centerOnPageY = centerY * sampleScale;
  const spread = progress(seconds, 0, 0.55);
  const frameLeft = (centerOnPageX - 31) * (1 - spread);
  const frameTop = (centerOnPageY - 10) * (1 - spread);
  const frameWidth = 62 + (width - 62) * spread, frameHeight = 20 + (height - 20) * spread;
  return <div data-storage="image">
    <div style={{...at(left, top, width, height), background: '#fff'}}>
      <Img src={page} alt="含有完整两行原文的整张图片" style={at(0, 0, width, height)}/>
      <div data-image-outline style={{...at(frameLeft, frameTop, frameWidth, frameHeight),
        boxSizing: 'border-box', border: '4px solid ' + rust}}>
        {spread === 1 && [[false, false], [true, false], [true, true], [false, true]].map(([right, bottom]) =>
          <i key={String(right) + bottom} style={{position: 'absolute', [right ? 'right' : 'left']: -8,
            [bottom ? 'bottom' : 'top']: -8, width: 12, height: 12, background: rust}}/>)}
      </div>
    </div>
    {spread === 1 && <svg aria-hidden="true" viewBox="0 0 868 360" style={at(0, 0, 868, 360)}>
      <path d={`M${left + centerOnPageX} 266 v12 H551 l19 -12`}
        fill="none" stroke={rust} strokeWidth="2.5" strokeDasharray="5 5"/>
    </svg>}
    <div style={{...at(568, 136, 263), color: muted, fontSize: 29}}>同一处放大</div>
    <div data-pixel-detail style={{...at(570, 197, lensWidth, lensHeight), overflow: 'hidden',
      outline: '2px solid #cba68f', background: 'white'}}>
      <div style={{...at(lensInset, 0, viewWidth, lensHeight), overflow: 'hidden'}}>
        <Img src={page} alt="原图中“打开正文”四个字的笔画"
          style={{...at(viewWidth / 2 - centerX * lensScale, lensHeight / 2 - centerY * lensScale,
            1200 * lensScale, 480 * lensScale), maxWidth: 'none', imageRendering: 'pixelated'}}/>
      </div>
    </div>
    <div style={{...at(32, 382, 804, 95), borderRadius: 12, background: '#f4e4d9',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', boxSizing: 'border-box',
      padding: '0 34px 0 23px', color: rust, fontWeight: 700}}>
      <span style={{fontSize: 37}}>取出的文字</span>
      <span style={{fontSize: 59}}>{imageRecord.non_whitespace_character_count} 个</span>
    </div>
  </div>;
}

export default function StorageComparison({frame, timing, pages}) {
  const textSeconds = (frame - timing.events.textStored) / timing.fps;
  const imageSeconds = (frame - timing.events.imageStored) / timing.fps;
  return <>
    <div style={{...at(108, 389), fontSize: 28, color: muted}}>文件内容示意</div>
    <Panel number={1} top={446} height={424} detail="存的是文字" revealed={textSeconds >= 0}>
      {textSeconds >= 0 ? <TextExample seconds={textSeconds}/> : <OriginalPage src={pages.text}/>}
    </Panel>
    <Panel number={2} top={911} height={510} detail="整页是一张图" revealed={imageSeconds >= 0}>
      {imageSeconds >= 0 ? <ImageExample page={pages.image} seconds={imageSeconds}/> : <OriginalPage src={pages.image}/>}
    </Panel>
  </>;
}
