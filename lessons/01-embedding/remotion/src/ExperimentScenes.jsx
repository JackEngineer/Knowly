import React from 'react';
import {Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {RankingChart} from './RankingChange';
import './experiment.css';

const question = '没网时还能查笔记吗？';
const documents = [
  {id: 'A', title: '旧版说明', text: '离线时可以查看已下载的笔记。', distance: 0.3917},
  {id: 'B', title: '新版说明', text: '离线时只能看到笔记标题，打开正文需要联网。', distance: 0.4400},
  {id: 'C', title: '标签技巧', text: '给笔记添加标签，可以按主题整理。', distance: 0.4343},
];
const firstSix = [0.0009, -0.0024, -0.0015, 0.0009, -0.0006, 0.0032];

const fade = (now, at, duration = 0.55) => interpolate(now, [at, at + duration], [0, 1], {
  easing: Easing.bezier(0.22, 0.68, 0, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
});

function Rise({now, at, children, className = ''}) {
  const amount = fade(now, at);
  return <div className={className} style={{opacity: amount, transform: `translateY(${15 * (1 - amount)}px)`}}>{children}</div>;
}

function Vector({now, start, timing}) {
  const numbers = timing('看终端');
  const values = timing('屏幕上只展示前六项');
  const full = timing('后面比较');
  return <>
    <h2>看一次真实输出</h2>
    <div className="lab-model">macOS NaturalLanguage　/　简体中文句向量</div>
    <div className="lab-terminal">
      <div className="lab-terminal-bar">模型输出</div>
      <Rise now={now} at={start}><small>输入句子</small><div className="lab-terminal-question">{question}</div></Rise>
      <Rise now={now} at={numbers}><small>向量长度</small><div className="lab-count">640<em>项</em></div></Rise>
    </div>
    <Rise now={now} at={numbers + 1.25}>
      <div className="lab-section-label">前 6 项</div>
      <div className="lab-vector-grid">{firstSix.map((value, i) =>
        <Rise key={i} now={now} at={numbers + 1.35 + i * .24} className="lab-coordinate">
          <small>{String(i + 1).padStart(2, '0')}</small><strong>{value.toFixed(4)}</strong>
        </Rise>)}</div>
    </Rise>
    <Rise now={now} at={values} className="lab-vector-strip">
      <div><i style={{width: now >= full ? `${100 * fade(now, full, 1.4)}%` : '1%'}}/></div>
      <p>{now >= full ? '检索时比较完整的 640 项' : '屏幕上只展示了其中 6 项'}</p>
    </Rise>
  </>;
}

function Guess({now, timing}) {
  const guess = timing('我原先猜的是');
  const shown = [timing('A 说'), timing('B 说'), timing('C 说')];
  return <>
    <h2>你会先选哪两段？</h2>
    <div className="lab-question"><small>检索问题</small>{question}</div>
    <div className="lab-docs">{documents.map((doc, i) =>
      <Rise key={doc.id} now={now} at={shown[i]} className={'lab-document' + (now >= guess && i < 2 ? ' is-guess' : '')}>
        <b>{doc.id}</b><div><small>{doc.title}</small><p>{doc.text}</p></div>
      </Rise>)}</div>
    <Rise now={now} at={timing('先猜一下')} className="lab-callout">
      <small>{now >= guess ? '我的预测' : '你的预测'}</small>
      {now >= guess ? 'A 和 B 都提到了离线。' : '如果只取前两条，你会选谁？'}
    </Rise>
  </>;
}

function Retrieval({now, timing}) {
  const first = timing('第一名是');
  const rest = timing('再往下看');
  const cutoff = timing('如果只取前两条');
  const firstDetails = timing('问题里说');
  const rows = [documents[0],documents[2],documents[1]];
  const reveal = [first, rest, rest+1.35];
  return <>
    <h2>第一次检索</h2>
    <div className="lab-question"><small>检索问题</small>{question}</div>
    <div className="lab-results-head"><span>排序</span><span>资料</span><span>余弦距离</span></div>
    {rows.map((doc,i) => <div className={'lab-result' + (i === 2 && now >= cutoff ? ' outside' : '')} key={doc.id}>
      <strong className="lab-no">{i+1}</strong>
      {now >= reveal[i] ? <>
        <Rise now={now} at={reveal[i]} className="lab-result-name"><b>{doc.id}</b>{doc.title}</Rise>
        <Rise now={now} at={reveal[i]} className="lab-distance">{doc.distance.toFixed(4)}</Rise>
      </> : <><i/><span className="lab-pending">—</span></>}
    </div>)}
    <Rise at={timing('右边这一列')} now={now} className="lab-reading">余弦距离越小，排名越靠前</Rise>
    <Rise at={firstDetails} now={now} className={'lab-callout' + (now >= cutoff ? ' rust' : '')}>
      <small>{now >= cutoff ? '前两条漏掉了 B' : 'A 中的对应原文'}</small>
      {now >= cutoff ? '“打开正文需要联网。”' : '没网 → “离线时可以查看已下载的笔记。”'}
    </Rise>
  </>;
}

function Compare({now,timing}) {
  const reveal = timing('这次顺序变成了');
  const result = timing('B 升到第二');
  const check = timing('用户手上的版本');
  const progress = fade(now, reveal, 1.65);
  return <>
    <h2>只换一种问法</h2>
    <div className="lab-compare-questions">
      <Img src={staticFile('offline.png')}/>
      <div><small>第一次</small><p>{question}</p><small>第二次</small><p>断网后能读到笔记<u>正文</u>吗？</p></div>
    </div>
    <div className="lab-chart"><RankingChart progress={progress}/></div>
    <div className={'lab-callout' + (now >= check ? ' rust' : '')}>
      <small>{now >= check ? '核对原文' : now >= result ? '两轮对照' : '观察 B'}</small>
      {now >= check ? '手上是哪一版？再看能否离线读正文。' : now >= result ? 'B 从第 3 升到第 2，A 保持第 1。' : '模型和资料相同，B 的排名会变吗？'}
    </div>
  </>;
}

function Summary({now,start,timing}) {
  const quiz = timing('最后留个小问题');
  const next = timing('下一课《');
  if (now >= quiz) {
    const dimension = timing('记住屏幕上');
    return <>
      <h2>换句话，会变什么？</h2>
      <Rise now={now} at={timing('假如我把输入换成')} className="lab-question"><small>换一个输入</small>我的笔记在哪儿？</Rise>
      <div className="lab-quiz-input"><div className="lab-connector"/><strong>同一个句向量模型</strong><div className="lab-connector"/></div>
      <Rise now={now} at={timing('仍然用刚才这个模型')} className="lab-quiz-grid">
        <div><small>数值</small><strong>？</strong></div><div><small>个数</small><strong>？</strong></div>
      </Rise>
      <Rise now={now} at={dimension} className="lab-reading">回想上一句的输出　·　640 项</Rise>
      <Rise now={now} at={next} className="lab-next"><small>下一课　/　02</small><strong>向量与维度</strong></Rise>
    </>;
  }
  const steps = [
    [start, '输入', question],
    [timing('模型运用训练'), '编码', '一句话 → 一组数'],
    [timing('知识库用同一个模型'), '检索', '比较问题与资料的向量'],
    [timing('接下来还要读原文'), '核对', '回到原文，判断证据是否足够'],
  ];
  return <>
    <h2>从一句话到一段原文</h2>
    <div className="lab-summary">{steps.map(([at,title,text], i) =>
      <Rise now={now} at={at} key={title} className="lab-summary-step">
        <span>{i+1}</span><div><small>{title}</small><strong>{text}</strong></div>
      </Rise>)}</div>
  </>;
}

const scenes = {vector: Vector, guess: Guess, retrieval: Retrieval, compare: Compare, next: Summary};

export function ExperimentScene({id, cues, start}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const timing = (prefix) => {
    const cue = cues.find((item) => item.text.startsWith(prefix));
    if (!cue) throw new Error(`缺少口播时间：${prefix}`);
    return cue.start;
  };
  const Scene = scenes[id];
  return <div className="lab-scene"><Scene start={start} now={start + frame/fps} timing={timing}/></div>;
}
