import React from 'react';
import {Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import './guided-experiment.css';

const question = '没网时还能查笔记吗？';
const values = ['0.0009', '−0.0024', '−0.0015', '0.0009', '−0.0006', '0.0032'];
const passages = [
  {id: 'A', title: '旧版说明', text: '离线时可以查看已下载的笔记。', distance: '0.3917'},
  {id: 'B', title: '新版说明', text: '离线时只能看到笔记标题，打开正文需要联网。', distance: '0.4400'},
  {id: 'C', title: '标签技巧', text: '给笔记添加标签，可以按主题整理。', distance: '0.4343'},
];

function progress(time, offset = 0, duration = .55) {
  return interpolate(time, [offset, offset + duration], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic),
  });
}

function arrive(amount) {
  return {opacity: amount, transform: `translateY(${(1 - amount) * 20}px)`};
}

function FullVector({sweep, isolate}) {
  return <svg className="gx-field" viewBox="0 0 800 320" aria-label="640 个数位">
    <defs><pattern id="gx-field-dot" width="20" height="20" patternUnits="userSpaceOnUse">
      <circle cx="10" cy="10" r="5.5" fill="#416855"/>
    </pattern></defs>
    <rect width="800" height="320" fill="url(#gx-field-dot)" opacity=".12"/>
    <rect width="800" height={320*sweep} fill="url(#gx-field-dot)" opacity={1 - isolate*.78}/>
    <circle cx="10" cy="10" r={5.5 + 3*isolate} fill="#ae5034" opacity={isolate}/>
  </svg>;
}

function Vector({since}) {
  const terminal = since('看终端');
  const expanded = since('后面比较');
  const isolated = since('一般也很难');
  const together = since('我们要比较');
  if (terminal < 0) {
    const input = since('输入的还是');
    return <div className="gx-center">
      <small>本机实验　/　macOS</small><h2 style={{...arrive(progress(since('我用的是 Mac'))), opacity: progress(since('我用的是 Mac'))*(1 - .55*progress(input))}}>简体中文<br/>句向量模型</h2>
      {input >= 0 && <div className="gx-quote" style={arrive(progress(input))}>{question}</div>}
    </div>;
  }
  if (expanded >= 0) {
    const isolate = progress(isolated) * (1 - progress(together));
    return <div className="gx-center">
      <small>检索时使用的句向量</small>
      <div className="gx-dimension"><b>640</b><span>项</span></div>
      <FullVector sweep={progress(expanded, 0, .9)} isolate={isolate}/>
      {isolated >= 0 && together < 0 && <div className="gx-lens" style={arrive(progress(isolated))}>
        <small>第 1 项</small><b>{values[0]}</b><span>能读出“笔记”吗？</span>
      </div>}
      {together >= 0 && <div className="gx-bracket" style={arrive(progress(together))}>整组一起比较</div>}
    </div>;
  }
  const six = since('屏幕上只展示');
  return <div className="gx-center">
    <div className="gx-output-title">简体中文句向量<span>本机输出</span></div>
    <div className="gx-output">
      <span className="gx-prompt">输入</span><div className="gx-terminal-question">{question}</div>
      <div style={{...arrive(progress(terminal,.35)), opacity: progress(terminal,.35)*(1-.47*progress(six))}}>
        <span className="gx-prompt">向量长度</span><div className="gx-dimension"><b>640</b><span>项</span></div>
      </div>
    </div>
    {terminal > 2.8 && <div className="gx-samples">
      <small>{six >= 0 ? '向量开头的 6 项' : '开头的数'}</small>
      <div className="gx-sample-grid">{values.map((value,index) =>
        <div key={index} style={arrive(index < 2 ? progress(terminal,2.8+index*.5) : progress(six,(index-2)*.12))}>
          <span>{String(index+1).padStart(2,'0')}</span><b>{value}</b>
        </div>)}</div>
    </div>}
  </div>;
}

function Guess({since}) {
  const times = ['A 说','B 说','C 说'].map(since);
  const current = times.findLastIndex(time => time >= 0);
  const ask = since('先猜一下');
  const choose = since('你会把哪两段');
  const predicted = since('我原先猜的是');
  if (current === -1) {
    return <div className="gx-center"><small>同一个句向量模型</small><h2>读入三段资料</h2>
      <div className="gx-tokens">{passages.map(({id},i) =>
        <b key={id} style={arrive(progress(since('现在把三段资料'),i*.2))}>{id}</b>)}</div>
    </div>;
  }
  if (ask < 0) {
    const doc = passages[current];
    const time = times[current];
    return <div className="gx-center">
      <div className="gx-doc-tabs">{passages.map(({id},i)=><b key={id} className={i===current ? 'live' : ''}>{id}</b>)}</div>
      <div key={doc.id} style={arrive(progress(time))}>
        <small>资料 {doc.id}　/　{doc.title}</small>
        <div className="gx-reading">{doc.id === 'B' ? <>
          离线时只能看到笔记标题，<strong style={{opacity:progress(time,1.95)}}>打开正文需要联网。</strong>
        </> : doc.text}</div>
      </div>
    </div>;
  }
  return <div className="gx-center">
    <small>检索问题</small><h3>{question}</h3>
    <div className="gx-options">{passages.map((doc,i)=><div key={doc.id} className={predicted >= 0 && i < 2 ? 'marked' : ''}>
      <b>{doc.id}</b><span>{doc.title}</span><strong>{['离线可读笔记','离线只能看标题','按标签整理笔记'][i]}</strong>
    </div>)}</div>
    {choose >= 0 && <div className="gx-prediction" style={arrive(progress(choose))}>
      <small>{predicted >= 0 ? '我的预测' : '你会选哪两段？'}</small>
      <div>{(predicted >= 0 ? ['A','B'] : ['？','？']).map((s,i)=><b key={i}>{s}</b>)}</div>
    </div>}
  </div>;
}

function Direction({time}) {
  const angle = 53 - 40*progress(time, 1.4, 2);
  return <div className="gx-rule-visual">
    <svg viewBox="0 0 440 250" width="440" height="250" aria-label="两个向量的方向逐渐靠近">
      <path d="M56 202 L388 202 l-18 -8 m18 8 l-18 8" fill="none" stroke="#547261" strokeWidth="5"/>
      <g transform={`rotate(${-angle} 56 202)`}><path d="M56 202 L310 202 l-18 -8 m18 8 l-18 8" fill="none" stroke="#ac5034" strokeWidth="7"/></g>
      <circle cx="56" cy="202" r="8" fill="#234d3d"/>
    </svg>
    <strong>方向越接近</strong>
  </div>;
}

function Retrieval({since}) {
  const run = since('现在运行程序');
  const metric = since('右边这一列');
  const rule = since('今天先学会读结果');
  const ordered = since('程序就把');
  const first = since('第一名是');
  const match = since('问题里说');
  const rest = since('再往下看');
  const cutoff = since('如果只取前两条');
  const missed = since('“打开正文需要联网”');
  const found = since('这个结果提醒我');
  const low = since('也可能被排得');
  if (first < 0) {
    return <div className="gx-center">
      <small>第一次检索</small><div className="gx-run" style={{opacity:1-.45*progress(metric)}}>
        <span>›</span> swift search.swift</div>
      {metric >= 0 && <div className="gx-rule" style={arrive(progress(metric))}>
        <div className="gx-rule-head"><span>资料</span><b>余弦距离</b></div>
        {rule >= 0 && <div style={arrive(progress(rule))}>
          {ordered < 0 ? <Direction time={rule}/> : <div className="gx-sort" style={arrive(progress(ordered))}>
            <strong>先取距离小的资料</strong><div>由小到大　↓</div>
          </div>}
        </div>}
      </div>}
      {metric < 0 && <div className="gx-ink" style={{transform:`scaleX(${progress(run,0,.8)})`}}/>}
    </div>;
  }
  const rows = [passages[0],passages[2],passages[1]];
  const reveals = [first, rest-.4, rest-2.8];
  const focus = low >= 0 ? 'B' : found >= 0 ? 'A' : missed >= 0 ? 'B' : null;
  return <div className="gx-center">
    <small>第一次检索</small><h3>{question}</h3>
    <div className="gx-rank-head"><span>名次　　资料</span><span>余弦距离 ↓</span></div>
    {rows.map((doc,i)=><React.Fragment key={doc.id}>
      {i===2 && cutoff>=0 && <div className="gx-cut" style={{transform:`scaleX(${progress(cutoff)})`}}/>}
      <div className={'gx-rank-row'+(focus===doc.id ? ' selected' : '')}
        style={{...arrive(progress(reveals[i])), opacity:progress(reveals[i])*(focus && focus!==doc.id ? .45 : 1)}}>
        <span>{i+1}</span><b>{doc.id}</b><strong>{doc.title}</strong><em>{doc.distance}</em>
      </div>
    </React.Fragment>)}
    {match >= 0 && rest < 0 && <div className="gx-evidence" style={arrive(progress(match))}><small>问题 ↔ A 的原文</small>“没网”　↔　“离线”</div>}
    {cutoff >= 0 && missed < 0 && <div className="gx-evidence" style={arrive(progress(cutoff))}>前两条只留下 A、C</div>}
    {missed >= 0 && <div className="gx-evidence" style={arrive(progress(missed))}>
      <small>{low>=0 ? '相关，却排在第三' : found>=0 ? '找回的 A' : '遗漏的 B'}</small>
      {found>=0 && low<0 ? '“离线时可以查看已下载的笔记。”' : '“打开正文需要联网。”'}
    </div>}
  </div>;
}

const scenes = {vector:Vector, guess:Guess, retrieval:Retrieval};

export function GuidedExperiment({id,cues,start}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const since = (prefix) => {
    const cue = cues.find(item=>item.text.startsWith(prefix));
    if (!cue) throw new Error(`缺少字幕：${prefix}`);
    return start + frame/fps - cue.start;
  };
  const Scene = scenes[id];
  return <div className="guided-experiment"><Scene since={since}/></div>;
}
