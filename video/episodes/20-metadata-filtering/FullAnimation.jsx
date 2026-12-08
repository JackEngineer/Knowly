import React from 'react';
import {AbsoluteFill, Sequence, useCurrentFrame, useVideoConfig} from 'remotion';
import LessonPaperWide from '../../lesson/LessonPaperWide';
import evidence from '../../../lessons/20-metadata-filtering/实验/实验回读.json';
import story from './story.json';
import fullTiming from './full-build/timing.json';
import fullAnimEvents from './full-build/animation-events.json';
import {AnalogGauge, C, HighlightSpan, ModeToggleSwitch, clamp, mono, springProgress} from './MotionWidgets';

const BENCH = evidence.benchmark;
const STATS = BENCH.table_stats;
const FP = BENCH.index_footprint;
const MODES = BENCH.global_hnsw_modes;
const EXACT = BENCH.exact_seq_baseline;
const PARTIAL = BENCH.partial_hnsw_strict_0p6pct;
const PRE = BENCH.prefilter_exact_fallback;
const RQ = BENCH.real_query_comparison;

/** 确定性伪随机坐标，供点云与迷航动画稳定复用（禁止渲染帧闪烁） */
function seededPoint(i, salt = 1) {
  const a = Math.sin((i + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  const b = Math.sin((i + 1) * 39.3468 + salt * 11.135) * 24634.6345;
  return [a - Math.floor(a), b - Math.floor(b)];
}

/** 第 01 镜：0 秒高能反常识双翻车钩子 */
function Shot01Hook({frame, fps, events}) {
  const pSql = springProgress(frame, events.hookSql, fps);
  const pValid = springProgress(frame, events.valid120, fps);
  const pZero = springProgress(frame, events.zeroHit, fps);
  const pNoFilter = springProgress(frame, events.noFilter, fps);
  const pLegacy = springProgress(frame, events.allLegacy, fps);
  const pReal = springProgress(frame, events.realBench, fps);
  const pEnv = springProgress(frame, events.benchEnv, fps);
  const pScale = springProgress(frame, events.benchScale, fps);

  const leftCount = Math.round(STATS.strict_0p6pct * pValid * (1 - pZero));
  const legacyItems = RQ.unfiltered_hnsw_top10.slice(0, 5);

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 18, height: '100%'}}>
      {/* 顶部真实 SQL 条件条 */}
      <div
        style={{
          borderRadius: 18,
          background: C.codeBg,
          color: C.codeText,
          padding: '16px 26px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontFamily: mono,
          fontSize: 23,
          fontWeight: 700,
          opacity: pSql,
          transform: `translateY(${(1 - pSql) * 16}px)`,
          border: `2.5px solid ${C.teal}`,
        }}
      >
        <div>
          <span style={{color: '#86efac'}}>SELECT</span> id <span style={{color: '#86efac'}}>FROM</span> bench_docs{' '}
          <span style={{color: C.amber, fontWeight: 900}}>WHERE source_group=&apos;kb_offline&apos; AND status=&apos;active&apos;</span>{' '}
          <span style={{color: '#86efac'}}>ORDER BY</span> vec &lt;=&gt; $q <span style={{color: C.amber}}>LIMIT 10</span>;
        </div>
      </div>

      {/* 中间左右双联翻车现场 */}
      <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, flex: 1}}>
        {/* 左侧：加了 WHERE 反而变 0 条 */}
        <div
          style={{
            borderRadius: 22,
            background: C.card,
            border: `3px solid ${pZero > 0.2 ? C.rust : C.teal}`,
            padding: '24px 28px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: pValid,
            transform: `translateY(${(1 - pValid) * 20}px)`,
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontSize: 24, fontWeight: 900, color: C.ink}}>加了 WHERE 过滤（默认 HNSW）</span>
            <span
              style={{
                fontFamily: mono,
                fontSize: 20,
                fontWeight: 900,
                padding: '5px 14px',
                borderRadius: 10,
                background: C.tealSoft,
                color: C.teal,
              }}
            >
              库内有效 {STATS.strict_0p6pct} 条
            </span>
          </div>

          <div style={{display: 'flex', alignItems: 'baseline', gap: 18}}>
            <div
              style={{
                fontFamily: mono,
                fontSize: 108,
                fontWeight: 950,
                lineHeight: 1,
                color: pZero > 0.35 ? C.rust : C.teal,
              }}
            >
              {leftCount}
            </div>
            <div style={{display: 'flex', flexDirection: 'column', gap: 6}}>
              <span style={{fontSize: 26, fontWeight: 900, color: pZero > 0.35 ? C.rust : C.muted}}>
                {pZero > 0.35 ? '条返回（直接交白卷）' : '条现行有效文档在库'}
              </span>
              <span style={{fontFamily: mono, fontSize: 20, color: C.muted}}>
                LIMIT 10 → 实测返回 {RQ.filtered_hnsw_off_top10.length} / 10
              </span>
            </div>
          </div>

          {/* 红警空结果印章 */}
          <div
            style={{
              padding: '12px 18px',
              borderRadius: 14,
              background: C.rustSoft,
              border: `2.5px solid ${C.rust}`,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              opacity: pZero,
              transform: `scale(${0.86 + 0.14 * pZero})`,
            }}
          >
            <span style={{fontSize: 22, fontWeight: 900, color: C.rust}}>空结果饥饿（Post-filter Starvation）</span>
            <span style={{fontFamily: mono, fontSize: 24, fontWeight: 950, color: C.rust}}>0 / 10</span>
          </div>
        </div>

        {/* 右侧：不加过滤全被旧稿占满 */}
        <div
          style={{
            borderRadius: 22,
            background: C.card,
            border: `3px solid ${pLegacy > 0.2 ? C.rust : C.rule}`,
            padding: '24px 28px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: pNoFilter,
            transform: `translateY(${(1 - pNoFilter) * 20}px)`,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontSize: 24, fontWeight: 900, color: C.ink}}>不加过滤（纯 HNSW 语义搜）</span>
            <span
              style={{
                fontFamily: mono,
                fontSize: 20,
                fontWeight: 900,
                padding: '5px 14px',
                borderRadius: 10,
                background: C.rustSoft,
                color: C.rust,
                opacity: pLegacy,
              }}
            >
              有效现行 0 / 10
            </span>
          </div>

          <div style={{display: 'flex', flexDirection: 'column', gap: 10}}>
            {legacyItems.map((row, idx) => {
              const pRow = springProgress(frame, (events.allLegacy || 0) + idx * 4, fps);
              return (
                <div
                  key={row.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '9px 16px',
                    borderRadius: 12,
                    background: pRow > 0.4 ? C.rustSoft : C.paperWarm,
                    border: `2px solid ${pRow > 0.4 ? C.rust : C.rule}`,
                    fontFamily: mono,
                    fontSize: 19,
                  }}
                >
                  <span style={{fontWeight: 850, color: C.ink}}>
                    #{idx + 1} · ID {row.id} · dist {row.dist.toFixed(4)}
                  </span>
                  <span
                    style={{
                      fontWeight: 900,
                      color: '#fff',
                      background: C.rust,
                      padding: '2px 10px',
                      borderRadius: 8,
                      fontSize: 16,
                      opacity: pRow,
                      transform: `scale(${0.7 + 0.3 * pRow})`,
                    }}
                  >
                    {row.source_group} · {row.status} ({row.doc_year})
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 底部真实环境凭证条 */}
      <div
        style={{
          borderRadius: 16,
          background: C.tealSoft,
          border: `2.5px solid ${C.teal}`,
          padding: '13px 24px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          opacity: pReal,
          transform: `translateY(${(1 - pReal) * 14}px)`,
        }}
      >
        <span style={{fontSize: 22, fontWeight: 900, color: C.teal}}>本地实测 · 绝非云评测</span>
        <span style={{fontFamily: mono, fontSize: 21, fontWeight: 850, color: C.ink, opacity: pEnv}}>
          PostgreSQL 17.11 + pgvector {evidence.environment.pgvector_version}
          <span style={{color: C.teal, fontWeight: 950, opacity: pScale}}>
            {' '}· {STATS.total.toLocaleString()} × 1024d halfvec
          </span>
        </span>
      </div>
    </div>
  );
}

/** 第 02 镜：Metadata 是什么 + 图书馆书脊比喻 + 真实问句污染证据 */
function Shot02ConceptAndPollution({frame, fps, events}) {
  const pDef = springProgress(frame, events.defineMeta, fps);
  const pTag = springProgress(frame, events.archiveTag, fps);
  const pList = springProgress(frame, events.tagList, fps);
  const pSpine = springProgress(frame, events.librarySpine, fps);
  const pSem = springProgress(frame, events.semanticOnly, fps);
  const pQuery = springProgress(frame, events.realQuery, fps);
  const pPoll = springProgress(frame, events.pollutedTop10, fps);
  const pZeroV = springProgress(frame, events.zeroValid, fps);
  const pKick = springProgress(frame, events.kickedOut, fps);

  const metaChips = [
    {k: 'source_group', v: 'kb_offline', zh: '来源知识库'},
    {k: 'status', v: 'active', zh: '生效状态'},
    {k: 'doc_year', v: '2026', zh: '文档年份'},
    {k: 'tags (JSONB)', v: '{"verified":true}', zh: '自定义标签'},
  ];

  return (
    <div style={{display: 'grid', gridTemplateColumns: '1.04fr 0.96fr', gap: 26, height: '100%'}}>
      {/* 左侧：向量 + 档案标签卡 + 书脊红章隐喻 */}
      <div
        style={{
          borderRadius: 22,
          background: C.card,
          border: `2.5px solid ${C.teal}`,
          padding: '24px 26px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          opacity: pDef,
          transform: `translateY(${(1 - pDef) * 18}px)`,
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
          <div style={{display: 'flex', alignItems: 'baseline', gap: 12}}>
            <span style={{fontFamily: mono, fontSize: 34, fontWeight: 950, color: C.teal}}>Metadata</span>
            <span style={{fontSize: 28, fontWeight: 900, color: C.ink}}>元数据 = 向量旁的档案标签</span>
          </div>
        </div>

        {/* 实体向量块 + 四枚吸附标签芯片 */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '0.42fr 0.58fr',
            gap: 18,
            alignItems: 'stretch',
            opacity: pTag,
          }}
        >
          <div
            style={{
              borderRadius: 16,
              background: C.codeBg,
              color: C.codeText,
              padding: '18px 16px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              border: `2px solid ${C.teal}`,
            }}
          >
            <div style={{fontSize: 18, fontWeight: 850, color: C.amber}}>1024 维向量</div>
            <div style={{fontFamily: mono, fontSize: 16, lineHeight: 1.5, color: '#a7f3d0'}}>
              [0.041, -0.118,
              <br />
              0.273, 0.009,
              <br />
              ..., -0.084]
            </div>
            <div style={{fontSize: 18, fontWeight: 850, color: '#fff', background: C.teal, padding: '6px 10px', borderRadius: 8, textAlign: 'center'}}>
              只管「意思像不像」
            </div>
          </div>

          <div style={{display: 'flex', flexDirection: 'column', gap: 10}}>
            {metaChips.map((chip, i) => {
              const pC = springProgress(frame, (events.tagList || 0) + i * 5, fps);
              return (
                <div
                  key={chip.k}
                  style={{
                    borderRadius: 12,
                    background: C.tealSoft,
                    border: `2px solid ${C.tealLine}`,
                    padding: '9px 14px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    opacity: pC * pList,
                    transform: `translateX(${(1 - pC) * 26}px)`,
                  }}
                >
                  <div>
                    <div style={{fontFamily: mono, fontSize: 17, fontWeight: 900, color: C.ink}}>{chip.k}</div>
                    <div style={{fontSize: 15, fontWeight: 700, color: C.muted}}>{chip.zh}</div>
                  </div>
                  <span style={{fontFamily: mono, fontSize: 16, fontWeight: 900, color: C.teal, background: '#fff', padding: '4px 10px', borderRadius: 8}}>
                    {chip.v}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* 图书馆书脊隐喻条 */}
        <div
          style={{
            borderRadius: 16,
            background: C.paperWarm,
            border: `2px solid ${C.rule}`,
            padding: '16px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            opacity: pSpine,
            transform: `translateY(${(1 - pSpine) * 14}px)`,
          }}
        >
          <div style={{display: 'flex', flexDirection: 'column', gap: 4}}>
            <span style={{fontSize: 21, fontWeight: 900, color: C.ink}}>就像图书馆书脊上的档案标牌</span>
            <span style={{fontSize: 18, fontWeight: 750, color: C.muted, opacity: pSem}}>
              分类号 · 出版年份 · 红色「已下架」戳章 → 管住「条件对不对」
            </span>
          </div>
          <div
            style={{
              padding: '8px 16px',
              borderRadius: 10,
              border: `3px solid ${C.rust}`,
              color: C.rust,
              fontSize: 20,
              fontWeight: 950,
              transform: `rotate(-6deg) scale(${0.8 + 0.2 * pSpine})`,
              background: C.rustSoft,
              whiteSpace: 'nowrap',
            }}
          >
            已下架
          </div>
        </div>
      </div>

      {/* 右侧：真实问句无过滤污染现场 */}
      <div
        style={{
          borderRadius: 22,
          background: C.card,
          border: `2.5px solid ${pPoll > 0.3 ? C.rust : C.rule}`,
          padding: '24px 26px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          opacity: pQuery,
          transform: `translateY(${(1 - pQuery) * 18}px)`,
        }}
      >
        <div
          style={{
            borderRadius: 14,
            background: C.amberSoft,
            border: `2px solid ${C.amber}`,
            padding: '12px 18px',
          }}
        >
          <div style={{fontSize: 16, fontWeight: 800, color: '#875008'}}>真实测试问句</div>
          <div style={{fontSize: 23, fontWeight: 950, color: C.ink, marginTop: 2}}>「{evidence.query_text}」</div>
        </div>

        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', opacity: pPoll}}>
          <span style={{fontSize: 21, fontWeight: 900, color: C.rust}}>纯 HNSW 无过滤 Top-10</span>
          <span style={{fontFamily: mono, fontSize: 20, fontWeight: 950, color: '#fff', background: C.rust, padding: '4px 14px', borderRadius: 99, opacity: pZeroV}}>
            有效现行 0 条
          </span>
        </div>

        <div style={{display: 'flex', flexDirection: 'column', gap: 8, opacity: pPoll}}>
          {RQ.unfiltered_hnsw_top10.slice(0, 5).map((row, idx) => (
            <div
              key={row.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '8px 14px',
                borderRadius: 10,
                background: C.rustSoft,
                border: `1.5px solid ${C.rust}`,
                fontFamily: mono,
                fontSize: 17,
              }}
            >
              <span style={{fontWeight: 850, color: C.ink}}>
                Top {idx + 1} · ID {row.id}
              </span>
              <span style={{color: C.rust, fontWeight: 850}}>
                dist {row.dist.toFixed(4)} · {row.source_group} / {row.status}
              </span>
            </div>
          ))}
        </div>

        {/* 红线之外被挤出的 #56 */}
        <div
          style={{
            borderTop: `3px dashed ${C.rust}`,
            paddingTop: 12,
            opacity: pKick,
            transform: `translateY(${(1 - pKick) * 16}px)`,
          }}
        >
          <div
            style={{
              borderRadius: 14,
              background: C.tealSoft,
              border: `2.5px solid ${C.teal}`,
              padding: '12px 16px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div>
              <div style={{fontSize: 20, fontWeight: 950, color: C.teal}}>#56《离线附件说明》· 现行生效</div>
              <div style={{fontFamily: mono, fontSize: 16, color: C.muted}}>dist 0.2895 · kb_offline · active · 2026</div>
            </div>
            <span style={{fontSize: 18, fontWeight: 950, color: '#fff', background: C.rust, padding: '5px 12px', borderRadius: 10}}>
              被挤出前十
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** 第 03 镜：后过滤饿死机理解剖（HNSW ef_search=40 先抓后筛漏斗） */
function Shot03PostFilterStarvation({frame, fps, events}) {
  const pWhy = springProgress(frame, events.whyZero, fps);
  const pPost = springProgress(frame, events.postFilter, fps);
  const pOff = springProgress(frame, events.iterOff, fps);
  const pIgnore = springProgress(frame, events.ignoreWhere, fps);
  const pGrab = springProgress(frame, events.grab40, fps);
  const pSieve = springProgress(frame, events.sieveWhere, fps);
  const pEmpty = springProgress(frame, events.emptyResult, fps);
  const pBroad = springProgress(frame, events.broad20, fps);
  const pUnder = springProgress(frame, events.allUnder, fps);
  const pCrash = springProgress(frame, events.recallCrash, fps);

  const broadOff = MODES.off.broad_20pct;

  // 24 颗代表 ef_search=40 抓出的高相似红色废稿球
  const balls = Array.from({length: 24}, (_, i) => {
    const col = i % 6;
    const row = Math.floor(i / 6);
    const startX = 110 + col * 84;
    const startY = 76 + row * 42;
    const funnelX = 240 + (col - 2.5) * 34;
    const funnelY = 250 + row * 18;
    const bounceX = col < 3 ? 65 + col * 24 : 500 + (col - 3) * 24;
    const bounceY = 305 + row * 24;

    const x = startX + (funnelX - startX) * pGrab + (bounceX - funnelX) * pSieve;
    const y = startY + (funnelY - startY) * pGrab + (bounceY - funnelY) * pSieve;
    return {x, y, idx: i};
  });

  return (
    <div style={{display: 'grid', gridTemplateColumns: '1.12fr 0.88fr', gap: 24, height: '100%'}}>
      {/* 左侧：SVG 物理后过滤漏斗动画 */}
      <div
        style={{
          borderRadius: 22,
          background: C.card,
          border: `2.5px solid ${C.rust}`,
          padding: '20px 24px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          opacity: pWhy,
        }}
      >
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <span style={{fontSize: 22, fontWeight: 900, color: C.ink}}>pgvector 默认执行路径：Post-filtering 后过滤</span>
          <span
            style={{
              fontFamily: mono,
              fontSize: 18,
              fontWeight: 900,
              color: '#fff',
              background: C.rust,
              padding: '5px 12px',
              borderRadius: 10,
              opacity: pOff,
            }}
          >
            iterative_scan = off
          </span>
        </div>

        <svg viewBox="0 0 640 460" style={{width: '100%', height: 470}}>
          {/* 阶段 1 框：HNSW 图先抓 40 个最近邻 */}
          <rect x="12" y="16" width="616" height="205" rx="18" fill={C.paperWarm} stroke={pIgnore > 0.3 ? C.rust : C.rule} strokeWidth={pIgnore > 0.3 ? '3.5' : '2.5'} />
          <text x="320" y="46" textAnchor="middle" fontSize="17" fontWeight="900" fill={pIgnore > 0.3 ? C.rust : C.ink}>
            ① HNSW 先无视 WHERE，按 ef_search = 40 抓出 40 个最近邻
          </text>

          {/* 漏斗斜面 */}
          <path d="M 120 222 L 220 326 L 420 326 L 520 222 Z" fill={C.tealSoft} opacity={0.45 * pPost} />

          {/* 阶段 2：蓝色/青绿 WHERE 金属滤网 */}
          <g opacity={pPost}>
            <rect x="175" y="318" width="290" height="22" rx="11" fill={C.teal} />
            <text x="320" y="334" textAnchor="middle" fontSize="15" fontWeight="900" fill="#fff" fontFamily={mono}>
              WHERE kb_offline AND active
            </text>
          </g>

          {/* 动态向量球 */}
          {balls.map(b => (
            <g key={b.idx} opacity={0.25 + 0.75 * pGrab}>
              <circle cx={b.x} cy={b.y} r="13" fill={C.rust} stroke="#fff" strokeWidth="2" />
              {pSieve > 0.35 && (
                <text x={b.x} y={b.y + 5} textAnchor="middle" fontSize="14" fontWeight="950" fill="#fff">
                  ×
                </text>
              )}
            </g>
          ))}

          {/* 阶段 3：底部 LIMIT 10 托盘 */}
          <g opacity={pEmpty}>
            <rect x="125" y="376" width="390" height="70" rx="14" fill={C.rustSoft} stroke={C.rust} strokeWidth="3" strokeDasharray="8 6" />
            <text x="320" y="408" textAnchor="middle" fontSize="21" fontWeight="950" fill={C.rust}>
              出口托盘：0 / 10（全军覆没）
            </text>
            <text x="320" y="433" textAnchor="middle" fontSize="16" fontWeight="800" fill={C.muted}>
              40 个近邻全是旧稿，筛完一条不剩
            </text>
          </g>
        </svg>

        <div style={{fontSize: 18, fontWeight: 800, color: C.muted, textAlign: 'center'}}>
          0.6% 严格过滤实测：30 次查询中 <span style={{color: C.rust, fontWeight: 950}}>30 / 30 次返回 0 条</span>（Recall@10 = 0.0%）
        </div>
      </div>

      {/* 右侧：放宽到 20% 依然全面坍塌 */}
      <div
        style={{
          borderRadius: 22,
          background: C.card,
          border: `2.5px solid ${C.rust}`,
          padding: '24px 26px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          opacity: pBroad,
          transform: `translateY(${(1 - pBroad) * 20}px)`,
        }}
      >
        <div>
          <div style={{fontSize: 20, fontWeight: 850, color: C.rust}}>就算放宽到 20%（4,000 条有效）</div>
          <div style={{fontFamily: mono, fontSize: 19, color: C.muted, marginTop: 4}}>WHERE status = &apos;active&apos;</div>
        </div>

        <div style={{display: 'flex', justifyContent: 'center', opacity: pCrash}}>
          <AnalogGauge
            valueRatio={broadOff.avg_recall_at_10 * pCrash}
            valueText={`${(broadOff.avg_recall_at_10 * 100 * pCrash).toFixed(1)}%`}
            label="平均 Recall@10（iter = off）"
            higherIsBetter={true}
            size={300}
          />
        </div>

        <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, opacity: pUnder}}>
          <div style={{borderRadius: 16, background: C.rustSoft, border: `2px solid ${C.rust}`, padding: '16px 18px'}}>
            <div style={{fontSize: 17, fontWeight: 800, color: C.muted}}>平均返回条数</div>
            <div style={{fontFamily: mono, fontSize: 44, fontWeight: 950, color: C.rust, marginTop: 4}}>
              {broadOff.avg_returned.toFixed(2)}
              <span style={{fontSize: 22}}> / 10</span>
            </div>
          </div>
          <div style={{borderRadius: 16, background: C.rustSoft, border: `2px solid ${C.rust}`, padding: '16px 18px'}}>
            <div style={{fontSize: 17, fontWeight: 800, color: C.muted}}>凑不齐 10 条次数</div>
            <div style={{fontFamily: mono, fontSize: 44, fontWeight: 950, color: C.rust, marginTop: 4}}>
              {broadOff.underfilled_queries}
              <span style={{fontSize: 22}}> / 30</span>
            </div>
          </div>
        </div>

        <div style={{borderRadius: 12, background: C.paperWarm, padding: '12px 16px', fontSize: 18, fontWeight: 800, color: C.ink}}>
          其中 <span style={{color: C.rust, fontFamily: mono}}>{broadOff.zero_result_queries} / 30</span> 次直接返回 0 条，根本无法上线
        </div>
      </div>
    </div>
  );
}

/** 第 04 镜：解法一 —— hnsw.iterative_scan = relaxed_order 自动扩搜救场 */
function Shot04IterativeScan({frame, fps, events}) {
  const pFix = springProgress(frame, events.oneLineFix, fps);
  const pSet = springProgress(frame, events.setRelaxed, fps);
  const pAuto = springProgress(frame, events.autoExpand, fps);
  const pUntil = springProgress(frame, events.untilFull, fps);
  const pFull = springProgress(frame, events.broadFull, fps);
  const pRec = springProgress(frame, events.recall99, fps);
  const pFast = springProgress(frame, events.fast15x, fps);

  const broadOff = MODES.off.broad_20pct;
  const broadRel = MODES.relaxed_order.broad_20pct;
  const broadSeq = EXACT.broad_20pct;
  const speedup = broadSeq.median_query_ms / broadRel.median_query_ms;

  const radarR = 62 + 100 * pAuto;
  const greenTargets = [
    [292, 168], [344, 194], [228, 138], [396, 152], [212, 234],
    [408, 240], [176, 182], [442, 190], [278, 86], [368, 286],
  ];
  const collected = Math.min(10, Math.round(2 + 8 * pUntil));

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 18, height: '100%'}}>
      {/* 顶部一行 SQL + 拨动开关 */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 18,
          opacity: pFix,
          transform: `translateY(${(1 - pFix) * 14}px)`,
        }}
      >
        <div
          style={{
            flex: 1,
            borderRadius: 16,
            background: C.codeBg,
            color: C.codeText,
            padding: '15px 24px',
            fontFamily: mono,
            fontSize: 25,
            fontWeight: 850,
            border: `2.5px solid ${C.teal}`,
          }}
        >
          <span style={{color: '#86efac'}}>SET</span> hnsw.iterative_scan ={' '}
          <span style={{color: C.amber}}>relaxed_order</span>;
        </div>
        <ModeToggleSwitch progress={pSet} />
      </div>

      {/* 主体：左雷达自动扩搜 + 右 20% 实测翻盘 */}
      <div style={{display: 'grid', gridTemplateColumns: '1.05fr 0.95fr', gap: 24, flex: 1}}>
        {/* 左侧：多环雷达扩搜 */}
        <div
          style={{
            borderRadius: 22,
            background: C.card,
            border: `2.5px solid ${C.teal}`,
            padding: '18px 22px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: pSet,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontSize: 21, fontWeight: 900, color: C.ink}}>图内逐圈自动扩搜（零改表结构）</span>
            <span style={{fontFamily: mono, fontSize: 20, fontWeight: 950, color: C.teal, background: C.tealSoft, padding: '4px 14px', borderRadius: 99}}>
              已凑满 {collected} / 10
            </span>
          </div>

          <svg viewBox="0 0 620 410" style={{width: '100%', height: 400}}>
            {/* 三圈参考边界 */}
            <circle cx="310" cy="182" r="62" fill={C.rustSoft} fillOpacity="0.45" stroke={C.rust} strokeDasharray="6 6" strokeWidth="2" />
            <circle cx="310" cy="182" r="112" fill={C.tealSoft} fillOpacity={0.35 * pAuto} stroke={C.tealLine} strokeDasharray="6 6" strokeWidth="2" />
            <circle cx="310" cy="182" r={radarR} fill={C.tealSoft} fillOpacity={0.28 * pAuto} stroke={C.teal} strokeWidth="3.5" />

            {/* 中心查询点 */}
            <circle cx="310" cy="182" r="12" fill={C.amber} stroke={C.ink} strokeWidth="3" />
            <text x="310" y="212" textAnchor="middle" fontSize="15" fontWeight="900" fill={C.ink}>
              Query
            </text>

            {/* 红点干扰背景 */}
            {Array.from({length: 36}, (_, i) => {
              const [rx, ry] = seededPoint(i, 9);
              const px = 90 + rx * 440;
              const py = 30 + ry * 290;
              return <circle key={i} cx={px} cy={py} r="6.5" fill={C.rust} opacity="0.45" />;
            })}

            {/* 10 颗青绿有效节点随扩搜逐一点亮 */}
            {greenTargets.map(([gx, gy], idx) => {
              const dist = Math.hypot(gx - 310, gy - 182);
              const hit = dist <= radarR + 8;
              return (
                <g key={idx}>
                  {hit && <line x1="310" y1="182" x2={gx} y2={gy} stroke={C.teal} strokeWidth="2" opacity="0.4" />}
                  <circle
                    cx={gx}
                    cy={gy}
                    r={hit ? 12 : 8}
                    fill={hit ? C.teal : '#9eb8ae'}
                    stroke="#fff"
                    strokeWidth="2.5"
                  />
                  {hit && (
                    <text x={gx} y={gy + 5} textAnchor="middle" fontSize="13" fontWeight="950" fill="#fff">
                      ✓
                    </text>
                  )}
                </g>
              );
            })}

            <text x="310" y="392" textAnchor="middle" fontSize="17" fontWeight="850" fill={C.teal}>
              Round 1 (40 候选不够) → 自动沿图扩搜 Round 2 / Round 3 → 凑满 10 条停止
            </text>
          </svg>
        </div>

        {/* 右侧：20% 宽松过滤逆转指标 */}
        <div
          style={{
            borderRadius: 22,
            background: C.card,
            border: `2.5px solid ${C.teal}`,
            padding: '22px 26px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: pFull,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontSize: 22, fontWeight: 900, color: C.ink}}>20% 宽松过滤实测逆转</span>
            <span style={{fontFamily: mono, fontSize: 19, fontWeight: 900, color: '#fff', background: C.teal, padding: '4px 14px', borderRadius: 10}}>
              30 / 30 凑满 10 条
            </span>
          </div>

          <div style={{display: 'flex', justifyContent: 'center'}}>
            <AnalogGauge
              valueRatio={broadOff.avg_recall_at_10 + (broadRel.avg_recall_at_10 - broadOff.avg_recall_at_10) * pRec}
              valueText={`${((broadOff.avg_recall_at_10 + (broadRel.avg_recall_at_10 - broadOff.avg_recall_at_10) * pRec) * 100).toFixed(1)}%`}
              label="Recall@10：23.7% → 99.0%"
              higherIsBetter={true}
              size={290}
            />
          </div>

          {/* 延迟对比条：0.384ms vs 5.954ms */}
          <div style={{display: 'flex', flexDirection: 'column', gap: 12, opacity: pFast}}>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
              <span style={{fontSize: 20, fontWeight: 850, color: C.ink}}>查询中位延迟对比</span>
              <span style={{fontFamily: mono, fontSize: 22, fontWeight: 950, color: C.teal}}>
                快 {speedup.toFixed(1)}×
              </span>
            </div>
            <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
              <span style={{fontSize: 17, fontWeight: 800, color: C.muted, width: 138}}>精确全表扫描</span>
              <div style={{flex: 1, height: 22, background: '#e7ece5', borderRadius: 8, overflow: 'hidden'}}>
                <div style={{width: `${100 * pFast}%`, height: '100%', background: '#8a9992', borderRadius: 8}} />
              </div>
              <span style={{fontFamily: mono, fontSize: 19, fontWeight: 850, color: C.muted, width: 104, textAlign: 'right'}}>
                {broadSeq.median_query_ms.toFixed(2)} ms
              </span>
            </div>
            <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
              <span style={{fontSize: 17, fontWeight: 900, color: C.teal, width: 138}}>HNSW 迭代扫描</span>
              <div style={{flex: 1, height: 24, background: C.tealSoft, borderRadius: 8, overflow: 'hidden'}}>
                <div style={{width: `${Math.max(8, (broadRel.median_query_ms / broadSeq.median_query_ms) * 100 * pFast)}%`, height: '100%', background: C.teal, borderRadius: 8}} />
              </div>
              <span style={{fontFamily: mono, fontSize: 20, fontWeight: 950, color: C.teal, width: 104, textAlign: 'right'}}>
                {broadRel.median_query_ms.toFixed(3)} ms
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** 第 05 镜：核心反转 —— 低选择性下迭代扫描失控（读页爆炸到 65,045 页 / 43.16ms） */
function Shot05SelectivityExplosion({frame, fps, events}) {
  const pNot = springProgress(frame, events.notSilver, fps);
  const pCost = springProgress(frame, events.costRise, fps);
  const pStrict = springProgress(frame, events.strict0p6, fps);
  const pFill10 = springProgress(frame, events.canFill10, fps);
  const pWander = springProgress(frame, events.wanderBlocks, fps);
  const p24k = springProgress(frame, events.read24k, fps);
  const pSlow19 = springProgress(frame, events.slow19x, fps);
  const pNarrow = springProgress(frame, events.narrow0p15, fps);
  const pExp = springProgress(frame, events.explode43ms, fps);
  const pBoom = springProgress(frame, events.boom43, fps);

  const bRel = MODES.relaxed_order.broad_20pct;
  const sRel = MODES.relaxed_order.strict_0p6pct;
  const sSeq = EXACT.strict_0p6pct;
  const nRel = MODES.relaxed_order.narrow_0p15pct;

  const wanderPath =
    'M 280 215 L 220 140 L 350 110 L 440 190 L 390 300 L 180 315 L 120 205 L 195 95 L 470 120 L 500 285 L 285 355 L 110 305';
  const totalLen = 2200;
  const drawLen = totalLen * clamp(pWander * 0.6 + pExp * 0.4, 0, 1);

  const rows = [
    {
      label: '宽松 20%（4,000 条）',
      blocks: bRel.median_buffers_blocks,
      ms: bRel.median_query_ms,
      barPct: 6,
      p: pCost,
      bad: false,
      note: '甜点区',
    },
    {
      label: '严格 0.6%（120 条）',
      blocks: sRel.median_buffers_blocks,
      ms: sRel.median_query_ms,
      barPct: 38,
      p: pSlow19,
      bad: true,
      note: `比全表(${sSeq.median_query_ms.toFixed(2)}ms)慢 ${(sRel.median_query_ms / sSeq.median_query_ms).toFixed(0)}×`,
    },
    {
      label: '极窄 0.15%（30 条 JSONB）',
      blocks: nRel.median_buffers_blocks,
      ms: nRel.median_query_ms,
      barPct: 100,
      p: pBoom,
      bad: true,
      note: '读页彻底失控',
    },
  ];

  return (
    <div style={{display: 'grid', gridTemplateColumns: '0.96fr 1.04fr', gap: 24, height: '100%'}}>
      {/* 左侧：全图迷航探针动画 */}
      <div
        style={{
          borderRadius: 22,
          background: C.card,
          border: `3px solid ${C.rust}`,
          padding: '20px 24px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          opacity: pNot,
        }}
      >
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <span style={{fontSize: 22, fontWeight: 900, color: C.rust}}>
            {pFill10 > 0.4 ? '虽凑满 10 条 · 但开始全图迷航' : '低选择性下的全图迷航'}
          </span>
          <span style={{fontFamily: mono, fontSize: 18, fontWeight: 900, color: '#fff', background: C.rust, padding: '4px 12px', borderRadius: 10}}>
            {pNarrow > 0.3 ? '目标仅 0.15% (30 条)' : pStrict > 0.3 ? '目标仅 0.6% (120 条)' : '20,000 节点图'}
          </span>
        </div>

        <svg viewBox="0 0 600 420" style={{width: '100%', height: 430}}>
          <rect x="16" y="14" width="568" height="390" rx="18" fill={C.paperWarm} stroke={C.rule} strokeWidth="2" />
          {/* 密集灰色/红色非目标点云 */}
          {Array.from({length: 96}, (_, i) => {
            const [rx, ry] = seededPoint(i, 23);
            return <circle key={i} cx={48 + rx * 504} cy={42 + ry * 336} r="5.5" fill={C.rust} opacity="0.34" />;
          })}

          {/* 稀疏目标绿点（越严越稀） */}
          {Array.from({length: pNarrow > 0.3 ? 3 : 8}, (_, i) => {
            const [rx, ry] = seededPoint(i, 99);
            return (
              <circle
                key={i}
                cx={68 + rx * 464}
                cy={58 + ry * 304}
                r="10"
                fill={C.teal}
                stroke="#fff"
                strokeWidth="2.5"
              />
            );
          })}

          {/* 红色反复绕路扩搜轨迹 */}
          <path
            d={wanderPath}
            fill="none"
            stroke={C.rust}
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={totalLen}
            strokeDashoffset={totalLen - drawLen}
          />
          <circle cx="280" cy="215" r="11" fill={C.amber} stroke={C.ink} strokeWidth="3" />
        </svg>

        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: mono, fontSize: 19, fontWeight: 900}}>
          <span style={{color: C.muted}}>迭代扫描读页数</span>
          <span style={{color: C.rust, fontSize: 24}}>
            {Math.round(
              1913 + (sRel.median_buffers_blocks - 1913) * p24k + (nRel.median_buffers_blocks - sRel.median_buffers_blocks) * pExp,
            ).toLocaleString()}{' '}
            blocks
          </span>
        </div>
      </div>

      {/* 右侧：三档选择性失控阶梯对比 */}
      <div
        style={{
          borderRadius: 22,
          background: C.card,
          border: `2.5px solid ${C.rule}`,
          padding: '22px 26px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          opacity: pCost,
        }}
      >
        <div style={{fontSize: 23, fontWeight: 950, color: C.ink}}>
          同一张全局 HNSW（relaxed_order）：过滤越严代价越炸
        </div>

        <div style={{display: 'flex', flexDirection: 'column', gap: 22, flex: 1, justifyContent: 'space-evenly'}}>
          {rows.map(item => (
            <div
              key={item.label}
              style={{
                borderRadius: 18,
                background: item.bad ? C.rustSoft : C.tealSoft,
                border: `2.5px solid ${item.bad ? C.rust : C.teal}`,
                padding: '16px 20px',
                opacity: item.p,
                transform: `translateY(${(1 - item.p) * 16}px)`,
              }}
            >
              <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10}}>
                <span style={{fontSize: 21, fontWeight: 900, color: C.ink}}>{item.label}</span>
                <span
                  style={{
                    fontFamily: mono,
                    fontSize: 18,
                    fontWeight: 900,
                    color: '#fff',
                    background: item.bad ? C.rust : C.teal,
                    padding: '4px 12px',
                    borderRadius: 8,
                  }}
                >
                  {item.note}
                </span>
              </div>
              <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
                <div style={{flex: 1, height: 22, background: '#fff', borderRadius: 8, overflow: 'hidden'}}>
                  <div
                    style={{
                      width: `${item.barPct * item.p}%`,
                      height: '100%',
                      background: item.bad ? C.rust : C.teal,
                      borderRadius: 8,
                    }}
                  />
                </div>
                <span style={{fontFamily: mono, fontSize: 26, fontWeight: 950, color: item.bad ? C.rust : C.teal, width: 132, textAlign: 'right'}}>
                  {item.ms.toFixed(2)} ms
                </span>
              </div>
              <div style={{fontFamily: mono, fontSize: 17, color: C.muted, marginTop: 8}}>
                中位读页：{item.blocks.toLocaleString()} blocks
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** 第 06 镜：解法二 —— Partial HNSW 部分索引（体积 < 1%，快 202 倍） */
function Shot06PartialHnsw({frame, fps, events}) {
  const pName = springProgress(frame, events.partialName, fps);
  const pBiz = springProgress(frame, events.bizSlice, fps);
  const pSql = springProgress(frame, events.partialSql, fps);
  const pWriteIdx = springProgress(frame, events.writeCreateIdx, fps);
  const pMini = springProgress(frame, events.miniGraph, fps);
  const pSize = springProgress(frame, events.tinySize, fps);
  const pBuild = springProgress(frame, events.build18ms, fps);
  const pFast = springProgress(frame, events.fast202x, fps);
  const pRec = springProgress(frame, events.recall100, fps);

  const sRel = MODES.relaxed_order.strict_0p6pct;
  const speedup = Math.round(sRel.median_query_ms / PARTIAL.median_query_ms);

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 18, height: '100%'}}>
      {/* 顶部 Partial Index SQL 高亮块 */}
      <div
        style={{
          borderRadius: 18,
          background: C.codeBg,
          color: C.codeText,
          padding: '16px 26px',
          fontFamily: mono,
          fontSize: 22,
          lineHeight: 1.45,
          border: `2.5px solid ${C.teal}`,
          opacity: pName,
          transform: `translateY(${(1 - pName) * 14}px)`,
        }}
      >
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6}}>
          <span style={{fontFamily: 'sans-serif', fontSize: 19, fontWeight: 900, color: C.amber}}>
            Partial Index（部分索引）· 专治高频固定业务切面
          </span>
          <span style={{fontSize: 17, color: '#86efac', opacity: pBiz}}>只为现行生效库建专属小图</span>
        </div>
        <div style={{opacity: 0.4 + 0.6 * pSql}}>
          CREATE INDEX idx_offline_active ON bench_docs USING hnsw (vec halfvec_cosine_ops){' '}
          <span style={{color: C.amber, fontWeight: 950, textDecoration: pWriteIdx > 0.4 ? 'underline' : 'none'}}>
            WHERE source_group=&apos;kb_offline&apos; AND status=&apos;active&apos;
          </span>;
        </div>
      </div>

      {/* 中间：全局巨图 vs 手术刀切出的迷你净图 */}
      <div style={{display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 20, alignItems: 'stretch', flex: 1}}>
        {/* 左侧全局巨图 */}
        <div
          style={{
            borderRadius: 22,
            background: C.card,
            border: `2.5px solid ${C.rule}`,
            padding: '20px 24px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: pBiz,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontSize: 21, fontWeight: 900, color: C.muted}}>全局 HNSW 巨图（混杂 99.4% 废稿）</span>
            <span style={{fontFamily: mono, fontSize: 22, fontWeight: 950, color: C.rust}}>{FP.global_hnsw_size_mb} MB</span>
          </div>
          <svg viewBox="0 0 540 210" style={{width: '100%', height: 210}}>
            <rect x="8" y="8" width="524" height="194" rx="14" fill={C.paperWarm} stroke={C.rule} strokeWidth="2" />
            {Array.from({length: 80}, (_, i) => {
              const [rx, ry] = seededPoint(i, 41);
              return <circle key={i} cx={28 + rx * 484} cy={26 + ry * 158} r="5" fill={C.rust} opacity="0.45" />;
            })}
            {Array.from({length: 6}, (_, i) => {
              const [rx, ry] = seededPoint(i, 77);
              return <circle key={i} cx={48 + rx * 444} cy={36 + ry * 138} r="8" fill={C.teal} />;
            })}
          </svg>
          <div style={{fontFamily: mono, fontSize: 18, color: C.muted}}>
            20,000 节点 · 建图 {FP.global_hnsw_build_seconds.toFixed(2)}s · 迭代查询 {sRel.median_query_ms.toFixed(2)} ms
          </div>
        </div>

        {/* 中央切分箭头 */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: mono,
            fontSize: 26,
            fontWeight: 950,
            color: C.teal,
            opacity: pMini,
            transform: `scale(${0.75 + 0.25 * pMini})`,
          }}
        >
          切片 →
        </div>

        {/* 右侧迷你纯净小图 */}
        <div
          style={{
            borderRadius: 22,
            background: C.tealSoft,
            border: `3px solid ${C.teal}`,
            padding: '20px 24px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: pMini,
            transform: `translateX(${(1 - pMini) * 24}px)`,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontSize: 21, fontWeight: 950, color: C.teal}}>Partial HNSW 迷你净图（100% 有效）</span>
            <span style={{fontFamily: mono, fontSize: 22, fontWeight: 950, color: '#fff', background: C.teal, padding: '4px 12px', borderRadius: 10}}>
              {FP.partial_hnsw_size_mb} MB
            </span>
          </div>
          <svg viewBox="0 0 540 210" style={{width: '100%', height: 210}}>
            <rect x="140" y="28" width="260" height="154" rx="18" fill="#fff" stroke={C.teal} strokeWidth="3" />
            {Array.from({length: 14}, (_, i) => {
              const [rx, ry] = seededPoint(i, 55);
              const cx = 170 + rx * 200;
              const cy = 50 + ry * 110;
              return (
                <g key={i}>
                  {i > 0 && (
                    <line
                      x1={cx}
                      y1={cy}
                      x2={170 + seededPoint(i - 1, 55)[0] * 200}
                      y2={50 + seededPoint(i - 1, 55)[1] * 110}
                      stroke={C.tealLine}
                      strokeWidth="2"
                    />
                  )}
                  <circle cx={cx} cy={cy} r="7.5" fill={C.teal} stroke="#fff" strokeWidth="2" />
                </g>
              );
            })}
          </svg>
          <div style={{fontFamily: mono, fontSize: 18, fontWeight: 850, color: C.teal}}>
            仅 {STATS.strict_0p6pct} 节点 · 零废稿杂质 · 无需迭代扩搜
          </div>
        </div>
      </div>

      {/* 底部三大碾压指标卡 */}
      <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 20}}>
        <div
          style={{
            borderRadius: 18,
            background: C.card,
            border: `2.5px solid ${C.teal}`,
            padding: '16px 22px',
            opacity: pSize,
            transform: `translateY(${(1 - pSize) * 14}px)`,
          }}
        >
          <div style={{fontSize: 18, fontWeight: 800, color: C.muted}}>索引体积骤降</div>
          <div style={{fontFamily: mono, fontSize: 40, fontWeight: 950, color: C.teal, marginTop: 4}}>
            {FP.partial_hnsw_size_mb} MB
          </div>
          <div style={{fontSize: 17, fontWeight: 800, color: C.ink}}>不到全局 52.1 MB 的 1%</div>
        </div>

        <div
          style={{
            borderRadius: 18,
            background: C.card,
            border: `2.5px solid ${C.teal}`,
            padding: '16px 22px',
            opacity: pBuild,
            transform: `translateY(${(1 - pBuild) * 14}px)`,
          }}
        >
          <div style={{fontSize: 18, fontWeight: 800, color: C.muted}}>建图耗时</div>
          <div style={{fontFamily: mono, fontSize: 40, fontWeight: 950, color: C.teal, marginTop: 4}}>
            {Math.round(FP.partial_hnsw_build_seconds * 1000)} ms
          </div>
          <div style={{fontSize: 17, fontWeight: 800, color: C.ink}}>读页仅 {PARTIAL.median_buffers_blocks} blocks</div>
        </div>

        <div
          style={{
            borderRadius: 18,
            background: C.teal,
            color: '#fff',
            padding: '16px 22px',
            opacity: pFast,
            transform: `translateY(${(1 - pFast) * 14}px)`,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontSize: 18, fontWeight: 800, opacity: 0.9}}>查询中位延迟</span>
            <span style={{fontFamily: mono, fontSize: 18, fontWeight: 950, background: C.amber, color: C.ink, padding: '2px 10px', borderRadius: 8}}>
              快 {speedup}×
            </span>
          </div>
          <div style={{fontFamily: mono, fontSize: 40, fontWeight: 950, marginTop: 4}}>
            {PARTIAL.median_query_ms.toFixed(3)} ms
          </div>
          <div style={{fontSize: 17, fontWeight: 850, opacity: pRec}}>
            Recall@10 = {(PARTIAL.avg_recall_at_10 * 100).toFixed(0)}% 满格
          </div>
        </div>
      </div>
    </div>
  );
}

/** 第 07 镜：解法三 —— B-Tree + JSONB GIN 前置过滤 + 精确排序（快 608 倍） */
function Shot07PreFilterBtreeGin({frame, fps, events}) {
  const pMany = springProgress(frame, events.manyFilters, fps);
  const pRoute = springProgress(frame, events.preFilterRoute, fps);
  const pSplit = springProgress(frame, events.splitSchema, fps);
  const pGin = springProgress(frame, events.ginIndex, fps);
  const pNarrow30 = springProgress(frame, events.narrow30, fps);
  const pBit = springProgress(frame, events.bitmap30, fps);
  const pExact = springProgress(frame, events.exact30, fps);
  const pBlk = springProgress(frame, events.blocks298, fps);
  const pFast = springProgress(frame, events.fast608x, fps);
  const pAlways = springProgress(frame, events.always100, fps);

  const nRel = MODES.relaxed_order.narrow_0p15pct;
  const nPre = PRE.narrow_0p15pct;
  const speedup = Math.round(nRel.median_query_ms / nPre.median_query_ms);

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 18, height: '100%'}}>
      {/* 顶部表结构二分设计卡 */}
      <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 22, opacity: pMany}}>
        <div
          style={{
            borderRadius: 18,
            background: C.card,
            border: `2.5px solid ${C.teal}`,
            padding: '16px 22px',
            opacity: pSplit,
            transform: `translateX(${(1 - pSplit) * -18}px)`,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontSize: 21, fontWeight: 950, color: C.teal}}>高频固定字段 → 独立标量列 + B-Tree</span>
            <span style={{fontFamily: mono, fontSize: 18, fontWeight: 900, background: C.tealSoft, color: C.teal, padding: '3px 10px', borderRadius: 8}}>
              {FP.btree_size_kb} KB
            </span>
          </div>
          <div style={{fontFamily: mono, fontSize: 18, color: C.ink, marginTop: 8}}>
            CREATE INDEX ON docs (source_group, status);
          </div>
        </div>

        <div
          style={{
            borderRadius: 18,
            background: C.card,
            border: `2.5px solid ${C.teal}`,
            padding: '16px 22px',
            opacity: pGin,
            transform: `translateX(${(1 - pGin) * 18}px)`,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontSize: 21, fontWeight: 950, color: C.teal}}>灵活扩展标签 → JSONB + GIN 索引</span>
            <span style={{fontFamily: mono, fontSize: 18, fontWeight: 900, background: C.tealSoft, color: C.teal, padding: '3px 10px', borderRadius: 8}}>
              {FP.gin_size_kb} KB
            </span>
          </div>
          <div style={{fontFamily: mono, fontSize: 18, color: C.ink, marginTop: 8}}>
            CREATE INDEX ON docs USING gin (tags jsonb_path_ops);
          </div>
        </div>
      </div>

      {/* 中央两步前置流水线可视化 */}
      <div
        style={{
          borderRadius: 22,
          background: C.card,
          border: `2.5px solid ${C.rule}`,
          padding: '20px 26px',
          display: 'grid',
          gridTemplateColumns: '1fr auto 1fr auto 1fr',
          alignItems: 'center',
          gap: 16,
          flex: 1,
          opacity: pRoute,
        }}
      >
        <div style={{borderRadius: 16, background: C.paperWarm, padding: '18px 20px', border: `2.5px solid ${pNarrow30 > 0.3 ? C.amber : C.rule}`}}>
          <div style={{fontSize: 18, fontWeight: 850, color: C.muted}}>全库数据池</div>
          <div style={{fontFamily: mono, fontSize: 38, fontWeight: 950, color: C.ink, marginTop: 6}}>20,000 行</div>
          <div style={{fontSize: 16, fontWeight: 850, color: pNarrow30 > 0.3 ? C.rust : C.muted, marginTop: 4}}>
            极窄 JSONB 过滤仅剩 0.15%（30 条）
          </div>
        </div>

        <div style={{fontFamily: mono, fontSize: 28, fontWeight: 950, color: C.teal, opacity: pBit}}>→</div>

        <div
          style={{
            borderRadius: 16,
            background: C.tealSoft,
            padding: '18px 20px',
            border: `2.5px solid ${C.teal}`,
            opacity: pBit,
            transform: `scale(${0.9 + 0.1 * pBit})`,
          }}
        >
          <div style={{fontSize: 18, fontWeight: 900, color: C.teal}}>① B-Tree + GIN 位图前置筛</div>
          <div style={{fontFamily: mono, fontSize: 42, fontWeight: 950, color: C.teal, marginTop: 6}}>
            瞬间框出 {STATS.narrow_0p15pct} 条
          </div>
          <div style={{fontFamily: mono, fontSize: 16, color: C.ink, marginTop: 4}}>BitmapAnd(btree, gin)</div>
        </div>

        <div style={{fontFamily: mono, fontSize: 28, fontWeight: 950, color: C.teal, opacity: pExact}}>→</div>

        <div
          style={{
            borderRadius: 16,
            background: C.teal,
            color: '#fff',
            padding: '18px 20px',
            opacity: pExact,
            transform: `scale(${0.9 + 0.1 * pExact})`,
          }}
        >
          <div style={{fontSize: 18, fontWeight: 850, opacity: 0.92}}>② 仅对 30 条精确余弦排序</div>
          <div style={{fontFamily: mono, fontSize: 42, fontWeight: 950, marginTop: 6, opacity: pBlk}}>
            {nPre.median_buffers_blocks} 页
          </div>
          <div style={{fontFamily: mono, fontSize: 16, opacity: 0.92, marginTop: 4}}>
            对比全局迭代 {nRel.median_buffers_blocks.toLocaleString()} 页
          </div>
        </div>
      </div>

      {/* 底部 43.16ms vs 0.071ms 极限反差条 */}
      <div
        style={{
          borderRadius: 20,
          background: C.card,
          border: `3px solid ${C.teal}`,
          padding: '18px 26px',
          display: 'grid',
          gridTemplateColumns: '1fr auto',
          alignItems: 'center',
          gap: 24,
          opacity: pFast,
          transform: `translateY(${(1 - pFast) * 14}px)`,
        }}
      >
        <div style={{display: 'flex', flexDirection: 'column', gap: 10}}>
          <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
            <span style={{fontSize: 18, fontWeight: 850, color: C.rust, width: 210}}>全局 HNSW 迭代扫描</span>
            <div style={{flex: 1, height: 22, background: C.rustSoft, borderRadius: 8, overflow: 'hidden'}}>
              <div style={{width: `${100 * pFast}%`, height: '100%', background: C.rust, borderRadius: 8}} />
            </div>
            <span style={{fontFamily: mono, fontSize: 22, fontWeight: 950, color: C.rust, width: 120, textAlign: 'right'}}>
              {nRel.median_query_ms.toFixed(2)} ms
            </span>
          </div>
          <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
            <span style={{fontSize: 18, fontWeight: 950, color: C.teal, width: 210}}>B-Tree + GIN 前置精确</span>
            <div style={{flex: 1, height: 24, background: C.tealSoft, borderRadius: 8, overflow: 'hidden'}}>
              <div style={{width: `${Math.max(4, (nPre.median_query_ms / nRel.median_query_ms) * 100 * pFast)}%`, height: '100%', background: C.teal, borderRadius: 8}} />
            </div>
            <span style={{fontFamily: mono, fontSize: 24, fontWeight: 950, color: C.teal, width: 120, textAlign: 'right'}}>
              {nPre.median_query_ms.toFixed(3)} ms
            </span>
          </div>
        </div>

        <div
          style={{
            borderRadius: 16,
            background: C.amberSoft,
            border: `3px solid ${C.amber}`,
            padding: '12px 22px',
            textAlign: 'center',
            opacity: pAlways,
          }}
        >
          <div style={{fontFamily: mono, fontSize: 36, fontWeight: 950, color: C.rust}}>快 {speedup}×</div>
          <div style={{fontSize: 18, fontWeight: 900, color: C.teal}}>永远 100% 召回</div>
        </div>
      </div>
    </div>
  );
}

/** 第 08 镜：原件核对 + 三档选型抄作业 + 评论区表结构站队 */
function Shot08ChecklistAndCta({frame, fps, events}) {
  const pBack = springProgress(frame, events.verifyBack, fps);
  const pWith = springProgress(frame, events.withFilter, fps);
  const p56 = springProgress(frame, events.hitRow56, fps);
  const pOrig = springProgress(frame, events.openOriginal, fps);
  const pMan = springProgress(frame, events.readManual, fps);
  const pBlk = springProgress(frame, events.blockLegacy, fps);
  const pT1 = springProgress(frame, events.tier1, fps);
  const pT1R = springProgress(frame, events.tier1Rule, fps);
  const pRelCmd = springProgress(frame, events.relaxedCmd, fps);
  const pT2 = springProgress(frame, events.tier2, fps);
  const pT3 = springProgress(frame, events.tier3, fps);
  const pT3Cmd = springProgress(frame, events.tier3Cmd, fps);
  const pPin = springProgress(frame, events.pinnedSql, fps);
  const pCol = springProgress(frame, events.collectCta, fps);
  const pDeb = springProgress(frame, events.debate, fps);
  const pOr = springProgress(frame, events.orBtree, fps);
  const pCom = springProgress(frame, events.commentCta, fps);

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 16, height: '100%'}}>
      {/* 上半区：左原件核对 + 右三档工程口诀 */}
      <div style={{display: 'grid', gridTemplateColumns: '0.95fr 1.05fr', gap: 22, flex: 1}}>
        {/* 左侧：回扣开场问句与 56 号原文 */}
        <div
          style={{
            borderRadius: 20,
            background: C.card,
            border: `2.5px solid ${C.teal}`,
            padding: '20px 24px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: pBack,
          }}
        >
          <div>
            <div style={{fontSize: 17, fontWeight: 850, color: C.muted}}>回到开场真实问句</div>
            <div style={{fontSize: 23, fontWeight: 950, color: C.ink, marginTop: 4}}>「{evidence.query_text}」</div>
          </div>

          <div
            style={{
              borderRadius: 14,
              background: C.tealSoft,
              border: `2px solid ${C.teal}`,
              padding: '12px 16px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              opacity: p56 * pWith,
            }}
          >
            <span style={{fontSize: 20, fontWeight: 950, color: C.teal}}>Top 1 · #56《离线附件说明》</span>
            <span style={{fontFamily: mono, fontSize: 18, fontWeight: 900, color: C.ink}}>dist 0.2895 · active</span>
          </div>

          <div
            style={{
              borderRadius: 14,
              background: C.paperWarm,
              border: `2px solid ${C.rule}`,
              padding: '14px 18px',
              fontSize: 20,
              lineHeight: 1.55,
              color: C.ink,
              opacity: pOrig,
              transform: `translateY(${(1 - pOrig) * 12}px)`,
            }}
          >
            核对原件：打开离线模式后，
            <HighlightSpan progress={pMan}>只有断网前已经下载的附件能离线打开</HighlightSpan>
            ，未下载的要联网后再打开。
          </div>

          <div style={{fontSize: 18, fontWeight: 900, color: C.teal, opacity: pBlk}}>
            ✓ 彻底挡住历史归档废稿 · 与精确真值 Top-3 完全一致
          </div>
        </div>

        {/* 右侧：三档分流抄作业阶梯 */}
        <div
          style={{
            borderRadius: 20,
            background: C.card,
            border: `2.5px solid ${C.teal}`,
            padding: '20px 24px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: pT1,
          }}
        >
          <div style={{fontSize: 22, fontWeight: 950, color: C.ink}}>Metadata 过滤三档工程选型口诀</div>

          <div style={{display: 'flex', flexDirection: 'column', gap: 16, flex: 1, justifyContent: 'space-evenly'}}>
            <div style={{borderRadius: 14, background: C.tealSoft, border: `2px solid ${C.tealLine}`, padding: '12px 16px', opacity: pT1R}}>
              <div style={{fontSize: 18, fontWeight: 950, color: C.teal}}>① 过滤后剩 &gt; 10%（宽松过滤）</div>
              <div style={{fontFamily: mono, fontSize: 17, fontWeight: 850, color: C.ink, marginTop: 4}}>
                全局 HNSW +{' '}
                <HighlightSpan progress={pRelCmd} color={C.amberSoft}>
                  SET hnsw.iterative_scan = relaxed_order;
                </HighlightSpan>
              </div>
            </div>

            <div style={{borderRadius: 14, background: C.tealSoft, border: `2px solid ${C.teal}`, padding: '12px 16px', opacity: pT2}}>
              <div style={{fontSize: 18, fontWeight: 950, color: C.teal}}>② 高频固定租户 / 状态切面</div>
              <div style={{fontFamily: mono, fontSize: 17, fontWeight: 850, color: C.ink, marginTop: 4}}>
                Partial HNSW 部分索引（体积 &lt;1%，快 202×）
              </div>
            </div>

            <div style={{borderRadius: 14, background: C.amberSoft, border: `2.5px solid ${C.amber}`, padding: '12px 16px', opacity: pT3}}>
              <div style={{fontSize: 18, fontWeight: 950, color: '#875008'}}>③ 极窄组合条件（筛完仅数百条以内）</div>
              <div style={{fontFamily: mono, fontSize: 17, fontWeight: 900, color: C.ink, marginTop: 4, opacity: 0.35 + 0.65 * pT3Cmd}}>
                标量 B-Tree + JSONB GIN 先筛再精确排序（快 608×）
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 底部：置顶评论 SQL + 评论区表结构站队 */}
      <div style={{display: 'grid', gridTemplateColumns: '0.95fr 1.05fr', gap: 22, height: 122}}>
        <div
          style={{
            borderRadius: 18,
            background: C.amberSoft,
            border: `3px solid ${C.amber}`,
            padding: '14px 22px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 6,
            opacity: pPin,
          }}
        >
          <div style={{fontSize: 22, fontWeight: 950, color: C.ink}}>三套可抄作业 SQL 已放置顶评论</div>
          <div style={{fontSize: 18, fontWeight: 800, color: '#875008', opacity: pCol}}>
            含迭代扫描 + Partial HNSW + B-Tree/GIN 建表 · 收藏随时用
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
            opacity: pDeb,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontSize: 20, fontWeight: 900, color: C.ink}}>表结构站队 · 评论区聊聊</span>
            <span style={{fontSize: 18, fontWeight: 850, color: C.rust, opacity: pCom}}>你的元数据怎么存？</span>
          </div>
          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12}}>
            <div style={{padding: '8px 14px', borderRadius: 10, background: C.rustSoft, border: `2px solid ${C.rust}`, textAlign: 'center', fontFamily: mono, fontSize: 18, fontWeight: 900, color: C.rust, opacity: pDeb}}>
              A. 全塞一个 JSONB 省事派
            </div>
            <div style={{padding: '8px 14px', borderRadius: 10, background: C.tealSoft, border: `2px solid ${C.teal}`, textAlign: 'center', fontFamily: mono, fontSize: 18, fontWeight: 900, color: C.teal, opacity: pOr}}>
              B. 核心列拆 B-Tree 性能派
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const SHOT_COMPONENTS = {
  1: Shot01Hook,
  2: Shot02ConceptAndPollution,
  3: Shot03PostFilterStarvation,
  4: Shot04IterativeScan,
  5: Shot05SelectivityExplosion,
  6: Shot06PartialHnsw,
  7: Shot07PreFilterBtreeGin,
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
      accentRust={shotMeta.id === 1 || shotMeta.id === 3 || shotMeta.id === 5}
      caption={subtitle}
    >
      <div style={{position: 'absolute', left: 88, top: 198, width: 1744, height: 682}}>
        <Comp frame={frame} fps={fps} shot={shotMeta} events={events} />
      </div>
    </LessonPaperWide>
  );
}

export function Lesson20FullAnimation() {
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
