import React from 'react';
import {Easing, interpolate} from 'remotion';
import './guided-definition.css';

const values = ['0.0009', '−0.0024', '−0.0015', '0.0009', '−0.0006', '0.0032'];
const question = '没网时还能查笔记吗？';

function ease(time, delay = 0, duration = 0.55) {
  return interpolate(time, [delay, delay + duration], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic),
  });
}

function enter(progress) {
  return {opacity: progress, transform: `translateY(${(1-progress)*28}px)`};
}

function Term({since}) {
  const word = since('先认识一个词');
  const text = since('这节课我们讲的是文本嵌入');
  const translated = ease(word, 1.9);
  return <div className="gd-center">
    <div className="gd-english" style={{...enter(ease(word)), opacity: ease(word) * (1 - .48*translated)}}>Embedding</div>
    <div className="gd-translation" style={enter(ease(word, 1.9))}>
      <span style={{width: 230*ease(text), opacity: ease(text)}}>文本</span>嵌入
    </div>
    <div className="gd-ink" style={{transform: `scaleX(${ease(word, 1.95)})`}}/>
  </div>;
}

function Process({since, example, ModelArt}) {
  const phrase = since(example ? '比如，我问' : '简单说，就是把一句话');
  const send = example ? since('我把这句话交给电脑') : phrase - 1.05;
  const travel = ease(send, 0.16, 1.15);
  const output = since('让它用一组按顺序');
  const named = ease(since('这组数，就是'));
  const background = example ? 1 : 1 - .48*ease(output);
  return <div className="gd-process">
    <div className="gd-source" style={{opacity: ease(phrase) * background, transform:
      `translateY(${140*travel}px) scale(${1-.20*travel})`}}>
      <div className="gd-label">输入</div>
      <div className="gd-phrase">{example ? question : '一句话'}</div>
    </div>
    <div className="gd-stem" style={{transform: `scaleY(${travel})`}}/>
    <div className="gd-machine" style={{...enter(ease(send,.32)), opacity: ease(send,.32) * background}}>
      <ModelArt shot="01" x={78} y={295} w={172} h={76} width={260}/>
      <strong>{example ? '中文句向量模型' : '句向量模型'}</strong>
    </div>
    {!example && <div className="gd-output" style={enter(ease(output))}>
      <div className="gd-output-label">{named > .45 ? '句向量' : '按顺序排列'}</div>
      <div className="gd-slots">{['第 1 个数', '第 2 个数', '…', '最后一个数'].map((v,i) =>
        <span key={v} style={enter(ease(output,.22+i*.27))}>{v}</span>)}</div>
      <svg viewBox="0 0 820 48" aria-hidden="true"><path d="M4 4v14q0 8 10 8h371q16 0 25 18q9-18 25-18h371q10 0 10-8V4"
        fill="none" stroke="#ad5034" strokeWidth="4" pathLength="1" strokeDasharray="1" strokeDashoffset={1-named}/></svg>
    </div>}
  </div>;
}

function Output({since}) {
  const count = since('得到了六百四十个数');
  const six = since('屏幕上是开头的六个');
  const reflect = since('光看这几个小数');
  const zoom = ease(six, 0, .55);
  return <div className="gd-output-view" style={enter(ease(count))}>
    <div className="gd-label">这句话的模型输出</div>
    <div className="gd-count" style={{opacity: 1-.42*zoom}}><strong>640</strong><span>项</span></div>
    <svg viewBox="0 0 800 320" width="800" height="320" aria-label="共640个数位，每行40个，共16行">
      <defs><pattern id="gd-dots" width="20" height="20" patternUnits="userSpaceOnUse">
        <circle cx="10" cy="10" r="5.9" fill="#507764"/></pattern></defs>
      <rect width="800" height={320*ease(count,.18,.85)} fill="url(#gd-dots)" opacity={1-.62*zoom}/>
      {values.map((_,i)=><circle key={i} cx={10+i*20} cy="10" r="7.7" fill="#b04d30" opacity={zoom}/>)}
    </svg>
    <div className="gd-six" style={{...enter(zoom), opacity: zoom * (1-.33*ease(reflect,.35))}}>
      <div className="gd-label">前 6 项</div>
      <div className="gd-numbers">{values.map((value,i)=><div key={i} style={enter(ease(six,.14+i*.12,.28))}>
        <small>{String(i+1).padStart(2,'0')}</small><b>{value}</b></div>)}</div>
    </div>
    <div className="gd-original" style={enter(ease(reflect,.35))}>
      <span>原句</span>没网时还能查<em>笔记</em>吗？
    </div>
  </div>;
}

export function GuidedDefinition({since, ModelArt}) {
  const term = since('先认识一个词');
  const process = since('简单说，就是把一句话');
  const example = since('比如，我问');
  const count = since('得到了六百四十个数');
  const bridge = since('那把文字变成数字');
  let focus;
  if (bridge >= 0) {
    focus = <div className="gd-center" style={enter(ease(bridge))}>
      <div className="gd-bridge-path">一句话　→　640 个数</div>
      <div className="gd-hero">这些数能帮我<br/><em>找到资料吗？</em></div>
    </div>;
  } else if (count >= 0) {
    focus = <Output since={since}/>;
  } else if (process >= 0) {
    focus = <Process since={since} example={example >= 0} ModelArt={ModelArt}/>;
  } else if (term >= 0) {
    focus = <Term since={since}/>;
  } else {
    const start = since('今天是我动手做知识库');
    focus = <div className="gd-center"><div className="gd-hero">文字如何<br/><em>变成向量？</em></div>
      <div className="gd-ink" style={{transform: `scaleX(${ease(start,.1,.85)})`}}/></div>;
  }
  return <div className="guided-definition">{focus}</div>;
}
