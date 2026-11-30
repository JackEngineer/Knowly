import React from 'react';
import {Easing, interpolate} from 'remotion';

const ink = '#203c34', muted = '#52695f', green = '#17685c', rust = '#a54024';
const line = '#c9d3c4', sheet = '#fffdf7', pale = '#edf2e9';
const history = '我用的是新版笔记应用。';
const question = '没网时能打开笔记正文吗？';
const sourceB = <>离线时只能看到笔记标题，<br/>打开正文需要联网。</>;
const passages = [
  {id:'A', title:'旧版说明', score:'0.9446', color:rust},
  {id:'B', title:'新版说明', score:'0.9409', color:green},
  {id:'C', title:'标签说明', score:'0.9332', color:'#416875'},
];
const at = (left, top, width, height) => ({position:'absolute', left, top, width, height});
const surface = {borderRadius:18, background:sheet, border:'2px solid '+line, boxSizing:'border-box'};
const tween = (frame, start, frames=12) => interpolate(frame, [start, start+frames], [0,1],
  {easing:Easing.inOut(Easing.cubic), extrapolateLeft:'clamp', extrapolateRight:'clamp'});

function Text({x, y, width, size, color=ink, bold=false, children, style}) {
  return <div style={{...at(x,y,width), color, fontSize:size, fontWeight:bold ? 680 : 460,
    lineHeight:1.35, ...style}}>{children}</div>;
}

function Badge({doc, neutral=false}) {
  return <span style={{display:'inline-flex', alignItems:'center',justifyContent:'center',
    width:59,height:59, borderRadius:9, background:neutral ? ink : doc.color,
    color:sheet,fontWeight:720,fontSize:36,flexShrink:0}}>{doc.id}</span>;
}

function Doc({doc, x, y, width, height, body, rank, neutral=false, style}) {
  return <div style={{...at(x,y,width,height), ...surface, padding:'24px 28px', ...style}}>
    <div style={{display:'flex',alignItems:'center',gap:19}}>
      <Badge doc={doc} neutral={neutral}/>
      <b style={{fontSize:39, color:neutral ? ink : doc.color}}>{doc.title}</b>
      {rank && <span style={{marginLeft:'auto',fontSize:28,color:muted}}>{rank}</span>}
    </div>
    {body && <div style={{marginTop:21,fontSize:39,lineHeight:1.46,color:ink}}>{body}</div>}
  </div>;
}

function Down({x=540,y,height,amount=1,color=muted}) {
  const h = 3+(height-15)*amount;
  return <svg style={at(x-14,y,28,height)} viewBox={`0 0 28 ${height}`} opacity={amount}>
    <path d={`M14 0V${h}`} fill="none" stroke={color} strokeWidth="4"/>
    <path d={`M3 ${h} l11 12 11 -12Z`} fill={color}/>
  </svg>;
}

function Ranking({frame,t}) {
  const query = t('query','当前问句'), version=t('version','上一轮说的');
  const vector=t('vector','变成向量'), sort=t('sort','相似度排序');
  const ranks=[t('rankA','第一'),t('rankB','第二'),t('rankC','第三')];
  const cut=t('topTwo','先取前两段');
  return <>
    <div style={{...at(112,465,856,164),...surface}}>
      <Text x={30} y={20} size={31} color={muted}>搜索用的问句</Text>
      <Text x={30} y={79} size={43} bold>{frame>=query ? question : '…'}</Text>
    </div>
    <Text x={126} y={653} width={840} size={32} color={muted}>
      {frame>=vector ? '问句与三段原文都转成向量' : frame>=version ? '上一轮的“新版”留到选资料时使用' : ''}
    </Text>
    <div style={{...at(112,766,856,580),opacity:frame>=sort ? 1:0}}>
      <Text x={28} y={0} size={31} color={muted}>名次</Text>
      <Text x={162} y={0} size={31} color={muted}>资料</Text>
      <Text x={641} y={0} size={31} color={muted}>余弦相似度</Text>
      {frame>=cut && <div style={{...at(0,73,856,283),...surface,background:pale,borderColor:green}}/>}
      {passages.map((doc,i) => {
        const known=frame>=ranks[i];
        return <div key={doc.id} style={{...at(28,100+i*146+(i===2 ? 56:0),792,90),
          display:'flex',alignItems:'center',fontSize:41}}>
          <b style={{width:127}}>{i+1}</b>
          {known ? <>
            <Badge doc={doc}/><span style={{marginLeft:19,fontWeight:680}}>{doc.title}</span>
            <span style={{marginLeft:'auto',fontVariantNumeric:'tabular-nums'}}>{doc.score}</span>
          </> : <span style={{color:muted}}>？</span>}
        </div>;
      })}
      {frame>=cut && <div style={{...at(2,373,850,47),color:green,fontSize:32,fontWeight:650,textAlign:'right'}}>
        <span style={{display:'inline-block',verticalAlign:'middle',width:590,height:3,
          marginRight:25,background:green,transformOrigin:'left',transform:`scaleX(${tween(frame,cut)})`}}/>
        取前两段
      </div>}
    </div>
  </>;
}

function Filter({frame,t}) {
  const version=t('version','自己用的是新版'), rule=t('rule','设了一条规则');
  const title=t('title','标题叫'), selected=t('onlyB','只有|B');
  const move=tween(frame,selected,14);
  return <>
    <div style={{...at(112,480,856,167),...surface}}>
      <Text x={30} y={19} size={31} color={muted}>用户上一轮说</Text>
      <Text x={30} y={78} size={44} bold>{frame>=version ? history:'…'}</Text>
    </div>
    <Text x={117} y={711} size={34} color={muted}>{frame>=rule && '按标题筛选'}</Text>
    <Text x={356} y={697} size={46} bold>{frame>=title && '只留“新版说明”'}</Text>
    <Doc doc={passages[0]} rank="第一" x={112} y={801} width={405} height={142}
      style={{opacity:1-.45*move}}/>
    <Doc doc={passages[1]} rank="第二" x={563} y={801} width={405} height={142}
      style={{borderColor:frame>=selected ? green:line}}/>
    <div style={{...at(112,1146,856,247),...surface,background:pale}}>
      <Text x={29} y={24} size={33} color={muted}>本轮选中的原文</Text>
      {move===1 && <Text x={32} y={106} width={786} size={39}>{sourceB}</Text>}
    </div>
    {frame>=selected && <>
      <Down x={905} y={955} height={153} amount={move} color={green}/>
      <Text x={320} y={980} size={32} color={muted}>筛掉 A</Text>
      <div style={{...at(652-114*move,971+196*move),display:'flex',alignItems:'center',
        gap:15,background:sheet,borderRadius:9,color:green}}>
        <Badge doc={passages[1]}/><b style={{fontSize:36}}>新版说明</b>
      </div>
    </>}
  </>;
}

function Request({frame,t}) {
  const doc=t('doc','B'), version=t('version','用户说过的版本'), q=t('question','这次的问题');
  const rule=t('rule','答题要求'), cite=t('cite','有依据'), insufficient=t('insufficient','资料不够');
  const enter=tween(frame,doc,13);
  return <div style={{...at(112,490,856,946),...surface}}>
    <Text x={31} y={24} size={30} color={muted} bold>答题要求</Text>
    {frame>=rule && <Text x={31} y={76} width={790} size={33} style={{lineHeight:1.47}}>
      只根据本轮给出的资料回答用户的问题。<br/>
      <span style={{color:frame>=cite && frame<insufficient ? green:ink}}>用简短中文作答，有依据时在句末标出资料编号。</span><br/>
      <span style={{color:frame>=insufficient ? green:ink}}>资料不足以回答用户的问题时，只回复：<br/>根据本轮资料，无法确认。</span>
    </Text>}
    {[[319,'上一轮',history,version],[500,'资料',sourceB,doc],
      [760,'问题',question,q]].map(([y,label,value,cue])=><div key={label} style={{
        ...at(30,y-22,792,label==='资料' ? 234:174),borderTop:'2px solid '+line,
        background:frame>=cue && frame<cue+15 ? pale:'transparent'}}>
        <Text x={3} y={24} size={31} bold color={label==='资料' ? green:muted}>{label}</Text>
        <Text x={3} y={81} width={780} size={40}>
          {(label==='资料' ? enter===1 : frame>=cue) && value}
        </Text>
      </div>)}
    <div style={{...at(426-303*enter,677-185*enter),display:'flex',alignItems:'center',
      gap:15,background:sheet,borderRadius:9,color:green}}>
      <Badge doc={passages[1]}/><b style={{fontSize:36}}>新版说明</b>
    </div>
  </div>;
}

function CitedB({frame,t}) {
  const answer=t('answer','不能'), heading=t('heading','离线时只能'), network=t('network','打开正文需要联网');
  const cite=t('citeB','B'), source=t('source','我们回头读一下'), quote=t('quote','打开正文需要联网',2);
  return <>
    <div style={{...at(112,494,856,274),...surface}}>
      <Text x={29} y={24} size={31} color={muted} bold>模型回答</Text>
      <Text x={29} y={95} width={788} size={44} bold>
        {frame>=answer ? '不能。':'？'}{frame>=heading && '离线时只能看到笔记标题，'}<br/>
        {frame>=network && '打开正文需要联网。'}{frame>=cite && <span style={{color:green}}> [B]</span>}
      </Text>
    </div>
    <Down y={783} height={94} amount={tween(frame,cite)} color={green}/>
    {frame>=source && <Doc doc={passages[1]} x={112} y={899} width={856} height={287}
      style={{borderColor:frame>=quote ? green:line}} body={<>
        离线时只能看到笔记标题，<br/>
        <span style={{color:frame>=quote ? green:ink,position:'relative',
          fontWeight:frame>=quote ? 700:460}}>打开正文需要联网。
          {frame>=quote && <span style={{...at(0,'100%','100%',4),background:green,
            transformOrigin:'left',transform:`scaleX(${tween(frame,quote,13)})`}}/>}
        </span>
      </>}/>}
  </>;
}

function Diagnose({frame,t}) {
  const steps=[
    ['搜索候选','新版说明 B 搜到了吗？',t('search','新版说明有没有被搜到')],
    ['模型输入','发给模型的资料里有 B 吗？',t('input','有没有放进')],
    ['回答依据','B 的原文能支持这句回答吗？',t('compare','拿模型的回答')],
  ];
  const support=t('support','看原文能不能支持');
  const traceY = 550 + 304*tween(frame,steps[1][2],12) + 304*tween(frame,steps[2][2],12);
  return <>
    {steps.map(([label,body,cue],i)=>{
      const y=480+304*i;
      const active=frame>=cue;
      return <React.Fragment key={label}>
        <div style={{...at(176,y,792,204),...surface,borderColor:active ? green:line}}>
          <Text x={63} y={24} size={32} color={muted} bold>{label}</Text>
          <Text x={63} y={95} width={594} size={41} bold color={i===2 && frame>=support ? green:ink}>
            {active && body}
          </Text>
        </div>
        <div style={{...at(111,y+66,90,72),...surface,background:active ? green:pale,
          textAlign:'center',paddingTop:7,color:active ? sheet:muted,fontWeight:680,fontSize:40}}>
          {i+1}
        </div>
        {i<2 && <Down x={367} y={y+215} height={70} amount={tween(frame,steps[i+1][2]-8,8)}/>}
      </React.Fragment>;
    })}
    {frame>=steps[0][2] && <div style={{...at(866,traceY,63,65)}}>
      <Badge doc={passages[1]}/>
    </div>}
    {frame>=support && <div style={{...at(179,1320,787,136),borderTop:'2px solid '+line}}>
      {['回答 [B]','B 原文'].map((label,i)=><Text key={label} x={5} y={13+i*56}
        width={750} size={33} color={i===1 ? green:ink} style={{display:'flex'}}>
        <b style={{width:168}}>{label}</b><span>打开正文需要联网。</span>
      </Text>)}
    </div>}
  </>;
}

function Quiz({frame,t}) {
  const found=t('foundB','B'), sent=t('sentB','B',2), wrong=t('wrongAnswer','没网也能打开正文');
  const cited=t('citeB','B',3), which=t('which','你会去查哪一步'), evidence=t('evidence','原文里哪几个字');
  return <>
    <Text x={112} y={475} width={860} size={40} bold>
      {frame>=found && '搜索找到了 B，'}{frame>=sent && '发给模型的也是 B。'}
    </Text>
    {frame>=sent && <Doc doc={passages[1]} neutral x={112} y={610} width={856} height={267}
      body={<>离线时只能看到笔记标题，<br/>打开正文需要联网。</>}/>}
    {frame>=wrong && <div style={{...at(112,968,856,227),...surface}}>
      <Text x={31} y={28} size={31} color={muted} bold>假设回答</Text>
      <Text x={31} y={102} width={780} size={45}>没网也能打开正文。{frame>=cited && ' [B]'}</Text>
    </div>}
    {frame>=which && <div style={{...at(114,1261,850,144),borderTop:'2px solid '+line}}>
      <Text x={0} y={27} width={850} size={40} bold>你会去查哪一步？</Text>
      {frame>=evidence && <Text x={0} y={96} width={850} size={40} bold>
        原文里哪几个字能看出它答反了？
      </Text>}
    </div>}
  </>;
}

function Preview({frame,t}) {
  const next=t('source','资料的源头');
  const cards=[['文档',t('document','文档')],['网页',t('web','网页')],['扫描件',t('scan','扫描件')]];
  return <>
    {frame<next ? <div style={{...at(112,751,856,202),...surface,display:'flex',
      alignItems:'center',justifyContent:'space-evenly',fontSize:54, fontWeight:680}}>
      <span style={{color:green}}>找回原文</span><span style={{color:muted}}>→</span>
      <span style={{opacity:frame>=t('answer','问答') ? 1:.25}}>参考原文回答</span>
    </div> : <>
      {cards.map(([label,cue],i)=>{
        const pos=tween(frame,cue,11);
        return <div key={label} style={{...at(119+291*i,625+35*(1-pos),249,322),...surface,
          padding:'26px',opacity:pos,borderTop:'7px solid '+(i===2 ? rust:green),
          boxShadow:'5px 7px 0 #e4ddcc'}}>
          {i===1 && <div style={{color:green,letterSpacing:6,fontSize:23}}>● ● ●</div>}
          {i===2 && <div style={{...at(16,20,211,172),border:'2px dashed '+rust}}/>}
          {[0,1,2].map(k=><div key={k} style={{...at(29,73+k*37,161-k*26,4),
            background:k===0 ? green:line}}/>)}
          <Text x={28} y={223} size={47} bold>{label}</Text>
        </div>;
      })}
      <div style={{...at(112,1059,856,233), borderTop:'2px solid '+line}}>
        <Text x={0} y={53} size={36} color={green} bold>第 08 课</Text>
        <Text x={0} y={121} size={67} bold>知识数据来源</Text>
      </div>
    </>}
  </>;
}

const scenes = {7:Ranking,8:Filter,9:Request,10:CitedB,15:Diagnose,16:Quiz,17:Preview};

export default function PracticeScenes({shot,frame,cueAt,cues={}}) {
  const Scene=scenes[shot];
  const t=(name,phrase,occurrence=1)=>cues[name] ?? cueAt(phrase,occurrence);
  return <Scene frame={frame} t={t}/>;
}
