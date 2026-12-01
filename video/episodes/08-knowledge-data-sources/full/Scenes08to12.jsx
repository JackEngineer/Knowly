import React from 'react';
import {Img} from 'remotion';
import experiment from '../../../../lessons/08-knowledge-data-sources/实验/实验输出.json';
import originalPage from '../../../../lessons/08-knowledge-data-sources/分镜/素材/B-文字层.png';
import {markerProgress} from '../revised-opening/motion-effects.mjs';
import {at, cueFrame, cueProgress, Panel, Text} from './layout';

const ink = '#203c34', green = '#17685c', rust = '#a54024', muted = '#52695f';
const paper = '#fffcf4', soft = '#e7f1e6', warm = '#f3e5d9', line = '#c9d3c4';
const [source] = experiment.records;
const [firstLine, secondLine] = source.raw_text.split('\n');

// Motion Prompt #073-096 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#073
// Motion Prompt #086 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#086
// 链接悬停改为旁白说到表头；0.3 秒由左向右画满，离开时同样用 0.3 秒向右收走。
function Underline({x, y, width, frame, start, end = Infinity}) {
  const eased = t => 1 - (1 - Math.max(0, Math.min(1, t / 9))) ** 3;
  const left = eased(frame - end);
  const right = eased(frame - start);
  return <rect x={x + width * left} y={y} width={width * (right - left)} height={6} rx={3} fill={rust}/>;
}

// Motion Prompt #080 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#080
// 复用开场的 0.8 秒记号笔。笔画画在真实引文后方，字的基线和字宽保持不动。
function MarkedLine({x, y, width, text, size, frame, start}) {
  const length = text.length * size;
  const baseline = size * 1.05;
  return <svg style={at(x, y, width, size * 1.4)} viewBox={`0 0 ${width} ${size * 1.4}`}>
    <rect x={0} y={baseline - size * 0.4} width={length * markerProgress((frame - start) / 30)}
      height={size * 0.55} rx="2" fill="#cee3bb"/>
    <text x={0} y={baseline} fill={ink} fontSize={size} fontWeight="700" textLength={length}
      lengthAdjust="spacingAndGlyphs">{text}</text>
  </svg>;
}

function Table({shot, frame}) {
  const explaining = shot.id === 9;
  const value = explaining || frame >= cueFrame(shot, '不能');
  const column = explaining ? cueFrame(shot, '能否离线') : Infinity;
  const row = explaining ? cueFrame(shot, '新版') : Infinity;
  const headingUp = explaining ? cueFrame(shot, '往上看') : Infinity;
  const headingLeft = explaining ? cueFrame(shot, '往左看') : Infinity;
  const interpretation = explaining ? cueFrame(shot, '连起来') : Infinity;
  const question = !explaining && frame >= cueFrame(shot, '你知道');
  const up = cueProgress(frame, headingUp, 13), left = cueProgress(frame, headingLeft, 13);
  const label = {textAnchor: 'middle', dominantBaseline: 'central', fill: ink, fontWeight: 700};
  return <>
    <Text x={122} y={515} w={720} size={37} color={green} weight={650}>假设的功能表</Text>
    <svg style={at(110, 673, 856, 444)} viewBox="0 0 856 444" role="img" aria-label="同一个单元格，沿列向上、沿行向左核对">
      <rect x="6" y="6" width="844" height="429" rx="13" fill={paper} stroke={line} strokeWidth="3"/>
      {frame >= column && <rect x="270" y="10" width="576" height="179" fill={soft} rx="8"/>}
      {frame >= row && <rect x="10" y="195" width="255" height="236" fill={soft} rx="8"/>}
      {value && <rect x="272" y="196" width="573" height="235" fill={frame >= interpretation ? soft : warm} rx="8"/>}
      <path d="M6 192 H850 M268 6 V435" stroke={line} strokeWidth="3"/>
      {frame >= column ? <text {...label} x="558" y="98" fill={green} fontSize="49">能否离线打开正文</text>
        : (question || explaining) ? <text {...label} x="558" y="98" fill={muted} fontSize="39">哪一列？</text>
          : <rect x="420" y="96" width="276" height="7" fill="#e5e6dd" rx="4"/>}
      {frame >= row ? <>
        <text {...label} x="136" y="98" fill={muted} fontSize="38">版本</text>
        <text {...label} x="136" y="315" fill={green} fontSize="58">新版</text>
      </> : (question || explaining) ? <text {...label} x="136" y="315" fill={muted} fontSize="39">哪一行？</text>
        : <rect x="90" y="312" width="92" height="7" fill="#e5e6dd" rx="4"/>}
      {value && <text {...label} data-table-value="" x="558" y="315" fill={frame >= interpretation ? green : rust}
        fontSize="81">不能</text>}
      {up > 0 && <g transform={`translate(746, ${251 - 72 * up})`} opacity={up} fill="none" stroke={green} strokeWidth="4">
        <path d="M0 24V-20 M-11-9 0-21 11-9"/>
      </g>}
      {left > 0 && <g transform={`translate(${360 - 78 * left}, 320)`} opacity={left} fill="none" stroke={green} strokeWidth="4">
        <path d="M24 0H-20 M-9-11 -21 0 -9 11"/>
      </g>}
      {Number.isFinite(column) && <Underline x={370} y={142} width={376} frame={frame} start={column} end={headingLeft}/>}
      {Number.isFinite(row) && <Underline x={79} y={365} width={114} frame={frame} start={row} end={interpretation}/>}
    </svg>
    {question && <Text x={113} y={1223} w={850} size={62} weight={700}
      style={{textAlign:'center'}}>不能做什么？</Text>}
    {frame >= interpretation && <div style={{opacity:cueProgress(frame, interpretation, 8)}}>
      <Panel x={114} y={1204} w={846} h={169} fill={soft}/>
      <Text x={146} y={1251} w={782} size={55} weight={700} color={green}
        style={{textAlign:'center'}}>新版不能离线打开正文。</Text>
    </div>}
  </>;
}

function CompareVersions({shot, frame}) {
  const page = cueFrame(shot, '出处'), old = cueFrame(shot, '旧版说明');
  const spokenOld = cueFrame(shot, '已下载'), match = cueFrame(shot, '哪一版');
  return <>
    <Panel x={111} y={439} w={858} h={510} fill={paper} border={frame >= match ? green : line}/>
    <Text x={148} y={481} w={768} size={39} color={muted} weight={650}>
      {frame >= page ? `《${source.title}》第 ${source.page} 页` : '开头那句原话'}
    </Text>
    <div style={{...at(147, 581, 780, 301), overflow:'hidden', border:'1px solid #deded2', background:'white'}}>
      <Img src={originalPage} alt="说明书原页的两行正文" style={{...at(-78, -159, 1524, 609.6), maxWidth:'none'}}/>
    </div>
    {frame >= old && <>
      <Panel x={111} y={990} w={858} h={264} fill={paper}/>
      <Text x={149} y={1024} w={760} size={37} color={muted} weight={650}>上节课的《旧版说明》</Text>
      {frame >= spokenOld && <Text x={150} y={1125} w={780} size={49} weight={650}>离线时可以查看已下载的笔记</Text>}
    </>}
    {frame >= match && <div style={{opacity:cueProgress(frame, match, 10)}}>
      <Panel x={112} y={1302} w={857} h={152} fill={soft}/>
      <Text x={146} y={1347} w={805} size={46} weight={700} color={green}>用的是新版，就查《新版说明》。</Text>
    </div>}
  </>;
}

function WebAndVideo({shot, frame}) {
  const article = cueFrame(shot, '相关的'), address = cueFrame(shot, '原网址');
  const video = cueFrame(shot, '操作'), note = cueFrame(shot, '写下来');
  const locate = cueFrame(shot, '时间'), rights = cueFrame(shot, '入库前');
  const pointer = cueProgress(frame, video, 27);
  return <>
    <Panel x={111} y={426} w={857} h={336} fill={paper}/>
    <Text x={149} y={467} w={260} size={45} color={green} weight={700}>网页示意</Text>
    {frame >= address && <Text x={424} y={477} w={496} size={33} color={muted}
      style={{textAlign:'right',fontFamily:'Arial, sans-serif'}}>example.org/notes/offline</Text>}
    <div style={{...at(149, 552, 775, 2), background:line}}/>
    {frame >= article && <MarkedLine x={150} y={601} width={775} size={46} text={secondLine}
      frame={frame} start={article}/>}
    {frame >= video && <>
      <Panel x={111} y={810} w={857} h={377} fill={paper}/>
      <Text x={149} y={844} w={730} size={43} color={green} weight={700}>操作视频示意</Text>
      <Panel x={150} y={939} w={258} h={115} fill={soft}/>
      <Text x={181} y={968} w={180} size={43} weight={650}>设置</Text>
      <svg viewBox="0 0 33 43" style={at(332 - pointer * 38, 1029 - pointer * 45, 33, 43)} aria-hidden="true">
        <path d="M2 2v36l10-9 7 13 7-4-7-13 12-2z" fill={green} stroke="white" strokeWidth="2"/>
      </svg>
      {frame >= note && <Text x={447} y={976} w={458} size={41} weight={650}>点开「设置」</Text>}
      <div style={{...at(151, 1120, 766, 5), background:line}}/>
      {frame >= locate && <>
        <div style={{...at(445, 1110, 23, 23), borderRadius:'50%', background:rust}}/>
        <Text x={476} y={1068} w={417} size={37} weight={650} color={rust}>00:42</Text>
      </>}
    </>}
    {frame >= rights && <>
      <Panel x={111} y={1250} w={857} h={206} fill={warm}/>
      <Text x={148} y={1277} w={774} size={35} color={rust} weight={700}>入库前</Text>
      <Text x={148} y={1346} w={776} size={46} weight={700}>有权使用吗？谁可以查？</Text>
    </>}
  </>;
}

function TryASentence({shot, frame}) {
  const find = cueFrame(shot, '找一遍'), scope = cueFrame(shot, '哪种情况');
  const cite = cueFrame(shot, '原处'), next = cueFrame(shot, '下一课');
  return <>
    <Panel x={111} y={462} w={857} h={376} fill={soft}/>
    <Text x={151} y={509} w={783} size={38} weight={650} color={green}>程序实际取出的文字</Text>
    <Text x={150} y={612} w={790} size={48}>{firstLine}</Text>
    <MarkedLine x={150} y={708} width={778} size={57} text={secondLine} frame={frame} start={find}/>
    {frame >= scope && <>
      <svg style={at(508, 855, 63, 88)} viewBox="0 0 63 88" aria-hidden="true">
        <path d="M31 2v68m-14-15 14 17 14-17" fill="none" stroke={green} strokeWidth="4"/>
      </svg>
      <Panel x={111} y={967} w={857} h={265} fill={paper}/>
      <Text x={150} y={1006} w={777} size={41} color={green} weight={650}>适用版本　新版</Text>
      {frame >= cite && <Text x={149} y={1107} w={782} size={51} weight={700}>
        {source.title}　·　第 {source.page} 页
      </Text>}
    </>}
    {frame >= next && <>
      <div style={{...at(111, 1318, 856, 2), background:line}}/>
      <Text x={137} y={1376} w={177} size={38} weight={650} color={rust}>下一课</Text>
      <Text x={306} y={1368} w={642} size={45} weight={700}>从 PDF 和 Word 里取正文</Text>
    </>}
  </>;
}

export default function Scenes08to12({shot, frame}) {
  if (shot.id === 8 || shot.id === 9) return <Table shot={shot} frame={frame}/>;
  if (shot.id === 10) return <CompareVersions shot={shot} frame={frame}/>;
  if (shot.id === 11) return <WebAndVideo shot={shot} frame={frame}/>;
  return <TryASentence shot={shot} frame={frame}/>;
}
