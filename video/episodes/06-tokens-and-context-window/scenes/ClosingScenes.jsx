import React from 'react';
import {interpolate} from 'remotion';

const ink = '#203c34', teal = '#17685c', rust = '#a54024';
const muted = '#52695f', line = '#c9d3c4', paper = '#faf5e9', sheet = '#fffcf5';
const pale = '#e6f0e5', warm = '#f4ddcd';
const question = '没网时能打开笔记正文吗？';
const history = '我用的是新版笔记应用。';
const rule = '只根据资料回答。资料不足就说无法确认。';
const docs = [
  {letter:'A', name:'旧版说明', text:'离线时可以查看已下载的笔记。'},
  {letter:'B', name:'新版说明', text:'离线时只能看到笔记标题，打开正文需要联网。'},
  {letter:'C', name:'标签说明', text:'给笔记添加标签，可以按主题整理。'},
];
const pos = (x,y,w,h) => ({position:'absolute', left:x, top:y, width:w, height:h, boxSizing:'border-box'});
const progress = (f,start,length=9) => interpolate(f,[start,start+length],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});

function Card({x=96,y,w=888,h,fill=sheet,stroke=line,style,children}) {
  return <div style={{...pos(x,y,w,h), border:'2px solid '+stroke, borderRadius:16, background:fill, ...style}}>{children}</div>;
}
function Text({x=0,y=0,w,size=40,color=ink,bold=false,style,children}) {
  return <div style={{...pos(x,y,w),fontSize:size,color,fontWeight:bold?700:500,
    lineHeight:1.32, whiteSpace:'pre-line', ...style}}>{children}</div>;
}
function Tag({children,active=false}) {
  return <span style={{padding:'10px 18px',borderRadius:8,border:'2px solid '+(active?teal:line),
    background:active?pale:sheet,color:active?teal:ink,fontSize:34,fontWeight:650}}>{children}</span>;
}
function Countdown({frame,start,seconds}) {
  if (frame<start) return null;
  return <div style={{...pos(888,1378,83,83),border:'3px solid '+muted,borderRadius:'50%',
    color:ink,display:'grid',placeItems:'center',fontSize:43,fontWeight:700}}>
    {Math.max(1,seconds-Math.floor((frame-start)/24))}</div>;
}

function HistoryBudget({frame:f,cues:c}) {
  const removed = f>=c.remove, done = f>=c.to71;
  const used = 82 - 11 * progress(f,c.to71,12);
  return <>
    <Text x={99} y={405} w={870} size={37} color={muted} bold>本轮输入</Text>
    <div style={{...pos(99,476,884),display:'flex',gap:14}}>
      {['规则','问题',...docs.map(d=>d.name)].map((v,i)=><Tag key={v} active={i>1 && f>=c.docs}>{v}</Tag>)}
    </div>
    <Card y={594} h={135} fill={removed?warm:sheet} stroke={removed?'#d6ac95':line}>
      <Text x={27} y={41} w={150} size={35} color={removed?rust:muted} bold>{removed?'省去此行':'上一轮'}</Text>
      <Text x={202} y={36} w={630} size={41} style={{textDecoration:removed?'line-through':'none',
        transform:'translateX('+(-12*progress(f,c.remove))+ 'px)'}}>{history}</Text>
    </Card>
    <svg viewBox="0 0 900 540" style={pos(90,788,900,540)}>
      <text x="6" y="40" fill={muted} fontSize="34" fontWeight="650">教学窗口 100 Token</text>
      {[{y:132,w:82,label:'带上一轮',text:'82',show:true},
        {y:342,w:used,label:'省去上一轮',text:done?'71':'？',show:removed}].map(b=>b.show&&
        <g key={b.label}><text x="6" y={b.y-19} fontSize="37" fill={ink}>{b.label}</text>
          <rect x="6" y={b.y} width="888" height="89" fill="#e4e8dd" stroke={line}/>
          <rect x="6" y={b.y} width={8.88*b.w} height="89" fill={teal}/>
          <text x="40" y={b.y+61} fontSize="51" fill={sheet} fontWeight="750">{b.text}</text>
        </g>)}
      <path d="M672 111 V442" stroke="#cc946a" strokeDasharray="9 7" strokeWidth="4"/>
      <text x="672" y="493" textAnchor="middle" fill={rust} fontSize="34">输入预算 75</text>
    </svg>
    {f>=c.budget&&<Text x={96} y={1370} w={885} size={48} color={teal} bold>71 ≤ 75，整份输入符合预算</Text>}
  </>;
}

function WhichVersion({frame:f,cues:c}) {
  return <>
    <Card y={401} h={212} fill={f>=c.history?pale:paper}>
      <Text x={28} y={24} size={31} color={muted} bold>聊天记录</Text>
      <Text x={32} y={90} size={44} color={f>=c.history?teal:muted}>{f>=c.history?history:'这一轮省去了上一轮的话'}</Text>
    </Card>
    <Card y={664} h={486}>
      <Text x={28} y={24} w={790} size={33} color={muted} bold>这次发给模型的内容</Text>
      <Text x={30} y={95} w={825} size={50} bold>{f>=c.question?question:'本轮问题'}</Text>
      <div style={{...pos(30,213,822,88),display:'flex',gap:20}}>
        {docs.map((d,i)=><Tag key={d.letter} active={i===0&&f>=c.old||i===1&&f>=c.newer}>{d.name}</Tag>)}
      </div>
      {f>=c.unknown&&<Text x={30} y={346} w={825} size={43} color={rust} bold>
        {f>=c.absent?'用户用的版本：本轮未提供':'用户用的版本：？'}</Text>}
    </Card>
    {f>=c.split&&<div style={{...pos(101,1234,878),display:'flex',gap:21}}>
      <Tag active>分别说明两个版本</Tag>{f>=c.ask&&<Tag active>先询问用户版本</Tag>}
    </div>}
    {f>=c.bring&&<Text x={103} y={1382} w={869} size={39} color={teal} bold>要用上“新版”，就把这条历史带进本轮。</Text>}
  </>;
}

function Dialog({showHistory=true}) {
  return <Card y={398} h={203} fill={pale}>
    <Text x={27} y={25} size={31} color={teal} bold>上一轮</Text>
    <Text x={213} y={23} w={640} size={40} bold>{showHistory?history:'…'}</Text>
    <div style={{...pos(27,99,830,2),background:line}}/>
    <Text x={27} y={125} size={31} color={teal} bold>本轮问题</Text>
    <Text x={213} y={119} w={651} size={40} bold>{question}</Text>
  </Card>;
}
function SourceList({visible=true,focus=-1}) {
  return visible&&docs.map((d,i)=><Card key={d.letter} y={640+i*215} h={191}
    fill={focus===i?pale:sheet} stroke={focus===i?teal:line}>
    <div style={{...pos(24,24,65,63),borderRadius:9,background:focus===i?teal:paper,
      border:'2px solid '+line,display:'grid',placeItems:'center',color:focus===i?sheet:muted,
      fontSize:37,fontWeight:700}}>{d.letter}</div>
    <Text x={117} y={25} w={711} size={34} color={focus===i?teal:muted} bold>{d.name}</Text>
    <Text x={117} y={82} w={722} size={40}>{i===1?'离线时只能看到笔记标题，\n打开正文需要联网。':d.text}</Text>
  </Card>);
}
function ReadAndChoose({shot,frame:f,cues:c}) {
  const reading=shot===13;
  const focus=reading && f<c.clear ? (f>=c.tags?2:f>=c.newer?1:f>=c.old?0:-1) : -1;
  return <>
    <Dialog showHistory={!reading||f>=c.returnVersion}/>
    <SourceList visible={!reading||f>=c.showDocs} focus={focus}/>
    {!reading&&<>
      <Text x={105} y={1327} w={763} size={49} bold>留哪一段？</Text>
      {f>=c.evidence&&<Text x={106} y={1418} w={755} size={38} color={muted}>原文里的依据是哪几个字？</Text>}
      <Countdown frame={f} start={c.pause} seconds={4}/>
    </>}
  </>;
}

function EvidenceAnswer({frame:f,cues:c}) {
  if (f<c.choose) return <><Dialog/><SourceList/></>;
  const quote='打开正文需要联网';
  const chars=f<c.quote?0:f<c.network?Math.min(4,1+Math.floor(4*progress(f,c.quote,Math.max(1,c.network-c.quote)))):Math.min(quote.length,5+Math.floor(4*progress(f,c.network,10)));
  return <>
    <Text x={100} y={404} size={33} color={muted} bold>上一轮</Text>
    <Text x={100} y={463} w={870} size={47} bold style={{color:f>=c.version?teal:ink}}>{history}</Text>
    <Card y={565} h={301} stroke={teal}>
      <Text x={34} y={26} size={39} color={teal} bold>B　新版说明</Text>
      <Text x={34} y={110} w={817} size={51}>离线时只能看到笔记标题，</Text>
      <Text x={34} y={187} w={817} size={51}>
        <span style={{color:rust,background:warm,fontWeight:700}}>{quote.slice(0,chars)}</span>{quote.slice(chars)}。</Text>
    </Card>
    {f>=c.answer&&<><Text x={487} y={867} w={106} size={53} color={teal} style={{textAlign:'center'}}>↓</Text>
      <Card y={948} h={242} fill={pale}>
        <Text x={31} y={23} size={32} color={teal} bold>给用户的回答</Text>
        <Text x={31} y={81} w={818} size={46} bold>没网时只能看到标题。{f>=c.reconnect?'\n要打开正文，得联网。':''}</Text>
      </Card></>}
    {f>=c.assemble&&<><div style={{...pos(100,1244,877,2),background:line}}/>
      <Text x={102} y={1290} w={585} size={38} color={teal} bold>整份输入</Text>
      <Text x={102} y={1380} w={665} size={34}>规则、上一轮、新版说明、问题</Text>
      {f>=c.count&&<Text x={562} y={1270} w={412} size={61} bold style={{textAlign:'right',whiteSpace:'nowrap'}}>54 Token</Text>}
    </>}
  </>;
}

function CarryCondition({frame:f,cues:c}) {
  return <>
    <Text x={100} y={415} w={880} size={45} bold>{f>=c.switch?'换掉哪个条件，答案也可能变？':'什么条件会影响答案？'}</Text>
    <div style={{...pos(101,520,878),display:'flex',gap:22}}>
      {f>=c.version&&<Tag active>版本</Tag>}{f>=c.model&&<Tag>设备型号</Tag>}{f>=c.date&&<Tag>日期</Tag>}
    </div>
    <Card x={98} y={697} w={344} h={222}><Text x={27} y={23} size={31} color={muted}>本例的条件</Text>
      <Text x={30} y={101} w={285} size={54} color={teal} bold>新版</Text></Card>
    <Text x={458} y={771} w={97} size={53} color={teal}>→</Text>
    <Card x={559} y={697} w={427} h={222} stroke={f>=c.proof?teal:line}>
      <Text x={27} y={23} size={31} color={muted}>对应原文</Text>
      <Text x={27} y={100} w={373} size={40} bold>打开正文需要联网。</Text></Card>
    {f>=c.message&&<>
      <Text x={101} y={1014} size={37} bold>实际调用模型时</Text>
      <Card y={1094} h={138}><Text x={24} y={41} size={36} color={teal} bold>输入</Text>
        <Text x={203} y={44} w={653} size={35}>
          {f>=c.tool?'消息格式、工具说明可能占用空间。':'消息格式也可能占用空间。'}</Text></Card>
    </>}
    {f>=c.max&&<Card y={1276} h={151} stroke={teal}><Text x={24} y={44} size={36} color={teal} bold>最大输出</Text>
      {f>=c.limit&&<Text x={203} y={48} w={654} size={35}>单次回答最多能生成多少 Token</Text>}</Card>}
  </>;
}

function ExamOption({y,title,count,entries}) {
  return <Card y={y} h={267}><Text x={27} y={22} w={400} size={40} bold>{title}</Text>
    {count&&<Text x={465} y={26} w={390} size={38} bold style={{textAlign:'right'}}>合计 {count} Token</Text>}
    <div style={{...pos(28,91,828,2),background:line}}/>
    {entries.map((d,i)=><React.Fragment key={d.letter}>
      <Text x={27} y={117+73*i} w={168} size={30} color={muted} bold>{d.name}</Text>
      <Text x={210} y={111+73*i} w={639} size={36}>{d===docs[1]?'离线时只能看到笔记标题，\n打开正文需要联网。':d.text}</Text>
    </React.Fragment>)}
  </Card>;
}
function Exercise({frame:f,cues:c}) {
  return <>
    <Text x={99} y={405} w={450} size={44} bold>{f>=c.total?'教学窗口 100':'教学窗口'}</Text>
    {f>=c.reserve&&<Text x={502} y={410} w={473} size={37} color={teal} bold style={{textAlign:'right'}}>给回答预留 30 Token</Text>}
    <div style={{...pos(98,484,884,2),background:line}}/>
    {f>=c.version&&[['共同规则',rule],['共同历史',history],['共同问题',question]].map(([label,value],i)=><React.Fragment key={label}>
      <Text x={101} y={503+i*55} w={158} size={30} color={muted} bold>{label}</Text>
      <Text x={263} y={497+i*55} w={713} size={36}>{value}</Text></React.Fragment>)}
    {f>=c.first&&<ExamOption y={675} title="第一份输入" count={f>=c.count65?65:null} entries={[docs[0],docs[2]]}/>}
    {f>=c.second&&<ExamOption y={965} title="第二份输入" count={f>=c.count54?54:null} entries={[docs[1]]}/>}
    {f>=c.fit&&<Text x={102} y={1302} w={810} size={43} bold>哪几份放得下？</Text>}
    {f>=c.answer&&<Text x={102} y={1380} w={768} size={36} color={muted}>用哪份回答？{f>=c.evidence?'依据是哪句话？':''}</Text>}
    <Countdown frame={f} start={c.pause} seconds={6}/>
  </>;
}
function NextLesson({frame:f,cues:c}) {
  const steps=[['找资料',c.search],['选原文',c.pick],['根据原文回答',c.reply]];
  return <>
    {steps.map(([label,start],i)=>{
      if(f<start) return null;
      const x=99+i*307, a=progress(f,start);
      return <React.Fragment key={label}><Card x={x} y={577} w={261} h={282} fill={i===2?pale:sheet}
        style={{opacity:0.2+0.8*a, transform:'translateY('+((1-a)*11)+'px)'}}>
        <svg width="104" height="86" viewBox="0 0 104 86" style={pos(76,30,104,86)} fill="none" stroke={teal} strokeWidth="4">
          {i===0?<><rect x="9" y="19" width="61" height="50" rx="6"/><circle cx="60" cy="43" r="16"/><path d="M71 54l18 17"/></>:
            i===1?<><path d="M19 18h66v52H19z M29 32h44 M29 45h36 M29 58h25"/><path stroke={rust} d="M28 49h39"/></>:
            <><path d="M12 15h78v47H50L32 77V62H12z"/><path d="M25 30h50 M25 44h37"/></>}
        </svg>
        <Text x={10} y={158} w={237} size={i===2?37:45} bold style={{textAlign:'center'}}>{label}</Text>
      </Card>{i>0&&<Text x={x-44} y={684} w={43} size={39} color={teal}>→</Text>}</React.Fragment>;
    })}
    {f>=c.reply&&<Text x={620} y={914} w={348} size={33} color={teal} style={{textAlign:'right'}}>回答可回到原文核对</Text>}
    {f>=c.rag&&<><div style={{...pos(101,1084,878,2),background:line}}/>
      <Text x={99} y={1165} size={36} color={rust} bold>第 07 课</Text>
      <Text x={96} y={1265} w={885} size={77} bold style={{fontFamily:'Georgia,"Songti SC",serif'}}>RAG 工作原理</Text></>}
  </>;
}
const scenes={11:HistoryBudget,12:WhichVersion,13:ReadAndChoose,14:ReadAndChoose,15:EvidenceAnswer,
  16:CarryCondition,17:Exercise,18:NextLesson};
export default function ClosingScenes(props) {
  const Scene=scenes[props.shot];
  return <Scene {...props}/>;
}
