import React from 'react';
import {AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import LessonPaperWide from '../../lesson/LessonPaperWide';
import evidence from '../../../lessons/18-exact-vs-approximate-search/实验/实验回读.json';
import story from './story.json';
import fullTiming from './full-build/timing.json';
import fullAnimEvents from './full-build/animation-events.json';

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

const mono = '"SF Mono", Menlo, Monaco, Consolas, monospace';
const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));

function springProgress(frame, startFrame, fps, config = {damping: 16, stiffness: 150, mass: 0.85}) {
  if (frame < startFrame) return 0;
  return spring({frame: frame - startFrame, fps, config});
}

function CountdownBar({frame, startFrame, durationFrames = 120, fps = 30}) {
  if (frame < startFrame) return null;
  const elapsed = clamp(frame - startFrame, 0, durationFrames);
  const remain = Math.max(1, Math.ceil((durationFrames - elapsed) / fps));
  const ratio = 1 - elapsed / durationFrames;
  return (
    <div
      style={{
        marginTop: 12,
        padding: '12px 20px',
        borderRadius: 14,
        background: C.amberSoft,
        border: `2px solid ${C.amber}`,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
      }}
    >
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
        <span style={{fontSize: 23, fontWeight: 800, color: C.ink}}>先想一想，马上揭晓实测结果</span>
        <span style={{fontSize: 28, fontWeight: 850, fontFamily: mono, color: C.rust}}>{remain}s</span>
      </div>
      <div style={{height: 10, borderRadius: 5, background: '#efe0ae', overflow: 'hidden'}}>
        <div style={{width: `${ratio * 100}%`, height: '100%', background: C.rust, borderRadius: 5}} />
      </div>
    </div>
  );
}

function HighlightSpan({children, progress, color = C.amber}) {
  const p = clamp(progress, 0, 1);
  return (
    <span style={{position: 'relative', display: 'inline', padding: '0 4px'}}>
      <span
        style={{
          position: 'absolute',
          left: 0,
          bottom: 2,
          height: '86%',
          width: `${p * 100}%`,
          background: color,
          borderRadius: 6,
          zIndex: 0,
        }}
      />
      <span style={{position: 'relative', zIndex: 1, fontWeight: 800}}>{children}</span>
    </span>
  );
}

const BENCH = evidence.benchmark;
const BATCH = BENCH.batch_30_queries_20k;
const FLT = BENCH.filtered_search_1pct;

/** 第 01 镜：开场三步递进问题 */
function Shot01Opening({frame, fps, events}) {
  const p1 = springProgress(frame, 0, fps);
  const p2 = springProgress(frame, events.scale ?? 220, fps);
  const p3 = springProgress(frame, events.why ?? 460, fps);

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 24, height: '100%'}}>
      <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, flex: 1}}>
        <div
          style={{
            borderRadius: 22,
            background: C.card,
            border: `2.5px solid ${C.teal}`,
            padding: '28px 32px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: p1,
            transform: `translateY(${(1 - p1) * 18}px)`,
          }}
        >
          <div style={{fontFamily: mono, fontSize: 22, fontWeight: 800, color: C.teal}}>上一课 · 6 段说明书</div>
          <div style={{fontSize: 38, fontWeight: 850, color: C.ink, lineHeight: 1.3}}>
            逐条算完余弦距离，就能排出 100% 精确名次
          </div>
          <div style={{display: 'flex', gap: 10}}>
            {[56, 54, 53, 52, 55, 51].map(id => (
              <div
                key={id}
                style={{
                  flex: 1,
                  textAlign: 'center',
                  padding: '10px 0',
                  borderRadius: 10,
                  background: id === 56 ? C.teal : C.tealSoft,
                  color: id === 56 ? '#fff' : C.ink,
                  fontFamily: mono,
                  fontSize: 22,
                  fontWeight: 800,
                }}
              >
                #{id}
              </div>
            ))}
          </div>
        </div>

        <div
          style={{
            borderRadius: 22,
            background: C.card,
            border: `2.5px solid ${C.rust}`,
            padding: '28px 32px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: p2,
            transform: `translateY(${(1 - p2) * 18}px)`,
          }}
        >
          <div style={{fontFamily: mono, fontSize: 22, fontWeight: 800, color: C.rust}}>规模放大 · 20,000 → 数十万条</div>
          <div style={{fontSize: 38, fontWeight: 850, color: C.ink, lineHeight: 1.3}}>
            每次提问都从头到尾全算一遍，会发生什么？
          </div>
          <div style={{display: 'grid', gridTemplateColumns: 'repeat(16, 1fr)', gap: 6}}>
            {Array.from({length: 48}, (_, i) => (
              <div
                key={i}
                style={{
                  height: 14,
                  borderRadius: 4,
                  background: i < Math.floor(p2 * 48) ? (i % 7 === 0 ? C.rust : C.tealLine) : C.paperWarm,
                }}
              />
            ))}
          </div>
        </div>
      </div>

      <div
        style={{
          borderRadius: 22,
          background: C.codeBg,
          color: C.codeText,
          padding: '28px 36px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          opacity: p3,
          transform: `translateY(${(1 - p3) * 16}px)`,
        }}
      >
        <div>
          <div style={{fontFamily: mono, fontSize: 20, color: C.amber, fontWeight: 800}}>CORE QUESTION · 第 18 课</div>
          <div style={{fontSize: 42, fontWeight: 850, marginTop: 6}}>为什么向量数据库不总是遍历全部数据？</div>
        </div>
        <div
          style={{
            fontFamily: mono,
            fontSize: 26,
            fontWeight: 800,
            padding: '14px 24px',
            borderRadius: 14,
            background: C.rust,
            color: '#fff',
          }}
        >
          Exact KNN vs ANN
        </div>
      </div>
    </div>
  );
}

/** 第 02 镜：课程开场介绍 */
function Shot02Intro({frame, fps, events}) {
  const p1 = springProgress(frame, 0, fps);
  const p2 = springProgress(frame, events.topic ?? 160, fps);
  return (
    <div style={{display: 'grid', gridTemplateColumns: '1.15fr 1fr', gap: 28, height: '100%'}}>
      <div
        style={{
          borderRadius: 24,
          background: C.card,
          border: `2.5px solid ${C.teal}`,
          padding: '40px 42px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 20,
          opacity: p1,
        }}
      >
        <div style={{fontFamily: mono, fontSize: 24, fontWeight: 800, color: C.teal}}>
          知识库实战学习 · 第 3 周：向量数据库与索引
        </div>
        <div style={{fontSize: 54, fontWeight: 900, color: C.ink, lineHeight: 1.2}}>
          第 18 课<br />精确搜索与近似搜索
        </div>
        <div style={{fontSize: 28, color: C.muted, lineHeight: 1.5}}>
          主讲：吗喽小李 · PostgreSQL 17.11 + pgvector 0.8.4 实测
        </div>
      </div>

      <div
        style={{
          borderRadius: 24,
          background: C.paperWarm,
          border: `2px solid ${C.rule}`,
          padding: '36px 36px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 20,
          opacity: p2,
          transform: `translateX(${(1 - p2) * 20}px)`,
        }}
      >
        <div style={{fontFamily: mono, fontSize: 22, fontWeight: 800, color: C.rust}}>本课三条实测主线</div>
        {[
          {n: '01', t: '54 条 → 20,000 条精确全表扫描耗时对比'},
          {n: '02', t: 'HNSW 四档 ef_search 速度与 Recall@10 曲线'},
          {n: '03', t: '1% 来源过滤后过滤陷阱与迭代扫描修复'},
        ].map(item => (
          <div
            key={item.n}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 18,
              background: C.card,
              borderRadius: 16,
              padding: '20px 22px',
              border: `1.5px solid ${C.rule}`,
            }}
          >
            <span style={{fontFamily: mono, fontSize: 26, fontWeight: 900, color: C.teal}}>{item.n}</span>
            <span style={{fontSize: 25, fontWeight: 750, color: C.ink}}>{item.t}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** 第 03 镜：精确搜索 Exact Search / KNN 原理与扫描动画 */
function Shot03ExactConcept({frame, fps, events}) {
  const pDef = springProgress(frame, 0, fps);
  const pPro = springProgress(frame, events.pro ?? 360, fps);
  const pCost = springProgress(frame, events.cost ?? 620, fps);
  const scanCol = Math.floor(interpolate(frame, [0, 720], [0, 12], {extrapolateRight: 'clamp'}));

  return (
    <div style={{display: 'grid', gridTemplateColumns: '1.05fr 1fr', gap: 28, height: '100%'}}>
      <div
        style={{
          borderRadius: 22,
          background: C.card,
          border: `2.5px solid ${C.teal}`,
          padding: '26px 30px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          opacity: pDef,
        }}
      >
        <div>
          <div style={{fontFamily: mono, fontSize: 22, fontWeight: 800, color: C.teal}}>EXACT SEARCH · 精确 KNN</div>
          <div style={{fontSize: 32, fontWeight: 850, color: C.ink, marginTop: 8}}>
            逐条与问题向量算距离，全部算完再排序
          </div>
        </div>
        <svg viewBox="0 0 720 340" style={{width: '100%', height: 340}}>
          <rect x="8" y="8" width="704" height="324" rx="16" fill={C.paperWarm} stroke={C.rule} strokeWidth="2" />
          {Array.from({length: 72}, (_, i) => {
            const col = i % 12;
            const row = Math.floor(i / 12);
            const cx = 56 + col * 55;
            const cy = 54 + row * 46;
            const scanned = col <= scanCol;
            const isTop = i === 18 || i === 31 || i === 44;
            return (
              <g key={i}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={isTop && scanned ? 13 : 9}
                  fill={isTop && scanned ? C.rust : scanned ? C.teal : '#cfd9d2'}
                />
                {scanned && (
                  <line x1={cx} y1={cy} x2={cx} y2={cy - 18} stroke={C.tealLine} strokeWidth="1.5" opacity="0.5" />
                )}
              </g>
            );
          })}
          <rect
            x={32 + Math.min(scanCol, 11) * 55}
            y="24"
            width="48"
            height="292"
            rx="10"
            fill={C.teal}
            opacity="0.14"
            stroke={C.teal}
            strokeWidth="2.5"
          />
        </svg>
        <div style={{fontSize: 22, color: C.muted}}>
          PostgreSQL 执行路径：<span style={{fontFamily: mono, color: C.ink, fontWeight: 800}}>Seq Scan → Sort → Limit K</span>
        </div>
      </div>

      <div style={{display: 'flex', flexDirection: 'column', gap: 22}}>
        <div
          style={{
            flex: 1,
            borderRadius: 22,
            background: C.tealSoft,
            border: `2.5px solid ${C.teal}`,
            padding: '28px 32px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 12,
            opacity: pPro,
            transform: `translateY(${(1 - pPro) * 18}px)`,
          }}
        >
          <div style={{fontFamily: mono, fontSize: 22, fontWeight: 800, color: C.teal}}>优势 · 100% 准确</div>
          <div style={{fontSize: 36, fontWeight: 850, color: C.ink}}>Recall@K 恒等于 100%</div>
          <div style={{fontSize: 24, color: C.muted, lineHeight: 1.5}}>
            每一条候选都真实参与计算，绝不漏掉任何一条真正的近邻。
          </div>
        </div>

        <div
          style={{
            flex: 1,
            borderRadius: 22,
            background: C.rustSoft,
            border: `2.5px solid ${C.rust}`,
            padding: '28px 32px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 12,
            opacity: pCost,
            transform: `translateY(${(1 - pCost) * 18}px)`,
          }}
        >
          <div style={{fontFamily: mono, fontSize: 22, fontWeight: 800, color: C.rust}}>代价 · O(N) 线性增长</div>
          <div style={{fontSize: 36, fontWeight: 850, color: C.ink}}>数据翻 100 倍，计算量就翻 100 倍</div>
          <div style={{fontSize: 24, color: C.muted, lineHeight: 1.5}}>
            每条 1024 维向量都要做千次浮点运算，大库高并发下延迟迅速失控。
          </div>
        </div>
      </div>
    </div>
  );
}

/** 第 04 镜：近似搜索 ANN 与 Recall@K */
function Shot04AnnAndRecall({frame, fps, events}) {
  const pAnn = springProgress(frame, 0, fps);
  const pTrade = springProgress(frame, events.tradeoff ?? 450, fps);
  const pRec = springProgress(frame, events.recall ?? 850, fps);

  const hopNodes = [
    [90, 90],
    [250, 130],
    [420, 95],
    [545, 200],
    [620, 240],
  ];

  return (
    <div style={{display: 'grid', gridTemplateColumns: '1.05fr 1fr', gap: 28, height: '100%'}}>
      <div
        style={{
          borderRadius: 22,
          background: C.card,
          border: `2.5px solid ${C.teal}`,
          padding: '26px 30px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          opacity: pAnn,
        }}
      >
        <div>
          <div style={{fontFamily: mono, fontSize: 22, fontWeight: 800, color: C.teal}}>ANN · 近似最近邻搜索</div>
          <div style={{fontSize: 32, fontWeight: 850, color: C.ink, marginTop: 8}}>
            沿索引跳着查一小部分候选，跳过大片无关区
          </div>
        </div>
        <svg viewBox="0 0 720 340" style={{width: '100%', height: 340}}>
          <rect x="8" y="8" width="704" height="324" rx="16" fill={C.paperWarm} stroke={C.rule} strokeWidth="2" />
          {Array.from({length: 60}, (_, i) => {
            const x = 55 + ((i * 97) % 620);
            const y = 48 + ((i * 53) % 250);
            return <circle key={i} cx={x} cy={y} r="7" fill="#d3dcd6" />;
          })}
          {/* 跳点路径 */}
          {hopNodes.slice(0, -1).map(([x1, y1], idx) => {
            const [x2, y2] = hopNodes[idx + 1];
            const show = pAnn > idx * 0.18;
            return show ? (
              <line
                key={idx}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={C.teal}
                strokeWidth="5"
                strokeDasharray="10 6"
              />
            ) : null;
          })}
          {hopNodes.map(([x, y], idx) => (
            <circle
              key={idx}
              cx={x}
              cy={y}
              r={idx === hopNodes.length - 1 ? 16 : 12}
              fill={idx === hopNodes.length - 1 ? C.amber : C.teal}
              stroke={C.ink}
              strokeWidth="3"
            />
          ))}
          {/* 一枚落在捷径之外的暗红点 */}
          <circle cx="595" cy="120" r="12" fill={C.rust} opacity={pTrade} />
          <text x="530" y="96" fontSize="20" fontWeight="800" fill={C.rust} opacity={pTrade}>
            可能漏掉的边缘近邻
          </text>
        </svg>
        <div style={{fontSize: 22, color: C.muted}}>
          用几十到几百倍速度，换可控的一点漏召回风险
        </div>
      </div>

      <div style={{display: 'flex', flexDirection: 'column', gap: 22}}>
        <div
          style={{
            borderRadius: 22,
            background: C.paperWarm,
            border: `2px solid ${C.rule}`,
            padding: '26px 30px',
            opacity: pTrade,
            transform: `translateY(${(1 - pTrade) * 16}px)`,
          }}
        >
          <div style={{fontFamily: mono, fontSize: 22, fontWeight: 800, color: C.rust}}>核心取舍</div>
          <div style={{fontSize: 30, fontWeight: 850, color: C.ink, marginTop: 8}}>
            速度提升 100× 以上，但不再保证 100% 找齐
          </div>
        </div>

        <div
          style={{
            flex: 1,
            borderRadius: 22,
            background: C.codeBg,
            color: C.codeText,
            padding: '28px 32px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 16,
            opacity: pRec,
            transform: `translateY(${(1 - pRec) * 18}px)`,
          }}
        >
          <div style={{fontFamily: mono, fontSize: 22, fontWeight: 800, color: C.amber}}>RECALL@K · 前 K 召回率</div>
          <div style={{fontFamily: mono, fontSize: 32, fontWeight: 850, color: '#fff', lineHeight: 1.4}}>
            Recall@K = |近似前K ∩ 精确前K| / K
          </div>
          <div style={{fontSize: 24, color: '#c4d8cf', lineHeight: 1.5}}>
            用精确搜索当「标准答案」，数一数近似搜索返回的前 K 条里命中了多少条真近邻。
          </div>
        </div>
      </div>
    </div>
  );
}

/** 第 05 镜：54 条 vs 20,000 条精确全表扫描耗时实测 */
function Shot05ScaleExact({frame, fps, events}) {
  const pSmall = springProgress(frame, 0, fps);
  const pTemp = springProgress(frame, events.temp ?? 420, fps);
  const pBig = springProgress(frame, events.big ?? 960, fps);

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 22, height: '100%'}}>
      <div
        style={{
          borderRadius: 18,
          background: C.paperWarm,
          border: `2px solid ${C.rule}`,
          padding: '18px 26px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          opacity: pTemp,
        }}
      >
        <div style={{fontSize: 24, fontWeight: 800, color: C.ink}}>
          实验边界透明说明：会话级临时表（零污染原表 public.embeddings）
        </div>
        <div style={{fontFamily: mono, fontSize: 22, color: C.teal, fontWeight: 800}}>
          6 段真实说明书 + 19,994 条固定种子测试向量 = 20,000 条
        </div>
      </div>

      <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 26, flex: 1}}>
        <div
          style={{
            borderRadius: 22,
            background: C.card,
            border: `2.5px solid ${C.teal}`,
            padding: '30px 34px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: pSmall,
          }}
        >
          <div style={{fontFamily: mono, fontSize: 22, fontWeight: 800, color: C.teal}}>
            真实表 public.embeddings · 54 条（1024 维）
          </div>
          <div>
            <div style={{fontFamily: mono, fontSize: 82, fontWeight: 900, color: C.teal}}>
              {BENCH.small_table_54_exact.median_ms.toFixed(3)} ms
            </div>
            <div style={{fontSize: 24, color: C.muted, marginTop: 8}}>
              强制全表精确扫描（5 轮中位数）· 肉眼几乎无感
            </div>
          </div>
          <div style={{height: 22, borderRadius: 11, background: C.tealSoft, overflow: 'hidden'}}>
            <div style={{width: `${Math.max(2, pSmall * 2)}%`, height: '100%', background: C.teal}} />
          </div>
        </div>

        <div
          style={{
            borderRadius: 22,
            background: C.card,
            border: `2.5px solid ${C.rust}`,
            padding: '30px 34px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: pBig,
            transform: `translateY(${(1 - pBig) * 18}px)`,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontFamily: mono, fontSize: 22, fontWeight: 800, color: C.rust}}>
              临时表 bench_vectors · 20,000 条（1024 维）
            </span>
            <span
              style={{
                fontFamily: mono,
                fontSize: 22,
                fontWeight: 900,
                background: C.rust,
                color: '#fff',
                padding: '4px 14px',
                borderRadius: 99,
              }}
            >
              345× 变慢
            </span>
          </div>
          <div>
            <div style={{fontFamily: mono, fontSize: 82, fontWeight: 900, color: C.rust}}>
              {BATCH.exact.median_ms.toFixed(2)} ms
            </div>
            <div style={{fontSize: 24, color: C.muted, marginTop: 8}}>
              30 次查询精确全表扫描中位耗时 · 100% 召回但线性攀升
            </div>
          </div>
          <div style={{height: 22, borderRadius: 11, background: C.rustSoft, overflow: 'hidden'}}>
            <div style={{width: `${pBig * 100}%`, height: '100%', background: C.rust}} />
          </div>
        </div>
      </div>
    </div>
  );
}

/** 第 06 镜：预测题一（ef_search=10 召回率预测 + 4 秒倒计时） */
function Shot06PredictOne({frame, fps, events}) {
  const pBuild = springProgress(frame, 0, fps);
  const pEf = springProgress(frame, events.ef ?? 240, fps);
  const pGuess = springProgress(frame, events.guess ?? 560, fps);

  return (
    <div style={{display: 'grid', gridTemplateColumns: '1fr 1.05fr', gap: 26, height: '100%'}}>
      <div style={{display: 'flex', flexDirection: 'column', gap: 20}}>
        <div
          style={{
            borderRadius: 20,
            background: C.codeBg,
            color: C.codeText,
            padding: '24px 28px',
            opacity: pBuild,
          }}
        >
          <div style={{fontFamily: mono, fontSize: 20, color: C.amber, fontWeight: 800}}>
            WeKnora 同款 HNSW 索引 · 建索引耗时 {BENCH.index_build.build_seconds}s
          </div>
          <pre
            style={{
              fontFamily: mono,
              fontSize: 21,
              lineHeight: 1.55,
              margin: '12px 0 0',
              whiteSpace: 'pre-wrap',
            }}
          >
            {`CREATE INDEX bench_hnsw_idx\nON bench_vectors\nUSING hnsw (vec halfvec_cosine_ops)\nWITH (m = 16, ef_construction = 64);`}
          </pre>
        </div>

        <div
          style={{
            flex: 1,
            borderRadius: 20,
            background: C.card,
            border: `2.5px solid ${C.teal}`,
            padding: '26px 28px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 14,
            opacity: pEf,
          }}
        >
          <div style={{fontFamily: mono, fontSize: 22, fontWeight: 800, color: C.teal}}>
            关键查询旋钮：SET hnsw.ef_search = 10
          </div>
          <div style={{fontSize: 26, color: C.ink, lineHeight: 1.5}}>
            控制每次在图里保留的候选数量。<br />
            拧小到 <b>10</b> 后，在 20,000 条向量上跑同一批 <b>30 次查询（Top-10）</b>，速度确实快了 <b>200 多倍</b>。
          </div>
        </div>
      </div>

      <div
        style={{
          borderRadius: 22,
          background: C.card,
          border: `3px solid ${C.rust}`,
          padding: '26px 30px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          opacity: pGuess,
        }}
      >
        <div>
          <div style={{fontFamily: mono, fontSize: 22, fontWeight: 900, color: C.rust}}>PREDICTION 01 · 4 秒猜一猜</div>
          <div style={{fontSize: 32, fontWeight: 850, color: C.ink, marginTop: 10, lineHeight: 1.35}}>
            ef_search = 10 时，平均 Recall@10 还能保持在九成以上吗？会不会出现全漏？
          </div>
          <div style={{display: 'flex', flexDirection: 'column', gap: 12, marginTop: 18}}>
            {[
              'A. 基本稳在 95% 以上，偶尔漏 1 条',
              'B. 跌破 80%，甚至有查询 10 条全漏（0%）',
              'C. 只要建了索引就一定 100% 找齐',
            ].map(opt => (
              <div
                key={opt}
                style={{
                  padding: '14px 18px',
                  borderRadius: 12,
                  background: C.paperWarm,
                  border: `1.5px solid ${C.rule}`,
                  fontSize: 23,
                  fontWeight: 750,
                  color: C.ink,
                }}
              >
                {opt}
              </div>
            ))}
          </div>
        </div>
        <CountdownBar frame={frame} startFrame={events.countdownStart ?? 1222} durationFrames={120} fps={fps} />
      </div>
    </div>
  );
}

/** 第 07 镜：4 档 ef_search 真实数据表与双维条形揭晓 */
function Shot07EfReveal({frame, fps, events}) {
  const rows = [
    {ef: '10', p: springProgress(frame, 0, fps), tag: '最差单题 0%（全漏）', bad: true},
    {ef: '20', p: springProgress(frame, events.ef20 ?? 540, fps), tag: '仍有 1 题 0%', bad: true},
    {ef: '40', p: springProgress(frame, events.ef40 ?? 1020, fps), tag: 'pgvector 默认 · 29/30 满分', bad: false},
    {ef: '100', p: springProgress(frame, events.ef100 ?? 1500, fps), tag: '30/30 全部满分', bad: false},
  ];

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 18, height: '100%'}}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '170px 180px 180px 1fr 270px',
          padding: '14px 24px',
          borderRadius: 14,
          background: C.codeBg,
          color: C.codeText,
          fontFamily: mono,
          fontSize: 22,
          fontWeight: 800,
        }}
      >
        <div>ef_search</div>
        <div>中位耗时</div>
        <div>相对精确加速</div>
        <div>平均 Recall@10（基准 Exact = 27.63ms / 100%）</div>
        <div>实测极端情况</div>
      </div>

      <div style={{display: 'flex', flexDirection: 'column', gap: 16, flex: 1}}>
        {rows.map(({ef, p, tag, bad}) => {
          const item = BATCH.hnsw[ef];
          const pct = item.avg_recall_at_10 * 100;
          return (
            <div
              key={ef}
              style={{
                flex: 1,
                display: 'grid',
                gridTemplateColumns: '170px 180px 180px 1fr 270px',
                alignItems: 'center',
                padding: '0 24px',
                borderRadius: 18,
                background: C.card,
                border: `2.5px solid ${bad ? C.rust : C.teal}`,
                opacity: p,
                transform: `translateY(${(1 - p) * 16}px)`,
              }}
            >
              <div style={{fontFamily: mono, fontSize: 34, fontWeight: 900, color: C.ink}}>{ef}</div>
              <div style={{fontFamily: mono, fontSize: 28, fontWeight: 850, color: C.teal}}>
                {item.median_ms.toFixed(3)} ms
              </div>
              <div style={{fontFamily: mono, fontSize: 28, fontWeight: 850, color: C.rust}}>
                {item.speedup_vs_exact.toFixed(0)}×
              </div>
              <div style={{paddingRight: 24}}>
                <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: 8}}>
                  <span style={{fontFamily: mono, fontSize: 26, fontWeight: 900, color: bad ? C.rust : C.teal}}>
                    {pct.toFixed(1)}%
                  </span>
                  <span style={{fontSize: 20, color: C.muted}}>
                    满分 {item.perfect_queries}/{item.total_queries} 题
                  </span>
                </div>
                <div style={{height: 16, borderRadius: 8, background: C.paperWarm, overflow: 'hidden'}}>
                  <div
                    style={{
                      width: `${pct * p}%`,
                      height: '100%',
                      background: bad ? C.rust : C.teal,
                      borderRadius: 8,
                    }}
                  />
                </div>
              </div>
              <div
                style={{
                  fontSize: 21,
                  fontWeight: 800,
                  color: bad ? C.rust : C.teal,
                  background: bad ? C.rustSoft : C.tealSoft,
                  padding: '10px 14px',
                  borderRadius: 10,
                  textAlign: 'center',
                }}
              >
                {tag}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** 第 08 镜：第一层取舍小结 */
function Shot08Tradeoff({frame, fps, events}) {
  const p1 = springProgress(frame, 0, fps);
  const p2 = springProgress(frame, events.annSide ?? 220, fps);
  const p3 = springProgress(frame, events.knob ?? 480, fps);

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 24, height: '100%'}}>
      <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 26, flex: 1}}>
        <div
          style={{
            borderRadius: 22,
            background: C.tealSoft,
            border: `2.5px solid ${C.teal}`,
            padding: '32px 34px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 14,
            opacity: p1,
          }}
        >
          <div style={{fontFamily: mono, fontSize: 22, fontWeight: 800, color: C.teal}}>EXACT KNN · 精确搜索</div>
          <div style={{fontSize: 38, fontWeight: 900, color: C.ink}}>用查询时间，换 100% 准确</div>
          <div style={{fontSize: 24, color: C.muted, lineHeight: 1.5}}>
            零索引空间、零建库耗时，但大表延迟随数据量线性上升。
          </div>
        </div>

        <div
          style={{
            borderRadius: 22,
            background: C.rustSoft,
            border: `2.5px solid ${C.rust}`,
            padding: '32px 34px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 14,
            opacity: p2,
          }}
        >
          <div style={{fontFamily: mono, fontSize: 22, fontWeight: 800, color: C.rust}}>HNSW ANN · 近似搜索</div>
          <div style={{fontSize: 38, fontWeight: 900, color: C.ink}}>用空间与可控漏召回，换百倍速度</div>
          <div style={{fontSize: 24, color: C.muted, lineHeight: 1.5}}>
            需要建索引时间与内存开销，但查询压到亚毫秒级。
          </div>
        </div>
      </div>

      <div
        style={{
          borderRadius: 22,
          background: C.card,
          border: `2.5px solid ${C.ink}`,
          padding: '28px 36px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          opacity: p3,
        }}
      >
        <div>
          <div style={{fontFamily: mono, fontSize: 22, fontWeight: 800, color: C.teal}}>EF_SEARCH 旋钮</div>
          <div style={{fontSize: 32, fontWeight: 850, color: C.ink, marginTop: 6}}>
            往小拧：更快、更容易漏 &nbsp;&nbsp;|&nbsp;&nbsp; 往大拧：更准、耗时略增
          </div>
        </div>
        <div style={{fontFamily: mono, fontSize: 30, fontWeight: 900, color: C.rust}}>10 ◄━━ 40 ━━► 100</div>
      </div>
    </div>
  );
}

/** 第 09 镜：预测题二（1% 来源过滤后过滤陷阱 + 4 秒倒计时） */
function Shot09PredictFilter({frame, fps, events}) {
  const pTag = springProgress(frame, 0, fps);
  const pExact = springProgress(frame, events.exactFilter ?? 720, fps);
  const pGuess = springProgress(frame, events.guess2 ?? 1200, fps);

  return (
    <div style={{display: 'grid', gridTemplateColumns: '1fr 1.05fr', gap: 26, height: '100%'}}>
      <div style={{display: 'flex', flexDirection: 'column', gap: 20}}>
        <div
          style={{
            borderRadius: 20,
            background: C.card,
            border: `2.5px solid ${C.teal}`,
            padding: '24px 28px',
            opacity: pTag,
          }}
        >
          <div style={{fontFamily: mono, fontSize: 21, fontWeight: 800, color: C.teal}}>
            20,000 条向量按来源分成两组
          </div>
          <div style={{display: 'flex', height: 42, borderRadius: 10, overflow: 'hidden', marginTop: 16}}>
            <div
              style={{
                width: '12%',
                background: C.rust,
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: mono,
                fontSize: 18,
                fontWeight: 900,
              }}
            >
              1%
            </div>
            <div
              style={{
                width: '88%',
                background: C.tealSoft,
                color: C.ink,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: mono,
                fontSize: 20,
                fontWeight: 800,
              }}
            >
              kb_archive · 19,800 条（99%）
            </div>
          </div>
          <div style={{fontSize: 22, color: C.muted, marginTop: 12}}>
            <b style={{color: C.rust}}>kb_offline</b> 仅 200 条（1%），包含 6 段真实说明书。
          </div>
        </div>

        <div
          style={{
            flex: 1,
            borderRadius: 20,
            background: C.codeBg,
            color: C.codeText,
            padding: '24px 28px',
            opacity: pExact,
          }}
        >
          <div style={{fontFamily: mono, fontSize: 20, color: C.amber, fontWeight: 800}}>
            原问句 + WHERE 来源过滤 · 精确搜索稳稳返回 10 条
          </div>
          <pre style={{fontFamily: mono, fontSize: 20, lineHeight: 1.55, margin: '12px 0 0', whiteSpace: 'pre-wrap'}}>
            {`SELECT id FROM bench_vectors\nWHERE source_group = 'kb_offline'\nORDER BY vec <=> $query\nLIMIT 10;`}
          </pre>
          <div style={{fontSize: 22, color: '#9fe2c4', fontWeight: 800, marginTop: 14}}>
            精确基准：返回满 10 条，第 1 名正是 #56《离线附件说明》
          </div>
        </div>
      </div>

      <div
        style={{
          borderRadius: 22,
          background: C.card,
          border: `3px solid ${C.rust}`,
          padding: '26px 30px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          opacity: pGuess,
        }}
      >
        <div>
          <div style={{fontFamily: mono, fontSize: 22, fontWeight: 900, color: C.rust}}>PREDICTION 02 · 4 秒猜一猜</div>
          <div style={{fontSize: 31, fontWeight: 850, color: C.ink, marginTop: 10, lineHeight: 1.35}}>
            同样查 LIMIT 10，交给 HNSW（ef_search = 40，关闭迭代扫描）先搜索引再过滤，最后能返回几条？
          </div>
          <div style={{display: 'flex', flexDirection: 'column', gap: 12, marginTop: 18}}>
            {[
              'A. 仍然返回满 10 条，只是排序略有出入',
              'B. 返回 6~8 条，漏掉两三条',
              'C. 直接跌到只剩 1 条，另外 9 条全丢',
            ].map(opt => (
              <div
                key={opt}
                style={{
                  padding: '14px 18px',
                  borderRadius: 12,
                  background: C.paperWarm,
                  border: `1.5px solid ${C.rule}`,
                  fontSize: 23,
                  fontWeight: 750,
                  color: C.ink,
                }}
              >
                {opt}
              </div>
            ))}
          </div>
        </div>
        <CountdownBar frame={frame} startFrame={events.countdownStart ?? 1806} durationFrames={120} fps={fps} />
      </div>
    </div>
  );
}

/** 第 10 镜：后过滤陷阱揭晓与 iterative_scan 修复 */
function Shot10FilterReveal({frame, fps, events}) {
  const pOnly = springProgress(frame, 0, fps);
  const pReason = springProgress(frame, events.reason ?? 480, fps);
  const pFix = springProgress(frame, events.fix ?? 1080, fps);

  return (
    <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 26, height: '100%'}}>
      <div
        style={{
          borderRadius: 22,
          background: C.rustSoft,
          border: `3px solid ${C.rust}`,
          padding: '28px 32px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          opacity: pOnly,
        }}
      >
        <div>
          <div style={{fontFamily: mono, fontSize: 22, fontWeight: 900, color: C.rust}}>
            HNSW 默认后过滤（iterative_scan = off）
          </div>
          <div style={{display: 'flex', alignItems: 'baseline', gap: 18, marginTop: 14}}>
            <span style={{fontFamily: mono, fontSize: 84, fontWeight: 950, color: C.rust}}>
              {FLT.hnsw_off_ef40.returned_count} 条
            </span>
            <span style={{fontSize: 28, fontWeight: 850, color: C.ink}}>Recall@10 = 10%（漏 9 条）</span>
          </div>
        </div>

        <div
          style={{
            borderRadius: 16,
            background: C.card,
            border: `2px solid ${C.rust}`,
            padding: '20px 22px',
            opacity: pReason,
          }}
        >
          <div style={{fontSize: 24, fontWeight: 850, color: C.rust}}>为什么只剩 1 条？</div>
          <div style={{fontSize: 22, color: C.ink, lineHeight: 1.55, marginTop: 8}}>
            1. 先在全库 20,000 条里按 HNSW 捞出 <b>40 个候选</b><br />
            2. 再拿 <span style={{fontFamily: mono}}>source_group = 'kb_offline'</span> 过滤<br />
            3. 筛完只剩 #56 这一条，查询直接停止！
          </div>
        </div>
      </div>

      <div
        style={{
          borderRadius: 22,
          background: C.tealSoft,
          border: `3px solid ${C.teal}`,
          padding: '28px 32px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          opacity: pFix,
          transform: `translateY(${(1 - pFix) * 18}px)`,
        }}
      >
        <div>
          <div style={{fontFamily: mono, fontSize: 22, fontWeight: 900, color: C.teal}}>
            pgvector 0.8 修复：迭代扫描（Iterative Scan）
          </div>
          <div style={{display: 'flex', alignItems: 'baseline', gap: 18, marginTop: 14}}>
            <span style={{fontFamily: mono, fontSize: 84, fontWeight: 950, color: C.teal}}>
              {FLT.hnsw_iterative_strict_ef40.returned_count} 条
            </span>
            <span style={{fontSize: 28, fontWeight: 850, color: C.ink}}>
              Recall@10 = 100% · {FLT.hnsw_iterative_strict_ef40.median_ms} ms
            </span>
          </div>
        </div>

        <div style={{borderRadius: 16, background: C.codeBg, color: C.codeText, padding: '20px 24px'}}>
          <div style={{fontFamily: mono, fontSize: 22, color: C.amber, fontWeight: 800}}>
            SET hnsw.iterative_scan = strict_order;
          </div>
          <div style={{fontSize: 22, color: '#cfe4da', lineHeight: 1.55, marginTop: 10}}>
            筛完不够 LIMIT 10 时自动沿图继续往外扩搜，直到凑满 10 条且顺序与精确搜索完全一致。
          </div>
        </div>
      </div>
    </div>
  );
}

/** 第 11 镜：核对原件 + 三条工程决策规则 */
function Shot11Checklist({frame, fps, events}) {
  const pOrig = springProgress(frame, 0, fps);
  const pR1 = springProgress(frame, events.r1 ?? 560, fps);
  const pR2 = springProgress(frame, events.r2 ?? 920, fps);
  const pR3 = springProgress(frame, events.r3 ?? 1320, fps);

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 22, height: '100%'}}>
      <div
        style={{
          borderRadius: 20,
          background: C.card,
          border: `2.5px solid ${C.teal}`,
          padding: '22px 28px',
          opacity: pOrig,
        }}
      >
        <div style={{fontFamily: mono, fontSize: 21, fontWeight: 800, color: C.teal}}>
          回到原问句 · 核对 #56《离线附件说明.txt》原文 [0, 62)
        </div>
        <div style={{fontSize: 27, color: C.ink, lineHeight: 1.5, marginTop: 10}}>
          打开离线模式后，
          <HighlightSpan progress={pOrig} color={C.amber}>
            只适用于断网前已经下载的附件
          </HighlightSpan>
          。未下载的附件要联网后再打开。
        </div>
      </div>

      <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 22, flex: 1}}>
        {[
          {
            n: '规则 01',
            title: '小库直接精确扫',
            body: '几千条以内，全表精确扫描耗时不到几毫秒，又快又 100% 准确，不必急着上近似索引。',
            p: pR1,
            accent: C.teal,
          },
          {
            n: '规则 02',
            title: '大库用精确抽检调参',
            body: '数据上万后再用近似索引，定期拿真实查询的精确结果当标尺算 Recall@K，校准 ef_search。',
            p: pR2,
            accent: C.ink,
          },
          {
            n: '规则 03',
            title: '高选择性过滤防截断',
            body: '带 WHERE 标签过滤时，开启 iterative_scan，或先过滤缩小范围再精确计算。',
            p: pR3,
            accent: C.rust,
          },
        ].map(card => (
          <div
            key={card.n}
            style={{
              borderRadius: 22,
              background: C.card,
              border: `2.5px solid ${card.accent}`,
              padding: '26px 26px',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
              opacity: card.p,
              transform: `translateY(${(1 - card.p) * 18}px)`,
            }}
          >
            <div style={{fontFamily: mono, fontSize: 22, fontWeight: 900, color: card.accent}}>{card.n}</div>
            <div style={{fontSize: 30, fontWeight: 850, color: C.ink}}>{card.title}</div>
            <div style={{fontSize: 23, color: C.muted, lineHeight: 1.55}}>{card.body}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** 第 12 镜：下节预告 */
function Shot12Outro({frame, fps, events}) {
  const p1 = springProgress(frame, 0, fps);
  const p2 = springProgress(frame, events.next ?? 420, fps);

  return (
    <div style={{display: 'grid', gridTemplateColumns: '1fr 1.15fr', gap: 28, height: '100%'}}>
      <div
        style={{
          borderRadius: 22,
          background: C.paperWarm,
          border: `2px solid ${C.rule}`,
          padding: '36px 36px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 18,
          opacity: p1,
        }}
      >
        <div style={{fontFamily: mono, fontSize: 22, fontWeight: 800, color: C.teal}}>本课核心实测沉淀</div>
        <div style={{fontSize: 30, fontWeight: 800, color: C.ink, lineHeight: 1.5}}>
          • 精确搜索 vs 近似搜索边界<br />
          • ef_search 速度与 Recall@10 旋钮<br />
          • 后过滤陷阱与迭代扫描修复
        </div>
      </div>

      <div
        style={{
          borderRadius: 22,
          background: C.codeBg,
          color: C.codeText,
          padding: '40px 42px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 20,
          opacity: p2,
          transform: `translateX(${(1 - p2) * 20}px)`,
        }}
      >
        <div style={{fontFamily: mono, fontSize: 24, fontWeight: 800, color: C.amber}}>NEXT LESSON · 第 19 课预告</div>
        <div style={{fontSize: 46, fontWeight: 900, lineHeight: 1.25}}>
          拆开 HNSW 索引：<br />多层小世界图如何跳着找？
        </div>
        <div style={{fontSize: 26, color: '#bcd6cb', lineHeight: 1.5}}>
          为什么它不用逐条遍历，也能在毫秒内跳到真正相似的向量附近？下一课见。
        </div>
      </div>
    </div>
  );
}

const SHOT_COMPONENTS = {
  1: Shot01Opening,
  2: Shot02Intro,
  3: Shot03ExactConcept,
  4: Shot04AnnAndRecall,
  5: Shot05ScaleExact,
  6: Shot06PredictOne,
  7: Shot07EfReveal,
  8: Shot08Tradeoff,
  9: Shot09PredictFilter,
  10: Shot10FilterReveal,
  11: Shot11Checklist,
  12: Shot12Outro,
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
      accentRust={shotMeta.id === 6 || shotMeta.id === 9 || shotMeta.id === 10}
      caption={subtitle}
    >
      <div style={{position: 'absolute', left: 88, top: 198, width: 1744, height: 682}}>
        <Comp frame={frame} fps={fps} shot={shotMeta} events={events} />
      </div>
    </LessonPaperWide>
  );
}

export function Lesson18FullAnimation() {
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
