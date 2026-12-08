import React from 'react';
import {AbsoluteFill, Sequence, useCurrentFrame, useVideoConfig} from 'remotion';
import LessonPaperWide from '../../lesson/LessonPaperWide';
import evidence from '../../../lessons/19-hnsw-index/实验/实验回读.json';
import story from './story.json';
import fullTiming from './full-build/timing.json';
import fullAnimEvents from './full-build/animation-events.json';
import {C, HighlightSpan, clamp, mono, springProgress} from './MotionWidgets';

const BENCH = evidence.benchmark;
const EXACT = BENCH.exact_baseline;
const CFGS = Object.fromEntries(BENCH.hnsw_configs.map(c => [c.label, c]));
const MEM = BENCH.maintenance_work_mem_test;

/** 第 01 镜：0 秒高能反差钩子（参数翻倍反而更慢） */
function Shot01Hook({frame, fps, events}) {
  const pStart = springProgress(frame, events.hookStart, fps);
  const pDouble = springProgress(frame, events.doubleParam, fps);
  const pBuild = springProgress(frame, events.buildSlow, fps);
  const pQuery = springProgress(frame, events.querySlow, fps);
  const pRecall = springProgress(frame, events.recallTiny, fps);
  const pReal = springProgress(frame, events.realBench, fps);
  const pScale = springProgress(frame, events.benchScale, fps);

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 18, height: '100%'}}>
      {/* 顶部参数翻倍对比条 */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr auto 1fr',
          alignItems: 'center',
          gap: 20,
          opacity: pStart,
          transform: `translateY(${(1 - pStart) * 14}px)`,
        }}
      >
        <div
          style={{
            borderRadius: 18,
            background: C.tealSoft,
            border: `2.5px solid ${C.teal}`,
            padding: '16px 24px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span style={{fontSize: 22, fontWeight: 850, color: C.teal}}>默认配置</span>
          <span style={{fontFamily: mono, fontSize: 26, fontWeight: 900, color: C.ink}}>
            m = 16 · ef_c = 64
          </span>
        </div>

        <div
          style={{
            fontFamily: mono,
            fontSize: 28,
            fontWeight: 950,
            color: C.rust,
            background: C.rustSoft,
            border: `2.5px solid ${C.rust}`,
            borderRadius: 99,
            padding: '8px 20px',
            opacity: pDouble,
            transform: `scale(${0.75 + 0.25 * pDouble})`,
          }}
        >
          参数 ×2 →
        </div>

        <div
          style={{
            borderRadius: 18,
            background: C.rustSoft,
            border: `3px solid ${C.rust}`,
            padding: '16px 24px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            opacity: pDouble,
            transform: `translateX(${(1 - pDouble) * -28}px)`,
          }}
        >
          <span style={{fontSize: 22, fontWeight: 850, color: C.rust}}>盲目翻倍</span>
          <span style={{fontFamily: mono, fontSize: 26, fontWeight: 900, color: C.rust}}>
            m = 32 · ef_c = 128
          </span>
        </div>
      </div>

      {/* 中间三枚强对比实测冲击卡 */}
      <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 22, flex: 1}}>
        {/* 卡片 1：建索引慢 2.87x */}
        <div
          style={{
            borderRadius: 22,
            background: C.card,
            border: `3px solid ${C.rust}`,
            padding: '24px 26px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: pBuild,
            transform: `translateY(${(1 - pBuild) * 24}px)`,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontSize: 24, fontWeight: 850, color: C.ink}}>建索引耗时</span>
            <span style={{fontFamily: mono, fontSize: 22, fontWeight: 900, background: C.rust, color: '#fff', padding: '4px 12px', borderRadius: 10}}>
              慢 2.87×
            </span>
          </div>
          <div style={{fontFamily: mono, fontSize: 64, fontWeight: 950, color: C.rust, lineHeight: 1.05}}>
            {(6.21 + (17.81 - 6.21) * pBuild).toFixed(2)}s
          </div>
          <div style={{display: 'flex', flexDirection: 'column', gap: 10}}>
            <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
              <span style={{fontFamily: mono, fontSize: 18, color: C.muted, width: 62}}>m=16</span>
              <div style={{height: 16, width: '32%', background: C.teal, borderRadius: 6}} />
              <span style={{fontFamily: mono, fontSize: 18, fontWeight: 800, color: C.teal}}>6.21s</span>
            </div>
            <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
              <span style={{fontFamily: mono, fontSize: 18, color: C.rust, width: 62, fontWeight: 800}}>m=32</span>
              <div style={{height: 18, width: `${92 * pBuild}%`, background: C.rust, borderRadius: 6}} />
            </div>
          </div>
        </div>

        {/* 卡片 2：查询反慢 +62% */}
        <div
          style={{
            borderRadius: 22,
            background: C.card,
            border: `3px solid ${C.rust}`,
            padding: '24px 26px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: pQuery,
            transform: `translateY(${(1 - pQuery) * 24}px)`,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontSize: 24, fontWeight: 850, color: C.ink}}>查询中位延迟</span>
            <span style={{fontFamily: mono, fontSize: 22, fontWeight: 900, background: C.rust, color: '#fff', padding: '4px 12px', borderRadius: 10}}>
              反慢 +62%
            </span>
          </div>
          <div style={{fontFamily: mono, fontSize: 60, fontWeight: 950, color: C.rust, lineHeight: 1.05}}>
            {(0.180 + (0.292 - 0.180) * pQuery).toFixed(3)}ms
          </div>
          <div style={{display: 'flex', flexDirection: 'column', gap: 10}}>
            <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
              <span style={{fontFamily: mono, fontSize: 18, color: C.muted, width: 62}}>m=16</span>
              <div style={{height: 16, width: '56%', background: C.teal, borderRadius: 6}} />
              <span style={{fontFamily: mono, fontSize: 18, fontWeight: 800, color: C.teal}}>0.180ms</span>
            </div>
            <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
              <span style={{fontFamily: mono, fontSize: 18, color: C.rust, width: 62, fontWeight: 800}}>m=32</span>
              <div style={{height: 18, width: `${92 * pQuery}%`, background: C.rust, borderRadius: 6}} />
            </div>
          </div>
        </div>

        {/* 卡片 3：召回仅 +0.3% */}
        <div
          style={{
            borderRadius: 22,
            background: C.card,
            border: `3px solid ${C.teal}`,
            padding: '24px 26px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: pRecall,
            transform: `translateY(${(1 - pRecall) * 24}px)`,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontSize: 24, fontWeight: 850, color: C.ink}}>Recall@10 增益</span>
            <span style={{fontFamily: mono, fontSize: 22, fontWeight: 900, background: C.amber, color: C.ink, padding: '4px 12px', borderRadius: 10}}>
              仅 +0.3%
            </span>
          </div>
          <div style={{fontFamily: mono, fontSize: 64, fontWeight: 950, color: C.teal, lineHeight: 1.05}}>
            +{(0.3 * pRecall).toFixed(1)}%
          </div>
          <div style={{fontSize: 21, fontWeight: 750, color: C.muted, lineHeight: 1.45}}>
            从 <span style={{fontFamily: mono, fontWeight: 900, color: C.teal}}>99.7%</span> 到{' '}
            <span style={{fontFamily: mono, fontWeight: 900, color: C.ink}}>100.0%</span>
            <br />
            花 3 倍建图代价换 0.3% 收益
          </div>
        </div>
      </div>

      {/* 底部真实环境封印条 */}
      <div
        style={{
          borderRadius: 16,
          background: C.codeBg,
          color: C.codeText,
          padding: '15px 26px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          opacity: pReal,
          transform: `translateY(${(1 - pReal) * 14}px)`,
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
          <span style={{background: C.amber, color: C.ink, fontWeight: 900, fontSize: 19, padding: '4px 12px', borderRadius: 8}}>
            非云评测 · 本机实测
          </span>
          <span style={{fontFamily: mono, fontSize: 21, color: '#cfe9dc'}}>
            PostgreSQL 17.11 + pgvector 0.8.4
          </span>
        </div>
        <span
          style={{
            fontFamily: mono,
            fontSize: 21,
            fontWeight: 800,
            color: C.amber,
            opacity: pScale,
          }}
        >
          20,000 × 1024d halfvec · 30 次真实查询
        </span>
      </div>
    </div>
  );
}

/** 第 02 镜：HNSW 四层立体路网（等轴测多层小世界图 + 探针下钻） */
function Shot02Layers({frame, fps, events}) {
  const pWhy = springProgress(frame, events.whyFast, fps);
  const pOne = springProgress(frame, events.oneSentence, fps);
  const pName = springProgress(frame, events.hnswName, fps);
  const pTransit = springProgress(frame, events.transit, fps);
  const pM16 = springProgress(frame, events.m16Example, fps);
  const pL3 = springProgress(frame, events.layer3, fps);
  const pJump = springProgress(frame, events.jumpRegion, fps);
  const pL21 = springProgress(frame, events.layer21, fps);
  const pNarrow = springProgress(frame, events.narrowDown, fps);
  const pL0 = springProgress(frame, events.layer0, fps);

  const layers = [
    {id: 3, y: 70, label: 'Layer 3 · 高铁枢纽', nodes: '~5 节点', color: C.rust, active: pL3, count: 5},
    {id: 2, y: 205, label: 'Layer 2 · 城际快线', nodes: '~78 节点', color: '#c47b19', active: pL21, count: 10},
    {id: 1, y: 340, label: 'Layer 1 · 市内地铁', nodes: '~1,250 节点', color: C.teal, active: pNarrow, count: 16},
    {id: 0, y: 475, label: 'Layer 0 · 街道步行', nodes: '20,000 全量', color: C.ink, active: pL0, count: 24},
  ];

  return (
    <div style={{display: 'grid', gridTemplateColumns: '1.25fr 0.75fr', gap: 26, height: '100%'}}>
      {/* 左：等轴测四层立体小世界图 SVG */}
      <div
        style={{
          borderRadius: 22,
          background: C.card,
          border: `2.5px solid ${C.rule}`,
          padding: '18px 22px',
          position: 'relative',
          opacity: pWhy,
        }}
      >
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4}}>
          <span style={{fontFamily: mono, fontSize: 20, fontWeight: 900, color: C.teal}}>
            {pM16 > 0.2 ? 'm = 16 · 20,000 条向量分层模型 (mL = 1/ln16)' : 'HNSW 多层小世界图结构'}
          </span>
          <span
            style={{
              fontFamily: mono,
              fontSize: 20,
              fontWeight: 900,
              background: C.teal,
              color: '#fff',
              padding: '4px 14px',
              borderRadius: 99,
            }}
          >
            比全表快 145×
          </span>
        </div>

        <svg viewBox="0 0 980 600" width="100%" height="585" style={{display: 'block'}}>
          {/* 四层平行四边形平面 */}
          {layers.map((ly, idx) => {
            const op = idx === 0 ? Math.max(0.25, pTransit) : Math.max(0.25, pTransit);
            const hl = ly.active;
            const pts = Array.from({length: ly.count}, (_, i) => {
              const col = i % Math.ceil(Math.sqrt(ly.count * 2));
              const row = Math.floor(i / Math.ceil(Math.sqrt(ly.count * 2)));
              const cols = Math.ceil(Math.sqrt(ly.count * 2));
              const rows = Math.max(1, Math.ceil(ly.count / cols));
              const rx = (col + 0.5) / cols;
              const ry = (row + 0.5) / rows;
              const x = 140 + rx * 560 - ry * 75;
              const y = ly.y + 18 + ry * 62;
              return {x, y};
            });
            return (
              <g key={ly.id} opacity={op}>
                <polygon
                  points={`120,${ly.y} 740,${ly.y} 650,${ly.y + 92} 30,${ly.y + 92}`}
                  fill={hl > 0.3 ? (ly.id === 3 ? '#fdeee8' : ly.id === 0 ? '#e3f0ea' : '#f7f4e8') : C.paperWarm}
                  stroke={hl > 0.3 ? ly.color : C.rule}
                  strokeWidth={hl > 0.3 ? 3 : 2}
                />
                {/* 层内边 */}
                {pts.slice(0, -1).map((pt, i) => (
                  <line
                    key={i}
                    x1={pt.x}
                    y1={pt.y}
                    x2={pts[i + 1].x}
                    y2={pts[i + 1].y}
                    stroke={ly.color}
                    strokeOpacity={hl > 0.2 ? 0.35 : 0.14}
                    strokeWidth={ly.id === 3 ? 2.5 : 1.5}
                  />
                ))}
                {/* 层内节点 */}
                {pts.map((pt, i) => (
                  <circle
                    key={i}
                    cx={pt.x}
                    cy={pt.y}
                    r={ly.id === 3 ? 8 : ly.id === 2 ? 6 : 4.5}
                    fill={hl > 0.2 ? ly.color : '#9eb1a7'}
                    opacity={0.45 + 0.55 * hl}
                  />
                ))}
                {/* 右侧标签 */}
                <text x="760" y={ly.y + 40} fontSize="22" fontWeight="850" fill={hl > 0.2 ? ly.color : C.muted}>
                  {ly.label}
                </text>
                <text x="760" y={ly.y + 70} fontSize="20" fontWeight="800" fontFamily={mono} fill={C.ink}>
                  {ly.nodes}
                </text>
              </g>
            );
          })}

          {/* 探针跨层跳跃轨迹 */}
          {pJump > 0.05 && (
            <path
              d="M 185 112 L 545 112"
              fill="none"
              stroke={C.rust}
              strokeWidth="5"
              strokeDasharray="360"
              strokeDashoffset={360 * (1 - pJump)}
              strokeLinecap="round"
            />
          )}
          {pL21 > 0.05 && (
            <path
              d="M 545 112 L 545 245 L 440 258"
              fill="none"
              stroke="#c47b19"
              strokeWidth="4.5"
              strokeDasharray="280"
              strokeDashoffset={280 * (1 - pL21)}
              strokeLinecap="round"
            />
          )}
          {pNarrow > 0.05 && (
            <path
              d="M 440 258 L 440 385 L 485 396"
              fill="none"
              stroke={C.teal}
              strokeWidth="4.5"
              strokeDasharray="220"
              strokeDashoffset={220 * (1 - pNarrow)}
              strokeLinecap="round"
            />
          )}
          {pL0 > 0.05 && (
            <g>
              <path
                d="M 485 396 L 485 522 L 516 530"
                fill="none"
                stroke={C.teal}
                strokeWidth="5"
                strokeDasharray="180"
                strokeDashoffset={180 * (1 - pL0)}
                strokeLinecap="round"
              />
              <circle cx="516" cy="530" r={10 + 4 * pL0} fill={C.amber} stroke={C.ink} strokeWidth="3.5" />
              <text x="536" y="538" fontSize="22" fontWeight="900" fill={C.rust}>
                ★ 命中目标近邻
              </text>
            </g>
          )}
        </svg>
      </div>

      {/* 右：概念定义 + 核心要点 */}
      <div style={{display: 'flex', flexDirection: 'column', gap: 18}}>
        <div
          style={{
            borderRadius: 20,
            background: C.tealSoft,
            border: `2.5px solid ${C.teal}`,
            padding: '22px 24px',
            opacity: pOne,
            transform: `translateY(${(1 - pOne) * 18}px)`,
          }}
        >
          <div style={{fontFamily: mono, fontSize: 19, fontWeight: 850, color: C.teal, marginBottom: 8}}>
            一句话答：HNSW 是什么？
          </div>
          <div style={{fontSize: 28, fontWeight: 900, color: C.ink, lineHeight: 1.35, opacity: pName}}>
            分层可导航小世界图
          </div>
          <div style={{fontFamily: mono, fontSize: 17, color: C.muted, marginTop: 6, opacity: pName}}>
            Hierarchical Navigable Small World
          </div>
        </div>

        <div
          style={{
            borderRadius: 20,
            background: C.card,
            border: `2.5px solid ${C.rule}`,
            padding: '22px 24px',
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: pTransit,
          }}
        >
          <div style={{fontSize: 23, fontWeight: 850, color: C.ink}}>三步跳表式下钻</div>
          <div style={{display: 'flex', flexDirection: 'column', gap: 14}}>
            <div style={{padding: '12px 16px', borderRadius: 12, background: pL3 > 0.2 ? C.rustSoft : C.paperWarm, borderLeft: `5px solid ${C.rust}`}}>
              <div style={{fontSize: 20, fontWeight: 850, color: C.rust}}>1. 顶层高铁跨城大跳</div>
              <div style={{fontSize: 18, color: C.ink, marginTop: 4}}>仅 5 个枢纽节点，一步跳过 99% 无关区域</div>
            </div>
            <div style={{padding: '12px 16px', borderRadius: 12, background: pL21 > 0.2 ? C.amberSoft : C.paperWarm, borderLeft: '5px solid #c47b19'}}>
              <div style={{fontSize: 20, fontWeight: 850, color: '#9c5f0e'}}>2. 中层地铁逐层收圈</div>
              <div style={{fontSize: 18, color: C.ink, marginTop: 4}}>78 → 1,250 个节点，迅速逼近目标簇</div>
            </div>
            <div style={{padding: '12px 16px', borderRadius: 12, background: pL0 > 0.2 ? C.tealSoft : C.paperWarm, borderLeft: `5px solid ${C.teal}`}}>
              <div style={{fontSize: 20, fontWeight: 850, color: C.teal}}>3. 底层步行精搜近邻</div>
              <div style={{fontSize: 18, color: C.ink, marginTop: 4}}>只在目标小片区内算距离，无需扫全表</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** 第 03 镜：硬核执行计划对比（180,576 页 vs 1,048 页） */
function Shot03Buffers({frame, fps, events}) {
  const pIntro = springProgress(frame, events.planIntro, fps);
  const pEnv = springProgress(frame, events.pgEnv, fps);
  const pSeqB = springProgress(frame, events.seqBlocks, fps);
  const pSeqM = springProgress(frame, events.seqMs, fps);
  const pHnswB = springProgress(frame, events.hnswBlocks, fps);
  const pCut = springProgress(frame, events.cutIo, fps);
  const pHnswM = springProgress(frame, events.hnswMs, fps);

  const totalCells = 96; // 12 × 8 网格
  const seqLit = Math.round(totalCells * pSeqB);

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 18, height: '100%'}}>
      {/* 顶部终端条 */}
      <div
        style={{
          borderRadius: 14,
          background: C.codeBg,
          color: C.codeText,
          padding: '12px 22px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          opacity: pIntro,
        }}
      >
        <span style={{fontFamily: mono, fontSize: 22, fontWeight: 850, color: C.amber}}>
          EXPLAIN (ANALYZE, BUFFERS) · 20,000 × 1024d halfvec
        </span>
        <span style={{fontFamily: mono, fontSize: 19, color: '#9cd3bc', opacity: pEnv}}>
          PostgreSQL 17.11 · pgvector 0.8.4
        </span>
      </div>

      {/* 左右双分屏数据页热力矩阵 */}
      <div style={{display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 22, flex: 1, alignItems: 'stretch'}}>
        {/* 左：精确全表扫描 */}
        <div
          style={{
            borderRadius: 22,
            background: C.card,
            border: `3px solid ${C.rust}`,
            padding: '22px 24px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: pSeqB,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontSize: 24, fontWeight: 900, color: C.rust}}>Seq Scan · 精确全表扫描</span>
            <span style={{fontFamily: mono, fontSize: 20, fontWeight: 800, color: C.rust}}>100% 硬盘/缓存硬读</span>
          </div>

          <div style={{display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 6, margin: '10px 0'}}>
            {Array.from({length: totalCells}, (_, i) => (
              <div
                key={i}
                style={{
                  height: 22,
                  borderRadius: 4,
                  background: i < seqLit ? C.rust : '#ebdfd8',
                  opacity: i < seqLit ? 0.85 : 0.4,
                }}
              />
            ))}
          </div>

          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderTop: `2px solid ${C.rule}`, paddingTop: 14}}>
            <div>
              <div style={{fontSize: 18, color: C.muted, fontWeight: 700}}>每次查询读页（Blocks）</div>
              <div style={{fontFamily: mono, fontSize: 44, fontWeight: 950, color: C.rust}}>
                {Math.round(EXACT.median_buffers_blocks * pSeqB).toLocaleString()}
              </div>
            </div>
            <div style={{textAlign: 'right', opacity: pSeqM}}>
              <div style={{fontSize: 18, color: C.muted, fontWeight: 700}}>中位耗时</div>
              <div style={{fontFamily: mono, fontSize: 40, fontWeight: 950, color: C.ink}}>
                26.14 ms
              </div>
            </div>
          </div>
        </div>

        {/* 中央砍页冲击徽章 */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 14,
            opacity: pCut,
            transform: `scale(${0.7 + 0.3 * pCut})`,
          }}
        >
          <div
            style={{
              background: C.teal,
              color: '#fff',
              borderRadius: 20,
              padding: '18px 20px',
              textAlign: 'center',
              boxShadow: '0 8px 20px rgba(23,104,92,0.22)',
            }}
          >
            <div style={{fontSize: 18, fontWeight: 800, opacity: 0.9}}>读页直砍</div>
            <div style={{fontFamily: mono, fontSize: 38, fontWeight: 950, marginTop: 4}}>-99.4%</div>
          </div>
          <div
            style={{
              background: C.amber,
              color: C.ink,
              borderRadius: 16,
              padding: '12px 18px',
              textAlign: 'center',
              opacity: pHnswM,
            }}
          >
            <div style={{fontSize: 17, fontWeight: 850}}>实测加速</div>
            <div style={{fontFamily: mono, fontSize: 34, fontWeight: 950}}>145.2×</div>
          </div>
        </div>

        {/* 右：HNSW 索引扫描 */}
        <div
          style={{
            borderRadius: 22,
            background: C.card,
            border: `3px solid ${C.teal}`,
            padding: '22px 24px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: pHnswB,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontSize: 24, fontWeight: 900, color: C.teal}}>HNSW Index · m=16, ef_c=64</span>
            <span style={{fontFamily: mono, fontSize: 20, fontWeight: 800, color: C.teal}}>仅读 0.58%</span>
          </div>

          <div style={{display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 6, margin: '10px 0'}}>
            {Array.from({length: totalCells}, (_, i) => {
              const hit = i === 41 || i === 42;
              return (
                <div
                  key={i}
                  style={{
                    height: 22,
                    borderRadius: 4,
                    background: hit ? C.teal : '#e8efe9',
                    border: hit ? `2px solid ${C.ink}` : 'none',
                  }}
                />
              );
            })}
          </div>

          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderTop: `2px solid ${C.rule}`, paddingTop: 14}}>
            <div>
              <div style={{fontSize: 18, color: C.muted, fontWeight: 700}}>每次查询读页（Blocks）</div>
              <div style={{fontFamily: mono, fontSize: 44, fontWeight: 950, color: C.teal}}>
                {Math.round(CFGS.m16_efc64.median_buffers_blocks * pHnswB).toLocaleString()}
              </div>
            </div>
            <div style={{textAlign: 'right', opacity: pHnswM}}>
              <div style={{fontSize: 18, color: C.muted, fontWeight: 700}}>中位耗时</div>
              <div style={{fontFamily: mono, fontSize: 40, fontWeight: 950, color: C.teal}}>
                0.180 ms
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** 第 04 镜：建图双参数机制（m 与 ef_construction） */
function Shot04Params({frame, fps, events}) {
  const pHow = springProgress(frame, events.howChoose, fps);
  const pM = springProgress(frame, events.mRole, fps);
  const pEfc = springProgress(frame, events.efcRole, fps);
  const pFixed = springProgress(frame, events.fixedEf, fps);
  const pFour = springProgress(frame, events.fourConfigs, fps);

  const edgeCount = Math.max(4, Math.round(4 + 12 * pM));

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 18, height: '100%'}}>
      {/* 顶部 SQL 语法条 */}
      <div
        style={{
          borderRadius: 16,
          background: C.codeBg,
          color: C.codeText,
          padding: '16px 26px',
          fontFamily: mono,
          fontSize: 23,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          opacity: pHow,
        }}
      >
        <span>
          CREATE INDEX USING hnsw ... WITH (<span style={{color: C.amber, fontWeight: 900}}>m = ?</span>,{' '}
          <span style={{color: '#7ef0c7', fontWeight: 900}}>ef_construction = ?</span>);
        </span>
        <span
          style={{
            background: C.teal,
            color: '#fff',
            padding: '6px 16px',
            borderRadius: 99,
            fontSize: 19,
            fontWeight: 900,
            opacity: pFixed,
          }}
        >
          固定查询 ef_search = 40
        </span>
      </div>

      {/* 中间双物理演示卡片 */}
      <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, flex: 1}}>
        {/* 左：m 控制每个节点最多连几条路 */}
        <div
          style={{
            borderRadius: 22,
            background: C.card,
            border: `2.5px solid ${C.amber}`,
            padding: '22px 26px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: pM,
          }}
        >
          <div>
            <span style={{fontFamily: mono, fontSize: 30, fontWeight: 950, color: C.ink}}>m</span>
            <span style={{fontSize: 24, fontWeight: 850, color: C.muted, marginLeft: 14}}>
              每个节点最多连几条路（图密度）
            </span>
          </div>
          <svg viewBox="0 0 560 270" width="100%" height="260">
            {Array.from({length: edgeCount}, (_, i) => {
              const ang = (i / edgeCount) * Math.PI * 2;
              const x2 = 280 + Math.cos(ang) * 115;
              const y2 = 135 + Math.sin(ang) * 95;
              return (
                <g key={i}>
                  <line x1="280" y1="135" x2={x2} y2={y2} stroke={C.teal} strokeWidth="3" strokeOpacity="0.7" />
                  <circle cx={x2} cy={y2} r="9" fill={C.tealSoft} stroke={C.teal} strokeWidth="2.5" />
                </g>
              );
            })}
            <circle cx="280" cy="135" r="22" fill={C.amber} stroke={C.ink} strokeWidth="3.5" />
            <text x="280" y="142" textAnchor="middle" fontFamily={mono} fontSize="18" fontWeight="900" fill={C.ink}>
              {edgeCount}
            </text>
          </svg>
          <div style={{fontSize: 20, color: C.muted, fontWeight: 750}}>
            太小容易进死胡同；太大每跳都要多算一堆邻居
          </div>
        </div>

        {/* 右：ef_construction 控制建图挑邻居候选窗 */}
        <div
          style={{
            borderRadius: 22,
            background: C.card,
            border: `2.5px solid ${C.teal}`,
            padding: '22px 26px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: pEfc,
          }}
        >
          <div>
            <span style={{fontFamily: mono, fontSize: 30, fontWeight: 950, color: C.teal}}>ef_construction</span>
            <span style={{fontSize: 23, fontWeight: 850, color: C.muted, marginLeft: 14}}>
              建图时挑邻居的候选窗口
            </span>
          </div>
          <svg viewBox="0 0 560 270" width="100%" height="260">
            <circle
              cx="280"
              cy="135"
              r={36 + 78 * pEfc}
              fill="rgba(23,104,92,0.08)"
              stroke={C.teal}
              strokeWidth="3"
              strokeDasharray="10 7"
            />
            {[
              [210, 82, true], [355, 92, true], [338, 194, true], [216, 188, true],
              [162, 132, false], [398, 140, false], [282, 46, false], [280, 226, false],
            ].map(([x, y, best], idx) => (
              <g key={idx}>
                {best && <line x1="280" y1="135" x2={x} y2={y} stroke={C.teal} strokeWidth="3" />}
                <circle
                  cx={x}
                  cy={y}
                  r={best ? 10 : 7}
                  fill={best ? C.teal : '#c2d1c9'}
                  stroke={best ? C.ink : 'none'}
                  strokeWidth="2"
                />
              </g>
            ))}
            <circle cx="280" cy="135" r="20" fill={C.teal} stroke={C.ink} strokeWidth="3" />
          </svg>
          <div style={{fontSize: 20, color: C.muted, fontWeight: 750}}>
            窗口越大建图越耗时，连边质量越高
          </div>
        </div>
      </div>

      {/* 底部四档预告槽 */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 16,
          opacity: pFour,
          transform: `translateY(${(1 - pFour) * 14}px)`,
        }}
      >
        {[
          ['m=4 · ef_c=16', '极瘦图', C.rust],
          ['m=8 · ef_c=32', '轻图', '#b56c24'],
          ['m=16 · ef_c=64', '官方默认', C.teal],
          ['m=32 · ef_c=128', '盲目翻倍', C.rust],
        ].map(([cfg, tag, col]) => (
          <div
            key={cfg}
            style={{
              borderRadius: 14,
              background: C.paperWarm,
              border: `2px solid ${col}`,
              padding: '12px 16px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <span style={{fontFamily: mono, fontSize: 19, fontWeight: 900, color: C.ink}}>{cfg}</span>
            <span style={{fontSize: 17, fontWeight: 850, color: col}}>{tag}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** 第 05 镜：瘦图翻车组实测（m=4 与 m=8 局部死胡同） */
function Shot05ThinCrash({frame, fps, events}) {
  const pIntro = springProgress(frame, events.thinIntro, fps);
  const pM4 = springProgress(frame, events.m4Speed, fps);
  const pFast = springProgress(frame, events.m4FastQuery, fps);
  const pDead = springProgress(frame, events.deadEnd, fps);
  const pCrash = springProgress(frame, events.m4Crash, fps);
  const pZero = springProgress(frame, events.m4Zero, fps);
  const pM8 = springProgress(frame, events.m8StillBad, fps);
  const pWorst = springProgress(frame, events.m8Worst, fps);

  return (
    <div style={{display: 'grid', gridTemplateColumns: '0.95fr 1.05fr', gap: 24, height: '100%'}}>
      {/* 左：稀疏图迷路撞死胡同动画 */}
      <div
        style={{
          borderRadius: 22,
          background: C.card,
          border: `3px solid ${C.rust}`,
          padding: '22px 24px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          opacity: pIntro,
        }}
      >
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <span style={{fontSize: 24, fontWeight: 900, color: C.rust}}>瘦图路太少 → 陷入局部死胡同</span>
          <span style={{fontFamily: mono, fontSize: 19, fontWeight: 900, background: C.rustSoft, color: C.rust, padding: '4px 12px', borderRadius: 8}}>
            m = 4
          </span>
        </div>

        <svg viewBox="0 0 640 430" width="100%" height="420">
          {/* 左团：连通很少，探针被困 */}
          <line x1="90" y1="220" x2="210" y2="145" stroke={C.muted} strokeWidth="3" />
          <line x1="210" y1="145" x2="310" y2="235" stroke={C.muted} strokeWidth="3" />
          <line x1="210" y1="145" x2="175" y2="305" stroke={C.muted} strokeWidth="3" />
          {/* 断裂缺口 */}
          <line x1="310" y1="235" x2="475" y2="175" stroke={C.rust} strokeWidth="3" strokeDasharray="8 10" strokeOpacity="0.45" />
          {/* 右团：真近邻孤岛 */}
          <line x1="475" y1="175" x2="565" y2="250" stroke={C.teal} strokeWidth="3" />
          <line x1="475" y1="175" x2="545" y2="105" stroke={C.teal} strokeWidth="3" />

          {/* 探针路径 */}
          <path
            d="M 90 220 L 210 145 L 310 235"
            fill="none"
            stroke={C.rust}
            strokeWidth="6"
            strokeDasharray="320"
            strokeDashoffset={320 * (1 - pDead)}
            strokeLinecap="round"
          />

          {[
            [90, 220, '起点'], [210, 145, ''], [175, 305, ''], [310, 235, '死胡同'],
          ].map(([x, y, txt], idx) => (
            <g key={idx}>
              <circle cx={x} cy={y} r={idx === 3 ? 16 : 12} fill={idx === 3 ? C.rust : C.paperWarm} stroke={C.ink} strokeWidth="3" />
              {txt && (
                <text x={x} y={y + 38} textAnchor="middle" fontSize="20" fontWeight="900" fill={idx === 3 ? C.rust : C.ink}>
                  {txt}
                </text>
              )}
            </g>
          ))}

          {/* 断路红叉 */}
          {pDead > 0.3 && (
            <g opacity={pDead}>
              <circle cx="392" cy="205" r="24" fill={C.rust} />
              <text x="392" y="214" textAnchor="middle" fontSize="26" fontWeight="950" fill="#fff">✕</text>
              <text x="392" y="255" textAnchor="middle" fontSize="19" fontWeight="900" fill={C.rust}>无边可跳</text>
            </g>
          )}

          {/* 右侧真近邻 */}
          <circle cx="545" cy="105" r="14" fill={C.tealSoft} stroke={C.teal} strokeWidth="3" />
          <circle cx="565" cy="250" r="14" fill={C.tealSoft} stroke={C.teal} strokeWidth="3" />
          <circle cx="475" cy="175" r="18" fill={C.amber} stroke={C.ink} strokeWidth="3.5" />
          <text x="515" y="160" fontSize="20" fontWeight="900" fill={C.teal}>★ 真近邻漏掉</text>
        </svg>

        <div style={{fontSize: 20, color: C.muted, fontWeight: 750}}>
          贪心搜索只要周边邻居都不更近，立刻提前停机
        </div>
      </div>

      {/* 右：m=4 与 m=8 实测翻车卡 */}
      <div style={{display: 'flex', flexDirection: 'column', gap: 20}}>
        {/* m=4 */}
        <div
          style={{
            borderRadius: 22,
            background: C.card,
            border: `3px solid ${C.rust}`,
            padding: '24px 28px',
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: pM4,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontFamily: mono, fontSize: 26, fontWeight: 950, color: C.ink}}>m = 4, ef_c = 16</span>
            <span style={{fontFamily: mono, fontSize: 20, color: C.teal, fontWeight: 850, opacity: pFast}}>
              建图 1.12s · 查询 0.107ms
            </span>
          </div>

          <div style={{display: 'flex', alignItems: 'baseline', gap: 20, opacity: pCrash}}>
            <span style={{fontFamily: mono, fontSize: 66, fontWeight: 950, color: C.rust}}>17.0%</span>
            <span style={{fontSize: 22, fontWeight: 850, color: C.rust}}>平均 Recall@10 崩盘</span>
          </div>

          <div style={{height: 18, borderRadius: 9, background: '#f2e4df', overflow: 'hidden'}}>
            <div style={{height: '100%', width: `${17 * pCrash}%`, background: C.rust}} />
          </div>

          <div style={{display: 'flex', justifyContent: 'space-between', opacity: pZero}}>
            <span style={{fontFamily: mono, fontSize: 21, fontWeight: 900, color: C.rust}}>30 次查询：0 次全中</span>
            <span style={{fontFamily: mono, fontSize: 21, fontWeight: 900, color: C.rust}}>最差：0%</span>
          </div>
        </div>

        {/* m=8 */}
        <div
          style={{
            borderRadius: 22,
            background: C.card,
            border: '3px solid #c47b19',
            padding: '24px 28px',
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: pM8,
            transform: `translateY(${(1 - pM8) * 18}px)`,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontFamily: mono, fontSize: 26, fontWeight: 950, color: C.ink}}>m = 8, ef_c = 32</span>
            <span style={{fontFamily: mono, fontSize: 20, color: C.muted, fontWeight: 850}}>
              建图 3.08s · 查询 0.162ms
            </span>
          </div>

          <div style={{display: 'flex', alignItems: 'baseline', gap: 20}}>
            <span style={{fontFamily: mono, fontSize: 62, fontWeight: 950, color: '#b56c24'}}>73.7%</span>
            <span style={{fontSize: 22, fontWeight: 850, color: '#b56c24'}}>仍大量漏召回</span>
          </div>

          <div style={{height: 18, borderRadius: 9, background: '#f5ebd8', overflow: 'hidden'}}>
            <div style={{height: '100%', width: `${73.7 * pM8}%`, background: '#c47b19'}} />
          </div>

          <div style={{display: 'flex', justifyContent: 'space-between', opacity: pWorst}}>
            <span style={{fontFamily: mono, fontSize: 21, fontWeight: 900, color: '#9c5f0e'}}>30 次查询：仅 6 次全中</span>
            <span style={{fontFamily: mono, fontSize: 21, fontWeight: 900, color: C.rust}}>最差依然：0%</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** 第 06 镜：默认甜点 vs 盲目翻倍（四档全量对比矩阵） */
function Shot06SweetVsDouble({frame, fps, events}) {
  const pIntro = springProgress(frame, events.sweetIntro, fps);
  const pM16 = springProgress(frame, events.m16Sweet, fps);
  const pM16Q = springProgress(frame, events.m16Query, fps);
  const pM16R = springProgress(frame, events.m16Recall, fps);
  const pM16P = springProgress(frame, events.m16Perf, fps);
  const pM32 = springProgress(frame, events.m32Build, fps);
  const pM32S = springProgress(frame, events.m32SlowBuild, fps);
  const pM32N = springProgress(frame, events.m32Neighbors, fps);
  const pM32Q = springProgress(frame, events.m32Query, fps);
  const pM32G = springProgress(frame, events.m32Gain, fps);
  const pM32T = springProgress(frame, events.m32Tiny, fps);

  const rows = [
    {cfg: 'm=4, ef_c=16', build: '1.12s', buildPct: 6.3, query: '0.107ms', queryPct: 36, recall: '17.0%', recallPct: 17, perf: '0/30', tone: 'muted', vis: pIntro},
    {cfg: 'm=8, ef_c=32', build: '3.08s', buildPct: 17.3, query: '0.162ms', queryPct: 55, recall: '73.7%', recallPct: 73.7, perf: '6/30', tone: 'muted', vis: pIntro},
    {cfg: 'm=16, ef_c=64 ★甜点', build: '6.21s', buildPct: 34.9, query: '0.180ms', queryPct: 61, recall: '99.7%', recallPct: 99.7, perf: '29/30', tone: 'teal', vis: pM16},
    {cfg: 'm=32, ef_c=128 翻倍', build: '17.81s (2.87×)', buildPct: 100, query: '0.292ms (+62%)', queryPct: 100, recall: '100.0%', recallPct: 100, perf: '30/30', tone: 'rust', vis: pM32},
  ];

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 16, height: '100%'}}>
      {/* 表头 */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '280px 1fr 1fr 1fr 130px',
          gap: 16,
          padding: '12px 22px',
          borderRadius: 14,
          background: C.codeBg,
          color: C.codeText,
          fontFamily: mono,
          fontSize: 20,
          fontWeight: 850,
          opacity: pIntro,
        }}
      >
        <span>HNSW 建图参数</span>
        <span>建索引耗时</span>
        <span>查询延迟 (ef_search=40)</span>
        <span>平均 Recall@10</span>
        <span style={{textAlign: 'right'}}>全中次数</span>
      </div>

      {/* 四行数据 */}
      <div style={{display: 'flex', flexDirection: 'column', gap: 14, flex: 1}}>
        {rows.map((r, idx) => {
          const isTeal = r.tone === 'teal';
          const isRust = r.tone === 'rust';
          const border = isTeal ? `3.5px solid ${C.teal}` : isRust ? `3.5px solid ${C.rust}` : `2px solid ${C.rule}`;
          const bg = isTeal ? C.tealSoft : isRust ? C.rustSoft : C.card;
          const bAnim = idx === 3 ? pM32S : r.vis;
          const qAnim = idx === 2 ? pM16Q : idx === 3 ? pM32Q : r.vis;
          const rAnim = idx === 2 ? pM16R : idx === 3 ? pM32G : r.vis;
          const pAnim = idx === 2 ? pM16P : idx === 3 ? pM32G : r.vis;

          return (
            <div
              key={r.cfg}
              style={{
                display: 'grid',
                gridTemplateColumns: '280px 1fr 1fr 1fr 130px',
                gap: 16,
                alignItems: 'center',
                padding: '18px 22px',
                borderRadius: 18,
                background: bg,
                border,
                opacity: idx < 2 ? 0.65 * r.vis : r.vis,
                flex: 1,
              }}
            >
              <div style={{fontFamily: mono, fontSize: 22, fontWeight: 950, color: isTeal ? C.teal : isRust ? C.rust : C.ink}}>
                {r.cfg}
              </div>

              <div>
                <div style={{fontFamily: mono, fontSize: 21, fontWeight: 900, color: isRust ? C.rust : C.ink, marginBottom: 6}}>
                  {r.build}
                </div>
                <div style={{height: 14, borderRadius: 7, background: 'rgba(0,0,0,0.08)', overflow: 'hidden'}}>
                  <div style={{height: '100%', width: `${r.buildPct * bAnim}%`, background: isRust ? C.rust : isTeal ? C.teal : C.muted}} />
                </div>
              </div>

              <div>
                <div style={{fontFamily: mono, fontSize: 21, fontWeight: 900, color: isRust ? C.rust : isTeal ? C.teal : C.ink, marginBottom: 6, opacity: qAnim}}>
                  {r.query}
                </div>
                <div style={{height: 14, borderRadius: 7, background: 'rgba(0,0,0,0.08)', overflow: 'hidden'}}>
                  <div style={{height: '100%', width: `${r.queryPct * qAnim}%`, background: isRust ? C.rust : isTeal ? C.teal : C.muted}} />
                </div>
              </div>

              <div>
                <div style={{fontFamily: mono, fontSize: 22, fontWeight: 950, color: isTeal ? C.teal : C.ink, marginBottom: 6, opacity: rAnim}}>
                  {r.recall}
                </div>
                <div style={{height: 14, borderRadius: 7, background: 'rgba(0,0,0,0.08)', overflow: 'hidden'}}>
                  <div style={{height: '100%', width: `${r.recallPct * rAnim}%`, background: isTeal ? C.teal : isRust ? '#0f7a5c' : '#b56c24'}} />
                </div>
              </div>

              <div style={{textAlign: 'right', fontFamily: mono, fontSize: 24, fontWeight: 950, color: isTeal ? C.teal : C.ink, opacity: pAnim}}>
                {r.perf}
              </div>
            </div>
          );
        })}
      </div>

      {/* 底部反常识总结条 */}
      <div
        style={{
          borderRadius: 16,
          background: C.amberSoft,
          border: `2.5px solid ${C.amber}`,
          padding: '14px 24px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          opacity: pM32N,
        }}
      >
        <span style={{fontSize: 22, fontWeight: 850, color: C.ink}}>
          边数翻倍导致每跳邻居距离计算量暴增，查询不升反降
        </span>
        <span style={{fontFamily: mono, fontSize: 22, fontWeight: 950, color: C.rust, opacity: pM32T}}>
          建图 2.87× + 查询 +62% → 召回仅 +0.3%
        </span>
      </div>
    </div>
  );
}

/** 第 07 镜：隐藏翻车坑——maintenance_work_mem 爆内存实测 */
function Shot07MemoryTrap({frame, fps, events}) {
  const pPit = springProgress(frame, events.memPit, fps);
  const pSame = springProgress(frame, events.sameM16, fps);
  const p256 = springProgress(frame, events.mem256, fps);
  const p16 = springProgress(frame, events.mem16, fps);
  const p6074 = springProgress(frame, events.tuple6074, fps);
  const pNotice = springProgress(frame, events.pgNotice, fps);
  const pSpill = springProgress(frame, events.spillDisk, fps);
  const pSlow = springProgress(frame, events.slow547, fps);

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 18, height: '100%'}}>
      {/* 顶部双内存槽对比 */}
      <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, opacity: pPit}}>
        {/* 左：256MB 正常 */}
        <div
          style={{
            borderRadius: 22,
            background: C.card,
            border: `3px solid ${C.teal}`,
            padding: '22px 26px',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            opacity: p256,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontFamily: mono, fontSize: 24, fontWeight: 950, color: C.teal}}>
              maintenance_work_mem = '256MB'
            </span>
            <span style={{background: C.teal, color: '#fff', fontSize: 18, fontWeight: 900, padding: '4px 12px', borderRadius: 8}}>
              零警告
            </span>
          </div>
          <div style={{fontSize: 19, color: C.muted, fontWeight: 750, opacity: pSame}}>
            同为 m=16, ef_construction=64 · 整张图留在内存
          </div>
          <div style={{height: 26, borderRadius: 10, background: C.tealSoft, overflow: 'hidden', border: `2px solid ${C.teal}`}}>
            <div style={{height: '100%', width: `${55 * p256}%`, background: C.teal}} />
          </div>
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline'}}>
            <span style={{fontFamily: mono, fontSize: 52, fontWeight: 950, color: C.teal}}>
              {MEM.mem_256mb_build_seconds.toFixed(2)} s
            </span>
            <span style={{fontFamily: mono, fontSize: 21, fontWeight: 850, color: C.teal}}>基准 1.00×</span>
          </div>
        </div>

        {/* 右：16MB 爆内存 */}
        <div
          style={{
            borderRadius: 22,
            background: C.card,
            border: `3px solid ${C.rust}`,
            padding: '22px 26px',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            opacity: p16,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontFamily: mono, fontSize: 24, fontWeight: 950, color: C.rust}}>
              maintenance_work_mem = '16MB'
            </span>
            <span style={{background: C.rust, color: '#fff', fontSize: 18, fontWeight: 900, padding: '4px 12px', borderRadius: 8, opacity: pSpill}}>
              内存溢写磁盘
            </span>
          </div>
          <div style={{fontSize: 19, color: C.rust, fontWeight: 850, opacity: p6074}}>
            插到第 6,074 / 20,000 条向量时，内存槽直接爆满！
          </div>
          <div style={{height: 26, borderRadius: 10, background: C.rustSoft, overflow: 'hidden', border: `2px solid ${C.rust}`}}>
            <div style={{height: '100%', width: `${100 * p6074}%`, background: C.rust}} />
          </div>
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', opacity: pSlow}}>
            <span style={{fontFamily: mono, fontSize: 52, fontWeight: 950, color: C.rust}}>
              {(6.21 + (33.97 - 6.21) * pSlow).toFixed(2)} s
            </span>
            <span style={{fontFamily: mono, fontSize: 24, fontWeight: 950, background: C.rust, color: '#fff', padding: '4px 14px', borderRadius: 10}}>
              暴慢 {MEM.slowdown_ratio}×
            </span>
          </div>
        </div>
      </div>

      {/* 下方原汁原味 PostgreSQL 终端日志框 */}
      <div
        style={{
          flex: 1,
          borderRadius: 22,
          background: C.codeBg,
          border: `3px solid ${pNotice > 0.2 ? C.amber : '#344740'}`,
          padding: '24px 30px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 14,
          opacity: pNotice,
          transform: `translateY(${(1 - pNotice) * 18}px)`,
        }}
      >
        <div style={{fontFamily: mono, fontSize: 19, color: '#8bb6a3', fontWeight: 800}}>
          $ psql -d WeKnora  # PostgreSQL 17.11 + pgvector 0.8.4 实测原版日志
        </div>
        <div style={{fontFamily: mono, fontSize: 25, fontWeight: 900, color: C.amber, lineHeight: 1.45}}>
          NOTICE:  hnsw graph no longer fits into maintenance_work_mem after 6074 tuples
        </div>
        <div style={{fontFamily: mono, fontSize: 22, color: '#f4a995', opacity: pSpill}}>
          DETAIL:  Building will take significantly more time.
        </div>
        <div style={{fontFamily: mono, fontSize: 22, color: '#7ef0c7', opacity: pSlow}}>
          HINT:    Increase maintenance_work_mem to speed up builds.
        </div>
      </div>
    </div>
  );
}

/** 第 08 镜：原件核对 + 可抄作业 SQL + 评论区选型站队 */
function Shot08ChecklistAndCta({frame, fps, events}) {
  const pDef = springProgress(frame, events.defaultMem, fps);
  const pVer = springProgress(frame, events.verifyQuery, fps);
  const pQ = springProgress(frame, events.questionText, fps);
  const pTop3 = springProgress(frame, events.hitTop3, fps);
  const pMan = springProgress(frame, events.manualCheck, fps);
  const pOff = springProgress(frame, events.offlineRule, fps);
  const pOn = springProgress(frame, events.onlineRule, fps);
  const pR1 = springProgress(frame, events.rule1, fps);
  const pLock = springProgress(frame, events.lockM16, fps);
  const pNoW = springProgress(frame, events.noWaste, fps);
  const pR2 = springProgress(frame, events.rule2, fps);
  const pRam = springProgress(frame, events.inRam, fps);
  const pPin = springProgress(frame, events.pinnedSql, fps);
  const pCol = springProgress(frame, events.collectCta, fps);
  const pAsk = springProgress(frame, events.askProd, fps);
  const pDeb = springProgress(frame, events.debate, fps);
  const pOr = springProgress(frame, events.orLarger, fps);
  const pCom = springProgress(frame, events.commentCta, fps);

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 16, height: '100%'}}>
      {/* 上半区：左原件核对 + 右两条抄作业 */}
      <div style={{display: 'grid', gridTemplateColumns: '0.95fr 1.05fr', gap: 22, flex: 1}}>
        {/* 左：原件核对闭环 */}
        <div
          style={{
            borderRadius: 22,
            background: C.card,
            border: `2.5px solid ${C.teal}`,
            padding: '20px 24px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: pDef,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontSize: 21, fontWeight: 900, color: C.teal}}>实测问句 · 原件核对</span>
            <span style={{fontFamily: mono, fontSize: 18, fontWeight: 900, background: C.tealSoft, color: C.teal, padding: '4px 12px', borderRadius: 99, opacity: pTop3}}>
              Top-3 与精确搜索 100% 一致
            </span>
          </div>

          <div style={{padding: '12px 16px', borderRadius: 12, background: C.paperWarm, fontSize: 20, fontWeight: 800, color: C.ink, opacity: pVer}}>
            <span style={{opacity: pQ}}>「附件没提前下载，飞机上没网还能打开吗？」</span>
          </div>

          <div style={{padding: '14px 16px', borderRadius: 14, background: C.tealSoft, borderLeft: `5px solid ${C.teal}`, opacity: pMan}}>
            <div style={{fontFamily: mono, fontSize: 18, fontWeight: 900, color: C.teal, marginBottom: 6}}>
              #56 《离线附件说明》原文
            </div>
            <div style={{fontSize: 19, color: C.ink, lineHeight: 1.55}}>
              打开离线模式后，
              <HighlightSpan progress={pOff} color={C.amber}>只有断网前已经下载的附件能离线打开</HighlightSpan>
              ，
              <HighlightSpan progress={pOn} color="#f8c8bc">未下载的要联网后再打开</HighlightSpan>。
            </div>
          </div>
        </div>

        {/* 右：两条直接抄作业的工程结论 */}
        <div
          style={{
            borderRadius: 22,
            background: C.codeBg,
            color: C.codeText,
            padding: '20px 24px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: pR1,
          }}
        >
          <div style={{fontSize: 22, fontWeight: 900, color: C.amber}}>工程抄作业 · 两条硬规则</div>

          <div style={{padding: '14px 18px', borderRadius: 14, background: '#263933', borderLeft: `5px solid ${C.tealLine}`, opacity: pLock}}>
            <div style={{fontFamily: mono, fontSize: 21, fontWeight: 900, color: '#8ef0cc'}}>
              1. WITH (m = 16, ef_construction = 64)
            </div>
            <div style={{fontSize: 18, color: '#d9eae3', marginTop: 6, opacity: pNoW}}>
              十万级以内直接锁死默认甜点，别为 0.3% 召回多花 3× 建图与 +62% 延迟
            </div>
          </div>

          <div style={{padding: '14px 18px', borderRadius: 14, background: '#263933', borderLeft: `5px solid ${C.amber}`, opacity: pR2}}>
            <div style={{fontFamily: mono, fontSize: 21, fontWeight: 900, color: C.amber}}>
              2. SET maintenance_work_mem = '256MB';
            </div>
            <div style={{fontSize: 18, color: '#d9eae3', marginTop: 6, opacity: pRam}}>
              建索引前先调大内存，让整张图留在内存建完，避开 5.47× 溢写暴慢
            </div>
          </div>
        </div>
      </div>

      {/* 底部：置顶 SQL 收藏条 + 评论区选型站队 */}
      <div style={{display: 'grid', gridTemplateColumns: '0.9fr 1.1fr', gap: 22}}>
        <div
          style={{
            borderRadius: 18,
            background: C.amberSoft,
            border: `3px solid ${C.amber}`,
            padding: '16px 22px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 6,
            opacity: pPin,
          }}
        >
          <div style={{fontSize: 22, fontWeight: 950, color: C.ink}}>置顶评论已放完整可抄作业 SQL</div>
          <div style={{fontSize: 19, fontWeight: 800, color: '#875008', opacity: pCol}}>
            含建表 + 调内存 + 压测脚本 · 收藏随时翻出来用
          </div>
        </div>

        <div
          style={{
            borderRadius: 18,
            background: C.card,
            border: `3px solid ${C.rust}`,
            padding: '14px 22px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 10,
            opacity: pAsk,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontSize: 20, fontWeight: 900, color: C.ink}}>生产选型站队 · 评论区报配置</span>
            <span style={{fontSize: 18, fontWeight: 850, color: C.rust, opacity: pCom}}>数据量 + m / ef_c</span>
          </div>
          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12}}>
            <div style={{padding: '8px 14px', borderRadius: 10, background: C.tealSoft, border: `2px solid ${C.teal}`, textAlign: 'center', fontFamily: mono, fontSize: 19, fontWeight: 900, color: C.teal, opacity: pDeb}}>
              A. 默认 m=16 够用派
            </div>
            <div style={{padding: '8px 14px', borderRadius: 10, background: C.rustSoft, border: `2px solid ${C.rust}`, textAlign: 'center', fontFamily: mono, fontSize: 19, fontWeight: 900, color: C.rust, opacity: pOr}}>
              B. 调大 m 冲高召回派
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const SHOT_COMPONENTS = {
  1: Shot01Hook,
  2: Shot02Layers,
  3: Shot03Buffers,
  4: Shot04Params,
  5: Shot05ThinCrash,
  6: Shot06SweetVsDouble,
  7: Shot07MemoryTrap,
  8: Shot08ChecklistAndCta,
};

function ShotWrapper({shotMeta, shotTiming}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const events = fullAnimEvents[String(shotMeta.id)] || {};
  const Comp = SHOT_COMPONENTS[shotMeta.id];
  const activeCue = shotTiming.cues.find(c => frame >= c.from && frame < c.to);
  const subtitle = activeCue ? activeCue.text : '';

  return (
    <LessonPaperWide
      frame={shotTiming.from + frame}
      fps={fps}
      shot={shotMeta.id}
      section={shotMeta.section}
      heading={shotMeta.heading}
      lessonNumber={story.lessonNumber}
      totalShots={story.shots.length}
      accentRust={shotMeta.id === 1 || shotMeta.id === 5 || shotMeta.id === 7}
      caption={subtitle}
    >
      <div style={{position: 'absolute', left: 88, top: 198, width: 1744, height: 682}}>
        <Comp frame={frame} fps={fps} shot={shotMeta} events={events} />
      </div>
    </LessonPaperWide>
  );
}

export function Lesson19FullAnimation() {
  const metaById = Object.fromEntries(story.shots.map(s => [s.id, s]));
  return (
    <AbsoluteFill style={{background: '#090909'}}>
      {fullTiming.shots.map(shotTiming => (
        <Sequence key={shotTiming.id} from={shotTiming.from} durationInFrames={shotTiming.length}>
          <ShotWrapper shotMeta={metaById[shotTiming.id]} shotTiming={shotTiming} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
}
