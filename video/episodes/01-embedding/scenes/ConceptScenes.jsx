import React from 'react';
import {Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {GuidedDefinition} from './GuidedDefinition';
import './concept.css';

const question = '没网时还能查笔记吗？';

function ramp(time, start, length = 0.65) {
  return interpolate(time, [start, start + length], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic),
  });
}

// 坐标以 326 像素宽的原分镜为基准，只取画中的手绘对象。
function Illustration({shot, x, y, w, h, width}) {
  const scale = width / w;
  return <div style={{position: 'relative', width, height: h * scale, overflow: 'hidden', mixBlendMode: 'multiply'}}>
    <Img src={staticFile('01-embedding/full/shot-' + shot + '.png')} style={{
      position: 'absolute', width: 326 * scale, maxWidth: 'none', left: -x * scale, top: -y * scale,
    }}/>
  </div>;
}

function rise(amount) {
  return {opacity: amount, transform: `translateY(${(1 - amount) * 22}px)`};
}

function Lead({label, children}) {
  return <div className="kc-heading"><small>{label}</small><h2>{children}</h2></div>;
}

function Definition({since}) {
  return <GuidedDefinition since={since} ModelArt={Illustration}/>;
}

function Meaning({at}) {
  const open = at('想想我们平时');
  const ask = at('你问“没网”');
  const manual = at('你问“没网”', 1.45);
  const link = at('人一看');
  const search = at('我们希望电脑', .35, .95);
  const found = at('即使问题和原文', .5, 1);
  const conclusion = at('这就是文字向量');
  return <div className="kc-body">
    <Lead label="语义检索">问题怎么找到原文？</Lead>
    <div className="kc-question" style={{...rise(open), opacity:(1-.34*search)*open}}>
      <small>我的问题</small><strong><em style={{color:ask > 0 ? '#ac4d30' : 'inherit'}}>没网</em>时还能查笔记吗？</strong>
    </div>
    <div className="kc-words">
      <b style={rise(ask)}>没网</b><svg viewBox="0 0 230 90">
        <path d="M8 45H220m-24-16 24 16-24 16" fill="none" stroke="#ac5037" strokeWidth="5" pathLength="1" strokeDasharray="1" strokeDashoffset={1-link}/>
        <circle cx={12+200*search} cy="45" r="10" fill="#ac5037" opacity={search*(1-found)}/>
      </svg><b style={rise(manual)}>离线</b>
    </div>
    <div className="kc-text-pair" style={rise(manual)}>
      <Illustration shot="02" x={94} y={252} w={164} h={115} width={194}/>
      <div><small>说明书原文</small><strong><em>离线</em>时可以查看<br/>已下载的笔记。</strong></div>
      <span className="kc-ink-edge" style={{transform:`scaleY(${found})`}}/>
    </div>
    <div className="kc-foot" style={rise(search)}>{found > 0 ? '找回可能相关的段落' : '用向量寻找相关段落'}</div>
    <div className="kc-verdict" style={rise(conclusion)}>语义检索</div>
  </div>;
}

function Numbering({at}) {
  const first = at('假设我给', 1.2);
  const secondWord = at('再给“离线”');
  const second = at('再给“离线”', 1.1);
  const axis = at('电脑能记住');
  const measure = at('可它们之间');
  const swap = at('换个人随手编', .16, 1.05);
  const limit = at('这些编号本身');
  const left = 60 + (101+146*swap)*.95;
  const right = 60 + (802-554*swap)*.95;
  return <div className="kc-body">
    <Lead label="人工编号示例">给两个词编号</Lead>
    <div className="kc-two">
      {[['没网',swap < .5 ? 101 : 247,1,first],['离线',swap < .5 ? 802 : 248,secondWord,second]].map(([word,number,visible,numberIn]) =>
        <div className="kc-number-card" key={word} style={rise(visible)}>
          <b>{word}</b><strong style={{opacity:numberIn*(1-.65*limit)*Math.abs(1-2*swap)}}>{number}</strong>
        </div>)}
    </div>
    <div className="kc-axis" style={{...rise(axis), opacity:axis*(1-.5*limit)}}>
      <small>编号的位置</small>
      <svg viewBox="0 0 920 180">
        <line x1="60" x2="865" y1="90" y2="90" stroke="#9aa598" strokeWidth="3"/>
        {[0,100,200,300,400,500,600,700,800].map(n=><path key={n} d={`M${60+n*.95} 88v20`} stroke="#9aa598" strokeWidth="3"/>)}
        <text x="53" y="150">0</text><text x="796" y="150">800</text>
        <path d={`M${left} 65v-24H${right}v24`} fill="none" stroke="#ac5037" strokeWidth="5" opacity={measure}/>
        <circle cx={left} cy="90" r="16" fill="#225e47"/><circle cx={right} cy="90" r={16-9*swap} fill="#b95032"/>
      </svg>
    </div>
    <div className="kc-equation" style={{...rise(measure),opacity:measure*(1-.45*limit)}}>
      {swap < .5 ? '802 − 101' : '248 − 247'} <span>=</span> <em>{swap < .5 ? '701' : '1'}</em>
    </div>
    <div className="kc-verdict" style={rise(limit)}>差值变了，词义呢？</div>
  </div>;
}

const examples = [
  ['没网时读文章', '离线阅读'],
  ['头像怎样换', '编辑个人资料'],
  ['笔记怎么分类', '整理标签'],
];

function Training({at, since}) {
  const sample = since('比如，先给它一个问题');
  const vectors = since('模型先根据当前的参数');
  const repeat = since('经过大量不同例子');
  const novel = since('我们希望它碰到');
  if (novel >= 0) {
    return <div className="kc-center">
      <small>训练之后</small><h2>没见过的问法，<br/>也能配对吗？</h2>
      <div className="kc-verdict" style={rise(at('待会儿就试一次'))}>用自己的问题试一次 →</div>
    </div>;
  }
  if (repeat >= 0) {
    const match = at('帮助它把问题', .18, 1);
    return <div className="kc-body">
      <Lead label="匹配训练示意">换一批样本，再练习</Lead>
      <div className="kc-samples">{examples.map(([q,a],i)=>
        <div key={q} style={rise(ramp(repeat,i*.58))}><b>{q}</b>
          <svg viewBox="0 0 160 30"><path d="M4 15h150m-15-9 15 9-15 9" fill="none" stroke="#b24c31" strokeWidth="4" pathLength="1" strokeDasharray="1" strokeDashoffset={1-match}/></svg>
          <strong style={{color: match ? '#ac5037' : '#547262'}}>{a}</strong></div>)}</div>
    </div>;
  }
  if (vectors >= 0) {
    const compare = at('再比较问题');
    const mistake = at('如果它认为', .35, 1);
    const correct = at('训练程序就会', .34, 1.7);
    const a = 457+216*mistake-432*correct;
    const b = 457-216*mistake+432*correct;
    return <div className="kc-body">
      <Lead label="训练原理示意">{correct ? '调整模型参数' : compare ? '哪份资料更接近？' : '三个对象分别编码'}</Lead>
      <div className="kc-vector-tags">{['问题','A · 离线阅读','B · 修改头像'].map((name,i)=>
        <div key={name} style={rise(ramp(vectors,i*.36))}>{name}<span>→</span> 向量</div>)}</div>
      <div className="kc-chart" style={rise(compare)}>
        <small>与问题的相对距离 · 示意</small>
        <svg viewBox="0 0 900 250">
          <line x1="90" x2="810" y1="127" y2="127" stroke="#99a396" strokeWidth="4" strokeDasharray="8 9"/>
          <circle cx="90" cy="127" r="17" fill="#234d3c"/><text x="90" y="213" textAnchor="middle">问题</text>
          <line x1={a} x2={a} y1="73" y2="124" stroke="#3b7354" strokeWidth="4"/>
          <circle cx={a} cy="127" r="14" fill="#3b7354"/><text x={a} y="61" textAnchor="middle">A 离线阅读</text>
          <line x1={b} x2={b} y1="133" y2="169" stroke="#a64d35" strokeWidth="4"/>
          <circle cx={b} cy="127" r="8" fill="#a64d35"/><text x={b} y="213" textAnchor="middle">B 修改头像</text>
        </svg>
      </div>
      <div className="kc-foot" style={rise(mistake)}>{correct > .55 ? '相关的 A 靠近问题' : '假设模型把 B 排在前面'}</div>
    </div>;
  }
  if (sample >= 0) {
    const secondHalf = at('还能读昨天');
    const labeled = at('训练样本会告诉', .6);
    return <div className="kc-body">
      <Lead label="匹配练习">哪段资料能回答它？</Lead>
      <div className="kc-question"><small>训练样本 · 问题</small>
        <strong>手机断了网，<span style={{opacity:secondHalf}}>还能读昨天存下来的文章吗？</span></strong></div>
      <div className="kc-docs">
        <div style={rise(at('再给它两段资料'))}><small>资料 A</small><b>打开离线保存的文章</b><em style={{opacity:labeled}}>标注为相关</em></div>
        <div style={{...rise(at('另一段讲怎么修改')),opacity:at('另一段讲怎么修改')*(1-.58*labeled)}}><small>资料 B</small><b>修改个人头像</b></div>
      </div>
    </div>;
  }
  return <div className="kc-center" style={rise(at('为了让数字能帮助'))}><small>一种常见的训练方法</small>
    <h2>模型怎样学会<br/><em>找资料？</em></h2>
    <div className="kc-verdict" style={rise(at('是让模型反复'))}>问题　↔　相关段落</div>
  </div>;
}

function Encode({at, since}) {
  const pieces = since('第一步，模型');
  const context = since('为什么要看前后文');
  const pool = since('第三步，模型');
  const review = since('这张图展示');
  const terminal = since('现在回到电脑');
  if (terminal >= 0) {
    return <div className="kc-center" style={rise(ramp(terminal,0))}><small>本机实验</small>
      <h2>模型实际<br/><em>输出了什么？</em></h2><div className="kc-source-line">{question}</div>
    </div>;
  }
  if (review >= 0) {
    const caveat = at('不同模型的内部做法');
    return <div className="kc-body">
      <Lead label="一种常见的计算流程">从片段到整句</Lead>
      <div className="kc-recap">{['文字片段','结合上下文','整句向量'].map((word,i)=>
        <div key={word} style={rise(ramp(review,i*.28))}><small>0{i+1}</small>{word}</div>)}</div>
      <div className="kc-foot" style={rise(caveat)}>具体做法随模型而异。</div>
    </div>;
  }
  if (pool >= 0) {
    const gather = ramp(pool,.55,1.8);
    const result = at('得到一个固定长度');
    return <div className="kc-body">
      <Lead label="第三步 · 汇总">用一组数表示整句话</Lead>
      <div className="kc-source-line">{question}</div>
      <svg className="kc-pooling" viewBox="0 0 890 452">
        {[145,445,745].map((x,i)=><g key={x}>
          <text x={x} y="58" textAnchor="middle">{i===1?'…':'片段表示'}</text>
          <path d={`M${x} 77 C${x} 143 445 192 445 242`} fill="none" stroke="#668e76" strokeWidth="4" pathLength="1" strokeDasharray="1" strokeDashoffset={1-gather}/>
        </g>)}
        <g opacity={gather}>
          <rect x="218" y="240" width="454" height="94" rx="5" fill="#1e5040"/>
          <text x="445" y="301" fill="#fff8e5" textAnchor="middle">汇总整句信息</text>
          <path d="M445 339v71m-15-16 15 16 15-16" fill="none" stroke="#ad5034" strokeWidth="5" opacity={result}/>
        </g>
      </svg>
      <div className="kc-verdict" style={rise(result)}>固定长度的句向量</div>
    </div>;
  }
  if (context >= 0) {
    const branches = since('单看一个“查”字');
    const restore = at('把它放回句子');
    return <div className="kc-body"><Lead label="第二步 · 上下文">“查”是什么意思？</Lead>
      <div className="kc-single-char">查</div>
      <div className="kc-two kc-readings">
        <div style={rise(ramp(branches,.75))}><small>查什么？</small><b>查<em>笔记</em></b></div>
        <div style={{...rise(ramp(branches,1.65)),opacity:ramp(branches,1.65)*(1-.65*restore)}}><small>查什么？</small><b>查身体</b></div>
      </div>
      <div className="kc-question" style={rise(restore)}><small>放回原句</small><strong>没网时还能<em>查笔记</em>吗？</strong></div>
    </div>;
  }
  if (pieces >= 0) {
    const numbered = at('每个片段都有');
    const vectors = at('第二步，模型找到');
    const neighbors = at('再结合前后文');
    return <div className="kc-body">
      <Lead label={vectors ? '第二步 · 数字表示' : '第一步 · 文字片段'}>{vectors ? '从编号取得数字表示' : '拆成模型处理的小片段'}</Lead>
      <div className="kc-source-line">{question}</div>
      <small>{vectors ? '分段、编号与向量均为示意' : numbered ? '分段与编号示意' : '分段示意'}</small>
      <div className="kc-token-row">
        {[
          ['没网时还能', 12, '[.2, −.4, …]'],
          ['查', 37, '[.6, .1, …]'],
          ['笔记吗？', 84, '[−.3, .5, …]'],
        ].map(([text, id, vector], i) => <div key={id} style={rise(ramp(pieces,.35+i*.24))}>
          <b style={{color: neighbors && i === 1 ? '#ac5037' : undefined}}>{text}</b>
          <span style={rise(numbered)}>编号　{id}</span>
          <div className="kc-glyph" style={rise(vectors)}>{vector}</div>
        </div>)}
      </div>
      <div className="kc-neighbors" style={{opacity:neighbors}}>
        <svg viewBox="0 0 900 112" aria-hidden="true">
          {['M150 3v16q0 24 24 24h240q23 0 23 23v24m-11-12 11 14 11-14',
            'M750 3v16q0 24-24 24H488q-23 0-23 23v24m-11-12 11 14 11-14'].map(d =>
            <path key={d} d={d} fill="none" stroke="#ac5037" strokeWidth="5"
              pathLength="1" strokeDasharray="1" strokeDashoffset={1-neighbors}/>)}
        </svg>
        <strong>结合前后文，更新“查”的表示</strong>
      </div>
    </div>;
  }
  const trained = since('现在模型已经训练好了');
  const input = at('现在模型已经训练好了',1.25);
  const target = at('后，它怎么得到');
  const example = at('我们以一种常见');
  const steps = at('看看可能经过');
  return trained < 0 ? <div className="kc-center" style={rise(at('刚才说的是一些'))}>
    <small>匹配训练之后</small><h2>轮到一句<br/><em>新话了。</em></h2></div> :
    <div className="kc-body"><Lead label="模型已经训练好">输入一句新话</Lead>
      <div className="kc-question" style={rise(input)}><small>输入</small><strong>{question}</strong></div>
      <div className="kc-verdict" style={rise(target)}>句向量　？</div>
      <div className="kc-encoder-name" style={rise(example)}>Transformer 句向量模型</div>
      <div className="kc-foot" style={rise(steps)}>沿着这句话看一次计算过程 ↓</div>
    </div>;
}

const scenes = {definition: Definition, meaning: Meaning, numbering: Numbering, training: Training, encode: Encode};

export function ConceptScene({id, cues, start}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const now = start + frame / fps;
  const since = (prefix) => now - (cues.find((cue) => cue.text.startsWith(prefix))?.start ?? Infinity);
  const at = (prefix, delay = 0, duration = .55) => ramp(since(prefix), delay, duration);
  const Scene = scenes[id];
  return <div className="k-concept"><Scene at={at} since={since}/></div>;
}
