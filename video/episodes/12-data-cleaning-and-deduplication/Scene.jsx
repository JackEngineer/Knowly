import React from 'react';
import LessonPaper from '../06-tokens-and-context-window/scenes/LessonPaper';
import Opening from './Opening';
import Closing from './Closing';
import story from './story.json';

export function EvidenceScene({shot, step, caption, gridFrame, motion}) {
  const Visual = shot.id <= 7 ? Opening : Closing;
  return <LessonPaper frame={gridFrame} fps={30} shot={shot.id} lessonNumber="12"
    totalShots={story.length} section={shot.section} heading={<span data-board-heading>{shot.heading}</span>}
    caption={caption}>
    <div data-drawing style={{position: 'absolute', left: 92, top: 405, width: 896, height: 1110}}>
      <Visual id={shot.id} step={step} motion={motion}/>
    </div>
  </LessonPaper>;
}
