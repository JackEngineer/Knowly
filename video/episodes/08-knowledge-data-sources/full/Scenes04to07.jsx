import React from 'react';
import {Img} from 'remotion';
import textPage from '../../../../lessons/08-knowledge-data-sources/分镜/素材/B-文字层.png';
import pageImage from '../../../../lessons/08-knowledge-data-sources/实验/图片核验/图像对象.png';
import experiment from '../../../../lessons/08-knowledge-data-sources/实验/实验输出.json';
import {markerProgress} from '../revised-opening/motion-effects.mjs';
import {at, cueFrame, cueProgress, Panel, Text} from './layout';

const ink = '#203c34', green = '#17685c', rust = '#a54024', muted = '#52695f';
const cream = '#fffcf4', pale = '#e8f0e5', peach = '#f4e6da';
const line = '#c9d3c4';
const printedLine = experiment.records[0].raw_text.split('\n')[1];

// 同一份原页从分镜 03 延续到 06。放大真实像素，让手机读者能直接核对两行字。
function PageExcerpt({src, x, y, w, h, scale = 1.27}) {
  return <div style={{...at(x, y, w, h), overflow: 'hidden', background: '#fff'}}>
    <Img src={src} alt="《新版说明》第一页的两行正文" style={{...at(-59 * scale, -131 * scale,
      1200 * scale, 480 * scale), maxWidth: 'none'}}/>
  </div>;
}

function LessonQuestion({shot, frame}) {
  const questionStart = cueFrame(shot, '你问');
  const travel = cueProgress(frame, questionStart, 18);
  const pageY = 704 + 255 * travel;
  const answer = cueProgress(frame, cueFrame(shot, '核对'), 12);
  return <>
    {travel < 1 && <div style={{opacity: 1 - travel}}>
      <Text x={123} y={431} w={808} size={37} color={green} weight={650}>《知识库实战学习》第八课</Text>
      <Text x={120} y={513} w={826} size={78} weight={700}>知识数据来源</Text>
    </div>}
    {travel > 0 && <div style={{opacity: travel}}>
      <Panel x={108} y={464} w={864} h={342} fill={cream}/>
      <Text x={150} y={539} w={778} size={58}>你问知识库一个问题，</Text>
      <Text x={149} y={638} w={785} size={70} weight={700}>它能拿什么来回答？</Text>
      <svg style={at(159, 823, 33, 94)} viewBox="0 0 33 94" fill="none" stroke={rust} strokeWidth="4">
        <path d="M16 1v82m-12-14 12 15 12-15"/>
      </svg>
    </div>}
    <Panel x={108} y={pageY} w={864} h={370} fill={cream} border={answer > 0 ? green : line}/>
    <Text x={139} y={pageY + 26} w={610} size={42} color={green} weight={700}>《新版说明》</Text>
    <Text x={778} y={pageY + 36} w={158} size={33} color={muted}>第 1 页</Text>
    <PageExcerpt src={textPage} x={138} y={pageY + 107} w={804} h={226}/>
    {answer > 0 && <Text x={127} y={1389} w={823} size={44} color={green} weight={700}
      style={{opacity: answer}}>能查到答案、能核对原话的资料</Text>}
  </>;
}

function FileLabel({x, number}) {
  const image = number === 2, tone = image ? rust : green;
  return <div style={{...at(x, 1185, 372, 105), background: image ? peach : pale,
    border: '2px solid ' + line, borderRadius: 14, display: 'flex', gap: 20, paddingLeft: 24,
    alignItems: 'center', boxSizing: 'border-box', fontSize: 43, color: ink, fontWeight: 650}}>
    <b style={{borderRadius: image ? '50%' : 6, color: 'white', background: tone, width: 50,
      height: 50, font: 'bold 36px/50px Arial, sans-serif', textAlign: 'center'}}>{number}</b>
    {image ? '第二份 PDF' : '第一份 PDF'}
  </div>;
}

function OneSource({shot, frame}) {
  const question = cueProgress(frame, cueFrame(shot, '新版'), 12);
  const showPage = cueProgress(frame, cueFrame(shot, '第一页'), 10);
  const branch = cueProgress(frame, cueFrame(shot, '两份'), 18);
  const highlight = markerProgress((frame - cueFrame(shot, '打开正文需要')) / 30);
  return <>
    <Text x={119} y={424} w={831} size={37} color={green} weight={650}>上节课的虚构笔记应用</Text>
    <Panel x={108} y={506} w={864} h={149} fill={pale}/>
    <Text x={142} y={548} w={802} size={49} weight={700}>
      {question > 0 ? '用新版，没网能打开正文吗？' : '同一款笔记应用'}
    </Text>
    {showPage > 0 && <div style={{opacity: showPage}}>
      <Panel x={108} y={716} w={864} h={356} fill={cream}/>
      <Text x={139} y={747} w={505} size={47} color={green} weight={700}>《新版说明》</Text>
      <Text x={778} y={752} w={165} size={38} color={branch ? rust : muted} weight={650}>第 1 页</Text>
      <PageExcerpt src={textPage} x={138} y={826} w={804} h={224}/>
      {/* Motion Prompt #080 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#080 */}
      <div style={{...at(165, 1007, 487 * highlight, 27), background: '#c5dfb6', mixBlendMode: 'multiply'}}/>
    </div>}
    {branch > 0 && <div style={{opacity: branch}}>
      <svg style={at(108, 1074, 864, 104)} viewBox="0 0 864 104" fill="none" stroke={muted}
        strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M432 0v36H195v56m-10-12 10 13 10-13 M432 36h237v56m-10-12 10 13 10-13"/>
      </svg>
      <FileLabel x={117} number={1}/><FileLabel x={592} number={2}/>
      <Text x={132} y={1385} w={815} size={44} weight={700} color={green}>两份文件，都出自这一页。</Text>
    </div>}
  </>;
}

function ImageToText({shot, frame}) {
  const answerFrame = cueFrame(shot, '能。要用文字');
  const method = cueProgress(frame, cueFrame(shot, '光学'), 11);
  const acronym = cueProgress(frame, cueFrame(shot, 'OCR'), 10);
  const transcribe = cueProgress(frame, cueFrame(shot, '转成文字'), 18);
  const check = cueProgress(frame, cueFrame(shot, '对一遍'), 10);
  const hasText = cueProgress(frame, cueFrame(shot, '有些'), 12);
  return <>
    <Panel x={108} y={435} w={864} h={355} fill={cream}/>
    <Text x={141} y={462} w={783} size={40} color={rust} weight={700}>第二份 PDF 里的图片</Text>
    <PageExcerpt src={pageImage} x={137} y={548} w={806} h={222}/>
    {method === 0 && <div>
      <Panel x={108} y={901} w={864} h={219} fill={pale}/>
      <Text x={146} y={939} w={787} size={48} weight={700}>只存了图片，也能当资料用吗？</Text>
      {frame >= answerFrame && <Text x={146} y={1024} w={788} size={45} color={green} weight={700}>
        能。
      </Text>}
    </div>}
    {method > 0 && <div style={{opacity: method}}>
      <svg style={at(516, 802, 47, 72)} viewBox="0 0 47 72" fill="none" stroke={muted} strokeWidth="4">
        <path d="M23 1v62m-12-13 12 14 12-14"/>
      </svg>
      <Panel x={108} y={881} w={864} h={338} fill={pale}/>
      <Text x={145} y={905} w={784} size={32} color={muted} weight={650}>处理方法示意 · 刚才的实验未运行识别</Text>
      <Text x={145} y={967} w={585} size={55} weight={700}>光学字符识别</Text>
      <Text x={769} y={977} w={156} size={47} color={green} weight={700} style={{opacity: acronym}}>OCR</Text>
      {transcribe > 0 && <div style={{opacity: transcribe}}>
        <div style={{...at(144, 1055, 787, 3), background: line}}/>
        <Text x={147} y={1088} w={782} size={50} color={green} weight={650}>{printedLine}</Text>
      </div>}
    </div>}
    {check > 0 && <Text x={133} y={1263} w={821} size={41} weight={650} color={green}
      style={{opacity: check}}>对照原页，再核对这句话。</Text>}
    {hasText > 0 && <div style={{opacity: hasText}}>
      <div style={{...at(133, 1358, 808, 3), background: line}}/>
      <Text x={133} y={1397} w={824} size={38} color={muted}>已有文字层的扫描件，可以先直接取字。</Text>
    </div>}
  </>;
}

// 这条波形与 02:18 都属于同一则假设的答疑案例，并非实验录音。
const wave = Array.from({length: 125}, (_, i) => {
  const envelope = 0.24 + 0.76 * Math.abs(Math.sin(i * 0.119) * Math.cos(i * 0.052));
  const height = 11 + 60 * envelope * (0.2 + 0.8 * Math.abs(Math.sin(i * 0.97)));
  return 'M' + (12 + i * 6.1) + ' ' + (100 - height) + 'v' + (2 * height);
}).join(' ');

function AudioSource({shot, frame}) {
  const select = cueProgress(frame, cueFrame(shot, '相关'), 21);
  const transcript = cueProgress(frame, cueFrame(shot, '转成文字'), 12);
  const stamp = cueProgress(frame, cueFrame(shot, '几分几秒'), 12);
  const back = cueProgress(frame, cueFrame(shot, '回去听'), 22);
  const start = 209, end = 564;
  const seek = start + (end - start) * select * (1 - back);
  return <>
    <Text x={121} y={426} w={822} size={37} color={green} weight={650}>假设有一段开发者答疑录音</Text>
    <Panel x={108} y={520} w={864} h={526} fill={cream}/>
    <Text x={143} y={560} w={790} size={52} weight={700}>回听提到离线功能的那一段</Text>
    <svg viewBox="0 0 780 204" style={at(150, 695, 780, 204)}>
      <rect width="780" height="204" rx="10" fill={pale}/>
      <rect x={start} y="2" height="200" width={(end - start) * select} fill="#c2ddcc"/>
      <path d={wave} stroke={muted} fill="none" strokeWidth="3.4" strokeLinecap="round"/>
      {select > 0 && <path d={'M' + seek + ' 3v196'} stroke={green} strokeWidth="5"/>}
      {stamp > 0 && <path d={'M' + start + ' 3v197'} stroke={rust} strokeWidth="5"/>}
    </svg>
    {stamp > 0 && <Text x={130} y={927} w={458} size={37} color={rust} weight={650}
      style={{opacity: stamp, textAlign: 'center'}}>02:18　片段起点（示意）</Text>}
    {transcript > 0 && <div style={{opacity: transcript}}>
      <svg viewBox="0 0 40 76" style={at(340, 1054, 40, 76)} fill="none" stroke={rust} strokeWidth="4">
        <path d="M20 0v66m-12-13 12 14 12-14"/>
      </svg>
      <Panel x={108} y={1144} w={864} h={247} fill={peach}/>
      <Text x={144} y={1182} w={777} size={34} color={rust} weight={650}>对应片段的转写示例</Text>
      <Text x={144} y={1261} w={800} size={45} weight={650}>没网的时候，只能看见笔记标题。</Text>
    </div>}
  </>;
}

const scenes = {4: LessonQuestion, 5: OneSource, 6: ImageToText, 7: AudioSource};
export default function Scenes04to07({shot, frame}) {
  const Scene = scenes[shot.id];
  return <Scene shot={shot} frame={frame}/>;
}
