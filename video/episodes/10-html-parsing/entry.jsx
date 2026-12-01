import React from 'react';
import {Audio, Composition, registerRoot, Sequence, useCurrentFrame} from 'remotion';
import LessonPaper from '../06-tokens-and-context-window/scenes/LessonPaper';
import Visuals from './Visuals';
import timing from './timing.json';
import reversalVoice from './.build/reversal.wav';
import fullVoice from './.build/full.wav';

const AUDIO = {reversal: reversalVoice, full: fullVoice};
const TITLES = {
  1: ['网页解析 · HTML', '网页里的答案，读得对吗'],
  2: ['网页解析', '网页解析是什么'],
  3: ['浏览器显示', '浏览器里的两个按钮'],
  4: ['去掉标签 · 猜题', '去掉标签，你猜'],
  5: ['去掉标签 · 实测', '去掉标签后的全部文字'],
  6: ['读取原因', 'hidden 只管显示'],
  7: ['版本对不上', '版本跟句子分开了'],
  8: ['只读正文', '只读正文，接上版本'],
  9: ['保留出处', '记下网址和锚点'],
  10: ['回答用户', '客服能回答开头的问题了'],
  11: ['换网站核对', '换个网站，先对一对'],
  12: ['新材料 · 动手练习', '换一个网页，你来判断'],
  13: ['练习答案', '找对那一框，再核对答案'],
};

function Shot({shot, timelineFrame, fps}) {
  const localFrame = useCurrentFrame();
  const [section, heading] = TITLES[shot.id];
  const caption = shot.cues.find(({from, to}) => from <= localFrame && localFrame < to)?.text;
  return <LessonPaper frame={timelineFrame} fps={fps} shot={shot.id} lessonNumber="10" totalShots={13}
    section={section} heading={heading} caption={caption}>
    <Visuals shot={shot.id} events={shot.events} page={timing.page} practice={timing.practice}/>
  </LessonPaper>;
}

function Lesson({kind}) {
  const timelineFrame = useCurrentFrame();
  const {shots, fps} = timing[kind];
  return <>
    {shots.map(shot => <Sequence key={shot.id} from={shot.from} durationInFrames={shot.length} layout="none">
      <Shot shot={shot} timelineFrame={timelineFrame} fps={fps}/>
    </Sequence>)}
    <Audio src={AUDIO[kind]}/>
  </>;
}

function Root() {
  return <>
    <Composition id="Knowly10ReversalSample" component={Lesson} defaultProps={{kind: 'reversal'}}
      width={1080} height={1920} fps={timing.reversal.fps} durationInFrames={timing.reversal.durationInFrames}/>
    <Composition id="Knowly10Full" component={Lesson} defaultProps={{kind: 'full'}}
      width={1080} height={1920} fps={timing.full.fps} durationInFrames={timing.full.durationInFrames}/>
  </>;
}

registerRoot(Root);
