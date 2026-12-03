import React from 'react';
import {Panel, Text, Tag, C, reached} from './PaperKit';
import {MarkScore} from './MotionMerge';
import experiment from '../../../lessons/12-data-cleaning-and-deduplication/实验/实测输出.json';
import exportPage from '../../../lessons/10-html-parsing/实验/练习实测.json';

const [newDetail, oldDetail, newFaq] = experiment.清洗条目;
const [basic, pro] = exportPage.main_blocks.filter(block => block.tab);
const inputRows = [
  {letter: 'A', page: '详细说明', record: newDetail},
  {letter: 'B', page: '详细说明', record: oldDetail},
  {letter: 'C', page: '常见问题', record: newFaq},
];

function Rule({x, y, w, color = C.rule}) {
  return <div style={{position: 'absolute', left: x, top: y, width: w, borderTop: '2px solid ' + color}}/>;
}

function Emphasis({children, tone = 'green'}) {
  return <strong style={{
    color: tone === 'green' ? C.teal : C.rust,
    borderBottom: '4px solid currentColor',
  }}>{children}</strong>;
}

function HypotheticalReply({step, motion}) {
  return <>
    <Tag x={0} y={0} tone="rust">假设 · 客服只看一条资料</Tag>
    {reached(motion, 'first') && <Panel x={0} y={88} w={895} h={260}>
      <Text x={34} y={35} w={815} size={33} weight={650} color={C.mute}>客服找到的记录　·　新版</Text>
      <Rule x={34} y={101} w={818}/>
      <Text x={34} y={144} w={830} size={47}>{newDetail.text}</Text>
    </Panel>}
    {(motion || step >= 1) && <Panel x={0} y={404} w={700} h={170} fill={C.green} stroke={C.green}
        style={{borderBottomLeftRadius: 0}}>
        <Text x={32} y={22} w={630} size={31} weight={650} color={C.teal}>用户</Text>
        <Text x={32} y={75} w={630} size={43}>我用的是旧版。</Text>
      </Panel>}
    {step >= 1 && <Panel x={215} y={613} w={680} h={184} fill={C.rose} stroke={C.rose}
        style={{borderBottomRightRadius: 0}}>
        <Text x={31} y={21} w={610} size={31} weight={650} color={C.rust}>客服 · 假设答复</Text>
        <Text x={31} y={79} w={612} size={52} weight={650}>“还没过期。”</Text>
      </Panel>}
    {step >= 2 && <>
      <Rule x={0} y={869} w={896}/>
      <Text x={0} y={920} w={890} size={41}>用户用<Emphasis>旧版</Emphasis>，客服引用了<Emphasis tone="rust">新版</Emphasis>。</Text>
    </>}
  </>;
}

function OriginalPage({step, motion}) {
  return <>
    <Tag x={0} y={0} tone="gray">原页摘录</Tag>
    <Panel x={0} y={88} w={895} h={872}>
      <Text x={40} y={44} w={810} size={33} color={C.mute}>知笺帮助</Text>
      <Text x={40} y={117} w={810} size={60} weight={700}>导出链接详细说明</Text>
      <Rule x={40} y={232} w={809}/>
      <Text x={40} y={281} w={810} size={40} weight={650} color={C.mute}>{newDetail.heading}</Text>
      <Text x={40} y={363} w={809} size={42} color={C.mute}>{newDetail.text}</Text>
      {step >= 1 && <Panel x={30} y={537} w={830} h={275} fill={C.green} stroke={C.teal}>
        <Text x={32} y={31} w={740} size={41} weight={680}>{oldDetail.heading}</Text>
        {step >= 2 && <Text x={32} y={127} w={745} size={45}>
          导出链接的有效期为 {motion
            ? <strong style={{color: C.teal}}><MarkScore seconds={(motion.frame - motion.events.third) / 30}>24</MarkScore></strong>
            : <Emphasis>24</Emphasis>} 小时。
        </Text>}
      </Panel>}
    </Panel>
    {step >= 1 && <Text x={6} y={1003} w={875} size={34} color={C.teal}>B　详细说明　／　旧版栏目</Text>}
  </>;
}

function InputList({step}) {
  return <Panel x={0} y={0} w={895} h={386}>
    <Text x={29} y={22} w={820} size={31} color={C.mute} weight={650}>本次导入的三条原文</Text>
    {inputRows.map(({letter, page, record}, i) => {
      const y = 84 + i * 96;
      return <React.Fragment key={letter}>
        {i > 0 && <Rule x={27} y={y - 14} w={834}/>}
        <Text x={29} y={y} w={52} size={39} color={C.teal} weight={700}>{letter}</Text>
        <Text x={88} y={y + 6} w={256} size={31} color={C.mute}>{page} · {record.version}</Text>
        <Text x={352} y={y + 2} w={523} size={34} weight={step === 0 ? 550 : 500}>{record.text}</Text>
      </React.Fragment>;
    })}
  </Panel>;
}

function SourceGroups({step, motion}) {
  const hasOld = reached(motion, 'old');
  const groups = [
    {y: 515, record: newDetail, sources: 'A  详细说明 · 新版　　C  常见问题 · 新版'},
    {y: 739, record: oldDetail, sources: 'B  详细说明 · 旧版'},
  ];
  return <>
    <InputList step={step}/>
    {step >= 1 && <>
      <Text x={2} y={435} w={895} size={33} weight={650} color={C.teal}>{hasOld ? '供搜索的两条记录' : '供搜索的记录'}</Text>
      {groups.slice(0, hasOld ? 2 : 1).map(({y, record, sources}) =>
        <Panel key={record.version} x={0} y={y} w={895} h={188} fill={C.green} stroke={C.rule}>
          <Text x={28} y={27} w={113} size={38} color={C.teal} weight={680}>{record.version}</Text>
          <Text x={159} y={25} w={706} size={41} weight={640}>{record.text}</Text>
          {reached(motion, 'sources') && <Text x={28} y={116} w={832} size={32} color={C.mute}>{sources}</Text>}
        </Panel>)}
    </>}
    {step >= 2 && <Text x={1} y={992} w={895} size={38}>两句字面相似时，先核对<Emphasis>版本</Emphasis>和<Emphasis>数字</Emphasis>。</Text>}
  </>;
}

const timelineEvents = [
  ['昨天', '10:00', '生成链接'],
  ['今天', '10:00', '有效期结束'],
  ['今天', '12:00', '打开链接'],
];

function ExpiryTimeline({step, motion}) {
  const generated = reached(motion, 'generated');
  const opened = motion ? reached(motion, 'opened') : step >= 2;
  const shown = Number(generated) + Number(step >= 1) + Number(opened);
  return <>
    <Tag x={0} y={0}>用户使用旧版</Tag>
    <Text x={0} y={100} w={895} size={46} weight={640}>{reached(motion, 'first')
      ? oldDetail.text : '我用的是旧版。链接过期了吗？'}</Text>
    <Rule x={0} y={213} w={896}/>
    {timelineEvents.slice(0, shown).map(([day, clock, action], index) =>
      <Panel key={action} x={index * 300} y={266} w={275} h={248}
        fill={index === 2 ? C.rose : C.white}>
        <Text x={22} y={23} w={225} size={33} color={C.mute}>{day}</Text>
        <Text x={20} y={78} w={231} size={61} weight={700}>{clock}</Text>
        <Text x={22} y={174} w={228} size={34}>{action}</Text>
      </Panel>)}
    <svg viewBox="0 0 896 110" style={{position: 'absolute', top: 568, width: 896, height: 110}}>
      {step >= 1 && <rect x="60" y="42" width="672" height="14" rx="7" fill={C.teal}/>}
      {opened && <rect x="732" y="42" width="56" height="14" rx="4" fill={C.rust}/>}
      {[60, 732, 788].slice(0, shown).map((x, i) =>
        <circle key={x} cx={x} cy="49" r="12" fill={i === 2 ? C.rust : C.teal}/>)}
    </svg>
    {step >= 1 && <Text x={236} y={648} w={405} size={37} color={C.teal}>有效期　24 小时</Text>}
    {step >= 2 && <>
      <Text x={614} y={704} w={277} size={34} color={C.rust}>{motion ? <>
        超出 <MarkScore seconds={(motion.frame - motion.events.third) / 30}>2</MarkScore> 小时
      </> : '超出 2 小时'}</Text>
      <Panel x={0} y={823} w={895} h={206} fill={C.green} stroke={C.teal}>
        <Text x={31} y={25} w={820} size={31} weight={650} color={C.teal}>给旧版用户的答复</Text>
        <Text x={31} y={89} w={824} size={44} weight={650}>中午再打开，已经过期两个小时。</Text>
      </Panel>
    </>}
  </>;
}

// Motion Prompt #073-096 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#073
// Motion Prompt #086 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#086
function ExcerptWithTerm({text, term, emphasize, motion, event}) {
  if (!emphasize || (motion && motion.frame < motion.events[event])) return text;
  const [before, after] = text.split(term);
  if (!motion) return <>{before}<Emphasis>{term}</Emphasis>{after}</>;

  // 每帧显示该帧区间末的笔画进度，起音帧已有笔迹，九帧后保持。
  const elapsed = (motion.frame - motion.events[event] + 1) / 30;
  const progress = 1 - (1 - Math.min(1, elapsed / 0.3)) ** 3;
  return <>{before}<strong style={{color: C.teal, whiteSpace: 'nowrap'}}>{term}<span
    aria-hidden="true" style={{display: 'inline-block', position: 'relative', width: 0, height: 0,
      verticalAlign: 'baseline'}}><span style={{position: 'absolute', right: 0, top: '0.4em',
      width: `${term.length}em`, height: '0.15em', background: C.teal,
      transformOrigin: 'left', transform: `scaleX(${progress})`}}/></span></strong>{after}</>;
}

function ExportExcerpts({emphasize, motion}) {
  return <Panel x={0} y={332} w={895} h={490}>
    <Text x={29} y={23} w={837} size={31} color={C.mute}>切换两个栏目，分别摘录</Text>
    <Rule x={30} y={90} w={831}/>
    <Text x={31} y={116} w={800} size={36} weight={700}>{basic.tab}</Text>
    <Text x={31} y={177} w={819} size={39}>
      <ExcerptWithTerm text={basic.text} term="不能" event="basic" emphasize={emphasize} motion={motion}/>
    </Text>
    <Rule x={30} y={299} w={831}/>
    <Text x={31} y={322} w={800} size={36} weight={700}>{pro.tab}</Text>
    <Text x={31} y={387} w={819} size={39}>
      <ExcerptWithTerm text={pro.text} term="可以" event="pro" emphasize={emphasize} motion={motion}/>
    </Text>
  </Panel>;
}

function ExportPractice({step, answer, motion}) {
  const skipLogin = answer && (!motion || motion.frame >= motion.events.first);
  return <>
    <Tag x={0} y={0} tone="gray">导出功能说明</Tag>
    <Text x={2} y={94} w={892} size={40} weight={650}>“我用基础版，能一次把全部笔记导出来吗？”</Text>
    <Panel x={0} y={207} w={895} h={94} fill={C.white}>
      <Text x={26} y={21} w={183} size={33} color={C.mute}>页顶导航</Text>
      <Text x={226} y={20} w={650} size={34} style={skipLogin ? {textDecoration: 'line-through', color: C.mute} : {}}>登录</Text>
      {skipLogin && <Text x={465} y={22} w={395} size={31} color={C.mute}>从本题资料中跳过</Text>}
    </Panel>
    {(answer || step >= 1) && <ExportExcerpts emphasize={answer && step >= 1} motion={motion}/>}
    {!answer && step >= 2 && <Text x={4} y={898} w={886} size={42} weight={640}>
      哪几个字可以跳过？{'\n'}这两句能合成一条吗？
    </Text>}
    {answer && step >= 2 && <Panel x={0} y={853} w={895} h={231} fill={C.green} stroke={C.teal}>
      <Text x={28} y={21} w={830} size={30} color={C.teal} weight={680}>客服答复　／　引自《导出功能说明》基础版栏</Text>
      <Text x={28} y={84} w={830} size={42} weight={640}>{basic.text.replace('，', '，\n')}</Text>
    </Panel>}
  </>;
}

function TraceBack({step, motion}) {
  return <>
    {[
      {y: 0, question: '旧版链接多久过期？', term: '24 小时', event: 'number', page: '《导出链接详细说明》', section: '旧版'},
      {y: 340, question: '基础版能一次导出全部笔记吗？', term: '不能', event: 'negation', page: '《导出功能说明》', section: '基础版'},
    ].map(({y, question, term, event, page, section}) =>
      <Panel key={term} x={0} y={y} w={895} h={306}>
        <Text x={32} y={24} w={824} size={39} weight={630}>{question}</Text>
        {reached(motion, event) && <Text x={32} y={102} w={285} size={60} color={C.teal} weight={700}>{term}</Text>}
        {step >= 1 && <>
          <Rule x={31} y={212} w={829}/>
          <Text x={32} y={239} w={824} size={33} color={C.mute}>{page}　／　{section}栏目</Text>
        </>}
      </Panel>)}
    {step >= 2 && <>
      <Rule x={0} y={767} w={895}/>
      <Text x={1} y={829} w={884} size={35} color={C.teal} weight={700}>下一课</Text>
      <Text x={1} y={921} w={886} size={48} weight={650}>长说明书为什么要拆成小段？</Text>
    </>}
  </>;
}

export default function Closing({id, step, motion}) {
  const scenes = {
    8: HypotheticalReply, 9: OriginalPage, 10: SourceGroups, 11: ExpiryTimeline,
    12: ExportPractice, 13: ExportPractice, 14: TraceBack,
  };
  const Scene = scenes[id];
  return <Scene step={step} answer={id === 13} motion={motion}/>;
}
