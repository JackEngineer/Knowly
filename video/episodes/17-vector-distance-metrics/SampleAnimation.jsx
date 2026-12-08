import React from 'react';
import {AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import LessonPaper from '../06-tokens-and-context-window/scenes/LessonPaper';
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
  56: '离线附件',
  54: '回收站',
  53: '搜索笔记',
  52: '整理笔记',
  55: '30天清除',
  51: '创建笔记',
};

export const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));

export function fittedSize(text, width, height, preferred, lineHeight) {
  for (let size = preferred; size >= 16; size--) {
    const columns = Math.max(1, Math.floor(width / size));
    const lines = text.split(/\r?\n/u).reduce((sum, line) => sum + Math.max(1, Math.ceil([...line].length / columns)), 0);
    if (lines * size * lineHeight <= height) return size;
  }
  return 16;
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
        padding: '16px 22px',
        borderRadius: 16,
        background: C.amberSoft,
        border: `2px solid ${C.amber}`,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
        <span style={{fontSize: 27, fontWeight: 750, color: C.ink}}>先想一想，哪种方法会把 54 号推到第一？</span>
        <span style={{fontSize: 32, fontWeight: 800, fontFamily: mono, color: C.rust}}>{remain}s</span>
      </div>
      <div style={{height: 11, borderRadius: 6, background: '#efe0ae', overflow: 'hidden'}}>
        <div style={{width: `${ratio * 100}%`, height: '100%', background: C.rust, borderRadius: 6}} />
      </div>
    </div>
  );
}

/**
 * 第 08 镜：只把 54 号沿原方向拉长 3 倍 + 预测题 2（含 4 秒思考倒计时）
 */
export function Shot08ScaleAndGuess({frame, fps, shot, events}) {
  const ev = events || animEvents['8'] || {};
  const boardP = springProgress(frame, 0, fps);
  const stretchP = springProgress(frame, ev.stretch ?? 117, fps, {damping: 18, stiffness: 95, mass: 1.0});
  const keepP = springProgress(frame, ev.keepRest ?? 304, fps);
  const baseP = springProgress(frame, ev.baseScores ?? 402, fps);
  const guessP = springProgress(frame, ev.guess ?? 605, fps);

  // 真实余弦夹角：Q 水平偏上 -12°；56 号夹角 arccos(0.7105)=44.7°；54 号夹角 arccos(0.4421)=63.8°
  const ox = 150;
  const oy = 370;
  const unitR = 128;
  const qAng = -10 * (Math.PI / 180);
  const v56Ang = (-10 - 44.7) * (Math.PI / 180);
  const v54Ang = (-10 + 63.8) * (Math.PI / 180); // 向下展开，避开 56 号，画面更清爽
  // 重新调整原点在左中偏上，让 56 号向上、54 号向右下优雅展开
  const cx = 148;
  const cy = 228;
  const uR = 112;
  const qx = cx + uR * Math.cos(-0.18);
  const qy = cy + uR * Math.sin(-0.18);
  const x56 = cx + uR * Math.cos(-0.18 - 0.78);
  const y56 = cy + uR * Math.sin(-0.18 - 0.78);

  const scale54 = interpolate(stretchP, [0, 1], [1.0, 3.0]);
  const a54 = -0.18 + 0.56; // 视觉展开角（标注真实夹角 63.8°）
  const x54Base = cx + uR * Math.cos(a54);
  const y54Base = cy + uR * Math.sin(a54);
  const x54Now = cx + uR * scale54 * Math.cos(a54);
  const y54Now = cy + uR * scale54 * Math.sin(a54);

  const dot56 = NORM_BY_ID[56].dot_product.toFixed(2);
  const dot54 = NORM_BY_ID[54].dot_product.toFixed(2);

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 18, height: '100%'}}>
      {/* 1. 2D 向量几何示意图 */}
      <div
        style={{
          borderRadius: 20,
          background: C.card,
          border: `2px solid ${C.rule}`,
          padding: '18px 22px 14px',
          boxShadow: '0 8px 24px rgba(32, 60, 52, 0.06)',
          opacity: boardP,
          transform: `translateY(${(1 - boardP) * 18}px)`,
        }}
      >
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8}}>
          <span style={{fontSize: 25, fontWeight: 800, color: C.ink}}>对照模拟 · 沿原方向拉长 54 号</span>
          <span
            style={{
              fontFamily: mono,
              fontSize: 22,
              fontWeight: 750,
              padding: '4px 12px',
              borderRadius: 8,
              background: stretchP > 0.2 ? C.rustSoft : C.tealSoft,
              color: stretchP > 0.2 ? C.rust : C.teal,
            }}
          >
            54 号模长 = {scale54.toFixed(1)}
          </span>
        </div>

        <svg width={856} height={378} viewBox="0 0 856 378">
          <defs>
            <marker id="arrTeal" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">
              <path d="M0,1 L9,5 L0,9 Z" fill={C.teal} />
            </marker>
            <marker id="arrInk" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">
              <path d="M0,1 L9,5 L0,9 Z" fill="#2c5e52" />
            </marker>
            <marker id="arrRust" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">
              <path d="M0,1 L9,5 L0,9 Z" fill={C.rust} />
            </marker>
          </defs>

          {/* 坐标轴与单位圆 */}
          <line x1={30} y1={cy} x2={826} y2={cy} stroke="#dce4da" strokeWidth={1.5} strokeDasharray="6 6" />
          <line x1={cx} y1={24} x2={cx} y2={358} stroke="#dce4da" strokeWidth={1.5} strokeDasharray="6 6" />
          <circle cx={cx} cy={cy} r={uR} fill="rgba(23,104,92,0.04)" stroke={C.tealLine} strokeWidth={2} strokeDasharray="8 6" />
          <text x={cx - uR + 10} y={cy - uR + 22} fontSize={20} fill={C.muted} fontFamily={mono}>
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
              strokeWidth={1.8}
              strokeDasharray="6 8"
            />
          )}

          {/* 问句箭头 Q */}
          <line x1={cx} y1={cy} x2={qx} y2={qy} stroke={C.teal} strokeWidth={5} markerEnd="url(#arrTeal)" />
          <rect x={qx + 12} y={qy - 24} width={174} height={36} rx={8} fill={C.tealSoft} stroke={C.tealLine} />
          <text x={qx + 22} y={qy + 1} fontSize={21} fontWeight={750} fill={C.teal}>
            问句 Q（模长 1.0）
          </text>

          {/* 56 号箭头 */}
          <line x1={cx} y1={cy} x2={x56} y2={y56} stroke="#2c5e52" strokeWidth={5} markerEnd="url(#arrInk)" />
          <rect x={x56 + 12} y={y56 - 26} width={250} height={38} rx={8} fill="#eef5f1" stroke={C.tealLine} />
          <text x={x56 + 22} y={y56} fontSize={21} fontWeight={750} fill={C.ink}>
            #56 离线附件（模长 1.0）
          </text>

          {/* 54 号原 1.0 虚影端点 */}
          <circle cx={x54Base} cy={y54Base} r={6} fill={C.rust} opacity={0.45} />
          {stretchP > 0.1 && (
            <text x={x54Base - 24} y={y54Base + 30} fontSize={19} fill={C.muted} fontFamily={mono}>
              原 1.0
            </text>
          )}

          {/* 54 号拉长箭头 */}
          <line x1={cx} y1={cy} x2={x54Now} y2={y54Now} stroke={C.rust} strokeWidth={6} markerEnd="url(#arrRust)" />
          <rect
            x={Math.min(x54Now + 14, 530)}
            y={Math.min(y54Now - 24, 322)}
            width={308}
            height={42}
            rx={10}
            fill={C.rustSoft}
            stroke={C.rust}
            strokeWidth={2}
          />
          <text x={Math.min(x54Now + 26, 542)} y={Math.min(y54Now + 4, 350)} fontSize={22} fontWeight={800} fill={C.rust}>
            #54 回收站（每个分量 ×3）
          </text>

          {/* 夹角不变标注 */}
          {stretchP > 0.3 && (
            <g opacity={stretchP}>
              <rect x={548} y={36} width={284} height={46} rx={10} fill={C.amberSoft} stroke={C.amber} strokeWidth={2} />
              <text x={566} y={66} fontSize={22} fontWeight={750} fill={C.ink}>
                方向不变 · 夹角保持不变
              </text>
            </g>
          )}

          {/* 其余 5 段保持原样标注 */}
          {keepP > 0.05 && (
            <g opacity={keepP}>
              <rect x={548} y={96} width={284} height={44} rx={10} fill={C.tealSoft} stroke={C.tealLine} strokeWidth={1.5} />
              <text x={566} y={125} fontSize={21} fontWeight={700} fill={C.teal}>
                问句与另外 5 段保持 1.0
              </text>
            </g>
          )}

          {/* 原点 O */}
          <circle cx={cx} cy={cy} r={6} fill={C.ink} />
          <text x={cx - 28} y={cy + 26} fontSize={21} fontWeight={750} fill={C.ink} fontFamily={mono}>
            O
          </text>
        </svg>
      </div>

      {/* 2. 修改前的原始点积对比 */}
      {baseP > 0 && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 18,
            opacity: baseP,
            transform: `translateY(${(1 - baseP) * 16}px)`,
          }}
        >
          <div
            style={{
              borderRadius: 16,
              background: C.tealSoft,
              border: `2px solid ${C.tealLine}`,
              padding: '18px 22px',
            }}
          >
            <div style={{fontSize: 22, fontWeight: 700, color: C.teal}}>原第 1 名 · #56 离线附件</div>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 8}}>
              <span style={{fontSize: 23, color: C.muted}}>原始点积（模长 1.0）</span>
              <span style={{fontFamily: mono, fontSize: 40, fontWeight: 850, color: C.teal}}>{dot56}</span>
            </div>
          </div>

          <div
            style={{
              borderRadius: 16,
              background: C.rustSoft,
              border: `2px solid ${C.rust}`,
              padding: '18px 22px',
            }}
          >
            <div style={{fontSize: 22, fontWeight: 700, color: C.rust}}>原第 2 名 · #54 回收站（×3）</div>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 8}}>
              <span style={{fontSize: 23, color: C.muted}}>原始点积（现模长 3.0）</span>
              <span style={{fontFamily: mono, fontSize: 40, fontWeight: 850, color: C.rust}}>{dot54}</span>
            </div>
          </div>
        </div>
      )}

      {/* 3. 预测题三选一 + 4 秒倒计时 */}
      {guessP > 0 && (
        <div
          style={{
            borderRadius: 18,
            background: C.card,
            border: `2.5px solid ${C.ink}`,
            padding: '20px 24px',
            opacity: guessP,
            transform: `translateY(${(1 - guessP) * 18}px)`,
          }}
        >
          <div style={{fontSize: 26, fontWeight: 800, color: C.ink, marginBottom: 14}}>
            预测：哪种方法会把讲回收站的 54 号推到第 1？
          </div>
          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 14}}>
            {[
              {tag: 'A · Cosine', op: '<=>', sub: '比夹角'},
              {tag: 'B · Dot Product', op: '<#>', sub: '夹角 × 长度'},
              {tag: 'C · L2 欧氏', op: '<->', sub: '尖端直线距离'},
            ].map(opt => (
              <div
                key={opt.tag}
                style={{
                  borderRadius: 14,
                  background: C.paperWarm,
                  border: `2px solid ${C.rule}`,
                  padding: '14px 16px',
                  textAlign: 'center',
                }}
              >
                <div style={{fontSize: 23, fontWeight: 800, color: C.ink}}>{opt.tag}</div>
                <div style={{fontFamily: mono, fontSize: 26, fontWeight: 800, color: C.teal, margin: '4px 0'}}>{opt.op}</div>
                <div style={{fontSize: 20, color: C.muted}}>{opt.sub}</div>
              </div>
            ))}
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
  );
}

/**
 * 第 09 镜：三张榜同步揭晓（点积 #1 / 余弦 #2 / L2 #6）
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
      title: '点积 Dot',
      op: '<#>',
      badge: '54 号冲上 #1',
      formula: '0.44 × 3 = 1.33',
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
      badge: '54 号仍排 #2',
      formula: '方向不变 · 夹角不变',
      accent: C.teal,
      soft: C.tealSoft,
      progress: cosP,
      highlightDetail: cosP,
      ids: UNNORM_RANK.cosine,
      metricText: id => UNNORM_BY_ID[id].cosine_similarity.toFixed(2),
    },
    {
      key: 'l2',
      title: '欧氏 L2',
      op: '<->',
      badge: '54 号跌到 #6',
      formula: '距离 1.06 → 2.71',
      accent: '#7a3b2e',
      soft: '#f5e8e2',
      progress: l2P,
      highlightDetail: l2P,
      ids: UNNORM_RANK.l2,
      metricText: id => UNNORM_BY_ID[id].l2_distance.toFixed(2),
    },
  ];

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 18, height: '100%'}}>
      {/* 揭晓横幅 */}
      <div
        style={{
          borderRadius: 18,
          background: C.rust,
          color: '#fff',
          padding: '18px 26px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          opacity: dotP,
          transform: `translateY(${(1 - dotP) * 16}px)`,
        }}
      >
        <span style={{fontSize: 32, fontWeight: 850}}>答案：是点积（Dot Product）</span>
        <span style={{fontFamily: mono, fontSize: 25, fontWeight: 750, background: 'rgba(255,255,255,0.18)', padding: '6px 14px', borderRadius: 10}}>
          #54: 1.33 &gt; #56: 0.71
        </span>
      </div>

      {/* 三张并列榜单 */}
      <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16, flex: 1}}>
        {columns.map(col => (
          <div
            key={col.key}
            style={{
              borderRadius: 18,
              background: C.card,
              border: `2.5px solid ${col.progress > 0.1 ? col.accent : C.rule}`,
              padding: '16px 14px',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              opacity: col.progress > 0 ? col.progress : 0.16,
              transform: `translateY(${(1 - col.progress) * 20}px)`,
            }}
          >
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
              <span style={{fontSize: 24, fontWeight: 850, color: col.accent}}>{col.title}</span>
              <span style={{fontFamily: mono, fontSize: 21, fontWeight: 800, color: C.ink, background: col.soft, padding: '2px 8px', borderRadius: 6}}>
                {col.op}
              </span>
            </div>

            <div
              style={{
                borderRadius: 10,
                background: col.soft,
                color: col.accent,
                fontSize: 21,
                fontWeight: 800,
                textAlign: 'center',
                padding: '8px 6px',
              }}
            >
              {col.badge}
            </div>

            <div style={{fontFamily: mono, fontSize: 18, color: C.muted, textAlign: 'center', marginBottom: 4}}>
              {col.formula}
            </div>

            <div style={{display: 'flex', flexDirection: 'column', gap: 9, flex: 1}}>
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
                      padding: '11px 12px',
                      borderRadius: 12,
                      background: is54 ? col.accent : is56 ? C.tealSoft : C.paperWarm,
                      color: is54 ? '#fff' : C.ink,
                      border: is54 ? `2px solid ${col.accent}` : is56 ? `1.5px solid ${C.tealLine}` : `1px solid ${C.rule}`,
                      transform: is54 ? `scale(${1 + 0.03 * col.highlightDetail})` : 'none',
                    }}
                  >
                    <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
                      <span
                        style={{
                          fontFamily: mono,
                          fontSize: 20,
                          fontWeight: 850,
                          width: 28,
                          color: is54 ? C.amber : C.muted,
                        }}
                      >
                        #{idx + 1}
                      </span>
                      <div>
                        <div style={{fontSize: 21, fontWeight: is54 || is56 ? 800 : 650}}>
                          {id} {SHORT_LABEL[id]}
                        </div>
                      </div>
                    </div>
                    <span
                      style={{
                        fontFamily: mono,
                        fontSize: 20,
                        fontWeight: 800,
                        color: is54 ? '#fff' : is56 ? C.teal : C.muted,
                      }}
                    >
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
            borderRadius: 18,
            background: C.codeBg,
            color: C.codeText,
            padding: '18px 24px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            opacity: sumP,
            transform: `translateY(${(1 - sumP) * 16}px)`,
          }}
        >
          <span style={{fontSize: 25, fontWeight: 750}}>只拉长同一根 54 号箭头</span>
          <div style={{display: 'flex', gap: 14, fontFamily: mono, fontSize: 24, fontWeight: 850}}>
            <span style={{background: '#28453b', color: '#95c9b4', padding: '6px 14px', borderRadius: 10}}>余弦 第2</span>
            <span style={{background: C.rust, color: '#fff', padding: '6px 14px', borderRadius: 10}}>点积 第1</span>
            <span style={{background: '#4a3228', color: C.amber, padding: '6px 14px', borderRadius: 10}}>欧氏 第6</span>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * 第 10 镜：HNSW 索引与 EXPLAIN 执行计划实测（默认 vs 避开顺序扫描）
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
    <div style={{display: 'flex', flexDirection: 'column', gap: 16, height: '100%'}}>
      {/* 1. HNSW 定义与 WeKnora 余弦索引 */}
      <div
        style={{
          borderRadius: 18,
          background: C.codeBg,
          color: C.codeText,
          padding: '20px 24px',
          border: `2px solid ${C.teal}`,
          opacity: hnswP,
          transform: `translateY(${(1 - hnswP) * 16}px)`,
        }}
      >
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10}}>
          <span style={{fontSize: 26, fontWeight: 800, color: '#95c9b4'}}>HNSW · 分层可导航小世界图</span>
          <span style={{fontSize: 21, padding: '4px 12px', borderRadius: 8, background: '#28453b', color: C.amber, fontWeight: 700}}>
            近似近邻索引
          </span>
        </div>
        <div style={{fontSize: 22, color: '#cfe0d8', marginBottom: 12}}>
          WeKnora 为表内 1024 维向量建了余弦索引（表共 54 条 1024 维记录）：
        </div>
        <div
          style={{
            fontFamily: mono,
            fontSize: 22,
            lineHeight: 1.5,
            background: '#13201c',
            padding: '12px 16px',
            borderRadius: 12,
            opacity: idxP > 0 ? 1 : 0.45,
          }}
        >
          <span style={{color: '#95c9b4'}}>CREATE INDEX</span> embeddings_embedding_idx_1024{'\n'}
          <span style={{color: '#95c9b4'}}>USING hnsw</span> ((embedding::halfvec(1024)){' '}
          <span style={{background: idxP > 0.2 ? C.teal : 'transparent', color: '#fff', padding: '2px 8px', borderRadius: 6, fontWeight: 800}}>
            halfvec_cosine_ops
          </span>
          ){'\n'}
          <span style={{color: '#95c9b4'}}>WHERE</span> (dimension = 1024);
        </div>
      </div>

      {/* 2. 原设置（enable_seqscan = on） */}
      {defP > 0 && (
        <div
          style={{
            borderRadius: 16,
            background: C.card,
            border: `2px solid ${C.rule}`,
            padding: '16px 22px',
            opacity: defP,
            transform: `translateY(${(1 - defP) * 16}px)`,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10}}>
            <span style={{fontSize: 24, fontWeight: 800, color: C.ink}}>EXPLAIN · 原设置（54 条记录，按成本规划）</span>
            <span style={{fontFamily: mono, fontSize: 20, color: C.muted}}>enable_seqscan = on</span>
          </div>
          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12}}>
            {[
              {op: '<=> 余弦', plan: 'Seq Scan → Sort'},
              {op: '<#> 负内积', plan: 'Seq Scan → Sort'},
              {op: '<-> 欧氏', plan: 'Seq Scan → Sort'},
            ].map(item => (
              <div
                key={item.op}
                style={{
                  borderRadius: 12,
                  background: C.paperWarm,
                  padding: '12px 14px',
                  textAlign: 'center',
                  border: `1.5px solid ${C.rule}`,
                }}
              >
                <div style={{fontFamily: mono, fontSize: 22, fontWeight: 800, color: C.ink}}>{item.op}</div>
                <div style={{fontFamily: mono, fontSize: 19, color: C.muted, marginTop: 4}}>{item.plan}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. 避开顺序扫描后的 EXPLAIN 对照 */}
      {offP > 0 && (
        <div
          style={{
            borderRadius: 18,
            background: C.card,
            border: `2.5px solid ${C.ink}`,
            padding: '18px 22px',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            opacity: offP,
            transform: `translateY(${(1 - offP) * 18}px)`,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontSize: 25, fontWeight: 850, color: C.ink}}>EXPLAIN · 尽量避开顺序扫描（取前 3 条）</span>
            <span style={{fontFamily: mono, fontSize: 20, fontWeight: 750, color: C.teal, background: C.tealSoft, padding: '3px 10px', borderRadius: 8}}>
              enable_seqscan = off
            </span>
          </div>

          {/* <=> 命中 */}
          <div
            style={{
              borderRadius: 14,
              background: cosHitP > 0.1 ? C.tealSoft : C.paperWarm,
              border: `2px solid ${cosHitP > 0.1 ? C.teal : C.rule}`,
              padding: '14px 18px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              opacity: cosHitP > 0 ? 1 : 0.45,
            }}
          >
            <div>
              <div style={{fontFamily: mono, fontSize: 25, fontWeight: 850, color: C.teal}}>{'<=>'} 余弦距离</div>
              <div style={{fontFamily: mono, fontSize: 20, color: C.ink, marginTop: 4}}>
                Index Scan using embeddings_embedding_idx_1024
              </div>
            </div>
            <span style={{padding: '6px 14px', borderRadius: 10, background: C.teal, color: '#fff', fontSize: 22, fontWeight: 800}}>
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
                borderRadius: 14,
                background: misP > 0.1 ? C.rustSoft : C.paperWarm,
                border: `2px solid ${misP > 0.1 ? C.rust : C.rule}`,
                padding: '14px 18px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                opacity: misP > 0 ? 1 : 0.35,
              }}
            >
              <div>
                <div style={{fontFamily: mono, fontSize: 25, fontWeight: 850, color: C.rust}}>
                  {row.op} {row.name}
                </div>
                <div style={{fontFamily: mono, fontSize: 20, color: C.ink, marginTop: 4}}>
                  Seq Scan on embeddings → Sort（查询合法，索引不匹配）
                </div>
              </div>
              <span style={{padding: '6px 14px', borderRadius: 10, background: C.rust, color: '#fff', fontSize: 21, fontWeight: 800}}>
                扫描后排序
              </span>
            </div>
          ))}
        </div>
      )}

      {/* 4. 成本决定提示 */}
      {costP > 0 && (
        <div
          style={{
            borderRadius: 14,
            background: C.amberSoft,
            border: `2px solid ${C.amber}`,
            padding: '14px 20px',
            fontSize: 24,
            fontWeight: 750,
            color: C.ink,
            textAlign: 'center',
            opacity: costP,
            transform: `translateY(${(1 - costP) * 12}px)`,
          }}
        >
          提示：即使符号配对，数据库平时仍按成本决定走索引还是顺序扫描
        </div>
      )}
    </div>
  );
}

function ShotFrame({shot, design, globalFrame}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const caption = shot.cues.find(cue => cue.from <= frame && frame < cue.to)?.text;
  const headingSize = fittedSize(design.heading, 914, 90, 72, 1.1);

  return (
    <LessonPaper
      frame={globalFrame + frame}
      fps={fps}
      shot={shot.id}
      lessonNumber={story.lessonNumber}
      totalShots={story.shots.length}
      section={design.section}
      heading={<span style={{fontSize: headingSize}}>{design.heading}</span>}
      caption={caption}
    >
      <div style={{position: 'absolute', left: 88, top: 386, width: 904, height: 1170, display: 'flex', flexDirection: 'column', overflow: 'hidden'}}>
        {shot.id === 8 && <Shot08ScaleAndGuess frame={frame} fps={fps} shot={shot} />}
        {shot.id === 9 && <Shot09ThreeRankingsReveal frame={frame} fps={fps} />}
        {shot.id === 10 && <Shot10IndexAndExplain frame={frame} fps={fps} />}
      </div>
    </LessonPaper>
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
