import React from 'react';
import {Composition, Img, interpolate, registerRoot, useCurrentFrame} from 'remotion';
import LessonPaper from '../episodes/06-tokens-and-context-window/scenes/LessonPaper';

const colors = {ink: '#203c34', teal: '#17685c', rule: '#c9d3c4', paper: '#fffdf7'};

function fittedSize(text, width, height, preferred, lineHeight) {
  for (let size = preferred; size >= 16; size--) {
    const columns = Math.max(1, Math.floor(width / size));
    const lines = text.split(/\r?\n/u).reduce((sum, line) => sum + Math.max(1, Math.ceil([...line].length / columns)), 0);
    if (lines * size * lineHeight <= height) return size;
  }
  return 16;
}

function Card({card, index, count, frame}) {
  const height = (1090 - (count - 1) * 24) / count;
  const imageWidth = card.image ? 370 : 0;
  const width = 824 - (card.image ? imageWidth + 28 : 0);
  const bodyHeight = height - 106;
  const wide = card.imageLayout === 'wide';
  const fontSize = fittedSize(card.text, wide ? 824 : width, wide ? 194 : bodyHeight, count === 1 ? 46 : 40, 1.4);
  const progress = interpolate(frame - card.at, [0, 10], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  if (frame < card.at) return null;
  return <div style={{position: 'absolute', left: 92, top: 414 + index * (height + 24), width: 896,
    height, boxSizing: 'border-box', padding: '24px 34px', border: `2px solid ${colors.rule}`,
    borderRadius: 16, background: colors.paper,
    transform: `translateY(${(1 - progress) * 12}px)`}}>
    <div style={{color: colors.teal, fontSize: 32, lineHeight: 1.3, fontWeight: 650,
      whiteSpace: 'nowrap', marginBottom: 18}}>{card.label}</div>
    {wide ? <div style={{display: 'flex', flexDirection: 'column', gap: 24, height: bodyHeight}}>
      <Img src={card.image} style={{display: 'block', width: 824, height: 'auto',
        maxHeight: bodyHeight - 218, objectFit: 'contain', flexShrink: 0}}/>
      <div style={{width: 824, color: colors.ink, fontSize, lineHeight: 1.4,
        whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'}}>{card.text}</div>
    </div> : <div style={{display: 'flex', gap: 28, height: bodyHeight, alignItems: 'center'}}>
      {card.image && <Img src={card.image} style={{width: imageWidth, height: bodyHeight,
        objectFit: 'contain', flexShrink: 0}}/>}
      <div style={{width, color: colors.ink, fontSize, lineHeight: 1.4,
        whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'}}>{card.text}</div>
    </div>}
  </div>;
}

export function KnowlyShot({shot, lessonNumber, fps, totalShots, startFrame = 0}) {
  const frame = useCurrentFrame();
  const caption = shot.cues.find(cue => cue.from <= frame && frame < cue.to)?.text;
  const headingSize = fittedSize(shot.heading, 914, 90, 72, 1.1);
  return <LessonPaper frame={startFrame + frame} fps={fps} shot={shot.id} lessonNumber={lessonNumber}
    totalShots={totalShots} section={shot.section} heading={<span style={{fontSize: headingSize}}>{shot.heading}</span>}
    caption={caption}>
    {shot.cards.map((card, index) => <Card key={index} card={card} index={index}
      count={shot.cards.length} frame={frame}/>)}
  </LessonPaper>;
}

const defaultProps = {lessonNumber: '01', fps: 30, totalShots: 1, startFrame: 0,
  shot: {id: 1, section: '知识库实战学习', heading: '从镜头开始', frames: 90, cues: [],
    cards: [{at: 0, label: '学习目标', text: '用同一份镜头设计预览分镜与动画。'}]}};

function Root() {
  return <Composition id="KnowlyShot" component={KnowlyShot} width={1080} height={1920}
    fps={30} durationInFrames={90} defaultProps={defaultProps}
    calculateMetadata={({props}) => ({durationInFrames: props.shot.frames, fps: props.fps})}/>;
}

registerRoot(Root);
