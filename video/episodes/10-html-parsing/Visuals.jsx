import React from 'react';
import {useCurrentFrame} from 'remotion';

const INK = '#203c34';
const GREEN = '#17685c';
const RUST = '#a54024';
const MUTED = '#52695f';
const FAINT = '#9aa89f';
const LINE = '#c9d3c4';
const SHEET = '#fffdfa';
const SOFT = '#e7efe4';
const WARM = '#f3e4d6';
const FONT = '"Hiragino Sans GB", "PingFang SC", sans-serif';
const pos = (left, top, width, height) => ({position: 'absolute', left, top, width, height});
const amount = (frame, cue, duration = 12) => {
  const t = Math.max(0, Math.min(1, (frame - cue + 1) / duration));
  return 1 - (1 - t) ** 3;
};
const enter = (frame, cue) => ({opacity: amount(frame, cue), transform: `translateY(${18 * (1 - amount(frame, cue))}px)`});

function Text({x, y, width = 810, size = 42, color = INK, bold = false, align = 'left', children, style = {}, ...rest}) {
  return <div {...rest} style={{...pos(x, y, width), color, fontSize: size,
    fontFamily: FONT, fontWeight: bold ? 700 : 450, lineHeight: 1.35,
    whiteSpace: 'pre', textAlign: align, ...style}}>{children}</div>;
}

function Card({y, height, title, right, fill = SHEET, x1 = 108, x2 = 972, children, ...rest}) {
  return <div {...rest}>
    <div style={{...pos(x1, y, x2 - x1, height), border: `2px solid ${LINE}`,
      background: fill, borderRadius: 16, boxSizing: 'border-box'}}/>
    {title && <Text x={x1 + 34} y={y + 22} size={34} color={GREEN} bold>{title}</Text>}
    {right && <Text x={x2 - 474} y={y + 30} width={440} size={24} color={MUTED} align="right">{right}</Text>}
    {children}
  </div>;
}

const BROWSER_PARTS = {nav: [130, 74, 460, 52], title: [130, 126, 330, 70], tabs: [130, 196, 310, 76],
  panel: [130, 252, 820, 128]};

function Browser({y, page, selected, mark, frame, markCue = 0, clickCue, ...rest}) {
  return <div {...rest} data-browser-selected={page.tabs[selected]}>
    <div style={{...pos(108, y, 864, 400), background: SHEET, border: `2px solid ${LINE}`,
      borderRadius: 16, boxSizing: 'border-box'}}/>
    {[0, 1, 2].map(i => <div key={i} style={{...pos(136 + i * 30, y + 24, 16, 16), borderRadius: 8, background: LINE}}/>)}
    <Text x={500} y={y + 16} width={440} size={26} color={MUTED} align="right">{page.host}</Text>
    <div style={{...pos(108, y + 62, 864, 2), background: LINE}}/>
    <Text x={142} y={y + 80} size={28} color={MUTED}>{'首页    帮助中心    下载    登录'}</Text>
    <Text x={142} y={y + 130} size={44} bold>{page.title}</Text>
    {page.tabs.map((label, i) => <div key={label} style={{...pos(142 + i * 150, y + 206, 136, 56),
      boxSizing: 'border-box', border: `2px solid ${INK}`, background: i === selected ? INK : SHEET,
      color: i === selected ? SHEET : INK, fontSize: 30, fontWeight: 700, display: 'flex',
      alignItems: 'center', justifyContent: 'center'}}>{label}</div>)}
    <div style={{...pos(142, y + 262, 796, 108), boxSizing: 'border-box', border: `2px solid ${INK}`, background: SHEET}}/>
    <Text data-browser-sentence x={172} y={y + 293} size={34}>{page.sentences[selected]}</Text>
    {clickCue !== undefined && frame >= clickCue && frame < clickCue + 24 && <div data-click style={{
      ...pos(292 + 68 - 30 * (1 + amount(frame, clickCue, 24)), y + 234 - 30 * (1 + amount(frame, clickCue, 24)),
        60 * (1 + amount(frame, clickCue, 24)), 60 * (1 + amount(frame, clickCue, 24))),
      borderRadius: '50%', border: `4px solid ${RUST}`, opacity: 1 - amount(frame, clickCue, 24)}}/>}
    {mark && (() => {
      const [x, dy, width, height] = BROWSER_PARTS[mark];
      return <div data-browser-mark={mark} style={{...pos(x, y + dy - 4, width, height), boxSizing: 'border-box',
        border: `4px solid ${RUST}`, borderRadius: 8, opacity: amount(frame, markCue)}}/>;
    })()}
  </div>;
}

function latest(frame, cues, names) {
  return names.filter(name => frame >= cues[name]).at(-1);
}

function BrowserTour({page, frame, cues}) {
  const beforeClick = frame < cues.click;
  const target = latest(frame, cues, ['nav', 'title', 'tabs', 'newText']);
  const markMap = {nav: 'nav', title: 'title', tabs: 'tabs', newText: 'panel'};
  return <>
    <Text x={112} y={396} size={34} color={GREEN} bold>选中新版</Text>
    <Browser y={452} page={page} selected={0} frame={frame}
      mark={beforeClick && target ? markMap[target] : undefined} markCue={target ? cues[target] : 0}/>
    {frame >= cues.click && <div data-old-tab-state style={enter(frame, cues.click)}>
      <Text x={112} y={896} size={34} color={GREEN} bold>点一下旧版</Text>
      <Browser y={952} page={page} selected={1} frame={frame} clickCue={cues.click}
        mark="panel" markCue={cues.click + 6}/>
    </div>}
    {frame >= cues.recap && <Text data-recap x={112} y={1400} size={36} color={MUTED} style={enter(frame, cues.recap)}>
      两句都是前几课见过的原句
    </Text>}
  </>;
}

function Prediction({page, frame, cues}) {
  const steps = [['noClick', '不点按钮'], ['strip', '去掉全部标签'], ['text', '只留文字']];
  return <>
    <Text x={112} y={396} size={34} color={GREEN} bold>浏览器 · 切回新版</Text>
    <Browser y={452} page={page} selected={0} frame={frame}/>
    {frame >= cues.read && <div style={enter(frame, cues.read)}>
      <Text x={112} y={896} size={34} color={GREEN} bold>程序的读法</Text>
      <Text data-method x={112} y={954} size={40} bold>
        {steps.map(([cue, label], i) => <span key={cue} style={{opacity: frame >= cues[cue] ? 1 : 0.18}}>
          {(i ? ' · ' : '') + label}
        </span>)}
      </Text>
      <Card y={1060} height={300} title="读出来的文字 · 实测" fill={SOFT}>
        {frame >= cues.question && <Text data-prediction-question x={142} y={1150} size={80} color={RUST} bold>？</Text>}
      </Card>
    </div>}
    {frame >= cues.question && <Text data-question x={112} y={1410} size={46} bold style={enter(frame, cues.question)}>
      有旧版那句话吗？
    </Text>}
  </>;
}

function AllText({page, frame, cues}) {
  const lines = page.allText;
  const [newSentence, oldSentence] = page.sentences;
  const tail = lines.length - 3;
  const cueFor = index => index < 4 ? cues.nav : index < 6 ? cues.title : index < 8 ? cues.tabs
    : lines[index] === newSentence ? cues.new : lines[index] === oldSentence ? cues.old : cues.tail;
  return <Card y={398} height={1150} title="去掉标签后的全部文字 · 实测" right={`${lines.length} 行`} fill={SOFT}>
    {lines.map((line, index) => {
      const cue = cueFor(index);
      if (frame < cue) return null;
      const isOld = line === oldSentence;
      const quiet = index < 4 || index >= tail;
      return <div key={index} data-output-line={index + 1} style={isOld ? undefined : enter(frame, cue)}>
        {isOld && <div data-old-highlight style={{...pos(196, 476 + index * 80, 752, 60), borderRadius: 8, background: WARM}}/>}
        <Text x={142} y={486 + index * 80} size={28} color={FAINT} bold>{String(index + 1).padStart(2, '0')}</Text>
        <Text x={210} y={482 + index * 80} width={740} size={36} bold={line === newSentence || isOld}
          color={isOld ? RUST : quiet ? FAINT : INK}>{line}</Text>
      </div>;
    })}
  </Card>;
}

function Arrow({x1, y1, x2, y2, color = GREEN, frame, cue = 0, id}) {
  return <svg aria-hidden="true" style={{...pos(0, 0, 1080, 1920), overflow: 'visible', pointerEvents: 'none'}}
    viewBox="0 0 1080 1920">
    <defs><marker id={id} markerWidth="9" markerHeight="9" refX="7" refY="4" orient="auto">
      <path d="M1 1 L7 4 L1 7" fill="none" stroke={color} strokeWidth="1.8"/></marker></defs>
    <path d={`M${x1} ${y1} L${x2} ${y2}`} stroke={color} strokeWidth="4" fill="none" markerEnd={`url(#${id})`}
      pathLength="1" strokeDasharray="1" strokeDashoffset={1 - amount(frame, cue, 15)}/>
  </svg>;
}

const Show = ({frame, cue, children, ...rest}) => frame >= cue ?
  <div {...rest} style={enter(frame, cue)}>{children}</div> : null;

function Opening({page, frame, cues}) {
  return <>
    <Card y={440} height={245} title="用户 · 新版笔记应用" fill={SOFT}>
      <Text x={145} y={530} size={60} bold>没网时，能打开正文吗？</Text>
    </Card>
    <Show frame={frame} cue={cues.page} data-opening-page>
      <Card y={753} height={233} title="官网帮助中心 · 网页" right={page.host}>
        <Text x={145} y={835} size={64} bold>{`《${page.title}》`}</Text>
      </Card>
    </Show>
    {frame >= cues.task && <Arrow id="opening" x1={145} y1={1013} x2={145} y2={1093} color={RUST} frame={frame} cue={cues.task}/>}
    <Show frame={frame} cue={cues.task} data-opening-task>
      <Card y={1117} height={226} title="放进知识库" fill={WARM}>
        <Text x={145} y={1200} size={59} color={RUST} bold>答案能读对吗？</Text>
      </Card>
    </Show>
  </>;
}

function codeSegments(row) {
  return row.split(/(<[^>]*>)/).filter(Boolean).map(token => {
    if (!token.startsWith('<')) return {text: token};
    const name = token.match(/^<\/?(\w+)/)[1];
    if (!token.includes(' hidden')) return {text: token, tag: name};
    const [before, after] = token.split(' hidden');
    return [{text: before + ' ', tag: name}, {text: 'hidden', hidden: true}, {text: after, tag: name}];
  }).flat();
}

function Code({x, y, row, size = 30, frame, cues = {}}) {
  return <Text x={x} y={y} width={900} size={size}>
    {codeSegments(row).map((segment, i) => {
      const lit = segment.tag && cues[segment.tag] !== undefined && frame >= cues[segment.tag];
      if (segment.hidden) {
        const on = cues.hidden !== undefined && frame >= cues.hidden;
        return <span key={i} data-hidden-mark={on ? 'on' : 'off'} style={{color: RUST, fontWeight: 700,
          outline: on ? `4px solid ${RUST}` : 'none', outlineOffset: 5, borderRadius: 6, marginRight: 8}}>hidden</span>;
      }
      return <span key={i} style={{color: segment.tag ? (lit ? RUST : GREEN) : INK, fontWeight: segment.tag ? 700 : 450,
        background: lit ? WARM : 'transparent', borderRadius: 6}}>{segment.text}</span>;
    })}
  </Text>;
}

function Intro({page, frame, cues}) {
  const sources = [`<h1>${page.title}</h1>`, `<p>${page.allText[5]}</p>`, '<nav>首页 帮助中心 …</nav>'];
  const items = ['找出正文', '记下每句话属于哪一部分', '整理成可以搜索的资料'];
  return <>
    <Card y={410} height={190} title="HTML">
      {frame >= cues.name && <Text x={142} y={478} size={56} bold style={enter(frame, cues.name)}>超文本标记语言</Text>}
    </Card>
    <Show frame={frame} cue={cues.source} data-intro-source>
      <Card y={636} height={330} title="网页背后的 HTML · 节选" fill={SOFT}/>
      {sources.map((row, i) => <Code key={row} x={142} y={728 + i * 72} row={row} size={34} frame={frame}/>)}
    </Show>
    {frame >= cues.item1 && <Arrow id="intro" x1={540} y1={990} x2={540} y2={1060} frame={frame} cue={cues.item1}/>}
    <Show frame={frame} cue={cues.item1}>
      <Card y={1082} height={430} title="网页解析" fill={WARM}/>
    </Show>
    {items.map((item, i) => <Show key={item} frame={frame} cue={cues[`item${i + 1}`]} data-intro-item={i + 1}>
      <Text x={142} y={1170 + i * 100} size={44} color={RUST} bold>{String(i + 1)}</Text>
      <Text x={212} y={1172 + i * 100} size={42} bold>{item}</Text>
    </Show>)}
  </>;
}

function HiddenSource({page, frame, cues}) {
  const lines = page.allText;
  const [newSentence, oldSentence] = page.sentences;
  const rows = [
    `<nav>${lines.slice(0, 4).join(' ')}</nav>`, '<main>', `  <h1>${page.title}</h1>`, `  <p>${lines[5]}</p>`,
    '  <section id="panel-new">', `    <p>${newSentence}</p>`, '  </section>',
    '  <section id="panel-old" hidden>', `    <p>${oldSentence}</p>`, '  </section>', '</main>',
    `<footer>${lines.at(-1)}</footer>`,
  ];
  return <>
    <Show frame={frame} cue={cues.code} data-hidden-source>
      <Card y={398} height={790} title="HTML 源代码 · 节选，已简化"/>
      {rows.map((row, i) => {
        const indent = row.length - row.trimStart().length;
        return <Code key={i} x={142 + indent * 14} y={488 + i * 56} row={row.trimStart()} size={29} frame={frame} cues={cues}/>;
      })}
    </Show>
    <Show frame={frame} cue={cues.browser} data-hidden-browser>
      <Card y={1222} height={290} title="浏览器" fill={SOFT} x1={108} x2={528}>
        <Text x={142} y={1318} size={46} bold>藏住这一框</Text>
      </Card>
    </Show>
    <Show frame={frame} cue={cues.program} data-hidden-program>
      <Card y={1222} height={290} title="程序去掉标签" fill={WARM} x1={552} x2={972}>
        <Text x={586} y={1318} width={360} size={46} color={RUST} bold>字全留下</Text>
      </Card>
    </Show>
  </>;
}

function Detached({page, frame, cues}) {
  const start = page.allText.indexOf(page.tabs[0]);
  const rows = page.allText.slice(start, start + 4);
  const sentence = row => page.sentences.includes(row);
  return <>
    <Card y={398} height={520} title={`刚才的结果 · 第 ${String(start + 1).padStart(2, '0')}–${start + 4} 行`} fill={SOFT}/>
    {rows.map((row, i) => <React.Fragment key={row}>
      {sentence(row) && frame >= cues.marks && <Text x={142} y={474 + i * 96} size={40} color={RUST} bold
        style={enter(frame, cues.marks)}>？</Text>}
      <Text x={sentence(row) ? 196 : 142} y={476 + i * 96} size={sentence(row) ? 36 : 40} bold>{row}</Text>
    </React.Fragment>)}
    {frame >= cues.tabs && <div data-tab-box style={{...pos(126, 466, 174, 162), border: `4px solid ${RUST}`,
      borderRadius: 8, boxSizing: 'border-box', opacity: amount(frame, cues.tabs)}}/>}
    <Show frame={frame} cue={cues.tabs}><Text x={330} y={522} size={32} color={RUST} bold>版本只在这两行</Text></Show>
    {frame >= cues.store && <Arrow id="detach1" x1={540} y1={940} x2={540} y2={1000} color={RUST} frame={frame} cue={cues.store}/>}
    <Show frame={frame} cue={cues.store} data-detached-record>
      <Card y={1020} height={210} title="一条条存进知识库" right="未写版本" fill={WARM}>
        <Text x={142} y={1100} size={40} bold>{page.sentences[1]}</Text>
      </Card>
    </Show>
    {frame >= cues.user && <Arrow id="detach2" x1={540} y1={1250} x2={540} y2={1310} color={RUST} frame={frame} cue={cues.user}/>}
    <Show frame={frame} cue={cues.user} data-detached-user>
      <Card y={1330} height={210} title="新版用户问">
        <Text x={142} y={1408} size={44} color={RUST} bold>没网时，能打开正文吗？</Text>
      </Card>
    </Show>
  </>;
}

function Record({y, title, tab, sentence, quiet = false, label = '记录', ...rest}) {
  return <Card {...rest} y={y} height={210} title={label} fill={quiet ? '#f7f3e7' : SOFT}>
    <Text x={142} y={y + 74} size={38} color={quiet ? FAINT : INK} bold>
      {`${title} · `}<span style={{color: quiet ? FAINT : RUST}}>{`${tab}：`}</span>
    </Text>
    <Text x={142} y={y + 136} size={36} color={quiet ? FAINT : INK}>{sentence}</Text>
  </Card>;
}

function MainOnly({page, frame, cues}) {
  const skipped = frame >= cues.skip;
  const zone = (y, label) => <div key={label}>
    <div style={{...pos(142, y, 796, 46), background: skipped ? '#ecebe3' : SHEET, border: `2px solid ${LINE}`, boxSizing: 'border-box'}}/>
    <Text x={162} y={y + 6} size={26} color={skipped ? FAINT : INK} bold>{label}</Text>
    {skipped && <Text x={700} y={y + 6} width={218} size={26} color={FAINT} bold align="right">跳过</Text>}
  </div>;
  const mainOn = frame >= cues.main;
  return <>
    <Card y={398} height={600} title="页面分区"/>
    {zone(470, '导航')}
    <div data-main-zone={mainOn ? 'on' : 'off'} style={{...pos(142, 530, 796, 322), background: mainOn ? SOFT : SHEET,
      border: `${mainOn ? 4 : 2}px solid ${mainOn ? GREEN : LINE}`, boxSizing: 'border-box'}}/>
    <Text x={162} y={544} size={28} color={GREEN} bold>main · 文章正文</Text>
    {page.tabs.map((label, i) => <React.Fragment key={label}>
      <div style={{...pos(172 + i * 130, 600, 116, 46), border: `2px solid ${INK}`, background: SHEET, boxSizing: 'border-box',
        display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 26, fontWeight: 700}}>{label}</div>
      <div style={{...pos(420, 680 + i * 84, 488, 64), border: `2px solid ${INK}`, background: SHEET, boxSizing: 'border-box'}}/>
      <Text x={440} y={694 + i * 84} size={26}>{page.sentences[i].slice(0, 10) + '…'}</Text>
      {frame >= cues.link && <svg aria-hidden="true" style={{...pos(0, 0, 1080, 1920), overflow: 'visible'}} viewBox="0 0 1080 1920">
        <path d={`M${230 + i * 130} 646 V${712 + i * 84} H412`} stroke={RUST} strokeWidth="3" fill="none"
          pathLength="1" strokeDasharray="1" strokeDashoffset={1 - amount(frame, cues.link, 15)}/>
      </svg>}
    </React.Fragment>)}
    {zone(870, '相关文章')}
    {zone(930, '页脚')}
    <Show frame={frame} cue={cues.record1} data-record="1">
      <Record y={1030} title={page.title} tab={page.tabs[0]} sentence={page.sentences[0]}/>
    </Show>
    <Show frame={frame} cue={cues.record2} data-record="2">
      <Record y={1268} title={page.title} tab={page.tabs[1]} sentence={page.sentences[1]}/>
    </Show>
  </>;
}

function Anchor({page, frame, cues}) {
  const [url, anchor] = page.records[0].source.split('#');
  const oldAnchor = page.records[1].source.split('#')[1];
  return <>
    <Record y={398} title={page.title} tab={page.tabs[0]} sentence={page.sentences[0]}/>
    <Show frame={frame} cue={cues.url} data-source-url>
      <Card y={636} height={300} title="出处 · 实测">
        <Text x={142} y={704} size={32}>{url}</Text>
      </Card>
    </Show>
    <Show frame={frame} cue={cues.anchor} data-anchor>
      <Text x={142} y={770} size={48} color={RUST} bold>{`#${anchor}`}</Text>
      <Text x={540} y={786} width={398} size={30} color={RUST} bold align="right">锚点 · 指向新版那一框</Text>
    </Show>
    {frame >= cues.point && <Arrow id="anchor" x1={220} y1={880} x2={220} y2={1000} color={RUST} frame={frame} cue={cues.point}/>}
    <Show frame={frame} cue={cues.point} data-anchor-browser>
      <Browser y={1010} page={page} selected={0} frame={frame} mark="panel" markCue={cues.point}/>
    </Show>
    <Show frame={frame} cue={cues.old}>
      <Text x={112} y={1440} size={30} color={MUTED}>{`旧版记录 · #${oldAnchor} · 核对时选中旧版按钮`}</Text>
    </Show>
  </>;
}

function Answer({page, frame, cues}) {
  return <>
    <Card y={398} height={177} title="用户 · 新版笔记应用">
      <Text x={144} y={475} size={46} bold>没网时，能打开正文吗？</Text>
    </Card>
    <Show frame={frame} cue={cues.reply} data-reply>
      <Card y={605} height={320} title="客服回复" fill={SOFT}>
        <Text x={145} y={690} size={44} bold>新版没网时只能看到笔记标题，</Text>
        <Text x={145} y={772} size={54} color={GREEN} bold>打开正文需要联网。</Text>
      </Card>
    </Show>
    <Show frame={frame} cue={cues.source} data-reply-source>
      <Card y={950} height={190} title="出处">
        <Text x={142} y={1022} size={36}>{`帮助中心《${page.title}》· 新版那一框`}</Text>
      </Card>
    </Show>
    <Show frame={frame} cue={cues.old} data-old-record>
      <Record y={1170} title={page.title} tab={page.tabs[1]} sentence={page.sentences[1]} quiet label="库里的旧版记录"/>
      <Text x={112} y={1408} size={36} color={MUTED} bold>带着“旧版”，不拿来答新版用户</Text>
    </Show>
  </>;
}

function Caveats({frame, cues}) {
  return <>
    <Show frame={frame} cue={cues.tags} data-caveat-tags>
      <Card y={398} height={500} title="按钮和导航，换了写法" right="示意"/>
      {[[142, '本课这一页', '<nav>…</nav>', 386], [552, '另一个网站', '<div class="menu">…', 386]].map(([x, head, row, width]) =>
        <React.Fragment key={head}>
          <Text x={x} y={490} width={width} size={32} color={MUTED} bold>{head}</Text>
          <div style={{...pos(x, 560, width, 120), background: SOFT, border: `2px solid ${LINE}`, boxSizing: 'border-box'}}/>
          <Code x={x + 20} y={600} row={row} size={26} frame={frame}/>
        </React.Fragment>)}
    </Show>
    <Show frame={frame} cue={cues.check}><Text x={142} y={746} size={42} color={GREEN} bold>先打开 HTML 对一对</Text></Show>
    <Show frame={frame} cue={cues.script} data-caveat-script>
      <Card y={938} height={590} title="正文要等脚本运行" right="示意"/>
      <Text x={142} y={1030} width={336} size={32} color={MUTED} bold>直接拿到的 HTML</Text>
      <div style={{...pos(142, 1100, 336, 200), background: WARM, border: `2px solid ${LINE}`, boxSizing: 'border-box',
        display: 'flex', alignItems: 'center', justifyContent: 'center', color: RUST, fontSize: 42, fontWeight: 700}}>加载中…</div>
    </Show>
    <Show frame={frame} cue={cues.shown} data-caveat-shown>
      <Text x={602} y={1030} width={336} size={32} color={MUTED} bold>浏览器显示后</Text>
      <div style={{...pos(602, 1100, 336, 200), background: SOFT, border: `2px solid ${LINE}`, boxSizing: 'border-box',
        display: 'flex', alignItems: 'center', justifyContent: 'center', color: GREEN, fontSize: 42, fontWeight: 700}}>正文出现</div>
    </Show>
    {frame >= cues.shown && <Arrow id="caveat" x1={490} y1={1200} x2={594} y2={1200} frame={frame} cue={cues.shown}/>}
    <Show frame={frame} cue={cues.wait}><Text x={142} y={1346} size={42} color={GREEN} bold>等页面显示出来再读</Text></Show>
  </>;
}

function Panel({y, label, sentence, fill = SHEET, outline = LINE, note, ...rest}) {
  return <div {...rest}>
    <div style={{...pos(142, y, 796, 150), background: fill, border: `${outline === LINE ? 2 : 4}px solid ${outline}`, boxSizing: 'border-box'}}/>
    <Text x={172} y={y + 18} size={32} color={GREEN} bold>{label}</Text>
    {note && <Text x={560} y={y + 22} width={348} size={28} color={RUST} bold align="right">{note}</Text>}
    <Text x={172} y={y + 76} width={740} size={36}>{sentence}</Text>
  </div>;
}

function Practice({practice, frame, cues, reveal}) {
  const [basic, pro] = practice.sentences;
  const at = name => reveal || frame >= cues[name];
  return <>
    {at('user') && <Card y={398} height={170} title="用户 · 基础版" style={reveal ? undefined : enter(frame, cues.user)}>
      <Text x={142} y={466} size={48} bold>能一次导出全部笔记吗？</Text>
    </Card>}
    <Card y={598} height={470} title={`《${practice.title}》网页`} right={practice.host}/>
    {at('basic') && <Panel y={690} label={practice.tabs[0]} sentence={basic} data-practice-panel="basic"
      fill={reveal && frame >= cues.basic ? WARM : SHEET} outline={reveal && frame >= cues.basic ? GREEN : LINE}
      note={reveal && frame >= cues.basic ? '答案在这一框' : undefined}/>}
    {at('pro') && <Panel y={880} label={practice.tabs[1]} sentence={pro} data-practice-panel="pro"
      outline={reveal && frame >= cues.pro ? RUST : LINE} note={reveal && frame >= cues.pro ? '假设记录在这一框' : undefined}/>}
    {!reveal && at('record') && <Card y={1098} height={200} title="假设记录" right="未带版本" fill={WARM} data-practice-record
      style={enter(frame, cues.record)}>
      <Text x={142} y={1176} size={44} color={RUST} bold>{pro}</Text>
    </Card>}
    {!reveal && at('question') && <div data-practice-question style={enter(frame, cues.question)}>
      <Text x={113} y={1366} size={46} bold>这句话能回答他吗？</Text>
      <Text x={113} y={1446} size={46} bold>你会翻回哪一框核对？</Text>
    </div>}
    {reveal && frame < cues.answer && <Card y={1098} height={200} title="假设记录" right="未带版本" fill={WARM}>
      <Text x={142} y={1176} size={44} color={RUST} bold>{pro}</Text>
    </Card>}
    <Show frame={frame} cue={reveal ? cues.answer : Infinity} data-practice-answer>
      <Card y={1098} height={220} title="核对结果" fill={SOFT}>
        <Text x={142} y={1172} size={42} bold>基础版不能一次导出全部笔记，</Text>
        <Text x={142} y={1236} size={42} color={GREEN} bold>可以导出单篇。</Text>
      </Card>
    </Show>
    <Show frame={frame} cue={reveal ? cues.notes : Infinity}>
      <Text x={113} y={1366} size={36} color={GREEN} bold>课程笔记 · 两个网页 + 读取程序</Text>
    </Show>
    <Show frame={frame} cue={reveal ? cues.next : Infinity} data-next-lesson>
      <Text x={113} y={1446} size={36} color={MUTED}>下一课 · 图片和扫描件里的字</Text>
    </Show>
  </>;
}

export default function Visuals({shot, events: cues, page, practice}) {
  const frame = useCurrentFrame();
  const props = {page, frame, cues};
  return <div data-shot-visuals={shot} style={{...pos(0, 0, 1080, 1920), fontFamily: FONT, color: INK}}>
    {shot === 1 && <Opening {...props}/>}
    {shot === 2 && <Intro {...props}/>}
    {shot === 3 && <BrowserTour {...props}/>}
    {shot === 4 && <Prediction {...props}/>}
    {shot === 5 && <AllText {...props}/>}
    {shot === 6 && <HiddenSource {...props}/>}
    {shot === 7 && <Detached {...props}/>}
    {shot === 8 && <MainOnly {...props}/>}
    {shot === 9 && <Anchor {...props}/>}
    {shot === 10 && <Answer {...props}/>}
    {shot === 11 && <Caveats {...props}/>}
    {(shot === 12 || shot === 13) && <Practice practice={practice} frame={frame} cues={cues} reveal={shot === 13}/>}
  </div>;
}
