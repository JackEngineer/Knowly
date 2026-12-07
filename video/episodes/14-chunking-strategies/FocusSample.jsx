import React from 'react';
import {AbsoluteFill, Img, Sequence, interpolate, useCurrentFrame} from 'remotion';
import LessonPaper from '../06-tokens-and-context-window/scenes/LessonPaper';

const C = {ink:'#203c34', teal:'#17685c', rust:'#a54024', muted:'#52695f', rule:'#c9d3c4'};
const at = (left, top, width, height) => ({position:'absolute', left, top, width, height});
const dimensions = {document:[900,76], settings:[382,172], viewBefore:[630,242],
  viewChunks:[630,242], boundary100:[630,294], boundary300:[630,328], entire512:[630,596]};
const on = (shot, frame, name) => Number.isFinite(shot.events?.[name]) && frame >= shot.events[name];
const event = (shot, name) => Number.isFinite(shot.events?.[name]) ? shot.events[name] : Infinity;
const ease = t => t*t*(3-2*t);

// Coordinates refer to the unmodified PNG, so every focus follows the real source.
function Screenshot({name, images, frame, stages, top=420, height=670}) {
  const [width, imageHeight] = dimensions[name];
  let index = 0;
  for (let i=1; i<stages.length; i++) if (frame >= stages[i].from) index=i;
  const current = stages[index], previous = stages[Math.max(0,index-1)];
  const nextFrom = stages[index+1]?.from ?? Infinity;
  const duration = Math.max(1, Math.min(18, nextFrom-current.from));
  const progress = index === 0 ? 1 : ease(interpolate(frame, [current.from,current.from+duration], [0,1], {extrapolateLeft:'clamp',extrapolateRight:'clamp'}));
  const crop = current.crop.map((n,i) => previous.crop[i] + (n-previous.crop[i])*progress);
  const scale = Math.min(888/crop[2], height/crop[3]);
  const left = 444-(crop[0]+crop[2]/2)*scale;
  const y = height/2-(crop[1]+crop[3]/2)*scale;
  return <div data-source={name} style={{...at(96,top,888,height), overflow:'hidden', background:'#fff',
    border:'2px solid '+C.rule, borderRadius:8}}>
    <div style={{position:'absolute', left, top:y, width, height:imageHeight, transform:`scale(${scale})`, transformOrigin:'0 0'}}>
      <Img src={images[name]} style={{width, height:imageHeight, display:'block'}}/>
      {(current.marks ?? []).map((rect,i) => <div key={i} style={{...at(...rect),
        border:`2px solid ${current.markColors?.[i] ?? current.color ?? C.rust}`, background:'#ffc7681c', borderRadius:3, boxSizing:'border-box'}}/>)}
    </div>
  </div>;
}

// A close-up fits a specific region of the real screenshot without revealing partial lines outside it.
function CloseUp({name, images, crop, top, height, marks = []}) {
  const [width, imageHeight] = dimensions[name];
  const [x, y, w, h] = crop;
  const scale = Math.min(976 / w, height / h);
  return <div data-source={name} style={{...at(52, top, 976, height), display: 'grid',
    placeItems: 'center', background: '#fafafa'}}>
    <div style={{position: 'relative', width: w * scale, height: h * scale, overflow: 'hidden'}}>
      <div style={{...at(-x * scale, -y * scale, width, imageHeight), transform: `scale(${scale})`, transformOrigin: '0 0'}}>
        <Img src={images[name]} style={{display: 'block', width, height: imageHeight}}/>
        {marks.map(([mx, my, mw, mh, color = C.rust]) => <div key={`${mx}-${my}`} style={{...at(mx, my, mw, mh),
          border: `2px solid ${color}`, background: color === C.teal ? '#80b29c1f' : '#ffc7681c',
          boxSizing: 'border-box', borderRadius: 3}}/>)}
      </div>
    </div>
  </div>;
}

function Text({top, children, size=46, color=C.ink, center=false}) {
  return <div style={{...at(104,top,872), fontSize:size, lineHeight:1.48, fontWeight:650,
    color, textAlign:center?'center':'left', whiteSpace:'pre-line'}}>{children}</div>;
}
function Rule({top=1140}) {return <div style={{...at(104,top,872), borderTop:'2px solid '+C.rule}}/>;}
function FocusText({top=1174, label, text, color=C.teal, size=48}) {
  return <><div style={{...at(104,top,872), fontSize:32, color, fontWeight:700}}>{label}</div>
    <Text top={top+58} size={size}>{text}</Text></>;
}
function Parameters({shot,frame,images}) {
  const values = [['100', 'size100'], ['300', 'size300'], ['512', 'size512']];
  const strategy = on(shot, frame, 'strategy');
  const overlap = on(shot, frame, 'overlap');
  const spoken = strategy ? undefined : values.findLast(([, key]) => on(shot, frame, key))?.[0];
  const mark = overlap ? [5, 117, 160, 26] : strategy ? [5, 58, 171, 27] : spoken === '100' ? [5, 87, 163, 26] : undefined;
  return <>
    <Text top={394} size={32} color={C.muted}>WeKnora · 100 字符组</Text>
    <CloseUp name="settings" images={images} crop={[0, 15, 224, 139]} top={453} height={570} marks={mark ? [mark] : []}/>
    <div style={{...at(104,1069,872), display: 'flex', gap: 22}}>{values.map(([value]) => {
      const active = spoken === value;
      return <div key={value} data-size-value={value} data-size-active={active}
        style={{flex: 1, padding: '21px 0 22px', border: `2px solid ${active ? C.teal : C.rule}`,
          background: active ? '#e3eee1' : '#fffaf0', borderRadius: 8, textAlign: 'center',
          fontSize: 68, fontWeight: 750, color: active ? C.teal : C.muted}}>
        {value}<div style={{fontSize: 30, fontWeight: 600}}>字符</div>
      </div>;
    })}</div>
    <Text top={1290} size={38} color={overlap || strategy ? C.teal : C.muted}>按长度切分 · 重叠 0</Text>
    <Text top={1400} size={45}>各自上传同一份《知笺使用说明》</Text>
  </>;
}
function SplitRules({shot,frame}) {
  const line=on(shot,frame,'line'), fixed=on(shot,frame,'fixed');
  return <>
    <Text top={470} size={58} color={C.teal}>{on(shot,frame,'blank')?'先找段落之间的空行':''}</Text>
    {line && <><div style={{...at(116,590,2,100),background:C.rule}}/><Text top={715} size={54}>段落太长，再试换行和句号</Text></>}
    {fixed && <><Rule top={925}/><Text top={995} size={43}>同一原文 · 同一切分规则{ '\n' }重叠0 · 同一向量模型</Text>
      <FocusText top={1230} label="这轮只改大小" text="看断点落在哪里" size={54}/></>}
  </>;
}
function Document({shot,frame,images}) {
  const split=on(shot,frame,'split');
  return <><Screenshot name="document" images={images} frame={frame} top={510} height={270}
    stages={[{from:0,crop:[0,0,900,76]},{from:event(shot,'document'),crop:[20,0,760,76],marks:[[63,9,149,26],[760,16,62,30]]}]}/>
    <Text top={850} size={53}>《知笺使用说明》</Text>
    {split && <><Rule top={970}/><Text top={1040} size={54} color={C.teal}>上传 → 分块 → 单独检索</Text>
      <Text top={1205} size={44}>按这个知识库的分块设置拆分</Text></>}
  </>;
}
function ViewChunks({shot,frame,images}) {
  const viewing = on(shot, frame, 'view');
  const stored = on(shot, frame, 'stored');
  const name = viewing ? 'viewChunks' : 'viewBefore';
  const focus = stored ? [0, 50, 302, 95] : [483, 0, 147, 47];
  return <>
    <CloseUp name={name} images={images} crop={focus} top={430} height={358}
      marks={[stored ? [12, 60, 59, 35] : [555, 6, 70, 33]]}/>
    <CloseUp name={name} images={images} crop={[0, 0, 630, viewing ? 222 : 239]} top={822} height={412}/>
    <FocusText top={1280} label={stored ? '共 5 个片段' : viewing ? '查看分块' : '文档已处理完成'}
      text={stored ? '编号和文字，就是实际保存的片段' : '文档预览 → 查看分块'} size={46}/>
  </>;
}
function Hundred({shot,frame,images,reason=false}) {
  const fourth=on(shot,frame,'fourth'), fifth=on(shot,frame,'fifth');
  const search=on(shot,frame,'search'), capacity=on(shot,frame,'capacity'), limit=on(shot,frame,'limit');
  const stages=reason ? [
    {from:0,crop:[0,0,630,294]},
    {from:event(shot,'search'),crop:[7,20,505,158],marks:[[17,62,494,30]]},
    {from:event(shot,'capacity'),crop:[7,20,516,158],marks:[[10,22,503,151]]},
    {from:event(shot,'limit'),crop:[0,0,630,294],marks:[[5,177,619,13],[17,244,408,30]]},
  ] : [
    {from:0,crop:[0,0,630,294]},
    {from:event(shot,'fourth'),crop:[7,20,516,158],marks:[[17,135,300,30]]},
    {from:event(shot,'fifth'),crop:[7,15,510,275],marks:[[17,135,300,30],[5,177,505,13],[17,244,480,30]]},
  ];
  return <><Screenshot name="boundary100" images={images} frame={frame} height={680} stages={stages}/>
    <Rule top={1145}/>
    {reason ? <FocusText top={1180} label={limit?'期限段，从第5块开始':capacity?'第4块已用75字符':search?'第4块开头：搜索说明':'100字符 · 重叠0'}
      text={limit?'75 ＋ 31 ＞ 100\n下一段，放不下了':capacity?'75 ＋ 31 ＞ 100\n搜索说明 ＋ 恢复步骤，已用75字符':search?'如果结果太多，可以先进入文件夹，\n再点搜索。此时只查当前文件夹里的笔记。':'两句本来放得下。'} size={capacity||limit?48:40}/>
    : <FocusText top={1180} label={fifth?'第4块 → 第5块':fourth?'第4块 · 恢复步骤':'共5块'}
      text={fifth?'打开回收站，选中误删的笔记，\n再点「恢复」。\n回收站只保留删除未满30天的笔记。':fourth?'打开回收站，选中误删的笔记，\n再点「恢复」。':'先看100字符这组'} size={fifth?43:48}/>}
  </>;
}
function ThreeHundred({shot,frame,images}) {
  const evidence=on(shot,frame,'evidence'), preceding=on(shot,frame,'preceding');
  const marks = [[17, 242, 302, 30, C.teal], [17, 282, 410, 30, C.teal]];
  if (preceding) marks.push([17, 167, 495, 30]);
  return <>{evidence ?
    <CloseUp name="boundary300" images={images} crop={[0, 110, 536, 218]}
      top={420} height={700} marks={marks}/> :
    <Screenshot name="boundary300" images={images} frame={frame} height={700} stages={[
      {from:0,crop:[0,0,630,328]},
      {from:event(shot,'boundary'),crop:[0,0,630,328],marks:[[5,99,619,15]]},
    ]}/>}<Rule top={1155}/><FocusText top={1190}
    label={preceding?'第2块开头，还带着搜索说明':evidence?'两条依据，同在第2块':'第1块末尾 → 第2块开头'}
    text={preceding||evidence?'打开回收站，选中误删的笔记，\n再点「恢复」。\n回收站只保留删除未满30天的笔记。':'打开原来的笔记。\n↓\n如果结果太多……'} size={evidence||preceding?44:42}/></>;
}
function FiveTwelve({shot,frame,images}) {
  const finalFrom=Math.max(0,shot.length-96);
  const final=frame>=finalFrom;
  const chapters=on(shot,frame,'chapters'), restore=on(shot,frame,'restore')&&!final;
  return <><Screenshot name="entire512" images={images} frame={frame} top={405} height={845} stages={[
    {from:0,crop:[0,0,630,596]},
    {from:event(shot,'whole'),crop:[0,0,630,596],marks:[[6,5,616,583]],color:C.teal},
    {from:event(shot,'chapters'),crop:[0,0,630,596],marks:[[16,62,185,28],[16,209,185,28],[16,345,185,28],[16,479,185,28]],color:C.teal},
    {from:event(shot,'restore'),crop:[10,472,445,116],marks:[[17,511,302,30],[17,550,400,30]]},
    {from:finalFrom,crop:[0,0,630,596],marks:[[16,62,185,28],[16,209,185,28],[16,345,185,28],[16,479,185,28]],color:C.teal},
  ]}/><FocusText top={1300} label="391字符，小于512 · 只有第1块"
    text={restore?'恢复步骤 ＋ 30天期限':chapters?'创建 · 整理 · 搜索 · 找回':'全文在同一块内'} size={47}/></>;
}
const headings={4:['WeKnora 文档知识库','上传后，按本库设置拆分'],5:['实验设置','同一份原文，只改大小'],
  6:['实验设置','同一规则，找不同断点'],7:['查看实际分块','点「查看分块」'],
  8:['100字符 · 重叠0 · 共5块','第4块与第5块之间'],9:['100字符 · 重叠0','第4块前面，已经装了什么？'],
  10:['300字符 · 重叠0 · 共2块','两条依据，同在第2块'],11:['512字符 · 重叠0 · 共1块','整篇391字符，只有第1块']};

export function FocusShot({shot,images,fps}) {
  const frame=useCurrentFrame();
  const [section,heading]=headings[Number(shot.id)] ?? headings[4];
  const caption=shot.cues?.find(cue=>frame>=cue.from&&frame<cue.to)?.text ?? '';
  const id=Number(shot.id);
  return <LessonPaper frame={(shot.gridFrom??shot.from)+frame} fps={fps} shot={id} totalShots={23}
    lessonNumber="14" section={section} heading={<span style={{fontSize: Math.min(68, Math.floor(900 / heading.length))}}>{heading}</span>} caption={caption}>
    {id===4&&<Document {...{shot,frame,images}}/>}
    {id===5&&<Parameters {...{shot,frame,images}}/>}
    {id===6&&<SplitRules {...{shot,frame}}/>}
    {id===7&&<ViewChunks {...{shot,frame,images}}/>}
    {(id===8||id===9)&&<Hundred {...{shot,frame,images}} reason={id===9}/>}
    {id===10&&<ThreeHundred {...{shot,frame,images}}/>}
    {id===11&&<FiveTwelve {...{shot,frame,images}}/>}
  </LessonPaper>;
}
export default function FocusSample({sample,images}) {
  return <AbsoluteFill>{sample.shots.map(shot=><Sequence key={shot.id} from={shot.from}
    durationInFrames={shot.length} layout="none"><FocusShot shot={shot} images={images} fps={sample.fps}/></Sequence>)}</AbsoluteFill>;
}
