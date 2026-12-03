import React from 'react';
import experiment from '../../../lessons/12-data-cleaning-and-deduplication/实验/实测输出.json';
import {C, Panel, Tag, Text, reached} from './PaperKit';
import {MarkScore, RevealVersion} from './MotionMerge';

const sources = experiment['清洗条目'].map((row, index) => ({
  mark: 'ABC'[index],
  page: row.source.includes('常见问题') ? '常见问题' : '详细说明',
  version: row.version,
  text: row.text,
  hours: row.text.match(/\d+/u)[0],
}));
const comparison = experiment['对照结果'];
const threshold = comparison['相似度规则']['阈值'] * 100;
const oldScore = comparison['相似度合并记录'][0].ratio * 100;
const duplicateScore = comparison['相似度合并记录'][1].ratio * 100;
const queryCount = comparison['索引中按旧版筛选']['相似度去重'].length;
const numeral = {fontFamily: 'Georgia, "Songti SC", serif', fontVariantNumeric: 'lining-nums tabular-nums'};

function Rule({x, y, w, color = C.rule}) {
  return <div style={{position: 'absolute', left: x, top: y, width: w, borderTop: '2px solid ' + color}}/>;
}

function Excerpt({x, y, w, source, size = 42}) {
  const [before, after] = source.text.split(source.hours);
  return <Text x={x} y={y} w={w} size={size}>
    {before}<strong style={{color: C.teal}}>{source.hours}</strong>{after}
  </Text>;
}

function SourceLine({x = 0, y, source, w = 896, page = true, h = 182}) {
  return <Panel x={x} y={y} w={w} h={h} fill={C.white} stroke={C.rule}>
    <Tag x={25} y={23}>{source.mark}</Tag>
    <Text x={116} y={27} w={w - 136} size={33} color={C.mute} weight={650}>
      {page ? source.page + ' · ' : ''}{source.version}
    </Text>
    <Excerpt x={27} y={87} w={w - 54} source={source}/>
  </Panel>;
}

function Customer({step, motion}) {
  const opened = reached(motion, 'opened');
  return <>
    <Panel x={0} y={22} w={852} h={425} fill={C.white} stroke={C.rule}>
      <Tag x={32} y={31}>用户来信</Tag>
      <Text x={32} y={112} w={768} size={48} weight={700}>{opened ? '我用的是旧版。链接过期了吗？' : '我用的是旧版。'}</Text>
      <Rule x={32} y={210} w={780}/>
      {reached(motion, 'generated') && <>
        <Text x={33} y={239} w={340} size={31} color={C.mute}>昨天上午 · 生成链接</Text>
        <Text x={33} y={295} w={330} size={66} style={numeral}>10:00</Text>
      </>}
      {opened && <>
        <Text x={384} y={300} w={65} size={49} color={C.mute}>→</Text>
        <Text x={481} y={239} w={345} size={31} color={C.mute}>今天中午 · 点开链接</Text>
        <Text x={481} y={295} w={328} size={66} style={numeral}>12:00</Text>
      </>}
    </Panel>
    {step >= 1 && <Panel x={72} y={509} w={824} h={278} fill={C.green} stroke={C.rule}>
      <Tag x={31} y={30}>客服搜到的原句</Tag>
      {reached(motion, 'excerpt') && <Excerpt x={33} y={138} w={755} source={sources[0]} size={46}/>}
    </Panel>}
    {step >= 2 && <Panel x={72} y={851} w={824} h={151} fill={C.rose} stroke={C.rule}>
      <Text x={33} y={43} w={752} size={45} color={C.rust} weight={700}>能用这句话答旧版用户吗？</Text>
    </Panel>}
  </>;
}

function Concepts({step, motion}) {
  if (!reached(motion, 'first')) return <Panel x={0} y={76} w={896} h={392} fill={C.white} stroke={C.rule}>
    <Text x={35} y={57} w={817} size={37} color={C.mute}>第十二课</Text>
    <Text x={35} y={135} w={817} size={64} weight={700}>数据清洗与去重</Text>
    <Rule x={35} y={275} w={820}/>
    <Text x={35} y={308} w={817} size={34} color={C.teal}>主讲　吗喽小李</Text>
  </Panel>;
  return <>
    <Text x={0} y={6} w={890} size={32} color={C.mute}>示意 · 一张帮助页</Text>
    <Panel x={0} y={76} w={896} h={392} fill={C.white} stroke={C.rule}>
      <Text x={35} y={31} w={797} size={33} color={C.mute}>菜单　首页　／　登录</Text>
      <Rule x={35} y={103} w={820}/>
      <Text x={35} y={136} w={798} size={36} color={C.teal} weight={700}>桌面版</Text>
      <Text x={35} y={204} w={799} size={46}>导出前，请先保存笔记。</Text>
      <Rule x={35} y={305} w={820}/>
      <Text x={35} y={328} w={810} size={32} color={C.mute}>页脚　联系帮助中心</Text>
    </Panel>
    {step >= 1 && <Panel x={0} y={514} w={896} h={191} fill={C.green} stroke={C.rule}>
      <Tag x={30} y={22}>清洗后</Tag>
      <Text x={30} y={96} w={836} size={42} weight={650}>桌面版　导出前，请先保存笔记。</Text>
    </Panel>}
    {step >= 2 && <Panel x={0} y={753} w={896} h={251} fill={C.white} stroke={C.rule}>
      <Tag x={30} y={23}>相同规定只存一份</Tag>
      <Text x={32} y={101} w={826} size={41}>桌面版　导出前，请先保存笔记。</Text>
      {reached(motion, 'sources') && <Text x={32} y={179} w={831} size={34} color={C.mute}>出处　使用手册 · 桌面版　／　常见问题 · 桌面版</Text>}
    </Panel>}
  </>;
}

function Pages({step, motion}) {
  return <>
    <Text x={0} y={7} w={896} size={32} color={C.mute}>示例原页摘录　·　A、B、C 标记原文位置</Text>
    <Panel x={0} y={76} w={896} h={527} fill={C.white} stroke={C.rule}>
      <Text x={29} y={30} w={833} size={43} color={C.ink} weight={700}>导出链接详细说明</Text>
      <Rule x={29} y={108} w={832}/>
      {reached(motion, 'first') && <SourceLine x={24} y={135} w={844} h={160} source={sources[0]} page={false}/>}
      {step >= 1 && <SourceLine x={24} y={319} w={844} h={160} source={sources[1]} page={false}/>}
    </Panel>
    {step >= 2 && <Panel x={0} y={650} w={896} h={337} fill={C.white} stroke={C.rule}>
      <Text x={29} y={30} w={833} size={43} weight={700}>常见问题</Text>
      <Rule x={29} y={108} w={832}/>
      <SourceLine x={24} y={135} w={844} h={160} source={sources[2]} page={false}/>
    </Panel>}
  </>;
}

function Cleaning({step, motion}) {
  const lineColor = step === 1 ? C.rust : C.mute;
  return <>
    <Text x={0} y={7} w={895} size={32} color={C.mute}>《导出链接详细说明》页面摘录</Text>
    <Panel x={0} y={80} w={896} h={650} fill={C.white} stroke={C.rule}>
      <Panel x={25} y={26} w={840} h={105} fill={step === 1 ? C.rose : C.paper} stroke={C.rule}>
        <Text x={22} y={27} w={791} size={33} color={lineColor}>导航　首页 · 登录 · 详细说明 · 常见问题</Text>
      </Panel>
      <Text x={49} y={172} w={811} size={36} color={C.teal} weight={700}>新版 · 导出链接</Text>
      <Excerpt x={49} y={236} w={793} source={sources[0]}/>
      <Rule x={49} y={322} w={791}/>
      <Text x={49} y={349} w={809} size={36} color={C.teal} weight={700}>旧版 · 导出链接</Text>
      <Excerpt x={49} y={412} w={793} source={sources[1]}/>
      <Panel x={25} y={524} w={840} h={97} fill={step === 1 ? C.rose : C.paper} stroke={C.rule}>
        <Text x={22} y={24} w={797} size={33} color={lineColor}>页脚　查看常见问题</Text>
      </Panel>
    </Panel>
    {step === 1 && <Text x={27} y={795} w={851} size={41} color={C.rust}>这两处只给读者指路，查时限时可以跳过。</Text>}
    {step >= 2 && reached(motion, 'extracted') && <Panel x={0} y={783} w={896} h={226} fill={C.green} stroke={C.rule}>
      <Tag x={27} y={26}>供搜索的资料</Tag>
      <Text x={28} y={104} w={835} size={41} weight={650}>两页共取三条正文，两张原页都留着。</Text>
    </Panel>}
  </>;
}

function Masked({step, motion}) {
  const restoring = motion && step === 2 && motion.frame < motion.events.sources;
  if (step === 2 && !restoring) return <>
    <Text x={0} y={9} w={892} size={38} color={C.teal} weight={650}>恢复栏目，再看每个时限</Text>
    {sources.map((row, i) => <SourceLine key={row.mark} y={108 + i * 252} source={row}/>)}
    <Text x={26} y={923} w={840} size={37} color={C.mute}>每条记录带着页名和版本，能找回原栏。</Text>
  </>;
  return <>
    <Text x={0} y={8} w={892} size={37} color={C.mute}>同一页里的两个时限</Text>
    {sources.slice(0, 2).map((row, i) => <Panel key={row.mark} x={i * 459} y={125} w={437}
      h={465} fill={C.white} stroke={C.rule}>
      {restoring ? <RevealVersion source={row} seconds={(motion.frame - motion.events.third) / 30}/>
        : <div style={{position:'absolute', left:32, top:47, width:164, height:46,
          background:'repeating-linear-gradient(135deg,#b8bdb3 0px,#b8bdb3 8px,#cdd0c6 8px,#cdd0c6 16px)', borderRadius:3}}/>}
      <Text x={32} y={135} w={363} size={34} color={C.mute}>导出链接有效期</Text>
      <Text x={30} y={210} w={356} size={105} weight={700} style={numeral}>{row.hours}</Text>
      <Text x={34} y={366} w={342} size={39}>小时</Text>
    </Panel>)}
    {step === 1 && <Panel x={0} y={682} w={896} h={247} fill={C.paper} stroke={C.rule}>
      <Tag x={30} y={32} tone="gray">用户使用旧版</Tag>
      <Text x={30} y={114} w={831} size={48} weight={700}>只看这两个数，该选哪个？</Text>
    </Panel>}
  </>;
}

function Threshold({step, motion}) {
  const showThreshold = !motion || motion.frame >= motion.events.threshold;
  return <>
    <Text x={0} y={5} w={888} size={34} color={C.mute}>程序逐条读取</Text>
    {sources.map((s, i) => <Panel key={s.mark} x={0} y={76 + i * 132} w={896} h={113} fill={C.white} stroke={C.rule}>
      <Tag x={25} y={27}>{s.mark}</Tag>
      <Text x={109} y={32} w={510} size={37}>{s.page} · {s.version}</Text>
      <Text x={635} y={27} w={220} size={42} weight={700}>{s.hours} 小时</Text>
    </Panel>)}
    {step >= 1 && <Panel x={0} y={515} w={896} h={314} fill={C.green} stroke={C.rule}>
      <Text x={30} y={28} w={820} size={40} weight={700}>正文字面相似度</Text>
      <Text x={30} y={100} w={820} size={36}>满分 100 分{showThreshold ? <>，达到 {threshold} 分就合并。</> : '。'}</Text>
      <div style={{position:'absolute',left:37,top:203,width:807,height:10,background:C.rule,borderRadius:4}}/>
      {showThreshold && <div style={{position:'absolute',left:37 + 807 * threshold / 100,top:200,width:807 * (100 - threshold) / 100,height:16,background:C.rust}}/>}
      <Text x={36} y={230} w={100} size={31} color={C.mute}>0</Text>
      {showThreshold && <Text x={692} y={230} w={86} size={31} color={C.rust} weight={700}>
        {motion ? <MarkScore seconds={(motion.frame - motion.events.threshold) / 30}>{threshold}</MarkScore> : threshold}
      </Text>}
      <Text x={784} y={230} w={98} size={31} color={C.mute}>100</Text>
    </Panel>}
    {step >= 2 && <Text x={22} y={906} w={849} size={40} color={C.teal} weight={650}>同一组里，先读到的那条留作代表。</Text>}
  </>;
}

function Merge({step, motion}) {
  if (step === 2) return <>
    <Panel x={0} y={41} w={896} h={455} fill={C.white} stroke={C.rule}>
      <Tag x={33} y={34}>合并后的检索记录</Tag>
      <Text x={32} y={124} w={835} size={42} weight={700}>A　新版</Text>
      <Excerpt x={32} y={199} w={833} source={sources[0]} size={45}/>
      <Rule x={32} y={298} w={827}/>
      <Text x={32} y={322} w={826} size={33} color={C.mute}>组内原始位置　A、B、C</Text>
      <Text x={32} y={379} w={826} size={32} color={C.mute}>C 和 A 的正文相同，得 {duplicateScore} 分，也并入 A 组。</Text>
    </Panel>
    <Panel x={0} y={522} w={896} h={423} fill={C.rose} stroke={C.rule}>
      <Tag x={32} y={30} tone="rust">按版本查找</Tag>
      <Text x={33} y={127} w={423} size={48} weight={700}>旧版</Text>
      <Rule x={33} y={231} w={827} color={C.rule}/>
      <Text x={32} y={265} w={780} size={68} color={C.rust} weight={700}>找到 {queryCount} 条</Text>
    </Panel>
  </>;
  return <>
    <Text x={0} y={10} w={892} size={35} color={C.mute}>先读到的代表正文</Text>
    <SourceLine y={84} source={sources[0]}/>
    {(motion ? motion.frame >= motion.events.compare : step === 1) && <>
      <Text x={0} y={304} w={894} size={35} color={C.mute}>接着读到的旧版原文</Text>
      <SourceLine y={369} source={sources[1]}/>
    </>}
    {step === 1 &&
      <Panel x={0} y={617} w={896} h={344} fill={C.rose} stroke={C.rule}>
        <Text x={29} y={26} w={825} size={34} color={C.rust}>A 与 B 的字面相似度</Text>
        <Text x={28} y={98} w={843} size={74} color={C.rust} weight={700} style={numeral}>
          {motion ? <MarkScore seconds={(motion.frame - motion.events.second) / 30}>{oldScore}</MarkScore> : oldScore} ≥ {threshold}
        </Text>
        {(!motion || motion.frame >= motion.events.merge) && <>
          <Rule x={30} y={222} w={829}/>
          <Text x={30} y={254} w={829} size={39} weight={650}>B 并入 A 组，代表仍是新版的 48 小时。</Text>
        </>}
      </Panel>}
  </>;
}

const scenes = [Customer, Concepts, Pages, Cleaning, Masked, Threshold, Merge];

export default function Opening({id, step, motion}) {
  const Scene = scenes[id - 1];
  return <Scene step={step} motion={motion}/>;
}
