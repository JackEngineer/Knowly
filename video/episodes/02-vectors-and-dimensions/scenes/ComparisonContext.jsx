import React from 'react';
import {Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';

function Reveal({at, children, className = '', drift = 18}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const visible = interpolate(frame / fps, [at, at + 0.42], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  return <div className={className} style={{opacity: visible, translate: `0 ${(1 - visible) * drift}px`}}>
    {children}
  </div>;
}

function Heading({label, children}) {
  return <header className="k2-heading">
    <div>{label}</div>
    <h1>{children}</h1>
  </header>;
}

function Arrow() {
  return <svg className="k2-down-arrow" width="30" height="48" viewBox="0 0 30 48" aria-hidden="true">
    <path d="M15 2v37m-9-9 9 9 9-9" fill="none" stroke="currentColor" strokeWidth="2.5"
      strokeLinecap="round" strokeLinejoin="round"/>
  </svg>;
}

function ModelLane({label, passage, model, showInput, showModel, showCount}) {
  return <Reveal at={showInput} className="k2-lane k2-slip">
    <div className="k2-lane-label">{label}</div>
    <div className="k2-passage">{passage}</div>
    <Reveal at={showModel} drift={8}>
      <Arrow/>
      <div className="k2-model">{model}</div>
    </Reveal>
    <Reveal at={showCount}>
      <Arrow/>
      <div className="k2-count"><strong>640</strong><span>项</span></div>
    </Reveal>
  </Reveal>;
}

export function ComparisonQuestion({timing}) {
  const [question, model, counts, ask] = [
    timing.question, timing['new-model'], timing.dimensions, timing.ask,
  ];
  return <section>
    <Heading label="换一个模型">这两组数能直接比吗？</Heading>
    <div className="k2-lanes">
      <ModelLane label="入库资料" passage={'离线时可以查看\n已下载的笔记。'} model="模型 A"
        showInput={timing.stored} showModel={timing.stored + 1.2} showCount={counts + 0.95}/>
      <ModelLane label="用户问题" passage={'没网时还能\n查笔记吗？'} model="模型 B"
        showInput={question} showModel={model} showCount={counts + 0.95}/>
    </div>
    <Reveal at={ask} className="k2-guess" drift={10}>?</Reveal>
  </section>;
}

export function SharedCoordinates({timing}) {
  const sameModel = timing['shared-model'];
  const sameSpace = timing['shared-space'];
  const rebuild = timing.reencode;

  return <section>
    <Heading label="回到知识库">在同一套坐标里比较</Heading>
    <div className="k2-check">
      <Reveal at={timing['same-length']} className="k2-matching-counts" drift={0}>
        <strong>640 项</strong><span>与</span><strong>640 项</strong>
      </Reveal>
      <Reveal at={timing['shared-rule']} className="k2-rule-reminder" drift={0}>先核对坐标规则</Reveal>
    </div>

    <Reveal at={sameModel} className="k2-flow k2-slip">
      <h2>沿用同一套坐标</h2>
      <div className="k2-merge-inputs">
        <div className="k2-node">用户问题</div><div className="k2-node">原资料</div>
      </div>
      <Reveal at={sameModel + 1.0} drift={0}>
        <svg className="k2-fork" width="100%" height="40" viewBox="0 0 800 40" aria-hidden="true">
          <path d="M196 1v14h408V1M400 15v20m-7-7 7 7 7-7" fill="none"
            stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
        <div className="k2-model">同一模型 · 同样设置</div>
      </Reveal>
      <Reveal at={sameSpace} drift={8}>
        <Arrow/>
        <div className="k2-space">同一向量空间</div>
      </Reveal>
    </Reveal>

    <Reveal at={timing.replace} className="k2-flow k2-slip">
      <h2>如果换成<span>另一套坐标</span></h2>
      <div className="k2-rebuild">
        <Reveal at={rebuild + 0.35} className="k2-node">原资料</Reveal>
        <Reveal at={rebuild + 1.05} className="k2-link" drift={0}>→</Reveal>
        <Reveal at={rebuild + 1.1} className="k2-node">新模型</Reveal>
        <Reveal at={rebuild + 2.05} className="k2-link" drift={0}>→</Reveal>
        <Reveal at={rebuild + 2.1} className="k2-node">资料新向量</Reveal>
      </div>
      <Reveal at={rebuild + 2.55} drift={8}>
        <Arrow/>
        <div className="k2-space">再与新问题向量比较</div>
      </Reveal>
    </Reveal>
  </section>;
}
