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
  const returning = shot.id === 9;
  const hasQuestion = returning || frame >= cueFrame(shot, '又有人来问');
  const tableFrame = returning ? -Infinity : cueFrame(shot, '整理成一张离线功能表');
  const hasTable = frame >= tableFrame;
  const turn = returning ? 1 : cueProgress(frame, tableFrame, 12);
  const showOriginal = !returning && frame >= cueFrame(shot, '为了下次好查') && turn < 0.5;
  const titles = !returning && frame >= cueFrame(shot, '标题能看');
  const body = returning || frame >= cueFrame(shot, '正文不能打开');
  const extract = returning ? 1 : cueProgress(frame, cueFrame(shot, '只把'), 36);
  const moving = extract * extract * (3 - 2 * extract);
  const retrieved = returning || frame >= cueFrame(shot, '别人搜到');
  const prompt = !returning && frame >= cueFrame(shot, '要让没看过');
  const column = returning ? cueFrame(shot, '列名是') : Infinity;
  const row = returning ? cueFrame(shot, '这一行写的') : Infinity;
  const answer = returning ? cueFrame(shot, '新版不能离线打开正文') : Infinity;
  const locator = returning && frame >= cueFrame(shot, '再记下');
  const up = returning ? cueProgress(frame, cueFrame(shot, '先往上看'), 14) : 0;
  const left = returning ? cueProgress(frame, cueFrame(shot, '再往左看'), 14) : 0;
  const center = {textAnchor:'middle', dominantBaseline:'central', fill:ink, fontWeight:650};
  // 原表坐标固定。飞出的字只带走值，原位仍能核对它属于哪一行、哪一列。
  const bodyX = 678, bodyY = 528, resultY = 776;
  return <>
    <Panel x={108} y={407} w={864} h={173} fill={hasQuestion ? soft : paper}/>
    <Text x={146} y={425} w={790} size={34} color={hasQuestion ? green : rust} weight={650}>
      {hasQuestion ? '客服收到的提问' : '现在换你当客服'}
    </Text>
    <Text x={146} y={490} w={792} size={48} weight={700}>
      {hasQuestion ? '新版没网时，能打开正文吗？' : '有一条新的用户咨询'}
    </Text>
    {showOriginal && <div style={{opacity: 1 - turn * 2}}>
      <Text x={116} y={614} w={710} size={45} color={ink} weight={700}>《新版说明》</Text>
      <Text x={790} y={620} w={165} size={37} color={muted} style={{textAlign:'right'}}>第 1 页</Text>
      <Panel x={111} y={714} w={857} h={281} fill={paper}/>
      <Text x={150} y={747} w={777} size={33} color={muted}>说明书原文</Text>
      <Text x={150} y={817} w={779} size={48}>{firstLine}</Text>
      <MarkedLine x={150} y={901} width={778} size={52} text={secondLine}
        frame={frame} start={cueFrame(shot, '说明书上那句话')}/>
    </div>}
    {hasTable && <svg data-source-table="" viewBox="0 0 864 1100" style={at(108, 405, 864, 1100)}
      role="img" aria-label="客服的离线功能表示例。新版可离线看标题，不能离线打开正文。">
      <g opacity={Math.max(0, turn * 2 - 1)}>
      <text x="8" y="261" fontSize="46" fill={ink} fontWeight="700">离线功能表</text>
      <text x="856" y="257" textAnchor="end" fontSize="34" fill={muted}>客服整理 · 教学示例</text>
      <g transform="translate(0 309)">
        <rect x="3" y="3" width="858" height="280" rx="13" fill={paper} stroke={line} strokeWidth="3"/>
        <rect x="7" y="7" width="850" height="140" rx="9" fill="#edf0e8"/>
        {titles && !body && <rect x="172" y="153" width="302" height="126" fill={soft}/>}
        {body && <rect x="480" y="153" width="376" height="126" fill={warm}/>}
        {frame >= column && <rect x="480" y="7" width="376" height="139" fill={soft}/>}
        {frame >= row && <rect x="7" y="153" width="159" height="126" fill={soft}/>}
        <path d="M3 150H861 M169 3V283 M477 3V283" fill="none" stroke={line} strokeWidth="3"/>
        <g {...center} fontSize="46">
          <text x="85" y="77">版本</text>
          <text x="323" y="50">能否离线</text>
          <text x="323" y="105">看标题</text>
          <text x={bodyX} y="50">能否离线</text>
          <text x={bodyX} y="105">打开正文</text>
          <text x="85" y="216" fill={frame >= row ? green : ink}>新版</text>
          <text x="323" y="216" fill={titles && !body ? green : ink}>能</text>
          <text data-table-value="" x={bodyX} y={bodyY - 309} fontSize="60" fill={body ? rust : ink}>不能</text>
        </g>
        {up > 0 && <path d="M815 203V126m-10 12 10-13 10 13" fill="none" stroke={green}
          strokeWidth="4" pathLength="1" strokeDasharray="1" strokeDashoffset={1-up}/>}
        {left > 0 && <path d="M648 261H86m12-9-13 9 13 9" fill="none" stroke={green}
          strokeWidth="4" pathLength="1" strokeDasharray="1" strokeDashoffset={1-left}/>}
        {returning && <Underline x={586} y={134} width={184} frame={frame} start={column} end={row}/>}
        {returning && <Underline x={39} y={245} width={92} frame={frame} start={row}/>}
      </g>
      <text x="10" y="635" fontSize="31" fill={muted}>据《新版说明》第 1 页整理</text>
      </g>
      {extract > 0 && <g>
        <rect x="3" y="686" width="858" height="171" rx="14" fill={frame >= answer ? soft : paper}
          stroke={frame >= answer ? green : line} strokeWidth="2"/>
        {frame < answer ? <text x="39" y="792" fontSize="43" fill={muted} fontWeight="650">
          {retrieved ? '别人搜到的内容' : '单独存进知识库'}
        </text> : <>
          <text x="39" y="740" fontSize="34" fill={green} fontWeight="650">补全后的记录</text>
          <text x="39" y="815" fontSize="54" fill={ink} fontWeight="700">新版不能离线打开正文。</text>
        </>}
      </g>}
      {extract > 0 && frame < answer && <g data-copied-value="" transform={`translate(${bodyX} ${bodyY + (resultY-bodyY)*moving})`}>
        <rect x="-94" y="-48" width="188" height="96" rx="9" fill={warm} stroke={rust} strokeWidth="3"/>
        <text {...center} x="0" y="0" fontSize="60" fill={rust}>不能</text>
      </g>}
      {prompt && <text x="432" y="968" textAnchor="middle" fontSize="51" fill={green} fontWeight="700">
        还得带上哪两样信息？
      </text>}
      {locator && <g>
        <text x="20" y="943" fontSize="36" fill={muted}>回到原表核对</text>
        <text x="20" y="1008" fontSize="40" fill={green} fontWeight="650">离线功能表　·　新版行　·　打开正文列</text>
      </g>}
    </svg>}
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
