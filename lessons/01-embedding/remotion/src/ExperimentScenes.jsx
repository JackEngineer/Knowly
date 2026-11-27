import React from 'react';
import {Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {RankingChart} from './RankingChange';
import './experiment.css';

const original = '没网时还能查笔记吗？';
const revised = '断网后能读到笔记正文吗？';

// 与本课 search.swift 使用相同的模型和问句，取 vector(for:) 起始三项。
const vectorHeads = [
  ['0.0009', '−0.0024', '−0.0015'],
  ['0.0010', '−0.0017', '−0.0011'],
];

function ease(time, delay = 0, duration = .52) {
  return interpolate(time, [delay, delay + duration], [0, 1], {
    easing: Easing.inOut(Easing.cubic), extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });
}

function arrive(time, delay = 0) {
  const p = ease(time, delay);
  return {opacity: p, transform: `translateY(${(1 - p) * 28}px)`};
}

function Versions({since}) {
  const match = since('还得找到对应版本');
  const insufficient = since('单看排名第一');
  return <div className="last-center" style={arrive(since('用户手上的版本'))}>
    <div className="last-label">离线能读正文吗？</div>
    <h2>先看手上是哪一版。</h2>
    <div className="last-records" style={arrive(match)}>
      <div style={{opacity: 1 - .42 * ease(insufficient)}}>
        <small>A　旧版说明</small><strong>离线时可以查看已下载的笔记。</strong>
      </div>
      <div style={arrive(match,.45)}>
        <small>B　新版说明</small><strong>离线时只能看到笔记标题，<em>打开正文需要联网。</em></strong>
      </div>
    </div>
    <div className="last-verdict" style={arrive(insufficient)}>A 两次都排第一，仍需核对版本。</div>
  </div>;
}

function Compare({since}) {
  const change = since('我把问题改成');
  const stableDocs = since('三段原文也不动');
  const predict = since('你觉得刚才排第三');
  const reveal = since('这次顺序变成了');
  const moveB = since('B 升到第二');
  const values = since('对比两次结果');
  const order = since('这次资料的排序也变了');
  if (since('用户手上的版本') >= 0) return <Versions since={since}/>;
  if (values >= 0 && order < 0) return <div className="last-center" style={arrive(values)}>
    <div className="last-label">同一模型 · 取句向量前 3 项</div>
    <h2>问法变了，<br/><em>数值也变了。</em></h2>
    {[original, revised].map((question, row) => <div className="last-vector" key={question}
      style={arrive(values, row * .75)}>
      <small>{question}</small>
      <div>{vectorHeads[row].map((v, i) => <span key={i} style={arrive(values, row * .75 + i * .08)}>{v}</span>)}<span>…</span></div>
    </div>)}
  </div>;
  if (predict < 0) return <div className="last-center">
    <div className="last-previous">{original}</div>
    <div className="last-ink" style={{transform: `scaleX(${ease(change,.15)})`}}/>
    <h2 style={arrive(change,.23)}>断网后能读到<br/>笔记<em>正文</em>吗？</h2>
    <div className="last-fixed">
      <span style={arrive(change, 3.68)}>同一个句向量模型</span>
      <span style={arrive(stableDocs)}>同样的三段资料　A · B · C</span>
    </div>
  </div>;
  const chartFocus = order >= 0 ? 'all' : moveB >= 1.48 ? 'a' : moveB >= 0 ? 'b' : 'all';
  let title = '排第三的 B，会往前吗？';
  if (reveal >= 0) title = '第二次检索';
  if (moveB >= 0) title = chartFocus === 'b' ? 'B 从第三升到第二' : 'A 仍然排在第一';
  if (order >= 0) title = '同样三段资料，排序变了。';
  return <div className={'last-ranked focus-' + chartFocus} style={arrive(predict)}>
    <div className="last-rank-question">{revised}</div>
    <h2>{title}</h2>
    <RankingChart progress={ease(reveal,.22,1.32)}/>
  </div>;
}

function Recap({since}) {
  const recap = since('做完实验');
  const encode = since('模型运用训练');
  const both = since('知识库用同一个模型');
  const retrieve = since('就能比较它们的向量');
  const read = since('接下来还要读原文');
  if (read >= 0) return <div className="last-center" style={arrive(read)}>
    <div className="last-label">找回资料之后</div>
    <h2>读原文，<br/><em>核对答案。</em></h2>
    <blockquote style={arrive(read,.42)}>“打开正文需要联网。”</blockquote>
  </div>;
  if (both >= 0) return <div className="last-center" style={arrive(both)}>
    <div className="last-pair"><span>问题</span><span>资料</span></div>
    <svg className="last-fork" viewBox="0 0 800 114" width="800" height="114" aria-hidden="true">
      <path d="M180 0 Q180 70 395 90 M620 0 Q620 70 405 90" pathLength="1" strokeDasharray="1"
        strokeDashoffset={1-ease(both,.3)} fill="none" stroke="#68856e" strokeWidth="4"/>
    </svg>
    <div className="last-hub">同一个句向量模型</div>
    <div className="last-candidate" style={arrive(retrieve)}>
      <small>比较两组向量</small><strong>找到可能相关的段落</strong>
    </div>
  </div>;
  return <div className="last-center" style={arrive(recap)}>
    <div className="last-label">文本嵌入</div><div className="last-english">Embedding</div>
    <div className="last-transform" style={arrive(encode)}>
      <span>一句话</span><i style={{width: 110 * ease(encode,.62)}}/>
      <strong style={arrive(encode,.95)}>一组有序的数</strong>
    </div>
  </div>;
}

function Quiz({since}) {
  const ask = since('最后留个小问题');
  const input = since('假如我把输入换成');
  const same = since('仍然用刚才这个模型');
  const count = since('数的个数');
  const hint = since('记住屏幕上');
  const next = since('下一课《');
  if (next >= 0) return <div className="last-center last-ending" style={arrive(next)}>
    <small>下一课</small><div className="last-ink" style={{transform: `scaleX(${ease(next,.14)})`}}/>
    <h2>向量与<em>维度</em></h2>
  </div>;
  if (hint >= 0) return <div className="last-center" style={arrive(hint)}>
    <div className="last-label">上一句话的向量长度</div><div className="last-hint">640<span> 项</span></div>
  </div>;
  if (input < 0) return <div className="last-center" style={arrive(ask)}>
    <div className="last-label">课后小测</div>
    <h2>换个输入，<br/><em>什么会变？</em></h2>
  </div>;
  return <div className="last-center" style={arrive(ask)}>
    <div className="last-label">换个输入，什么会变？</div>
    <h2 style={arrive(input)}>我的笔记<br/><em>在哪儿？</em></h2>
    <div className="last-hub" style={arrive(same)}>同一个句向量模型</div>
    <div className="last-options">
      <span style={arrive(same,1.55)}>数的取值？</span>
      <span style={arrive(count)}>数的个数？</span>
      <span style={arrive(count,1.20)}>两者都变？</span>
    </div>
  </div>;
}

export function ExperimentScene({id, cues, start}) {
  const now = start + useCurrentFrame() / useVideoConfig().fps;
  const since = (prefix) => {
    const cue = cues.find(({text}) => text.startsWith(prefix));
    if (!cue) throw new Error('缺少口播时间：' + prefix);
    return now - cue.start;
  };
  return <div className="last-stage">{id === 'compare' ? <Compare since={since}/> :
    since('最后留个小问题') >= 0 ? <Quiz since={since}/> : <Recap since={since}/>}</div>;
}
