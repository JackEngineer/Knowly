import React from 'react';
import {Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import './concept.css';

const question = '没网时还能查笔记吗？';
const vector = ['0.0009', '−0.0024', '−0.0015', '0.0009', '−0.0006', '0.0032'];

function ramp(time, start, length = 0.65) {
  return interpolate(time, [start, start + length], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic),
  });
}

// 坐标以 326 像素宽的原分镜为基准，只取画中的手绘对象。
function Illustration({shot, x, y, w, h, width}) {
  const scale = width / w;
  return <div style={{position: 'relative', width, height: h * scale, overflow: 'hidden', mixBlendMode: 'multiply'}}>
    <Img src={staticFile('full/shot-' + shot + '.png')} style={{
      position: 'absolute', width: 326 * scale, maxWidth: 'none', left: -x * scale, top: -y * scale,
    }}/>
  </div>;
}

function Reveal({amount, children, className = ''}) {
  return <div className={className} style={{opacity: amount, transform: 'translateY(' + 16 * (1 - amount) + 'px)'}}>{children}</div>;
}

function Heading({note, children}) {
  return <div className="k-concept-heading"><span>{note}</span><h2>{children}</h2></div>;
}

function Definition({at, since}) {
  const example = at('比如，我问');
  const count = at('得到了六百四十个数');
  const values = since('屏幕上是开头的六个');
  return <>
    <Heading note="文本嵌入">文字如何变成向量？</Heading>
    <div className="k-term">Embedding <span style={{opacity: at('先认识一个词')}}>／ 嵌入</span></div>
    <div className="k-encoder">
      <div className="k-source"><div className="k-label">输入</div>
        <strong>{example > 0 ? question : '一句话'}</strong></div>
      <div className="k-drop" style={{opacity: at('简单说，就是把一句话')}}>↓</div>
      <div className="k-model">
        <Illustration shot="01" x={78} y={295} w={172} h={76} width={320}/>
        <span>中文句向量模型</span>
      </div>
      <div className="k-drop" style={{opacity: at('让它用一组')}}>↓</div>
      <div className="k-vector-sheet">
        <div className="k-line"><b>句向量</b><span>{count > 0 ? '共 640 项' : '一组有序的数'}</span></div>
        <div className="k-vector">{vector.map((val, i) =>
          <div key={i}><small>第 {i + 1} 项</small>
            <b>{ramp(values, i * .21, .23) > 0 ? val : '·'}</b></div>)}</div>
        <div className="k-tail" style={{opacity: count}}>……</div>
      </div>
    </div>
  </>;
}

function Meaning({at}) {
  return <>
    <Heading note="语义检索">用词不同，意思相近</Heading>
    <div className="k-excerpt"><div className="k-label">我的问题</div>
      <strong><em>没网</em>时还能查笔记吗？</strong></div>
    <div className="k-meaning-art"><Illustration shot="02" x={94} y={252} w={164} h={115} width={368}/></div>
    <Reveal amount={at('你问“没网”')} className="k-excerpt"><div className="k-label">说明书原文</div>
      <strong><em>离线</em>时可以查看<br/>已下载的笔记。</strong></Reveal>
    <Reveal amount={at('我们希望电脑')} className="k-conclusion"><b>没网</b><span>⟷</span><b>离线</b></Reveal>
    <Reveal amount={at('即使问题和原文')} className="k-note">相似的表达，可能指向同一段资料。</Reveal>
  </>;
}

function Numbering({at}) {
  const b = at('再给“离线”编个号');
  const swap = at('换个人随手编', .9);
  const first = 101 + (247 - 101) * swap;
  const second = 802 + (248 - 802) * swap;
  const x = (value) => 46 + value * .89;
  return <>
    <Heading note="人工编号示例">随手编号，有多接近？</Heading>
    <div className="k-pair">
      {[['没网', swap < .5 ? 101 : 247, 1], ['离线', swap < .5 ? 802 : 248, b]].map(([word, value, opacity]) =>
        <div key={word} style={{opacity}}><strong>{word}</strong><b style={{opacity: Math.abs(1 - 2 * swap)}}>{value}</b></div>)}
    </div>
    <Reveal amount={at('电脑能记住这两个编号')} className="k-scale">
      <div className="k-label">编号在数轴上的位置</div>
      <svg width="100%" viewBox="0 0 850 186">
        <line x1="46" x2="814" y1="104" y2="104" stroke="#9fab9f" strokeWidth="3"/>
        {Array.from({length: 9}, (_, i) => <path key={i} d={'M' + x(i * 100) + ' 100v20'} stroke="#829a8b" strokeWidth="3"/>)}
        <path d={'M'+x(first)+' 78 V60 H'+x(second)+' V78'} stroke="#b44e31" strokeWidth="4" fill="none"/>
        <circle cx={x(first)} cy="104" r="13" fill="#1b5846"/>
        <circle cx={x(second)} cy="104" r={swap > .95 ? 7 : 13} fill="#b64d2e"/>
        <text x="46" y="169">0</text><text x="758" y="169">800</text>
      </svg>
      <div className="k-equation" style={{opacity: at('可它们之间的差值')}}>
        {swap < .5 ? '802 − 101' : '248 − 247'}<span>=</span><b>{swap < .5 ? 701 : 1}</b>
      </div>
    </Reveal>
    <Reveal amount={at('这些编号本身')} className="k-note">词义没变，编号之间的差值变了。</Reveal>
  </>;
}

function Training({at}) {
  const labels = at('训练样本会告诉模型');
  const chart = at('模型先根据当前的参数');
  const correction = at('训练程序就会根据偏差', 2.6);
  const xGood = 614 - 398 * correction;
  const xBad = 244 + 418 * correction;
  return <>
    <Heading note="训练原理示意">模型如何学会匹配？</Heading>
    <div className="k-excerpt k-compact"><div className="k-label">训练样本 · 问题</div>
      <strong>{at('比如，先给它一个问题') > 0 ? '手机断了网，还能读昨天存下来的文章吗？' : '给一个问题，找一段相关资料。'}</strong></div>
    <div className="k-choices">
      <Reveal amount={at('再给它两段资料')}><div className="k-label">资料 A</div><b>打开离线<br/>保存的文章</b><small style={{opacity: labels}}>样本标注 · 相关</small></Reveal>
      <Reveal amount={at('另一段讲怎么修改头像')}><div className="k-label">资料 B</div><b>修改<br/>个人头像</b><small style={{opacity: labels}}>样本标注 · 无关</small></Reveal>
    </div>
    <Reveal amount={chart} className="k-training-chart">
      <div className="k-line"><b>与问题的相对距离</b><span>原理示意</span></div>
      <svg width="100%" viewBox="0 0 840 228">
        <line x1="100" x2="770" y1="120" y2="120" stroke="#96a295" strokeWidth="4" strokeDasharray="6 9"/>
        <circle cx="78" cy="120" r="18" fill="#b14b32"/><text x="78" y="181" textAnchor="middle">问题</text>
        <circle cx={xGood} cy="120" r="15" fill="#24765a"/><text x={xGood} y="83" textAnchor="middle">资料 A</text>
        <circle cx={xBad} cy="120" r="14" fill="#8e928c"/><text x={xBad} y="181" textAnchor="middle">资料 B</text>
      </svg>
      <div className="k-note">{correction > 0 ? '调整参数，让相关资料更接近问题。' : '假设模型把资料 B 排在了前面。'}</div>
    </Reveal>
    <Reveal amount={at('我们希望它碰到')} className="k-note">再用没见过的问法检验。</Reveal>
  </>;
}

function Encode({at}) {
  const chunks = at('第一步，模型把文字拆成');
  const ids = at('每个片段都有对应');
  const embeddings = at('第二步，模型找到');
  const context = at('再结合前后文');
  const ambiguity = at('单看一个“查”字');
  const pooling = at('第三步，模型把这些');
  const output = at('得到一个固定长度');
  return <>
    <Heading note="句子编码 · 常见流程示意">一句话怎样变成向量？</Heading>
    <div className="k-excerpt k-compact"><div className="k-label">输入句子</div><strong>{question}</strong></div>
    <div className="k-flow">
      <div className={'k-flow-row '+(chunks ? 'on' : '')}><i>1</i><div><b>文字片段</b>
        <div className="k-bits"><span>片段</span> ··· <span>片段</span><small style={{opacity: ids}}>各有对应编号</small></div>
      </div></div>
      <div className={'k-flow-row '+(embeddings ? 'on' : '')}><i>2</i><div><b>片段的数字表示</b>
        <p style={{opacity: context}}>结合前后文，更新每个片段的表示。</p>
        {ambiguity > 0 && <div className="k-context" style={{opacity: ambiguity}}><span>查<b>笔记</b></span><span>查<b>身体</b></span></div>}
      </div></div>
      <div className={'k-flow-row '+(pooling ? 'on' : '')}><i>3</i><div><b>汇总整句话的信息</b>
        <p style={{opacity: output}}>一个固定长度的句向量</p>
        <div className="k-bars" style={{opacity: output}}>{[50,27,37,59,22,30,49,37,56,24,34,51,40,30].map((height,i)=><span key={i} style={{height: height*output}}/>)}</div>
      </div></div>
    </div>
    <Reveal amount={at('不同模型的内部做法')} className="k-note">具体计算方式因模型而异。</Reveal>
  </>;
}

const scenes = {definition: Definition, meaning: Meaning, numbering: Numbering, training: Training, encode: Encode};

export function ConceptScene({id, cues, start}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const now = start + frame / fps;
  const since = (prefix) => now - (cues.find((cue) => cue.text.startsWith(prefix))?.start ?? Infinity);
  const at = (prefix, length) => ramp(since(prefix), 0, length);
  const Scene = scenes[id];
  return <div className="k-concept"><Scene at={at} since={since}/></div>;
}
