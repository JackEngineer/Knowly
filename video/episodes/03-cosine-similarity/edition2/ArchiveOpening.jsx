import React from 'react';
import {Img, OffthreadVideo, Sequence} from 'remotion';
import closedDrawer from './archive/closed.jpg';
import drawerMotion from './archive/opening.mp4';
import openDrawer from './archive/open.jpg';

const ink = 'var(--space-ink, #143e39)';
const vermilion = 'var(--space-red, #bd4a2e)';
const brass = 'var(--space-gold, #bc8b4e)';
const plate = {width: '100%', height: '100%', display: 'block', objectFit: 'cover'};
const framesInDrawerMove = 72;

export function ArchiveOpening({frame, at, progress}) {
  const opening = at('s01-05');
  const question = progress('s01-04', 21);
  const promptLine = progress('s01-04', 17, 21);
  const slide = progress('s01-05', 35);
  const drift = Math.min(1, Math.max(0, frame / 500));
  const lift = Math.min(1, Math.max(0, frame / 26));
  const push = Math.min(1, frame / at('s01-04'));
  const cameraScale = 1.005 + .055*drift + .17*push*(1-question);
  return <>
    <div style={{position:'absolute',left:75,right:75,top:425,
      transform:`translateY(${16*(1-question)}px)`,opacity:question,color:ink}}>
      <div style={{fontSize:33,fontWeight:650,letterSpacing:3,color:vermilion}}>我的问题</div>
      <div style={{fontFamily:'"Songti SC", "STSong", serif',fontWeight:700,fontSize:71,
        lineHeight:1.23,marginTop:12}}>没网时还能查笔记吗？</div>
      <div style={{height:5,width:139*promptLine,marginTop:8,background:vermilion}}/>
    </div>
    <div style={{position:'absolute',top:423+196*question+10*(1-lift),left:73,right:73,
      height:738,overflow:'hidden',borderRadius:3,opacity:.55+.45*lift}}>
      <div style={{width:'100%',height:'100%',
        transform:`translate(${-3*drift}px, ${1.5*drift}px) scale(${cameraScale})`,
        transformOrigin:'50% 56%'}}>
        <Sequence from={0} durationInFrames={opening} layout="none">
          <Img src={closedDrawer} style={plate}/>
        </Sequence>
        <Sequence from={opening} durationInFrames={framesInDrawerMove} layout="none">
          <OffthreadVideo muted src={drawerMotion} style={plate}/>
        </Sequence>
        <Sequence from={opening+framesInDrawerMove} layout="none">
          <Img src={openDrawer} style={plate}/>
        </Sequence>
      </div>
    </div>
    <div style={{position:'absolute',left:76,right:76,top:1400,display:'flex',gap:24,opacity:slide}}>
      {['已下载的笔记','笔记正文','笔记标签'].map((label,index)=>{
        const p=progress('s01-05',16,25+index*7);
        return <div key={label} style={{flex:1,borderTop:`2px solid ${brass}`,paddingTop:15,
          transform:`translateY(${18*(1-p)}px)`,opacity:p,color:ink}}>
          <div style={{fontFamily:'Georgia, serif',fontSize:46,lineHeight:1,color:vermilion}}>{'ABC'[index]}</div>
          <div style={{fontSize:33,fontWeight:550,marginTop:8}}>{label}</div>
        </div>;
      })}
    </div>
  </>;
}
