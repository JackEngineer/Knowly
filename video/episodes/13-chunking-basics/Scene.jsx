import React from 'react';
import LessonPaper from '../06-tokens-and-context-window/scenes/LessonPaper';
import {C} from '../12-data-cleaning-and-deduplication/PaperKit';
import experiment from '../../../lessons/13-chunking-basics/实验/实测输出.json';
import story from './story.json';

const whole = experiment.cases['整份'];
const chapter = experiment.cases['按章'];
const paragraph = experiment.cases['按段'];
const chapters = whole.retrieved_text.split('\n').filter(line => /^第.+章 /u.test(line));
const [chapterTitle, recovery, deadline] = chapter.kept_text.split('\n\n');
const searchExcerpt = whole.retrieved_text.split('\n\n').find(text => text.startsWith('点首页顶部'));
const days = Number(experiment.question.match(/(\d+) 天/u)[1]);
const limit = Number(deadline.match(/(\d+) 天/u)[1]);
const restoreQuestion = `笔记删了 ${days} 天，还能从回收站恢复吗？`;
const offlineQuestion = '开了离线模式，附件还没下载。\n上飞机断网后能打开吗？';

function Text({children, size = 42, color = C.ink, weight = 500, style}) {
  return <div data-board-text style={{fontSize: size, color, fontWeight: weight, lineHeight: 1.32,
    whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', ...style}}>{children}</div>;
}

function Card({title, meta, tone = 'white', children}) {
  return <div data-board-panel style={{boxSizing: 'border-box', border: `2px solid ${C.rule}`,
    background: C[tone], borderRadius: 16, padding: '23px 30px', display: 'grid', gap: 12}}>
    {(title || meta) && <div style={{display: 'flex', justifyContent: 'space-between', gap: 16}}>
      <Text size={31} color={C.teal} weight={700}>{title}</Text>
      {meta && <Text size={30} color={C.mute}>{meta}</Text>}
    </div>}
    {children}
  </div>;
}

function Pair({children}) {
  return <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20}}>{children}</div>;
}

function Mark({text, terms}) {
  const parts = text.split(new RegExp(`(${terms.join('|')})`, 'u'));
  return parts.map((part, index) => index % 2
    ? <strong key={index} style={{color: C.rust, background: C.rose}}>{part}</strong> : part);
}

function Contents({selected, split = false}) {
  return <div style={{display: 'grid', gap: 8}}>
    {chapters.map((name, index) => <Text key={name} size={38} weight={index === selected ? 700 : 500}
      color={index === selected ? C.rust : C.ink}
      style={{padding: '6px 13px', borderLeft: `5px solid ${index === selected ? C.rust : C.rule}`,
        background: index === selected ? C.rose : split ? C.green : 'transparent'}}>{name}</Text>)}
  </div>;
}

function SearchQuestion({operation = false}) {
  return <Card title="用户来信" tone="green"><Text>{restoreQuestion}
    {operation && <>{'\n'}如果还在，该怎么操作？</>}</Text></Card>;
}

function TimeLine() {
  const scale = {position: 'relative', height: 148, margin: '6px 4px'};
  const boundary = 100 * limit / days;
  const bar = {position: 'absolute', top: 62, height: 12};
  const tick = {position: 'absolute', top: 54, width: 3, height: 28, background: C.ink};
  return <Card title="删除后的时间">
    <div style={scale}>
      <div style={{...bar, left: 0, width: `${boundary}%`, background: C.teal}}/>
      <div style={{...bar, left: `${boundary}%`, right: 0, background: C.rust}}/>
      <div style={{...tick, left: 0}}/>
      <div style={{...tick, left: `${boundary}%`}}/>
      <div style={{...tick, right: 0}}/>
      <Text size={30} style={{position: 'absolute', top: 91, left: 0}}>删除当天</Text>
      <Text size={36} weight={700} style={{position: 'absolute', top: 0,
        left: `${boundary}%`, transform: 'translateX(-100%)', whiteSpace: 'nowrap'}}>{limit} 天 · 到期</Text>
      <Text size={36} color={C.rust} weight={700} style={{position: 'absolute', top: 91,
        right: 0}}>{days} 天 · 用户</Text>
    </div>
  </Card>;
}

function OfflineCard({index, practice, reveal = false, tone}) {
  const text = practice[index].replace(/([，。])(?=.)/u, '$1\n');
  return <Card title={index === 0 ? '原文第 1 段' : '原文第 2 段'} tone={tone}>
    <Text>{reveal ? <Mark text={text} terms={['断网前已经下载']}/> : text}</Text>
  </Card>;
}

function Visual({id, step, practice}) {
  switch (id) {
    case 1:
      return <>
        <SearchQuestion/>
        {step >= 1 && <Card title="搜到的文档"><Text weight={650}>知笺使用说明</Text></Card>}
        {step >= 2 && <Card title="客服手上的内容" tone="rose">
          <Text>{chapters[0]}</Text><Text size={36}>{whole.kept_text.split('\n\n')[1]}</Text>
        </Card>}
      </>;
    case 2:
      return <>
        <Card title="一份文档"><Text size={49} weight={650}>知笺使用说明</Text>
          <div style={{height: 12, background: C.rule, borderRadius: 6}}/>
        </Card>
        {step >= 1 && <Pair>
          {chapters.map(name =>
            <Card key={name} title={name.split(' ')[1]}
              tone={step === 2 && name.startsWith('第三章') ? 'green' : 'white'}>
              <div style={{height: 9, background: C.rule, borderRadius: 4}}/>
              <div style={{height: 9, background: C.rule, width: '65%', borderRadius: 4}}/>
            </Card>)}
        </Pair>}
        {step >= 2 && <Card title="查到的原文" tone="green"><Text size={39}>
          {searchExcerpt}</Text></Card>}
      </>;
    case 3:
      return <>
        <Card title="知笺使用说明" meta="目录">
          {step >= 1 && <Contents/>}
        </Card>
        {step >= 2 && <SearchQuestion operation/>}
      </>;
    case 4:
      return <>
        <Pair>{experiment.terms.map(term => <Card title="检索词" key={term} tone="green">
          <Text size={52} weight={700}>{term}</Text><Text size={34}>命中 +1 分</Text>
        </Card>)}</Pair>
        {step >= 1 && <Card title="怎么选"><Text>同分按原文先后，只取第 1 条</Text></Card>}
        {step >= 2 && <Card title="本次实验" tone="rose"><Text size={54} weight={700}>
          最多取开头 {experiment.max_characters} 个字符
        </Text><Text size={34}>标点、空格和换行也计入</Text></Card>}
      </>;
    case 5:
      return <>
        <Card title="搜到整份说明书" meta={`${whole.ranking[0].characters} 字符`}>
          <Contents selected={step === 2 ? chapters.indexOf(chapterTitle) : undefined}/>
        </Card>
        {step >= 1 && <Card title="客服实收 · 开头" meta={`${whole.kept_characters} 字符`}>
          <Text size={35} style={{lineHeight: 1.23}}>{whole.kept_text}</Text>
          <div style={{borderTop: `3px dashed ${C.rust}`}}/>
        </Card>}
      </>;
    case 6:
      return <>
        <SearchQuestion/>
        <Card title="第 1 条 · 恢复步骤" meta={step >= 1 ? `2 分 · ${paragraph.kept_characters} 字符` : undefined}>
          <Text size={39}>{step >= 1 ? <Mark text={paragraph.kept_text} terms={experiment.terms}/> : paragraph.kept_text}</Text>
        </Card>
        {step >= 2 && <Card title="假设答复" tone="rose"><Text>打开回收站，选中笔记，再点恢复。</Text></Card>}
      </>;
    case 7:
      return <>
        <Card title={chapterTitle} meta="按段检索">
          <div style={{borderLeft: `5px solid ${C.teal}`, paddingLeft: 17}}>
            <Text size={29} color={C.teal} weight={700}>{step === 2 ? '第 1 条 · 已取用' : '第 1 条 · 2 分'}</Text>
            <Text size={39}>{recovery}</Text>
          </div>
          <div style={{borderLeft: `5px solid ${C.rule}`, paddingLeft: 17, marginTop: 8}}>
            <Text size={29} color={C.mute} weight={700}>
              {['原文下一段', '第 2 条 · 1 分', '第 2 条 · 未取用'][step]}
            </Text>
            {step >= 1 && <Text size={39}><Mark text="命中「回收站」" terms={['回收站']}/></Text>}
          </div>
        </Card>
        {step === 2 && <Card title="取用规则" tone="rose"><Text>只取第 1 条</Text></Card>}
      </>;
    case 8:
      return step === 0 ? <Card title="知笺使用说明" meta="按章检索"><Contents split/></Card>
        : <Card title={chapterTitle} meta={`第 1 条 · ${chapter.kept_characters} 字符`} tone="green">
          <div style={{padding: '16px 0', borderTop: `2px solid ${C.rule}`}}>
            <Text size={39}>{recovery}</Text>
          </div>
          {step === 2 && <div style={{padding: '16px 0', borderTop: `2px solid ${C.rule}`}}>
            <Text><Mark text={deadline.split(/(?<=。)/u).join('\n')}
              terms={[`未满 ${limit} 天`]}/></Text>
          </div>}
          {step === 2 && <Text size={30} color={C.mute}>开头最多 {experiment.max_characters} 个字符 · 整章放得下</Text>}
        </Card>;
    case 9:
      return <>
        <TimeLine/>
        {step >= 1 && <Card title="给这位用户的答复" tone="rose">
          <Text weight={650}>无法从回收站恢复。</Text>
        </Card>}
        {step >= 2 && <Card title="如果笔记还在回收站"><Text>选中笔记，再点「恢复」。</Text></Card>}
      </>;
    case 10:
      return <>
        <OfflineCard index={0} practice={practice}/>
        {step >= 1 && <OfflineCard index={1} practice={practice}/>}
        {step === 2 && <Card title="用户来信"><Text>{offlineQuestion}</Text></Card>}
      </>;
    case 11:
      return <>
        <OfflineCard index={0} practice={practice}/>
        <OfflineCard index={1} practice={practice} reveal tone={step === 2 ? 'green' : 'white'}/>
        {step >= 1 && <Card title="用户的附件还没下载" tone="rose"><Text weight={650}>联网后再打开。</Text></Card>}
      </>;
    case 12:
      return <>
        <SearchQuestion/>
        {step >= 1 && <Card title="搜回的原文" tone="green">
          <Text size={38}>{recovery}</Text>
          <Text size={38}><Mark text={deadline} terms={[`未满 ${limit} 天`]}/></Text>
        </Card>}
        {step === 2 && <Card title="第 14 课 · 切分策略"><Text>在哪儿切，切多长？</Text></Card>}
      </>;
  }
}

export function ChunkingScene({shot, step, gridFrame, caption, practice}) {
  return <LessonPaper frame={gridFrame} fps={30} shot={shot.id} lessonNumber="13"
    totalShots={story.length} section={shot.section}
    heading={<span data-board-heading style={{fontSize: 62}}>{shot.heading}</span>} caption={caption}>
    <div data-drawing style={{position: 'absolute', left: 92, top: 405, width: 896, height: 1110,
      display: 'flex', flexDirection: 'column', gap: 22}}>
      {step >= 0 && <Visual id={shot.id} step={step} practice={practice}/>}
    </div>
  </LessonPaper>;
}
