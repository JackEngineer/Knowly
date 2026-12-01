import React from 'react';
import {Audio, Composition, Sequence, useCurrentFrame} from 'remotion';
import LessonPaper from '../../06-tokens-and-context-window/scenes/LessonPaper';
import SampleVisuals from '../sample/Visuals';
import FirstVisuals from './FirstVisuals';
import OtherVisuals from './OtherVisuals';
import timing from './timing.json';
import narration from './.build/narration.wav';
import page from '../../../../lessons/09-pdf-word-parsing/分镜/素材/新版说明-内页.png';
import quote from '../../../../lessons/09-pdf-word-parsing/分镜/素材/第八课-原句.png';
import pdf from '../../../../lessons/09-pdf-word-parsing/实验/PDF实测.json';

const TITLES = {
  1: ['文档解析 · PDF / Word', '把文档读进知识库'],
  2: ['文档解析', '文档解析是什么'],
  3: ['资料来由', '从说明书原句整理成表'],
  4: ['PDF 取字', '从 Word 导出 PDF'],
  5: ['PDF 实测', 'PDF 整页取到了什么'],
  6: ['PDF 分格', '沿 PDF 格线分格读'],
  7: ['Word 猜题', '换回 Word，结果还找得到吗'],
  8: ['Word 实测', 'Word 输出停在表名'],
  9: ['Word 读取范围', '程序跳过了哪一块'],
  10: ['按行列读回', '把“不能”读回原来的格'],
  11: ['保留出处', '客服能回答开头的问题了'],
  12: ['核对版式', '换排版，重新核对'],
  13: ['新材料 · 动手练习', '换一张表，你来判断'],
  14: ['练习答案', '找对行列，再核对答案'],
};
const images = {page, quote, pdfLines: pdf.page_text.split('\n'), rows: pdf.table_rows_from_fixed_regions};
const props = {width: 1080, height: 1920, fps: timing.fps};

function Shot({shot, gridFrame, kind}) {
  const frame = useCurrentFrame();
  const [section, heading] = TITLES[shot.id];
  const caption = shot.cues.find(({from, to}) => from <= frame && frame < to)?.text;
  const Visuals = kind === 'word' || kind === 'practice' ? SampleVisuals :
    shot.id <= 3 ? FirstVisuals : OtherVisuals;
  return <LessonPaper frame={gridFrame} fps={timing.fps} shot={shot.id} lessonNumber="09" totalShots={14}
    section={section} heading={<span style={{fontSize: shot.id === 7 ? 64 : 72}}>{heading}</span>}
    caption={caption}>
    <Visuals shot={shot.id} events={shot.events} images={images}/>
  </LessonPaper>;
}

function Part({kind}) {
  const frame = useCurrentFrame();
  const part = timing.parts[kind];
  const gridFrame = (part.gridStart ?? 0) + frame * (part.gridSpeed ?? 1);
  return part.shots.map(shot => <Sequence key={shot.id} from={shot.from} durationInFrames={shot.length} layout="none">
    <Shot shot={shot} gridFrame={gridFrame} kind={kind}/>
  </Sequence>);
}

function FullLesson() {
  return <>
    {Object.entries(timing.parts).map(([kind, part]) =>
      <Sequence key={kind} from={part.from} durationInFrames={part.length} layout="none">
        <Part kind={kind}/>
      </Sequence>)}
    <Audio src={narration}/>
  </>;
}

export function Lesson09FullComposition() {
  return <Composition id="Knowly09FullLesson" component={FullLesson}
    durationInFrames={timing.durationInFrames} {...props}/>;
}

export function Lesson09NewParts() {
  return <>
    <Composition id="Knowly09Opening" component={Part} defaultProps={{kind: 'opening'}}
      durationInFrames={timing.parts.opening.length} {...props}/>
    <Composition id="Knowly09Bridge" component={Part} defaultProps={{kind: 'bridge'}}
      durationInFrames={timing.parts.bridge.length} {...props}/>
  </>;
}
