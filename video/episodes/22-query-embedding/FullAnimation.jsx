import React from 'react';
import {AbsoluteFill, Easing, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {CinemaCanvas, cameraShake, cinemaProgress} from '../../lesson/CinemaStage';
import evidence from '../../../lessons/22-query-embedding/实验/实验回读.json';
import story from './story.json';
import timing from './full-build/timing.json';
import motionEvents from './full-build/animation-events.json';
import {ActStage, C, Chip, CountdownRing, Panel, Reveal, ScoreBar, mono, move, number} from './MotionWidgets';
import {VectorSpace3D} from './VectorSpace3D';

const simOf = (resKey, docId) => evidence.results[resKey].ranking.find(r => r.id === docId).similarity;
const topGap = resKey => {
  const r = evidence.results[resKey].ranking;
  return r[0].similarity - r[1].similarity;
};

const PIN_BARE_54 = simOf('pinned_bare', 54);
const PIN_BARE_53 = simOf('pinned_bare', 53);
const PIN_INST_53 = simOf('pinned_instructed', 53);
const PIN_INST_54 = simOf('pinned_instructed', 54);
const CROSS_53 = simOf('cross_space', 53);
const BOTH_53 = simOf('both_rotated', 53);
const DOC_INST_53 = simOf('document_instructed', 53);

const SHORT_BARE_56 = simOf('short_bare', 56);
const NOISY_BARE_56 = simOf('noisy_bare', 56);
const SHORT_GAP_BARE = topGap('short_bare');
const SHORT_GAP_INST = topGap('short_instructed');
const NOISY_GAP_BARE = topGap('noisy_bare');
const NOISY_GAP_INST = topGap('noisy_instructed');

const REC_BARE_54 = simOf('recovery_bare', 54);
const REC_INST_54 = simOf('recovery_instructed', 54);

const ease = Easing.inOut(Easing.cubic);
const clampOpt = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease};
const columns = {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 28};
const threeCols = {display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24};
const row = {display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap'};
const heroNum = {fontFamily: mono, fontSize: 82, fontWeight: 900, lineHeight: 1.04};
const stagePad = {padding: '74px 128px 118px'};

/** 第 01 镜：主公已验过款的 40 秒电影级开场（全景 → 1.82× 大特写 → 撞击翻转 → Match Cut 穿进 3D 雪崩 → 片头定版） */
function Shot01({frame, fps, events, subtitle}) {
  const keys = [
    0,
    events.addInstr,
    events.addInstr + 28,
    events.rankFlip,
    events.scoreDrop - 6,
    events.scoreDrop + 24,
    events.rankWin - 6,
    events.rankWin + 20,
    events.crossSpace - 10,
    events.crossSpace + 4,
    events.crossSpace + 12,
    events.greet - 8,
    events.greet + 24,
  ];
  const zoom = interpolate(frame, keys, [0.94, 0.96, 1.14, 1.06, 1.08, 1.82, 1.82, 1.06, 1.08, 2.15, 1.0, 1.04, 1.0], clampOpt);
  const panX = interpolate(frame, keys, [0, 0, 140, -10, -10, -480, -480, 0, 0, -120, 0, 0, 0], clampOpt);
  const panY = interpolate(frame, keys, [0, 0, -20, 10, 10, -90, -90, 0, 0, -20, 0, 0, 0], clampOpt);
  const s1 = cameraShake(frame, events.rankWin + 6, 9);
  const s2 = cameraShake(frame, events.collapse021 + 4, 14);
  const cam = {zoom, x: panX + s1.dx + s2.dx, y: panY + s1.dy + s2.dy};

  const pLocked = cinemaProgress(frame, events.docsLocked, 20);
  const pAddInstr = cinemaProgress(frame, events.addInstr, 22);
  const pRankFlip = cinemaProgress(frame, events.rankFlip, 24);
  const pAnti = cinemaProgress(frame, events.antiIntuit, 22);
  const pScoreDrop = cinemaProgress(frame, events.scoreDrop, 34);
  const pRankWin = spring({frame: Math.max(0, frame - events.rankWin), fps, config: {damping: 12, stiffness: 170}});
  const pCrossEnter = cinemaProgress(frame, events.crossSpace - 2, 18);
  const pCollapse = cinemaProgress(frame, events.collapse021, 32);
  const pGreet = cinemaProgress(frame, events.greet, 26);
  const pWeek4 = cinemaProgress(frame, events.week4Open, 22);
  const pTitleZh = cinemaProgress(frame, events.titleZh, 24);

  const macroFocus = interpolate(
    frame,
    [events.scoreDrop - 8, events.scoreDrop + 18, events.rankWin - 6, events.rankWin + 10],
    [0, 1, 1, 0],
    clampOpt,
  );
  const act2dOpacity = 1 - cinemaProgress(frame, events.crossSpace - 4, 12);
  const bg3dBlur = pGreet * 14;
  const bg3dOpacity = pCrossEnter * (1 - pGreet * 0.62);

  const s53 = PIN_BARE_53 + (PIN_INST_53 - PIN_BARE_53) * pScoreDrop;
  const s54 = PIN_BARE_54 + (PIN_INST_54 - PIN_BARE_54) * pRankFlip;
  const crossScore = PIN_INST_53 + (CROSS_53 - PIN_INST_53) * pCollapse;
  const spaceEvents = {
    same773: events.crossSpace,
    drop021: events.collapse021 - 6,
    nearNoise: events.collapse021 + 26,
    back773: events.greet + 200,
  };

  return (
    <CinemaCanvas camera={cam} vignette={pCollapse * (1 - pGreet) * 0.75} subtitle={subtitle}>
      {act2dOpacity > 0.01 && (
        <AbsoluteFill style={{
          opacity: act2dOpacity,
          transform: `translate(${cam.x}px, ${cam.y}px) scale(${cam.zoom})`,
          transformOrigin: 'center center',
        }}>
          <div style={{
            position: 'absolute', left: 150, top: 130, right: 150,
            display: 'flex', justifyContent: 'space-between', gap: 18,
            opacity: pLocked * (1 - pRankFlip * 0.65) * (1 - macroFocus * 0.85),
            filter: `blur(${pRankFlip * 4 + macroFocus * 8}px)`,
          }}>
            {['#51 创建笔记', '#52 整理笔记', '#55 回收站30天', '#56 离线附件'].map(label => (
              <div key={label} style={{
                flex: 1, padding: '14px 20px', borderRadius: 12,
                background: 'rgba(255,253,247,0.72)', border: '1.5px solid rgba(32,60,52,0.16)',
                fontSize: 20, fontFamily: mono, color: '#5b6f67', textAlign: 'center',
              }}>
                {label} · 1024d LOCKED
              </div>
            ))}
          </div>

          <div style={{
            position: 'absolute', left: 180, top: 245, right: 180,
            opacity: 1 - macroFocus * 0.9,
            filter: `blur(${macroFocus * 10}px)`,
            display: 'flex', alignItems: 'center', gap: 16,
          }}>
            <div style={{
              transform: `translateX(${(1 - pAddInstr) * -420}px)`,
              opacity: pAddInstr,
              padding: '18px 26px', borderRadius: 14,
              background: C.teal, color: '#fffdf7',
              fontFamily: mono, fontSize: 24, fontWeight: 800,
              boxShadow: '0 14px 36px rgba(23,104,92,0.28)',
              whiteSpace: 'nowrap',
            }}>
              + Instruct: 检索能回答该查询的相关段落
            </div>
            <div style={{
              flex: 1, padding: '18px 26px', borderRadius: 14,
              background: C.paper, border: `2px solid ${C.blue}70`,
              fontSize: 26, fontWeight: 750,
              boxShadow: '0 8px 24px rgba(32,60,52,0.08)',
            }}>
              Query: {evidence.query_inputs.pinned_bare}
            </div>
          </div>

          <div style={{position: 'absolute', left: 180, top: 410, right: 180, height: 340}}>
            <div style={{
              position: 'absolute', left: 0, right: 0,
              top: 164 * (1 - pRankWin),
              padding: '28px 38px', borderRadius: 20,
              background: C.paper, border: `3.5px solid ${C.teal}`,
              boxShadow: macroFocus > 0.2 ? '0 24px 60px rgba(23,104,92,0.28)' : '0 12px 32px rgba(23,104,92,0.14)',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            }}>
              <div style={{display: 'flex', alignItems: 'center', gap: 22}}>
                <div style={{
                  width: 92, height: 52, borderRadius: 12,
                  background: pRankWin > 0.5 ? C.teal : '#dce8e2',
                  color: pRankWin > 0.5 ? '#fffdf7' : C.teal,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 24, fontWeight: 900, fontFamily: mono,
                }}>
                  {pRankWin > 0.5 ? '#1' : '#2'}
                </div>
                <div>
                  <div style={{fontSize: 34, fontWeight: 900, color: C.ink}}>#53 长按置顶（含答案）</div>
                  <div style={{fontSize: 21, color: '#4c665d', marginTop: 4, opacity: 0.65 + pAnti * 0.35}}>
                    资料一行没改 · 向量索引未重算
                  </div>
                </div>
              </div>
              <div style={{textAlign: 'right'}}>
                <div style={{fontFamily: mono, fontSize: 66, fontWeight: 900, color: macroFocus > 0.3 ? C.amber : C.teal, lineHeight: 1}}>
                  {number(s53, 3)}
                </div>
                <div style={{fontFamily: mono, fontSize: 22, fontWeight: 800, color: C.amber, marginTop: 6, opacity: pScoreDrop}}>
                  0.777 → 0.773（-0.004）
                </div>
              </div>
            </div>

            <div style={{
              position: 'absolute', left: 0, right: 0,
              top: 164 * pRankWin,
              padding: '28px 38px', borderRadius: 20,
              background: 'rgba(247,232,223,0.92)', border: `2.5px solid ${C.rust}85`,
              opacity: 1 - macroFocus * 0.82,
              filter: `blur(${macroFocus * 9}px)`,
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            }}>
              <div style={{display: 'flex', alignItems: 'center', gap: 22}}>
                <div style={{
                  width: 92, height: 52, borderRadius: 12,
                  background: pRankWin > 0.5 ? '#ecd2c6' : C.rust,
                  color: pRankWin > 0.5 ? C.rust : '#fffdf7',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 24, fontWeight: 900, fontFamily: mono,
                }}>
                  {pRankWin > 0.5 ? '#2' : '#1'}
                </div>
                <div>
                  <div style={{fontSize: 34, fontWeight: 850, color: C.rust}}>#54 文件夹搜索 + 回收站</div>
                  <div style={{fontSize: 21, color: '#8a4c39', marginTop: 4}}>不含「置顶」答案的干扰切片</div>
                </div>
              </div>
              <div style={{textAlign: 'right'}}>
                <div style={{fontFamily: mono, fontSize: 62, fontWeight: 900, color: C.rust, lineHeight: 1}}>{number(s54, 3)}</div>
                <div style={{fontFamily: mono, fontSize: 21, color: C.rust, marginTop: 6, opacity: pRankFlip}}>0.779 → 0.745（-0.034）</div>
              </div>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {bg3dOpacity > 0.01 && (
        <AbsoluteFill style={{
          opacity: bg3dOpacity,
          filter: `blur(${bg3dBlur}px)`,
          transform: `translate(${cam.x * 0.6}px, ${cam.y * 0.6}px) scale(${0.96 + cam.zoom * 0.04})`,
        }}>
          <VectorSpace3D frame={frame} width={1920} height={1080} events={spaceEvents} scores={{same: PIN_INST_53, cross: CROSS_53, both: BOTH_53}} />
          <div style={{position: 'absolute', left: 96, top: 84, opacity: pCrossEnter * (1 - pGreet)}}>
            <div style={{fontFamily: mono, fontSize: 22, fontWeight: 800, color: pCollapse > 0.2 ? C.rust : C.teal, letterSpacing: '0.08em'}}>
              {pCollapse > 0.2 ? 'CROSS-SPACE COLLAPSE · 1024D' : 'VECTOR SPACE · 1024D'}
            </div>
            <div style={{fontFamily: mono, fontSize: 108, fontWeight: 900, color: pCollapse > 0.2 ? C.rust : C.teal, lineHeight: 1.02, marginTop: 6}}>
              {number(crossScore, 3)}
            </div>
            <div style={{fontSize: 26, fontWeight: 800, color: C.rust, marginTop: 8, opacity: pCollapse}}>
              同为 1024 维 · 跨空间直接跌穿至近乎随机噪声
            </div>
          </div>
        </AbsoluteFill>
      )}

      {pGreet > 0.01 && (
        <AbsoluteFill style={{
          opacity: pGreet,
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 24,
          background: `rgba(255,253,246,${pGreet * 0.45})`,
        }}>
          <div style={{display: 'flex', alignItems: 'center', gap: 16, transform: `translateY(${(1 - pGreet) * 24}px)`}}>
            <span style={{padding: '8px 20px', borderRadius: 999, background: C.teal, color: '#fffdf7', fontSize: 24, fontWeight: 800}}>知识库实战学习 · 第 22 课</span>
            <span style={{padding: '8px 20px', borderRadius: 999, background: C.paper, border: `2px solid ${C.blue}70`, color: C.blue, fontSize: 24, fontWeight: 800, opacity: pWeek4}}>第 4 周 · RAG 检索优化</span>
            <span style={{padding: '8px 20px', borderRadius: 999, background: C.paper, border: `2px solid ${C.amber}70`, color: C.amber, fontSize: 24, fontWeight: 800}}>吗喽小李</span>
          </div>
          <div style={{fontFamily: mono, fontSize: 124, fontWeight: 900, color: C.ink, letterSpacing: `${(1 - pGreet) * 0.14 - 0.02}em`, lineHeight: 1.05}}>
            Query Embedding
          </div>
          <div style={{opacity: pTitleZh, transform: `translateY(${(1 - pTitleZh) * 20}px)`, fontSize: 48, fontWeight: 900, color: C.teal, letterSpacing: '0.08em'}}>
            查 询 嵌 入
          </div>
        </AbsoluteFill>
      )}
    </CinemaCanvas>
  );
}

/** 第 02 镜：双城市地图错位 → Match Cut 穿进满屏 1920×1080 3D 向量空间 → 3D 虚化退后前景聚焦 WeKnora 源码双锁 */
function Shot02({frame, events, subtitle}) {
  const def = move(frame, events.defineQE);
  const pts = move(frame, events.mapPoints);
  const ask = move(frame, events.askMoment);
  const tr = move(frame, events.translateQ);
  const city = move(frame, events.cityMaps);
  const s1024 = move(frame, events.same1024);
  const wrong = move(frame, events.wrongNav);

  const sim = move(frame, events.simRotate, 20);
  const s773 = move(frame, events.same773);
  const d021 = move(frame, events.drop021, 30);
  const noise = move(frame, events.nearNoise);
  const b773 = move(frame, events.back773, 30);

  const src = move(frame, events.weknoraSrc, 26);
  const bind = move(frame, events.bindModel);
  const dim = move(frame, events.lockDim);

  const keys = [0, events.wrongNav, events.simRotate - 6, events.simRotate + 8, events.drop021 + 20, events.weknoraSrc - 6, events.weknoraSrc + 20];
  const zoom = interpolate(frame, keys, [0.96, 1.08, 1.85, 1.0, 1.04, 1.02, 1.0], clampOpt);
  const shake = cameraShake(frame, events.drop021 + 4, 12);
  const cam = {zoom, x: shake.dx, y: shake.dy};

  const act1Opacity = 1 - cinemaProgress(frame, events.simRotate - 10, 14);
  const bg3dOpacity = sim * (1 - src * 0.58);
  const bg3dBlur = src * 13;
  const redVig = d021 * (1 - b773) * 0.72;

  return (
    <CinemaCanvas camera={cam} vignette={redVig} cornerTag="第 22 课 · 查询嵌入" subtitle={subtitle}>
      {act1Opacity > 0.01 && (
        <AbsoluteFill style={{
          ...stagePad, opacity: act1Opacity,
          transform: `scale(${zoom})`, transformOrigin: 'center center',
          display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 26,
        }}>
          <Reveal p={def}>
            <Panel tone="teal" style={{padding: '24px 36px'}}>
              <div style={row}>
                <Chip tone="teal" style={{fontSize: 24}}>核心定义</Chip>
                <Reveal p={pts}><span style={{fontSize: 30, fontWeight: 800}}>文档 = 语义地图上的坐标点</span></Reveal>
                <Reveal p={ask}><Chip tone="amber" style={{fontSize: 23}}>提问瞬间</Chip></Reveal>
                <Reveal p={tr}><Chip tone="blue" style={{fontSize: 24}}>把问题实时翻译进同一张地图</Chip></Reveal>
              </div>
            </Panel>
          </Reveal>

          <Reveal p={city}>
            <div style={columns}>
              <Panel tone="blue" style={{padding: '38px 42px', minHeight: 380, transform: `rotate(${-1.4 * city}deg)`}}>
                <Chip tone="blue" style={{fontSize: 24}}>城市地图 A（入库模型）</Chip>
                <div style={{fontSize: 36, fontWeight: 900, marginTop: 20}}>比例尺 A · 正北朝向</div>
                <Reveal p={s1024} style={{marginTop: 18, fontFamily: mono, fontSize: 26, color: C.blue}}>1024 维坐标 · (31.23, 121.47, ...)</Reveal>
                <div style={{marginTop: 28, fontSize: 25, color: '#456058'}}>资料已按地图 A 的坐标系精准落点</div>
              </Panel>
              <Panel tone="rust" style={{padding: '38px 42px', minHeight: 380, transform: `rotate(${2.2 * wrong}deg)`}}>
                <Chip tone="rust" style={{fontSize: 24}}>城市地图 B（另一模型）</Chip>
                <div style={{fontSize: 36, fontWeight: 900, marginTop: 20, color: C.rust}}>比例尺 B · 旋转错位</div>
                <Reveal p={s1024} style={{marginTop: 18, fontFamily: mono, fontSize: 26, color: C.rust}}>同为 1024 维 · 坐标系毫不相干</Reveal>
                <Reveal p={wrong} style={{marginTop: 28, fontSize: 28, fontWeight: 900, color: C.rust}}>
                  把 A 坐标直接点到 B 地图上 → 导航必然指错路
                </Reveal>
              </Panel>
            </div>
          </Reveal>
        </AbsoluteFill>
      )}

      {bg3dOpacity > 0.01 && (
        <AbsoluteFill style={{
          opacity: bg3dOpacity,
          filter: `blur(${bg3dBlur}px)`,
          transform: `translate(${cam.x * 0.5}px, ${cam.y * 0.5}px)`,
        }}>
          <VectorSpace3D frame={frame} width={1920} height={1080} events={events} scores={{same: PIN_INST_53, cross: CROSS_53, both: BOTH_53}} />
          <div style={{position: 'absolute', left: 72, top: 44, display: 'flex', gap: 12, opacity: 1 - src}}>
            <Chip tone="amber" style={{fontSize: 21}}>正交旋转模拟不同 1024 维模型空间</Chip>
            <Reveal p={s773}><Chip tone="teal" style={{fontSize: 21}}>同空间 0.773</Chip></Reveal>
            <Reveal p={d021}><Chip tone="rust" style={{fontSize: 21}}>跨空间 0.021</Chip></Reveal>
            <Reveal p={noise}><Chip tone="rust" style={{fontSize: 21}}>近乎噪声</Chip></Reveal>
            <Reveal p={b773}><Chip tone="blue" style={{fontSize: 21}}>同步对齐 0.773</Chip></Reveal>
          </div>
        </AbsoluteFill>
      )}

      {src > 0.01 && (
        <AbsoluteFill style={{
          ...stagePad, opacity: src,
          transform: `translateY(${(1 - src) * 28}px)`,
          display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 26,
          background: `rgba(255,253,246,${src * 0.42})`,
        }}>
          <Panel tone="blue" style={{padding: '44px 52px', display: 'flex', flexDirection: 'column', gap: 26, boxShadow: '0 24px 64px rgba(32,60,52,0.14)'}}>
            <div style={row}>
              <Chip tone="blue" style={{fontSize: 25}}>WeKnora 0.9.1 源码实证</Chip>
              <span style={{fontSize: 34, fontWeight: 900}}>如何把跨空间混排死死挡在门外？</span>
            </div>
            <div style={{
              fontFamily: mono, fontSize: 27, padding: '26px 32px', borderRadius: 16,
              background: C.paper, border: `2.5px solid ${C.blue}`, lineHeight: 1.55,
            }}>
              WeKnora/internal/application/service/knowledgebase_search.go:39<br />
              <strong style={{color: C.teal}}>embeddingModel, err = s.modelService.GetEmbeddingModel(ctx, kb.EmbeddingModelID)</strong>
            </div>
            <div style={columns}>
              <Reveal p={bind}>
                <Panel tone="teal" style={{padding: '26px 32px'}}>
                  <Chip tone="teal" style={{fontSize: 24}}>安全锁 01 · 绑定同一模型</Chip>
                  <div style={{fontSize: 27, marginTop: 12}}>每次查询先读知识库绑定的 EmbeddingModelID</div>
                </Panel>
              </Reveal>
              <Reveal p={dim}>
                <Panel tone="teal" style={{padding: '26px 32px'}}>
                  <Chip tone="teal" style={{fontSize: 24}}>安全锁 02 · 锁死维度 1024</Chip>
                  <div style={{fontSize: 27, marginTop: 12}}>embedder.go:130 强制校验 Dimension = 1024</div>
                </Panel>
              </Reveal>
            </div>
          </Panel>
        </AbsoluteFill>
      )}
    </CinemaCanvas>
  );
}

/** 第 03 镜：问答不对称全景 → Rack Focus 焦点切换 #53/#54 原文特写 → 裸问翻车冲击 */
function Shot03({frame, events, subtitle}) {
  const asym = move(frame, events.asymIntro);
  const dvq = move(frame, events.docVsQuery);
  const nd = move(frame, events.naturalDiff);
  const pg = move(frame, events.pgBase);
  const t54 = move(frame, events.total54);
  const fs = move(frame, events.focusSix);
  const f6 = move(frame, events.fixSix);
  const oe = move(frame, events.ollamaEnc);

  const mq = move(frame, events.mainQ);
  const c53 = move(frame, events.chunk53);
  const s3 = move(frame, events.sec3);
  const c54 = move(frame, events.chunk54);
  const ch4 = move(frame, events.ch4Del);

  const bf = move(frame, events.bareFlip);
  const r54 = move(frame, events.rank54, 32);
  const r53 = move(frame, events.rank53, 32);
  const ir = move(frame, events.irony);

  // Rack Focus：讲 #54 时柔化左边的 #53，把观众视线死锁到右侧干扰项
  const focus54 = move(frame, events.chunk54, 18);
  const shake = cameraShake(frame, events.rank54 + 4, 10);
  const zoom = interpolate(frame, [0, events.mainQ, events.chunk54, events.bareFlip, events.rank54 + 16], [0.96, 1.02, 1.06, 1.0, 1.05], clampOpt);
  const cam = {zoom, x: shake.dx, y: shake.dy};

  return (
    <CinemaCanvas camera={cam} vignette={ir * 0.55} cornerTag="第 22 课 · 问答不对称" subtitle={subtitle}>
      <AbsoluteFill style={{...stagePad, transform: `translate(${cam.x}px, ${cam.y}px) scale(${cam.zoom})`, transformOrigin: 'center center'}}>
        <ActStage frame={frame} start={0} exitAt={events.mainQ - 12} style={{padding: '0 40px'}}>
          <Reveal p={asym}>
            <Panel tone="amber" style={{padding: '34px 42px'}}>
              <div style={{fontSize: 38, fontWeight: 900, marginBottom: 18}}>同空间只是底线：真正暗中翻车的是「问答不对称」</div>
              <div style={columns}>
                <Reveal p={dvq}>
                  <Panel tone="teal" style={{background: C.paper, padding: '26px 32px'}}>
                    <Chip tone="teal" style={{fontSize: 23}}>库内资料</Chip>
                    <div style={{fontSize: 28, marginTop: 12}}>完整的陈述段落（提供事实与操作）</div>
                  </Panel>
                </Reveal>
                <Reveal p={nd}>
                  <Panel tone="blue" style={{background: C.paper, padding: '26px 32px'}}>
                    <Chip tone="blue" style={{fontSize: 23}}>用户提问</Chip>
                    <div style={{fontSize: 28, marginTop: 12}}>短小、带找答案意图的问句</div>
                  </Panel>
                </Reveal>
              </div>
            </Panel>
          </Reveal>
          <Reveal p={pg}>
            <Panel tone="blue" style={{padding: '26px 36px'}}>
              <div style={row}>
                <Chip tone="blue" style={{fontSize: 23}}>PostgreSQL 17 + pgvector 0.8.4</Chip>
                <Reveal p={t54}><Chip tone="teal" style={{fontSize: 23}}>全库 11 库 · 54 条 1024d 真实向量</Chip></Reveal>
                <Reveal p={fs}><Chip tone="amber" style={{fontSize: 23}}>聚焦知笺库 6 条切片</Chip></Reveal>
                <Reveal p={f6}><Chip tone="teal" style={{fontSize: 23}}>库内向量一行不动</Chip></Reveal>
                <Reveal p={oe}><Chip tone="blue" style={{fontSize: 23}}>Ollama qwen3-embedding:0.6b</Chip></Reveal>
              </div>
            </Panel>
          </Reveal>
        </ActStage>

        <ActStage frame={frame} start={events.mainQ - 6} exitAt={events.bareFlip - 12} style={{padding: '0 40px'}}>
          <Reveal p={mq}>
            <Panel tone="blue" style={{padding: '24px 36px'}}>
              <div style={row}>
                <Chip tone="blue" style={{fontSize: 24}}>主例问句</Chip>
                <strong style={{fontSize: 38}}>{evidence.query_inputs.pinned_bare}</strong>
              </div>
            </Panel>
          </Reveal>
          <div style={columns}>
            <Reveal p={c53} x={-26}>
              <Panel tone="teal" style={{
                padding: '34px 38px', minHeight: 360,
                opacity: 1 - focus54 * 0.48,
                filter: `blur(${focus54 * 3.5}px)`,
                transform: `scale(${1.02 - focus54 * 0.04})`,
              }}>
                <Chip tone="teal" style={{fontSize: 24}}>#53 切片（含真正答案）</Chip>
                <div style={{marginTop: 22, fontSize: 30, lineHeight: 1.6}}>
                  <span style={{background: '#cbe8d5', padding: '4px 10px', borderRadius: 8}}>长按一篇笔记，再点「置顶」，可以让它留在列表顶部。</span>
                </div>
                <Reveal p={s3} style={{marginTop: 24, fontSize: 25, color: '#53655e'}}>后半段连着：第三章 搜索笔记……</Reveal>
              </Panel>
            </Reveal>
            <Reveal p={c54} x={26}>
              <Panel tone="rust" style={{
                padding: '34px 38px', minHeight: 360,
                transform: `scale(${0.98 + focus54 * 0.04})`,
                boxShadow: focus54 > 0.3 ? '0 22px 54px rgba(165,64,36,0.2)' : 'none',
              }}>
                <Chip tone="rust" style={{fontSize: 24}}>#54 切片（干扰项）</Chip>
                <div style={{marginTop: 22, fontSize: 30, lineHeight: 1.6}}>如果结果太多，可以先进入文件夹，再点搜索。</div>
                <Reveal p={ch4} style={{marginTop: 24, fontSize: 26, color: C.rust, fontWeight: 800}}>第四章 找回误删的笔记：打开回收站，点「恢复」。</Reveal>
              </Panel>
            </Reveal>
          </div>
        </ActStage>

        <ActStage frame={frame} start={events.bareFlip - 6} style={{padding: '0 40px'}}>
          <Reveal p={bf}>
            <Panel tone="rust" style={{padding: '44px 52px', display: 'flex', flexDirection: 'column', gap: 22}}>
              <div style={{...row, justifyContent: 'space-between'}}>
                <div style={{fontSize: 40, fontWeight: 900, color: C.rust}}>裸问句直接查库：实测翻车</div>
                <Chip tone="rust" style={{fontSize: 24}}>未加检索指令</Chip>
              </div>
              <ScoreBar p={r54} label="#54 文件夹搜索 + 回收站" value={PIN_BARE_54} tone="rust" barHeight={28} badge={<Chip tone="rust" style={{fontSize: 24}}>第 1 名</Chip>} />
              <ScoreBar p={r53} label="#53 长按置顶（落后 0.002）" value={PIN_BARE_53} tone="teal" barHeight={28} badge={<Chip tone="teal" style={{fontSize: 24}}>第 2 名</Chip>} />
              <Reveal p={ir} style={{marginTop: 14}}>
                <Panel tone="amber" style={{padding: '22px 30px', fontSize: 32, fontWeight: 900, color: C.rust}}>
                  问的是「不用搜索」，排第一的却在教你进文件夹搜索！
                </Panel>
              </Reveal>
            </Panel>
          </Reveal>
        </ActStage>
      </AbsoluteFill>
    </CinemaCanvas>
  );
}

/** 第 04 镜：机械指令卡入推近 → 模板退入浅景深，前景超大 3 秒预测倒计时 */
function Shot04({frame, events, subtitle}) {
  const frozen = move(frame, events.keepFrozen);
  const prep = move(frame, events.prependInstr, 22);
  const retr = move(frame, events.retrievePart);
  const qcol = move(frame, events.queryColon);
  const gp = move(frame, events.guessPause, 24);
  const gs = move(frame, events.guessScore);

  const zoom = interpolate(frame, [0, events.prependInstr + 22, events.guessPause + 20], [0.96, 1.04, 1.0], clampOpt);
  const cam = {zoom, x: 0, y: 0};

  return (
    <CinemaCanvas camera={cam} cornerTag="第 22 课 · 查询侧加指令" subtitle={subtitle}>
      <AbsoluteFill style={{...stagePad, transform: `scale(${cam.zoom})`, transformOrigin: 'center center'}}>
        <ActStage frame={frame} start={0} exitAt={events.guessPause - 10} style={{padding: '0 40px'}}>
          <Reveal p={frozen} style={row}>
            <Chip tone="teal" style={{fontSize: 25}}>资料 0 改动</Chip>
            <Chip tone="teal" style={{fontSize: 25}}>索引 0 重算</Chip>
            <Chip tone="blue" style={{fontSize: 25}}>Qwen3-Embedding 模型卡官方建议</Chip>
          </Reveal>
          <Panel tone="blue" style={{padding: '42px 48px', display: 'flex', flexDirection: 'column', gap: 24}}>
            <div style={{fontSize: 36, fontWeight: 900}}>单变量改动：只在问题前拼上这一行指令</div>
            <div style={{
              transform: `translateX(${(1 - prep) * -360}px)`, opacity: prep,
              padding: '26px 32px', borderRadius: 16, background: C.paper, border: `3px solid ${C.teal}`,
              boxShadow: '0 14px 36px rgba(23,104,92,0.16)',
            }}>
              <div style={{fontFamily: mono, fontSize: 28, color: C.teal, fontWeight: 850, lineHeight: 1.5}}>
                Instruct: Given a web search query,
                <Reveal p={retr} style={{display: 'inline'}}> retrieve relevant passages that answer the query</Reveal>
              </div>
              <div style={{fontSize: 24, color: '#456058', marginTop: 10}}>（给定一条网页搜索查询，检索能回答该查询的相关段落）</div>
            </div>
            <Reveal p={qcol}>
              <div style={{padding: '22px 32px', borderRadius: 16, background: C.paper, border: `2.5px solid ${C.blue}`}}>
                <span style={{fontFamily: mono, fontSize: 28, color: C.blue, fontWeight: 850}}>Query:</span>
                <span style={{fontSize: 34, fontWeight: 850, marginLeft: 14}}>{evidence.query_inputs.pinned_bare}</span>
              </div>
            </Reveal>
          </Panel>
        </ActStage>

        <ActStage frame={frame} start={events.guessPause - 6} style={{padding: '0 40px'}}>
          <Panel tone="amber" style={{padding: '60px 64px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 40, boxShadow: '0 24px 64px rgba(133,82,10,0.16)'}}>
            <div style={{display: 'flex', flexDirection: 'column', gap: 28}}>
              <div style={{fontSize: 44, fontWeight: 900, color: C.amber}}>只改问题侧这一行，猜一下：</div>
              <Reveal p={gp}><Chip tone="amber" style={{fontSize: 34, padding: '14px 26px'}}>① 第一名会换人吗？</Chip></Reveal>
              <Reveal p={gs}><Chip tone="amber" style={{fontSize: 34, padding: '14px 26px'}}>② #53 的余弦分数是涨还是跌？</Chip></Reveal>
            </div>
            <CountdownRing frame={frame} start={events.countdownStart} totalFrames={90} />
          </Panel>
        </ActStage>
      </AbsoluteFill>
    </CinemaCanvas>
  );
}

/** 第 05 镜：实测揭晓过冲撞击 + 推近分差 → 平移切入「文档侧污染」砖红冲击 */
function Shot05({frame, events, subtitle}) {
  const win = move(frame, events.revealWin, 30);
  const d54 = move(frame, events.drop54, 30);
  const dt53 = move(frame, events.delta53);
  const dt54 = move(frame, events.delta54);
  const flip = move(frame, events.marginFlip);
  const f54 = move(frame, events.full54Jump);

  const pit = move(frame, events.pitfallQ);
  const askDoc = move(frame, events.askDocInstr);
  const pol = move(frame, events.docPollute, 30);
  const ddr = move(frame, events.docDrop, 30);
  const qo = move(frame, events.queryOnly);

  const s1 = cameraShake(frame, events.revealWin + 4, 8);
  const s2 = cameraShake(frame, events.docDrop + 4, 12);
  const zoom = interpolate(frame, [0, events.marginFlip, events.pitfallQ, events.docDrop + 16], [0.97, 1.04, 0.98, 1.05], clampOpt);
  const cam = {zoom, x: s1.dx + s2.dx, y: s1.dy + s2.dy};

  return (
    <CinemaCanvas camera={cam} vignette={ddr * 0.65} cornerTag="第 22 课 · 加指令实测" subtitle={subtitle}>
      <AbsoluteFill style={{...stagePad, transform: `translate(${cam.x}px, ${cam.y}px) scale(${cam.zoom})`, transformOrigin: 'center center'}}>
        <ActStage frame={frame} start={0} exitAt={events.pitfallQ - 12} style={{padding: '0 40px'}}>
          <Panel tone="teal" style={{padding: '38px 46px'}}>
            <div style={{...row, justifyContent: 'space-between'}}>
              <div style={{fontSize: 40, fontWeight: 900}}>实测揭晓：#53 逆袭登顶第 1</div>
              <div style={row}>
                <Reveal p={flip}><Chip tone="amber" style={{fontSize: 25}}>分差：-0.002 → +0.028</Chip></Reveal>
                <Reveal p={f54}><Chip tone="blue" style={{fontSize: 25}}>全库 54 条：第 5 → 第 3</Chip></Reveal>
              </div>
            </div>
            <ScoreBar p={win} label="#53 置顶（0.777 → 0.773）" value={PIN_INST_53} tone="teal" barHeight={26} badge={<Chip tone="teal" style={{fontSize: 23}}>升第 1</Chip>} />
            <ScoreBar p={d54} label="#54 搜索+回收站（0.779 → 0.745）" value={PIN_INST_54} tone="rust" barHeight={26} badge={<Chip tone="rust" style={{fontSize: 23}}>跌第 2</Chip>} />
          </Panel>
          <div style={columns}>
            <Reveal p={dt53}><Panel tone="blue" style={{padding: '28px 36px'}}><div style={{fontSize: 26}}>含答案 #53 微降</div><div style={{...heroNum, fontSize: 66, color: C.teal, marginTop: 6}}>-0.004</div></Panel></Reveal>
            <Reveal p={dt54}><Panel tone="rust" style={{padding: '28px 36px'}}><div style={{fontSize: 26}}>干扰项 #54 暴跌</div><div style={{...heroNum, fontSize: 66, color: C.rust, marginTop: 6}}>-0.034</div></Panel></Reveal>
          </div>
        </ActStage>

        <ActStage frame={frame} start={events.pitfallQ - 6} style={{padding: '0 40px'}}>
          <Reveal p={pit}>
            <Panel tone="rust" style={{padding: '46px 54px', display: 'flex', flexDirection: 'column', gap: 24}}>
              <div style={row}>
                <Chip tone="rust" style={{fontSize: 25}}>文档侧对照</Chip>
                <Reveal p={askDoc}><span style={{fontSize: 38, fontWeight: 900, color: C.rust}}>资料入库时也拼上这句指令行不行？</span></Reveal>
              </div>
              <ScoreBar p={pol} label="正确做法：仅查询侧加指令（#53）" value={PIN_INST_53} tone="teal" barHeight={28} />
              <ScoreBar p={ddr} label="错误做法：文档侧也混入指令（#53 砸掉 -0.043）" value={DOC_INST_53} tone="rust" barHeight={28} />
              <Reveal p={qo} style={{marginTop: 10}}>
                <Panel tone="amber" style={{padding: '22px 30px', fontSize: 32, fontWeight: 900, color: C.rust}}>
                  检索指令只能加在查询侧，绝不能污染资料侧！
                </Panel>
              </Reveal>
            </Panel>
          </Reveal>
        </ActStage>
      </AbsoluteFill>
    </CinemaCanvas>
  );
}

/** 第 06 镜：口语废话反常识推近 → 拉远切入双护城河扩张仪表 */
function Shot06({frame, events, subtitle}) {
  const intro = move(frame, events.noisyIntro);
  const rsp = move(frame, events.realSpoken);
  const ex = move(frame, events.noisyExample);
  const no = move(frame, events.noisyOpen);
  const sc = move(frame, events.shortCompare);
  const st = move(frame, events.shortText);
  const ed = move(frame, events.expectDrop);
  const cr = move(frame, events.counterRise);
  const s800 = move(frame, events.score800, 32);
  const na = move(frame, events.notAbsolute);

  const mi = move(frame, events.moatIntro);
  const ai = move(frame, events.afterInstr);
  const sg = move(frame, events.shortGap, 32);
  const ng = move(frame, events.noisyGap, 32);
  const nn = move(frame, events.noisyNet);

  const zoom = interpolate(frame, [0, events.score800 + 20, events.moatIntro, events.noisyNet + 20], [0.96, 1.05, 0.98, 1.04], clampOpt);
  const cam = {zoom, x: 0, y: 0};

  return (
    <CinemaCanvas camera={cam} cornerTag="第 22 课 · 口语与分差" subtitle={subtitle}>
      <AbsoluteFill style={{...stagePad, transform: `scale(${cam.zoom})`, transformOrigin: 'center center'}}>
        <ActStage frame={frame} start={0} exitAt={events.moatIntro - 12} style={{padding: '0 40px'}}>
          <Reveal p={intro}>
            <Panel tone="blue" style={{padding: '28px 36px'}}>
              <div style={row}>
                <Chip tone="blue" style={{fontSize: 24}}>真实用户口语提问</Chip>
                <Reveal p={rsp}><Chip tone="amber" style={{fontSize: 23}}>满嘴客套废话</Chip></Reveal>
              </div>
              <div style={{fontSize: 30, marginTop: 16, lineHeight: 1.55}}>
                <Reveal p={ex} style={{display: 'inline'}}>「你好麻烦问一下，我等会上飞机没网了，</Reveal>
                <Reveal p={no} style={{display: 'inline'}}>那个附件我没提前下载，现在还能直接打开看吗？谢谢」</Reveal>
              </div>
            </Panel>
          </Reveal>
          <Reveal p={sc}>
            <Panel tone="amber" style={{padding: '34px 42px'}}>
              <div style={{...row, justifyContent: 'space-between'}}>
                <div style={{fontSize: 34, fontWeight: 900}}>
                  <Reveal p={ed} style={{display: 'inline'}}>实测现象：</Reveal>带客套废话，裸问绝对分反而更高
                </div>
                <Reveal p={na}><Chip tone="rust" style={{fontSize: 24}}>别拿单条绝对分判好坏</Chip></Reveal>
              </div>
              <ScoreBar p={st} label="精简原问（裸问 · #56）" value={SHORT_BARE_56} tone="blue" barHeight={26} />
              <ScoreBar p={Math.max(cr * 0.4, s800)} label="口语废话版（裸问 · #56 涨至 0.800）" value={NOISY_BARE_56} tone="amber" barHeight={26} />
            </Panel>
          </Reveal>
        </ActStage>

        <ActStage frame={frame} start={events.moatIntro - 6} style={{padding: '0 40px'}}>
          <Reveal p={mi}>
            <Panel tone="teal" style={{padding: '46px 52px', display: 'flex', flexDirection: 'column', gap: 28}}>
              <div style={{...row, justifyContent: 'space-between'}}>
                <div style={{fontSize: 38, fontWeight: 900}}>真正决定稳不稳：Top-1 与 Top-2 的分差护城河</div>
                <Reveal p={ai}><Chip tone="teal" style={{fontSize: 25}}>加官方检索指令后全面拉宽</Chip></Reveal>
              </div>
              <div style={columns}>
                <Reveal p={sg}>
                  <Panel tone="blue" style={{background: C.paper, padding: '36px 40px'}}>
                    <div style={{fontSize: 28, color: C.blue, fontWeight: 800}}>精简问句 · 分差护城河</div>
                    <div style={{...heroNum, fontSize: 66, color: C.teal, marginTop: 16}}>{number(SHORT_GAP_BARE, 3)} → {number(SHORT_GAP_INST, 3)}</div>
                    <Chip tone="teal" style={{marginTop: 20, fontSize: 28}}>护城河净扩 +0.071</Chip>
                  </Panel>
                </Reveal>
                <Reveal p={ng}>
                  <Panel tone="blue" style={{background: C.paper, padding: '36px 40px'}}>
                    <div style={{fontSize: 28, color: C.blue, fontWeight: 800}}>口语废话版 · 分差护城河</div>
                    <div style={{...heroNum, fontSize: 66, color: C.teal, marginTop: 16}}>{number(NOISY_GAP_BARE, 3)} → {number(NOISY_GAP_INST, 3)}</div>
                    <Reveal p={nn}><Chip tone="teal" style={{marginTop: 20, fontSize: 28}}>护城河净扩 +0.065</Chip></Reveal>
                  </Panel>
                </Reveal>
              </div>
            </Panel>
          </Reveal>
        </ActStage>
      </AbsoluteFill>
    </CinemaCanvas>
  );
}

/** 第 07 镜：切散文档裂口反例 → Rack Focus 焦点切换双原件核对 */
function Shot07({frame, events, subtitle}) {
  const ns = move(frame, events.notSilver);
  const rq = move(frame, events.recQuestion);
  const sp = move(frame, events.split5455);
  const k30 = move(frame, events.keep30);
  const tp = move(frame, events.twoParts);
  const br = move(frame, events.bareRec, 32);
  const ir = move(frame, events.instrRec, 32);
  const s1 = move(frame, events.still1st);
  const s2 = move(frame, events.still2nd);
  const bd = move(frame, events.boundary);
  const cp = move(frame, events.cantPatch);

  const bo = move(frame, events.backOrigin);
  const z2 = move(frame, events.zhijianCh2);
  const o53 = move(frame, events.orig53, 32);
  const o55 = move(frame, events.orig55, 22);
  const ac = move(frame, events.autoClear, 32);

  // Rack Focus：核对 #55 时左卷 #53 轻微虚化退让，焦点平滑转到右卷
  const focusRight = move(frame, events.orig55, 18);
  const zoom = interpolate(frame, [0, events.instrRec + 20, events.backOrigin, events.orig55 + 20], [0.97, 1.03, 0.98, 1.03], clampOpt);
  const cam = {zoom, x: 0, y: 0};

  return (
    <CinemaCanvas camera={cam} cornerTag="第 22 课 · 边界与原件" subtitle={subtitle}>
      <AbsoluteFill style={{...stagePad, transform: `scale(${cam.zoom})`, transformOrigin: 'center center'}}>
        <ActStage frame={frame} start={0} exitAt={events.backOrigin - 12} style={{padding: '0 40px'}}>
          <Reveal p={ns}>
            <Panel tone="rust" style={{padding: '38px 46px', display: 'flex', flexDirection: 'column', gap: 18}}>
              <div style={{...row, justifyContent: 'space-between'}}>
                <div style={row}>
                  <Chip tone="rust" style={{fontSize: 25}}>指令边界</Chip>
                  <Reveal p={rq}><strong style={{fontSize: 36}}>{evidence.query_inputs.recovery_bare}</strong></Reveal>
                </div>
                <Reveal p={tp}><Chip tone="amber" style={{fontSize: 23}}>答案被切成了相邻两段</Chip></Reveal>
              </div>
              <Reveal p={sp} style={columns}>
                <div style={{padding: '18px 24px', borderRadius: 14, background: C.paper, fontSize: 25, transform: `translateX(${-10 * tp}px)`}}>
                  <strong>#54</strong>：打开回收站，选中误删笔记，再点「恢复」
                </div>
                <div style={{padding: '18px 24px', borderRadius: 14, background: C.paper, border: `2.5px solid ${C.amber}`, fontSize: 25, transform: `translateX(${10 * tp}px)`}}>
                  <Reveal p={k30}><strong>#55</strong>：回收站只保留删除未满 30 天的笔记</Reveal>
                </div>
              </Reveal>
              <ScoreBar p={br} label="裸问 · #54 (Top-1) vs #55 (0.646)" value={REC_BARE_54} tone="rust" barHeight={24} />
              <ScoreBar p={ir} label="加指令 · #54 (Top-1) vs #55 (0.665)" value={REC_INST_54} tone="amber" barHeight={24} />
              <div style={{...row, justifyContent: 'space-between', marginTop: 8}}>
                <Reveal p={s1} style={row}>
                  <Chip tone="rust" style={{fontSize: 23}}>#54 仍排第 1</Chip>
                  <Reveal p={s2}><Chip tone="amber" style={{fontSize: 23}}>#55 关键期限依然第 2</Chip></Reveal>
                </Reveal>
                <Reveal p={bd} style={{fontSize: 25, color: C.rust, fontWeight: 900}}>
                  能拉宽分差，<Reveal p={cp} style={{display: 'inline'}}>但修补不了切散文档</Reveal>
                </Reveal>
              </div>
            </Panel>
          </Reveal>
        </ActStage>

        <ActStage frame={frame} start={events.backOrigin - 6} style={{padding: '0 40px'}}>
          <Reveal p={bo}><Chip tone="teal" style={{fontSize: 26}}>回到两道真实问题 · 逐字核对原件</Chip></Reveal>
          <div style={columns}>
            <Reveal p={z2}>
              <Panel tone="teal" style={{
                padding: '38px 42px', minHeight: 410, display: 'flex', flexDirection: 'column', gap: 20,
                opacity: 1 - focusRight * 0.45, filter: `blur(${focusRight * 3.5}px)`,
              }}>
                <Chip tone="teal" style={{fontSize: 24}}>《知笺使用说明》第二章 · #53</Chip>
                <div style={{fontSize: 26, color: '#456058'}}>问：怎样不用搜索就直接找到重要笔记？</div>
                <div style={{padding: '24px 28px', borderRadius: 14, background: C.paper, border: `2.5px solid ${C.teal}`, fontSize: 30, lineHeight: 1.6}}>
                  <span style={{background: `linear-gradient(90deg, #cbe8d5 ${o53 * 100}%, transparent 0)`}}>长按一篇笔记，再点「置顶」，可以让它留在列表顶部。</span>
                </div>
              </Panel>
            </Reveal>
            <Reveal p={o55}>
              <Panel tone="amber" style={{
                padding: '38px 42px', minHeight: 410, display: 'flex', flexDirection: 'column', gap: 20,
                transform: `scale(${0.98 + focusRight * 0.04})`,
                boxShadow: focusRight > 0.3 ? '0 22px 54px rgba(133,82,10,0.18)' : 'none',
              }}>
                <Chip tone="amber" style={{fontSize: 24}}>《知笺使用说明》第四章 · #55</Chip>
                <div style={{fontSize: 26, color: '#5c4b23'}}>问：笔记误删几天还能恢复？</div>
                <div style={{padding: '24px 28px', borderRadius: 14, background: C.paper, border: `2.5px solid ${C.amber}`, fontSize: 30, lineHeight: 1.6}}>
                  回收站只保留删除未满 30 天的笔记。
                  <span style={{background: `linear-gradient(90deg, #f6d265 ${ac * 100}%, transparent 0)`}}>到期后系统会自动清除。</span>
                </div>
              </Panel>
            </Reveal>
          </div>
        </ActStage>
      </AbsoluteFill>
    </CinemaCanvas>
  );
}

/** 第 08 镜：三条工程铁律聚光灯依次点亮 → 置顶 SQL 推近特写 → 下课预告与选型站队定版 */
function Shot08({frame, events, subtitle}) {
  const tr = move(frame, events.threeRules);
  const r1 = move(frame, events.rule1);
  const ncm = move(frame, events.noCrossMix);
  const r2 = move(frame, events.rule2);
  const ndp = move(frame, events.noDocPollute);
  const r3 = move(frame, events.rule3);
  const sv = move(frame, events.singleVar);
  const nsa = move(frame, events.noSingleAbs);

  const ps = move(frame, events.pinnedSql);
  const pgs = move(frame, events.pgSql);
  const sc = move(frame, events.saveCopy);

  const co = move(frame, events.carryOver);
  const c55 = move(frame, events.chunk55Sec);
  const m30 = move(frame, events.miss30);
  const hmk = move(frame, events.howManyK);
  const nl = move(frame, events.nextLesson);
  const dp = move(frame, events.debatePick);
  const ca = move(frame, events.commentAsk);

  const zoom = interpolate(frame, [0, events.pinnedSql, events.pinnedSql + 24, events.carryOver], [0.97, 1.02, 1.06, 1.0], clampOpt);
  const cam = {zoom, x: 0, y: 0};

  return (
    <CinemaCanvas camera={cam} cornerTag="第 22 课 · 工程落地原则" subtitle={subtitle}>
      <AbsoluteFill style={{...stagePad, transform: `scale(${cam.zoom})`, transformOrigin: 'center center'}}>
        <ActStage frame={frame} start={0} exitAt={events.pinnedSql - 12} style={{padding: '0 40px'}}>
          <Reveal p={tr}><div style={{fontSize: 42, fontWeight: 900, marginBottom: 6}}>Query Embedding 落地三条原则</div></Reveal>
          <div style={threeCols}>
            <Reveal p={r1}>
              <Panel tone="teal" style={{minHeight: 400, padding: '34px 34px', display: 'flex', flexDirection: 'column', gap: 18}}>
                <Chip tone="teal" style={{fontSize: 25}}>01 · 空间锁死</Chip>
                <div style={{fontSize: 28, lineHeight: 1.6}}>
                  查询端与入库端死绑同一模型、版本与维度，
                  <Reveal p={ncm} style={{display: 'inline', color: C.rust, fontWeight: 900}}>拒绝跨空间混排。</Reveal>
                </div>
              </Panel>
            </Reveal>
            <Reveal p={r2}>
              <Panel tone="blue" style={{minHeight: 400, padding: '34px 34px', display: 'flex', flexDirection: 'column', gap: 18}}>
                <Chip tone="blue" style={{fontSize: 25}}>02 · 指令不污染</Chip>
                <div style={{fontSize: 28, lineHeight: 1.6}}>
                  接新模型先查模型卡与源码；
                  <Reveal p={ndp} style={{display: 'inline', color: C.rust, fontWeight: 900}}>指令只加查询侧，绝不混入资料侧。</Reveal>
                </div>
              </Panel>
            </Reveal>
            <Reveal p={r3}>
              <Panel tone="amber" style={{minHeight: 400, padding: '34px 34px', display: 'flex', flexDirection: 'column', gap: 18}}>
                <Chip tone="amber" style={{fontSize: 25}}>03 · 看排位与分差</Chip>
                <div style={{fontSize: 28, lineHeight: 1.6}}>
                  <Reveal p={sv} style={{display: 'inline'}}>固定库内向量做单变量对照，</Reveal>
                  <Reveal p={nsa} style={{display: 'inline', color: C.amber, fontWeight: 900}}>不迷信单条绝对分。</Reveal>
                </div>
              </Panel>
            </Reveal>
          </div>
        </ActStage>

        <ActStage frame={frame} start={events.pinnedSql - 6} exitAt={events.carryOver - 12} style={{padding: '0 40px'}}>
          <Panel tone="amber" style={{padding: '46px 52px', display: 'flex', flexDirection: 'column', gap: 24, boxShadow: '0 24px 64px rgba(133,82,10,0.14)'}}>
            <div style={{...row, justifyContent: 'space-between'}}>
              <Chip tone="amber" style={{fontSize: 28}}>置顶评论 · 随时收藏抄作业</Chip>
              <Reveal p={sc}><Chip tone="teal" style={{fontSize: 25}}>可直接复制运行</Chip></Reveal>
            </div>
            <Reveal p={ps}>
              <div style={{fontFamily: mono, fontSize: 25, padding: '24px 28px', borderRadius: 16, background: C.paper, border: `2.5px solid ${C.teal}`}}>
                Instruct: Given a web search query, retrieve relevant passages that answer the query<br />
                Query: {evidence.query_inputs.pinned_bare}
              </div>
            </Reveal>
            <Reveal p={pgs}>
              <div style={{fontFamily: mono, fontSize: 25, padding: '24px 28px', borderRadius: 16, background: C.paper, border: `2.5px solid ${C.blue}`}}>
                SELECT id, 1 - (embedding::vector(1024) &lt;=&gt; $1::vector(1024)) AS sim FROM embeddings ORDER BY 2 DESC;
              </div>
            </Reveal>
          </Panel>
        </ActStage>

        <ActStage frame={frame} start={events.carryOver - 6} style={{padding: '0 40px'}}>
          <div style={columns}>
            <Reveal p={co}>
              <Panel tone="rust" style={{padding: '36px 40px', minHeight: 330, display: 'flex', flexDirection: 'column', gap: 18}}>
                <div style={row}><Chip tone="teal" style={{fontSize: 24}}>Top-1 · #54</Chip><strong style={{fontSize: 28}}>恢复步骤</strong></div>
                <Reveal p={m30} style={{borderTop: `3px dashed ${C.rust}`, paddingTop: 14, color: C.rust, fontSize: 26, fontWeight: 900}}>
                  ✂ 只取第 1 条给大模型 → 关键期限直接漏掉！
                </Reveal>
                <Reveal p={c55}><Chip tone="amber" style={{fontSize: 24}}>Top-2 · #55 未满 30 天期限</Chip></Reveal>
              </Panel>
            </Reveal>
            <Reveal p={hmk}>
              <Panel tone="blue" style={{padding: '36px 40px', minHeight: 330, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 16}}>
                <div style={{fontSize: 26, color: C.blue}}>排完序到底该取前几条？取多取少有什么代价？</div>
                <Reveal p={nl}>
                  <div style={{fontSize: 44, fontWeight: 900, color: C.ink}}>下一课 · 第 23 课</div>
                  <div style={{fontSize: 52, fontWeight: 900, color: C.teal, marginTop: 6}}>《Top-K 检索》</div>
                </Reveal>
              </Panel>
            </Reveal>
          </div>
          <Reveal p={dp}>
            <Panel tone="teal" style={{padding: '22px 34px'}}>
              <div style={{...row, justifyContent: 'space-between'}}>
                <div style={row}>
                  <Chip tone="rust" style={{fontSize: 25}}>A. 裸问直接查</Chip>
                  <Chip tone="teal" style={{fontSize: 25}}>B. 按模型卡加检索指令</Chip>
                </div>
                <Reveal p={ca}><span style={{fontSize: 28, fontWeight: 900, color: C.teal}}>你的知识库怎么做的？评论区聊聊踩过的坑</span></Reveal>
              </div>
            </Panel>
          </Reveal>
        </ActStage>
      </AbsoluteFill>
    </CinemaCanvas>
  );
}

const SHOTS = [Shot01, Shot02, Shot03, Shot04, Shot05, Shot06, Shot07, Shot08];

function ShotWrapper({segment, meta}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const Scene = SHOTS[meta.id - 1];
  const subtitle = segment.cues.find(cue => frame >= cue.from && frame < cue.to)?.text ?? '';
  return <Scene frame={frame} fps={fps} events={motionEvents[String(meta.id)]} subtitle={subtitle} />;
}

export function Lesson22FullAnimation() {
  return (
    <AbsoluteFill>
      {timing.shots.map((segment, index) => (
        <Sequence key={segment.id} from={segment.from} durationInFrames={segment.length}>
          <ShotWrapper segment={segment} meta={story.shots[index]} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
}
