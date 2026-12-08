import React from 'react';
import {AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import LessonPaperWide from '../../lesson/LessonPaperWide';
import evidence from '../../../lessons/17-vector-distance-metrics/实验/实验回读.json';
import story from './story.json';
import timing from './sample-build/timing.json';
import animEvents from './sample-build/animation-events.json';

export const C = {
  ink: '#203c34',
  teal: '#17685c',
  tealSoft: '#e2efe7',
  tealLine: '#8ec0ac',
  rust: '#a54024',
  rustSoft: '#fbe9e2',
  amber: '#f6d265',
  amberSoft: '#fef3cc',
  muted: '#52695f',
  rule: '#c9d3c4',
  card: '#fffdf7',
  paperWarm: '#f6f0e0',
  codeBg: '#1c2b26',
  codeText: '#ecf3ee',
};

export const mono = '"SF Mono", Menlo, Monaco, Consolas, monospace';

const NORM_BY_ID = Object.fromEntries(evidence.normalized_experiment.metrics.map(m => [m.id, m]));
const UNNORM_BY_ID = Object.fromEntries(evidence.unnormalized_experiment.metrics.map(m => [m.id, m]));
const UNNORM_RANK = evidence.unnormalized_experiment.rankings;

const SHORT_LABEL = {
  56: '离线附件说明',
  54: '回收站（知笺#3）',
  53: '搜索笔记（知笺#2）',
  52: '整理笔记（知笺#1）',
  55: '30天清除（知笺#4）',
  51: '创建笔记（知笺#0）',
};

export const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));

export function fittedSize(text, width, height, preferred, lineHeight) {
  for (let size = preferred; size >= 18; size--) {
    const columns = Math.max(1, Math.floor(width / size));
    const lines = text.split(/\r?\n/u).reduce((sum, line) => sum + Math.max(1, Math.ceil([...line].length / columns)), 0);
    if (lines * size * lineHeight <= height) return size;
  }
  return 18;
}

export function springProgress(frame, startFrame, fps, config = {damping: 16, stiffness: 150, mass: 0.85}) {
  if (frame < startFrame) return 0;
  return spring({frame: frame - startFrame, fps, config});
}

export function CountdownBar({frame, startFrame, durationFrames = 120, fps = 30}) {
  if (frame < startFrame) return null;
  const elapsed = clamp(frame - startFrame, 0, durationFrames);
  const remain = Math.max(1, Math.ceil((durationFrames - elapsed) / fps));
  const ratio = 1 - elapsed / durationFrames;
  return (
    <div
      style={{
        marginTop: 14,
        padding: '14px 20px',
        borderRadius: 14,
        background: C.amberSoft,
        border: `2px solid ${C.amber}`,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
        <span style={{fontSize: 24, fontWeight: 800, color: C.ink}}>先想一想，马上揭晓实测结果</span>
        <span style={{fontSize: 30, fontWeight: 850, fontFamily: mono, color: C.rust}}>{remain}s</span>
      </div>
      <div style={{height: 10, borderRadius: 5, background: '#efe0ae', overflow: 'hidden'}}>
        <div style={{width: `${ratio * 100}%`, height: '100%', background: C.rust, borderRadius: 5}} />
      </div>
    </div>
  );
}

/**
 * 第 08 镜（16:9 横屏双栏）：左栏 2D 向量几何画板 + 右栏原始点积、预测选项与倒计时
 */
export function Shot08ScaleAndGuess({frame, fps, shot, events}) {
  const ev = events || animEvents['8'] || {};
  const boardP = springProgress(frame, 0, fps);
  const stretchP = springProgress(frame, ev.stretch ?? 117, fps, {damping: 18, stiffness: 95, mass: 1.0});
  const keepP = springProgress(frame, ev.keepRest ?? 304, fps);
  const baseP = springProgress(frame, ev.baseScores ?? 402, fps);
  const guessP = springProgress(frame, ev.guess ?? 605, fps);

  const cx = 176;
  const cy = 290;
  const uR = 132;
  const qx = cx + uR * Math.cos(-0.18);
  const qy = cy + uR * Math.sin(-0.18);
  const x56 = cx + uR * Math.cos(-0.18 - 0.78);
  const y56 = cy + uR * Math.sin(-0.18 - 0.78);

  const scale54 = interpolate(stretchP, [0, 1], [1.0, 3.0]);
  const a54 = -0.18 + 0.56;
  const x54Base = cx + uR * Math.cos(a54);
  const y54Base = cy + uR * Math.sin(a54);
  const x54Now = cx + uR * scale54 * Math.cos(a54);
  const y54Now = cy + uR * scale54 * Math.sin(a54);

  const dot56 = NORM_BY_ID[56].dot_product.toFixed(2);
  const dot54 = NORM_BY_ID[54].dot_product.toFixed(2);

  return (
    <div style={{display: 'grid', gridTemplateColumns: '970px 1fr', gap: 26, height: '100%'}}>
      {/* 左栏：大号 2D 向量几何示意图 */}
      <div
        style={{
          borderRadius: 20,
          background: C.card,
          border: `2px solid ${C.rule}`,
          padding: '20px 24px',
          boxShadow: '0 8px 24px rgba(32, 60, 52, 0.06)',
          display: 'flex',
          flexDirection: 'column',
          opacity: boardP,
          transform: `translateY(${(1 - boardP) * 16}px)`,
        }}
      >
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10}}>
          <span style={{fontSize: 27, fontWeight: 800, color: C.ink}}>对照模拟 · 沿原方向把 54 号拉长 3 倍</span>
          <span
            style={{
              fontFamily: mono,
              fontSize: 23,
              fontWeight: 800,
              padding: '5px 14px',
              borderRadius: 10,
              background: stretchP > 0.2 ? C.rustSoft : C.tealSoft,
              color: stretchP > 0.2 ? C.rust : C.teal,
            }}
          >
            54 号模长 = {scale54.toFixed(1)}
          </span>
        </div>

        <svg width={920} height={576} viewBox="0 0 920 576" style={{flex: 1}}>
          <defs>
            <marker id="arrTealW" markerWidth="11" markerHeight="11" refX="8" refY="5.5" orient="auto">
              <path d="M0,1 L10,5.5 L0,10 Z" fill={C.teal} />
            </marker>
            <marker id="arrInkW" markerWidth="11" markerHeight="11" refX="8" refY="5.5" orient="auto">
              <path d="M0,1 L10,5.5 L0,10 Z" fill="#2c5e52" />
            </marker>
            <marker id="arrRustW" markerWidth="11" markerHeight="11" refX="8" refY="5.5" orient="auto">
              <path d="M0,1 L10,5.5 L0,10 Z" fill={C.rust} />
            </marker>
          </defs>

          {/* 坐标轴与单位圆 */}
          <line x1={26} y1={cy} x2={896} y2={cy} stroke="#dce4da" strokeWidth={1.6} strokeDasharray="6 6" />
          <line x1={cx} y1={26} x2={cx} y2={548} stroke="#dce4da" strokeWidth={1.6} strokeDasharray="6 6" />
          <circle cx={cx} cy={cy} r={uR} fill="rgba(23,104,92,0.045)" stroke={C.tealLine} strokeWidth={2.2} strokeDasharray="8 6" />
          {/* 单位圆标签放左下角，零重叠 */}
          <text x={44} y={cy + uR + 34} fontSize={22} fill={C.muted} fontFamily={mono} fontWeight={700}>
            单位圆 r = 1.0
          </text>

          {/* 3.0 虚线弧参考 */}
          {stretchP > 0.05 && (
            <circle
              cx={cx}
              cy={cy}
              r={uR * 3}
              fill="none"
              stroke={C.rust}
              strokeOpacity={0.22 * stretchP}
              strokeWidth={2}
              strokeDasharray="7 9"
            />
          )}

          {/* 问句箭头 Q */}
          <line x1={cx} y1={cy} x2={qx} y2={qy} stroke={C.teal} strokeWidth={5.5} markerEnd="url(#arrTealW)" />
          <rect x={qx + 16} y={qy - 24} width={220} height={42} rx={10} fill={C.tealSoft} stroke={C.tealLine} strokeWidth={1.8} />
          <text x={qx + 30} y={qy + 4} fontSize={23} fontWeight={750} fill={C.teal}>
            问句 Q（模长 1.0）
          </text>

          {/* 56 号箭头 */}
          <line x1={cx} y1={cy} x2={x56} y2={y56} stroke="#2c5e52" strokeWidth={5.5} markerEnd="url(#arrInkW)" />
          <rect x={x56 + 16} y={y56 - 26} width={274} height={44} rx={10} fill="#eef5f1" stroke={C.tealLine} strokeWidth={1.8} />
          <text x={x56 + 30} y={y56 + 3} fontSize={23} fontWeight={750} fill={C.ink}>
            #56 离线附件（模长 1.0）
          </text>

          {/* 54 号原 1.0 虚影端点 */}
          <circle cx={x54Base} cy={y54Base} r={7} fill={C.rust} opacity={0.45} />
          {stretchP > 0.1 && (
            <text x={x54Base - 26} y={y54Base + 36} fontSize={21} fill={C.muted} fontFamily={mono} fontWeight={700}>
              原 1.0
            </text>
          )}

          {/* 54 号拉长箭头 */}
          <line x1={cx} y1={cy} x2={x54Now} y2={y54Now} stroke={C.rust} strokeWidth={6.5} markerEnd="url(#arrRustW)" />
          <rect
            x={Math.min(x54Now + 16, 560)}
            y={Math.min(y54Now - 24, 514)}
            width={344}
            height={48}
            rx={12}
            fill={C.rustSoft}
            stroke={C.rust}
            strokeWidth={2.2}
          />
          <text x={Math.min(x54Now + 30, 574)} y={Math.min(y54Now + 8, 546)} fontSize={24} fontWeight={850} fill={C.rust}>
            #54 回收站（每个分量 ×3）
          </text>

          {/* 右上角状态徽章 */}
          {stretchP > 0.3 && (
            <g opacity={stretchP}>
              <rect x={582} y={32} width={310} height={50} rx={12} fill={C.amberSoft} stroke={C.amber} strokeWidth={2} />
              <text x={602} y={65} fontSize={24} fontWeight={800} fill={C.ink}>
                方向不变 · 夹角保持不变
              </text>
            </g>
          )}

          {keepP > 0.05 && (
            <g opacity={keepP}>
              <rect x={582} y={96} width={310} height={48} rx={12} fill={C.tealSoft} stroke={C.tealLine} strokeWidth={1.8} />
              <text x={602} y={128} fontSize={23} fontWeight={750} fill={C.teal}>
                问句与另外 5 段保持 1.0
              </text>
            </g>
          )}

          {/* 原点 O */}
          <circle cx={cx} cy={cy} r={7} fill={C.ink} />
          <text x={cx - 32} y={cy + 30} fontSize={23} fontWeight={800} fill={C.ink} fontFamily={mono}>
            O
          </text>
        </svg>
      </div>

      {/* 右栏：原始点积对照 + 预测三选一 + 倒计时 */}
      <div style={{display: 'flex', flexDirection: 'column', gap: 20}}>
        {baseP > 0 && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 16,
              opacity: baseP,
              transform: `translateY(${(1 - baseP) * 16}px)`,
            }}
          >
            <div
              style={{
                borderRadius: 16,
                background: C.tealSoft,
                border: `2px solid ${C.tealLine}`,
                padding: '18px 20px',
              }}
            >
              <div style={{fontSize: 22, fontWeight: 800, color: C.teal}}>原第 1 名 · #56 离线附件</div>
              <div style={{fontSize: 20, color: C.muted, marginTop: 6}}>原始点积（模长 1.0）</div>
              <div style={{fontFamily: mono, fontSize: 44, fontWeight: 850, color: C.teal, marginTop: 6}}>{dot56}</div>
            </div>

            <div
              style={{
                borderRadius: 16,
                background: C.rustSoft,
                border: `2px solid ${C.rust}`,
                padding: '18px 20px',
              }}
            >
              <div style={{fontSize: 22, fontWeight: 800, color: C.rust}}>原第 2 名 · #54 回收站</div>
              <div style={{fontSize: 20, color: C.muted, marginTop: 6}}>原始点积（现模长 3.0）</div>
              <div style={{fontFamily: mono, fontSize: 44, fontWeight: 850, color: C.rust, marginTop: 6}}>{dot54}</div>
            </div>
          </div>
        )}

        {guessP > 0 && (
          <div
            style={{
              borderRadius: 20,
              background: C.card,
              border: `2.5px solid ${C.ink}`,
              padding: '22px 24px',
              display: 'flex',
              flexDirection: 'column',
              flex: 1,
              justifyContent: 'space-between',
              opacity: guessP,
              transform: `translateY(${(1 - guessP) * 18}px)`,
            }}
          >
            <div>
              <div style={{fontSize: 27, fontWeight: 850, color: C.ink, marginBottom: 16}}>
                预测：哪种方法会把讲回收站的 54 号推到第 1？
              </div>
              <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 14}}>
                {[
                  {tag: 'A · Cosine', op: '<=>', sub: '只比夹角'},
                  {tag: 'B · Dot Product', op: '<#>', sub: '夹角 × 长度'},
                  {tag: 'C · L2 欧氏', op: '<->', sub: '尖端直线距离'},
                ].map(opt => (
                  <div
                    key={opt.tag}
                    style={{
                      borderRadius: 14,
                      background: C.paperWarm,
                      border: `2px solid ${C.rule}`,
                      padding: '16px 12px',
                      textAlign: 'center',
                    }}
                  >
                    <div style={{fontSize: 22, fontWeight: 800, color: C.ink}}>{opt.tag}</div>
                    <div style={{fontFamily: mono, fontSize: 30, fontWeight: 850, color: C.teal, margin: '8px 0'}}>{opt.op}</div>
                    <div style={{fontSize: 20, color: C.muted}}>{opt.sub}</div>
                  </div>
                ))}
              </div>
            </div>

            <CountdownBar
              frame={frame}
              startFrame={ev.countdownStart ?? shot.speechEnd}
              durationFrames={shot.pauseFrames || 120}
              fps={fps}
            />
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * 第 09 镜（16:9 横屏三列宽榜）：点积 #1 / 余弦 #2 / L2 #6
 */
export function Shot09ThreeRankingsReveal({frame, fps, events}) {
  const ev = events || animEvents['9'] || {};
  const dotP = springProgress(frame, ev.dotWin ?? 53, fps);
  const tripleP = springProgress(frame, ev.dotTriple ?? 183, fps);
  const cosP = springProgress(frame, ev.cosStay ?? 294, fps);
  const l2P = springProgress(frame, ev.l2Drop ?? 426, fps);
  const sumP = springProgress(frame, ev.summary ?? 694, fps);

  const columns = [
    {
      key: 'dot',
      title: '点积 Dot Product',
      op: '<#>',
      badge: '54 号冲上第 1',
      formula: '0.44 × 3 = 1.33（反超 0.71）',
      accent: C.rust,
      soft: C.rustSoft,
      progress: dotP,
      highlightDetail: tripleP,
      ids: UNNORM_RANK.dot_product,
      metricText: id => UNNORM_BY_ID[id].dot_product.toFixed(2),
    },
    {
      key: 'cos',
      title: '余弦 Cosine',
      op: '<=>',
      badge: '54 号仍排第 2',
      formula: '方向不变 · 夹角保持不变',
      accent: C.teal,
      soft: C.tealSoft,
      progress: cosP,
      highlightDetail: cosP,
      ids: UNNORM_RANK.cosine,
      metricText: id => UNNORM_BY_ID[id].cosine_similarity.toFixed(2),
    },
    {
      key: 'l2',
      title: '欧氏距离 L2',
      op: '<->',
      badge: '54 号跌到第 6',
      formula: '距离 1.06 → 2.71（尖端更远）',
      accent: '#7a3b2e',
      soft: '#f5e8e2',
      progress: l2P,
      highlightDetail: l2P,
      ids: UNNORM_RANK.l2,
      metricText: id => UNNORM_BY_ID[id].l2_distance.toFixed(2),
    },
  ];

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 16, height: '100%'}}>
      {/* 揭晓横幅 */}
      <div
        style={{
          borderRadius: 16,
          background: C.rust,
          color: '#fff',
          padding: '14px 26px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          opacity: dotP,
          transform: `translateY(${(1 - dotP) * 14}px)`,
        }}
      >
        <span style={{fontSize: 30, fontWeight: 850}}>答案：是点积（Dot Product）把 54 号推到第 1</span>
        <span style={{fontFamily: mono, fontSize: 24, fontWeight: 800, background: 'rgba(255,255,255,0.18)', padding: '5px 16px', borderRadius: 10}}>
          #54: 1.33 &gt; #56: 0.71
        </span>
      </div>

      {/* 三张超宽并列榜单 */}
      <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 22, flex: 1}}>
        {columns.map(col => (
          <div
            key={col.key}
            style={{
              borderRadius: 18,
              background: C.card,
              border: `2.5px solid ${col.progress > 0.1 ? col.accent : C.rule}`,
              padding: '16px 18px',
              display: 'flex',
              flexDirection: 'column',
              gap: 9,
              opacity: col.progress > 0 ? col.progress : 0.16,
              transform: `translateY(${(1 - col.progress) * 18}px)`,
            }}
          >
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
              <span style={{fontSize: 26, fontWeight: 850, color: col.accent}}>{col.title}</span>
              <span style={{fontFamily: mono, fontSize: 22, fontWeight: 850, color: C.ink, background: col.soft, padding: '3px 10px', borderRadius: 8}}>
                {col.op}
              </span>
            </div>

            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: col.soft, borderRadius: 10, padding: '7px 12px'}}>
              <span style={{fontSize: 21, fontWeight: 850, color: col.accent}}>{col.badge}</span>
              <span style={{fontFamily: mono, fontSize: 18, color: C.muted}}>{col.formula}</span>
            </div>

            <div style={{display: 'flex', flexDirection: 'column', gap: 7, flex: 1}}>
              {col.ids.map((id, idx) => {
                const is54 = id === 54;
                const is56 = id === 56;
                return (
                  <div
                    key={id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '9px 14px',
                      borderRadius: 11,
                      background: is54 ? col.accent : is56 ? C.tealSoft : C.paperWarm,
                      color: is54 ? '#fff' : C.ink,
                      border: is54 ? `2px solid ${col.accent}` : is56 ? `1.5px solid ${C.tealLine}` : `1px solid ${C.rule}`,
                      transform: is54 ? `scale(${1 + 0.02 * col.highlightDetail})` : 'none',
                    }}
                  >
                    <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
                      <span style={{fontFamily: mono, fontSize: 21, fontWeight: 850, width: 32, color: is54 ? C.amber : C.muted}}>
                        #{idx + 1}
                      </span>
                      <span style={{fontSize: 22, fontWeight: is54 || is56 ? 800 : 650}}>
                        {id} · {SHORT_LABEL[id]}
                      </span>
                    </div>
                    <span style={{fontFamily: mono, fontSize: 22, fontWeight: 850, color: is54 ? '#fff' : is56 ? C.teal : C.muted}}>
                      {col.metricText(id)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* 底部定格收束 */}
      {sumP > 0 && (
        <div
          style={{
            borderRadius: 16,
            background: C.codeBg,
            color: C.codeText,
            padding: '14px 26px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            opacity: sumP,
            transform: `translateY(${(1 - sumP) * 14}px)`,
          }}
        >
          <span style={{fontSize: 26, fontWeight: 800}}>只拉长同一根 54 号箭头，它在三张榜上的位置</span>
          <div style={{display: 'flex', gap: 16, fontFamily: mono, fontSize: 25, fontWeight: 850}}>
            <span style={{background: '#28453b', color: '#95c9b4', padding: '5px 18px', borderRadius: 10}}>余弦 第 2</span>
            <span style={{background: C.rust, color: '#fff', padding: '5px 18px', borderRadius: 10}}>点积 第 1</span>
            <span style={{background: '#4a3228', color: C.amber, padding: '5px 18px', borderRadius: 10}}>欧氏 第 6</span>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * 第 10 镜（16:9 横屏双栏）：左栏 HNSW 索引定义与原设置 + 右栏避开顺序扫描 EXPLAIN 实测
 */
export function Shot10IndexAndExplain({frame, fps, events}) {
  const ev = events || animEvents['10'] || {};
  const hnswP = springProgress(frame, 0, fps);
  const idxP = springProgress(frame, ev.idxDef ?? 443, fps);
  const defP = springProgress(frame, ev.defaultPlan ?? 743, fps);
  const offP = springProgress(frame, ev.offMode ?? 1021, fps);
  const cosHitP = springProgress(frame, ev.cosHit ?? 1197, fps);
  const misP = springProgress(frame, ev.mismatch ?? 1259, fps);
  const costP = springProgress(frame, ev.costNote ?? 1583, fps);

  return (
    <div style={{display: 'grid', gridTemplateColumns: '846px 1fr', gap: 26, height: '100%'}}>
      {/* 左栏：HNSW 索引 + 默认设置 */}
      <div style={{display: 'flex', flexDirection: 'column', gap: 20}}>
        <div
          style={{
            borderRadius: 20,
            background: C.codeBg,
            color: C.codeText,
            padding: '22px 26px',
            border: `2px solid ${C.teal}`,
            opacity: hnswP,
            transform: `translateY(${(1 - hnswP) * 16}px)`,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12}}>
            <span style={{fontSize: 27, fontWeight: 850, color: '#95c9b4'}}>HNSW · 分层可导航小世界图</span>
            <span style={{fontSize: 20, padding: '4px 12px', borderRadius: 8, background: '#28453b', color: C.amber, fontWeight: 750}}>
              近似近邻索引
            </span>
          </div>
          <div style={{fontSize: 22, color: '#cfe0d8', marginBottom: 14}}>
            WeKnora 为表内 1024 维向量建了余弦索引（表共 54 条 1024 维记录）：
          </div>
          <div
            style={{
              fontFamily: mono,
              fontSize: 22,
              lineHeight: 1.6,
              background: '#13201c',
              padding: '14px 18px',
              borderRadius: 12,
              opacity: idxP > 0 ? 1 : 0.45,
            }}
          >
            <span style={{color: '#95c9b4'}}>CREATE INDEX</span> embeddings_embedding_idx_1024{'\n'}
            <span style={{color: '#95c9b4'}}>USING hnsw</span> ((embedding::halfvec(1024)){'\n'}
            {'  '}
            <span style={{background: idxP > 0.2 ? C.teal : 'transparent', color: '#fff', padding: '2px 10px', borderRadius: 6, fontWeight: 850}}>
              halfvec_cosine_ops
            </span>
            ){'\n'}
            <span style={{color: '#95c9b4'}}>WHERE</span> (dimension = 1024);
          </div>
        </div>

        {defP > 0 && (
          <div
            style={{
              borderRadius: 18,
              background: C.card,
              border: `2px solid ${C.rule}`,
              padding: '20px 24px',
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              opacity: defP,
              transform: `translateY(${(1 - defP) * 16}px)`,
            }}
          >
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
              <span style={{fontSize: 25, fontWeight: 850, color: C.ink}}>EXPLAIN · 原设置（全部 54 条）</span>
              <span style={{fontFamily: mono, fontSize: 20, color: C.muted, background: C.paperWarm, padding: '4px 10px', borderRadius: 8}}>
                enable_seqscan = on
              </span>
            </div>
            <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 14, marginTop: 14}}>
              {[
                {op: '<=> 余弦', plan: 'Seq Scan → Sort'},
                {op: '<#> 负内积', plan: 'Seq Scan → Sort'},
                {op: '<-> 欧氏', plan: 'Seq Scan → Sort'},
              ].map(item => (
                <div
                  key={item.op}
                  style={{
                    borderRadius: 14,
                    background: C.paperWarm,
                    padding: '16px 12px',
                    textAlign: 'center',
                    border: `1.5px solid ${C.rule}`,
                  }}
                >
                  <div style={{fontFamily: mono, fontSize: 23, fontWeight: 850, color: C.ink}}>{item.op}</div>
                  <div style={{fontFamily: mono, fontSize: 19, color: C.muted, marginTop: 8}}>{item.plan}</div>
                </div>
              ))}
            </div>
            <div style={{fontSize: 20, color: C.muted, marginTop: 12}}>
              数据量小，规划器默认全选顺序扫描加排序
            </div>
          </div>
        )}
      </div>

      {/* 右栏：尽量避开顺序扫描后的 EXPLAIN 实测 + 成本提示 */}
      <div style={{display: 'flex', flexDirection: 'column', gap: 18}}>
        {offP > 0 && (
          <div
            style={{
              borderRadius: 20,
              background: C.card,
              border: `2.5px solid ${C.ink}`,
              padding: '22px 26px',
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
              flex: 1,
              justifyContent: 'space-between',
              opacity: offP,
              transform: `translateY(${(1 - offP) * 18}px)`,
            }}
          >
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
              <span style={{fontSize: 26, fontWeight: 850, color: C.ink}}>EXPLAIN · 尽量避开顺序扫描（取前 3 条）</span>
              <span style={{fontFamily: mono, fontSize: 20, fontWeight: 800, color: C.teal, background: C.tealSoft, padding: '4px 12px', borderRadius: 8}}>
                enable_seqscan = off
              </span>
            </div>

            <div style={{display: 'flex', flexDirection: 'column', gap: 14}}>
              {/* <=> 命中 */}
              <div
                style={{
                  borderRadius: 16,
                  background: cosHitP > 0.1 ? C.tealSoft : C.paperWarm,
                  border: `2.5px solid ${cosHitP > 0.1 ? C.teal : C.rule}`,
                  padding: '18px 20px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  opacity: cosHitP > 0 ? 1 : 0.45,
                }}
              >
                <div>
                  <div style={{fontFamily: mono, fontSize: 26, fontWeight: 850, color: C.teal}}>{'<=>'} 余弦距离</div>
                  <div style={{fontFamily: mono, fontSize: 21, color: C.ink, marginTop: 6}}>
                    Index Scan using embeddings_embedding_idx_1024
                  </div>
                </div>
                <span style={{padding: '8px 16px', borderRadius: 10, background: C.teal, color: '#fff', fontSize: 22, fontWeight: 850, whiteSpace: 'nowrap'}}>
                  ✓ 命中索引
                </span>
              </div>

              {/* <#> 与 <-> 退化 */}
              {[
                {op: '<#>', name: '负内积'},
                {op: '<->', name: '欧氏距离'},
              ].map(row => (
                <div
                  key={row.op}
                  style={{
                    borderRadius: 16,
                    background: misP > 0.1 ? C.rustSoft : C.paperWarm,
                    border: `2.5px solid ${misP > 0.1 ? C.rust : C.rule}`,
                    padding: '18px 20px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    opacity: misP > 0 ? 1 : 0.35,
                  }}
                >
                  <div>
                    <div style={{fontFamily: mono, fontSize: 26, fontWeight: 850, color: C.rust}}>
                      {row.op} {row.name}
                    </div>
                    <div style={{fontFamily: mono, fontSize: 20, color: C.ink, marginTop: 6}}>
                      Seq Scan → Sort（查询合法，余弦索引不提供此顺序）
                    </div>
                  </div>
                  <span style={{padding: '8px 16px', borderRadius: 10, background: C.rust, color: '#fff', fontSize: 21, fontWeight: 850, whiteSpace: 'nowrap'}}>
                    扫描后排序
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {costP > 0 && (
          <div
            style={{
              borderRadius: 16,
              background: C.amberSoft,
              border: `2px solid ${C.amber}`,
              padding: '16px 22px',
              fontSize: 24,
              fontWeight: 800,
              color: C.ink,
              textAlign: 'center',
              opacity: costP,
              transform: `translateY(${(1 - costP) * 12}px)`,
            }}
          >
            提示：即使符号配对，数据库平时仍按成本选择走索引还是顺序扫描
          </div>
        )}
      </div>
    </div>
  );
}

function ShotFrame({shot, design, globalFrame}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const caption = shot.cues.find(cue => cue.from <= frame && frame < cue.to)?.text;
  const headingSize = fittedSize(design.heading, 1744, 62, 50, 1.15);

  return (
    <LessonPaperWide
      frame={globalFrame + frame}
      fps={fps}
      shot={shot.id}
      lessonNumber={story.lessonNumber}
      totalShots={story.shots.length}
      section={design.section}
      accentRust={shot.id === 10}
      heading={<span style={{fontSize: headingSize}}>{design.heading}</span>}
      caption={caption}
    >
      <div style={{position: 'absolute', left: 88, top: 198, width: 1744, height: 682, display: 'flex', flexDirection: 'column', overflow: 'hidden'}}>
        {shot.id === 8 && <Shot08ScaleAndGuess frame={frame} fps={fps} shot={shot} />}
        {shot.id === 9 && <Shot09ThreeRankingsReveal frame={frame} fps={fps} />}
        {shot.id === 10 && <Shot10IndexAndExplain frame={frame} fps={fps} />}
      </div>
    </LessonPaperWide>
  );
}

export function Lesson17SampleAnimation() {
  const originOffset = timing.shots[0].from;
  return (
    <AbsoluteFill>
      {timing.shots.map(shot => {
        const design = story.shots.find(item => item.id === shot.id);
        return (
          <Sequence key={shot.id} from={shot.from - originOffset} durationInFrames={shot.length}>
            <ShotFrame shot={shot} design={design} globalFrame={shot.from} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
}
