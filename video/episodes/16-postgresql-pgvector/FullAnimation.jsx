import React from 'react';
import {AbsoluteFill, Sequence, useCurrentFrame, useVideoConfig} from 'remotion';
import LessonPaper from '../06-tokens-and-context-window/scenes/LessonPaper';
import evidence from '../../../lessons/16-postgresql-pgvector/实验/实验回读.json';
import story from './story.json';
import timing from './full-build/timing.json';
import animEvents from './full-build/animation-events.json';
import {
  C,
  mono,
  STORAGE_ROWS,
  clamp,
  fittedSize,
  springProgress,
  VectorBars,
  CountdownBar,
  Shot09FixedDimensionGate,
  Shot10FlexibleHalfvecTable,
  Shot11MixedQueryGuess,
  Shot12ErrorFilterAndJoin,
} from './SampleAnimation';

const PRECISION_ROWS = evidence.precision_comparison_all6;

function Shot01OpeningQuestions({frame, fps}) {
  const ev = animEvents['1'];
  const p1 = springProgress(frame, ev.q1, fps);
  const p2 = springProgress(frame, ev.q2, fps);
  const p3 = springProgress(frame, ev.q3, fps);
  const items = [
    {num: '01', title: '已有 PostgreSQL，还要另搭向量库吗？', desc: '团队已经在用 PostgreSQL 存文档和权限，加语义搜索必须维护两套库吗？', p: p1, accent: C.teal},
    {num: '02', title: '存 1024 个小数，跟普通文字有什么区别？', desc: '直接把向量拼成字符串塞进文本列，行不行？会多占多少空间？', p: p2, accent: C.amber},
    {num: '03', title: '换了不同维度的模型，还能塞进同一张表吗？', desc: '从 1024 维换成 1536 维，直接往旧表里写会发生什么？', p: p3, accent: C.rust},
  ];
  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 26, height: '100%', justifyContent: 'center'}}>
      {items.map(it => (
        <div
          key={it.num}
          style={{
            borderRadius: 20,
            background: C.card,
            border: `2px solid ${C.rule}`,
            borderLeft: `10px solid ${it.accent}`,
            padding: '28px 30px',
            boxShadow: '0 8px 22px rgba(32, 60, 52, 0.06)',
            opacity: it.p,
            transform: `translateY(${(1 - it.p) * 24}px)`,
          }}
        >
          <div style={{display: 'flex', alignItems: 'center', gap: 14, marginBottom: 10}}>
            <span style={{fontFamily: mono, fontSize: 24, fontWeight: 800, color: it.accent}}>Q{it.num}</span>
            <span style={{fontSize: 33, fontWeight: 800, color: C.ink}}>{it.title}</span>
          </div>
          <div style={{fontSize: 27, lineHeight: 1.5, color: C.muted}}>{it.desc}</div>
        </div>
      ))}
    </div>
  );
}

function Shot02CourseIntro({frame, fps}) {
  const ev = animEvents['2'];
  const p1 = springProgress(frame, 0, fps);
  const p2 = springProgress(frame, ev.topic, fps);
  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 28, height: '100%', justifyContent: 'center'}}>
      <div
        style={{
          borderRadius: 22,
          background: C.tealSoft,
          border: `2.5px solid ${C.teal}`,
          padding: '34px 36px',
          opacity: p1,
          transform: `translateY(${(1 - p1) * 20}px)`,
        }}
      >
        <div style={{fontSize: 26, fontWeight: 750, color: C.teal, marginBottom: 10}}>知识库实战学习 · 第 3 周：向量数据库与索引</div>
        <div style={{fontSize: 52, fontWeight: 850, color: C.ink, lineHeight: 1.28, whiteSpace: 'pre-wrap'}}>
          第 16 课{'\n'}PostgreSQL + pgvector
        </div>
      </div>

      <div
        style={{
          borderRadius: 22,
          background: C.card,
          border: `2.5px solid ${C.rule}`,
          borderLeft: `10px solid ${C.rust}`,
          padding: '32px 36px',
          opacity: p2,
          transform: `translateY(${(1 - p2) * 22}px)`,
        }}
      >
        <div style={{fontSize: 25, fontWeight: 750, color: C.rust, marginBottom: 12}}>本课核心问题</div>
        <div style={{fontSize: 38, fontWeight: 750, color: C.ink, lineHeight: 1.45}}>
          打开上一课正在运行的 PostgreSQL，看 pgvector 扩展怎样把一条向量存进数据表。
        </div>
      </div>
    </div>
  );
}

function Shot03Concepts({frame, fps}) {
  const ev = animEvents['3'];
  const p1 = springProgress(frame, ev.pg, fps);
  const p2 = springProgress(frame, ev.pgv, fps);
  const p3 = springProgress(frame, ev.same, fps);
  const p4 = springProgress(frame, ev.start, fps);
  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 22, height: '100%'}}>
      <div style={{display: 'flex', gap: 18}}>
        <div
          style={{
            flex: 1,
            borderRadius: 18,
            background: C.card,
            border: `2px solid ${C.rule}`,
            padding: '24px 24px',
            opacity: p1,
            transform: `translateY(${(1 - p1) * 18}px)`,
          }}
        >
          <div style={{fontFamily: mono, fontSize: 28, fontWeight: 800, color: C.teal, marginBottom: 8}}>PostgreSQL</div>
          <div style={{fontSize: 22, fontWeight: 700, color: C.muted, marginBottom: 10}}>开源关系型数据库</div>
          <div style={{fontSize: 26, color: C.ink, lineHeight: 1.5}}>按行、按列存账号、文档、权限和业务记录。</div>
        </div>

        <div
          style={{
            flex: 1,
            borderRadius: 18,
            background: C.tealSoft,
            border: `2.5px solid ${C.teal}`,
            padding: '24px 24px',
            opacity: p2,
            transform: `translateY(${(1 - p2) * 18}px)`,
          }}
        >
          <div style={{fontFamily: mono, fontSize: 28, fontWeight: 800, color: C.teal, marginBottom: 8}}>+ pgvector</div>
          <div style={{fontSize: 22, fontWeight: 700, color: C.rust, marginBottom: 10}}>向量扩展插件</div>
          <div style={{fontSize: 26, color: C.ink, lineHeight: 1.5}}>直接给数据表加上向量列，支持在库内按语义远近排序。</div>
        </div>
      </div>

      {/* 同一张表示意图 */}
      {p3 > 0 && (
        <div
          style={{
            borderRadius: 18,
            background: '#1c2b26',
            color: '#ecf3ee',
            padding: '24px 26px',
            border: `2px solid ${C.teal}`,
            opacity: p3,
            transform: `translateY(${(1 - p3) * 18}px)`,
          }}
        >
          <div style={{fontSize: 24, fontWeight: 700, color: '#95c9b4', marginBottom: 14}}>开启 pgvector 后 · 业务字段与向量同处一行</div>
          <div style={{display: 'flex', gap: 10}}>
            {['文档编号', '片段原文', '权限/知识库', 'embedding (向量列)'].map((col, idx) => (
              <div
                key={col}
                style={{
                  flex: idx === 3 ? 1.5 : 1,
                  padding: '16px 12px',
                  borderRadius: 12,
                  textAlign: 'center',
                  background: idx === 3 ? C.teal : '#2a3f37',
                  border: `2px solid ${idx === 3 ? C.amber : '#446358'}`,
                  fontSize: 23,
                  fontWeight: 750,
                  color: '#fff',
                }}
              >
                {col}
              </div>
            ))}
          </div>
        </div>
      )}

      {p4 > 0 && (
        <div
          style={{
            marginTop: 'auto',
            borderRadius: 18,
            background: C.amberSoft,
            border: `2.5px solid ${C.amber}`,
            padding: '24px 28px',
            opacity: p4,
            transform: `translateY(${(1 - p4) * 18}px)`,
          }}
        >
          <div style={{fontSize: 24, fontWeight: 800, color: C.rust, marginBottom: 6}}>起步阶段结论</div>
          <div style={{fontSize: 32, fontWeight: 750, color: C.ink, lineHeight: 1.4}}>
            团队已有 PostgreSQL，不必一开始就另起一套独立向量数据库。
          </div>
        </div>
      )}
    </div>
  );
}

function Shot04RealTable({frame, fps}) {
  const ev = animEvents['4'];
  const pEnv = springProgress(frame, 0, fps);
  const pRows = springProgress(frame, ev.rows, fps);
  const pCols = springProgress(frame, ev.cols, fps);
  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 18, height: '100%'}}>
      <div
        style={{
          borderRadius: 16,
          background: '#1c2b26',
          color: '#ecf3ee',
          padding: '20px 26px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          opacity: pEnv,
        }}
      >
        <div>
          <div style={{fontSize: 22, color: '#95c9b4', marginBottom: 4}}>WeKnora 底层实测数据库</div>
          <div style={{fontFamily: mono, fontSize: 28, fontWeight: 800}}>PostgreSQL 17.11 · pgvector 0.8.4</div>
        </div>
        <span style={{padding: '8px 16px', borderRadius: 10, background: C.teal, fontFamily: mono, fontSize: 23, fontWeight: 750}}>
          public.embeddings
        </span>
      </div>

      {/* 6 行真实记录 */}
      <div
        style={{
          borderRadius: 18,
          background: C.card,
          border: `2px solid ${C.rule}`,
          padding: '18px 22px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          opacity: pRows > 0 ? 1 : 0.3,
        }}
      >
        <div style={{fontSize: 24, fontWeight: 750, color: C.teal, marginBottom: 4}}>
          上一课入库的 6 段说明书（id = 51 .. 56）
        </div>
        {STORAGE_ROWS.map((row, idx) => {
          const rp = springProgress(frame, ev.rows + idx * 7, fps);
          return (
            <div
              key={row.id}
              style={{
                height: 60,
                padding: '0 16px',
                borderRadius: 10,
                background: idx === 5 ? C.amberSoft : C.tealSoft,
                border: `1.5px solid ${idx === 5 ? C.rust : C.tealLine}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                opacity: rp,
                transform: `translateX(${(1 - rp) * -20}px)`,
              }}
            >
              <span style={{fontFamily: mono, fontSize: 22, fontWeight: 800, color: idx === 5 ? C.rust : C.teal, width: 88}}>
                id={row.id}
              </span>
              <span style={{fontSize: 23, color: C.ink, flex: 1}}>
                {row.knowledge_title} · 第 {row.chunk_index + 1} 块
              </span>
              <VectorBars sha={row.vector_sha256} color={idx === 5 ? C.rust : C.teal} />
            </div>
          );
        })}
      </div>

      {pCols > 0 && (
        <div
          style={{
            borderRadius: 16,
            background: C.paperWarm,
            border: `2px solid ${C.teal}`,
            padding: '18px 24px',
            opacity: pCols,
            transform: `translateY(${(1 - pCols) * 16}px)`,
          }}
        >
          <div style={{fontSize: 23, fontWeight: 750, color: C.teal, marginBottom: 10}}>每一行同时保存的关键列</div>
          <div style={{display: 'flex', gap: 10, flexWrap: 'wrap'}}>
            {['knowledge_base_id', 'knowledge_id', 'chunk_id', 'dimension = 1024', 'embedding'].map((col, idx) => (
              <span
                key={col}
                style={{
                  padding: '8px 14px',
                  borderRadius: 10,
                  fontFamily: mono,
                  fontSize: 22,
                  fontWeight: idx >= 3 ? 800 : 650,
                  background: idx >= 3 ? C.teal : C.card,
                  color: idx >= 3 ? '#fff' : C.ink,
                  border: `1.5px solid ${C.teal}`,
                }}
              >
                {col}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function SizeBar({label, sub, bytesText, ratio, color, bg, progress}) {
  return (
    <div
      style={{
        borderRadius: 18,
        background: bg,
        border: `2.5px solid ${color}`,
        padding: '22px 26px',
        opacity: progress,
        transform: `translateY(${(1 - progress) * 20}px)`,
      }}
    >
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, marginBottom: 12}}>
        <div style={{display: 'flex', flexDirection: 'column', gap: 4}}>
          <span style={{fontSize: 29, fontWeight: 800, color: C.ink}}>{label}</span>
          <span style={{fontSize: 21, color: C.muted}}>{sub}</span>
        </div>
        <span style={{fontFamily: mono, fontSize: 29, fontWeight: 850, color, whiteSpace: 'nowrap', flexShrink: 0}}>{bytesText}</span>
      </div>
      <div style={{height: 26, borderRadius: 13, background: '#e8e4d8', overflow: 'hidden'}}>
        <div style={{width: `${Math.max(4, ratio * 100 * progress)}%`, height: '100%', background: color, borderRadius: 13}} />
      </div>
    </div>
  );
}

function Shot05TextVsVector({frame, fps}) {
  const ev = animEvents['5'];
  const pText = springProgress(frame, ev.text, fps);
  const pVec = springProgress(frame, ev.vec, fps);
  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 26, height: '100%', justifyContent: 'center'}}>
      <div style={{fontSize: 26, fontWeight: 750, color: C.muted}}>
        同一条 1024 维向量 · 单条记录实测占用（pg_column_size）
      </div>
      <SizeBar
        label="普通文本列 text"
        sub="拼成 [0.0202,-0.0523,...] 字符串 · 无法直接算距离"
        bytesText="12,743 ~ 12,790 B"
        ratio={1.0}
        color={C.rust}
        bg={C.rustSoft}
        progress={pText}
      />
      <SizeBar
        label="单精度向量 vector(1024)"
        sub="每个数占 4 字节 · 支持直接算语义距离"
        bytesText="4,100 B"
        ratio={4100 / 12790}
        color={C.teal}
        bg={C.tealSoft}
        progress={pVec}
      />
      {pVec > 0 && (
        <div
          style={{
            borderRadius: 16,
            background: C.card,
            border: `2px solid ${C.rule}`,
            padding: '22px 26px',
            fontSize: 28,
            color: C.ink,
            lineHeight: 1.5,
            opacity: pVec,
          }}
        >
          换成 pgvector 专用列 <span style={{fontFamily: mono, fontWeight: 800, color: C.teal}}>vector</span>，体积直接减少超过三分之二，而且数据库原生支持向量距离运算。
        </div>
      )}
    </div>
  );
}

function Shot06Halfvec({frame, fps}) {
  const ev = animEvents['6'];
  const pHalf = springProgress(frame, ev.half, fps);
  const pRatio = springProgress(frame, ev.ratio, fps);
  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 20, height: '100%', justifyContent: 'center'}}>
      <SizeBar
        label="普通文本 text"
        sub="约 12.7 KB"
        bytesText="12,790 B"
        ratio={1.0}
        color="#8d9992"
        bg={C.paperWarm}
        progress={1}
      />
      <SizeBar
        label="单精度 vector(1024)"
        sub="每数 4 字节"
        bytesText="4,100 B"
        ratio={4100 / 12790}
        color={C.tealLine}
        bg={C.card}
        progress={1}
      />
      <SizeBar
        label="半精度 halfvec（WeKnora 实存）"
        sub="每数只占 2 字节"
        bytesText="2,052 B"
        ratio={2052 / 12790}
        color={C.teal}
        bg={C.tealSoft}
        progress={pHalf}
      />
      {pRatio > 0 && (
        <div
          style={{
            borderRadius: 18,
            background: C.amberSoft,
            border: `2.5px solid ${C.amber}`,
            padding: '24px 28px',
            display: 'flex',
            justifyContent: 'space-around',
            opacity: pRatio,
            transform: `translateY(${(1 - pRatio) * 18}px)`,
          }}
        >
          <div style={{textAlign: 'center'}}>
            <div style={{fontFamily: mono, fontSize: 44, fontWeight: 850, color: C.teal}}>-50%</div>
            <div style={{fontSize: 24, color: C.ink, fontWeight: 700}}>比 vector 省一半</div>
          </div>
          <div style={{width: 2, background: C.amber}} />
          <div style={{textAlign: 'center'}}>
            <div style={{fontFamily: mono, fontSize: 44, fontWeight: 850, color: C.rust}}>1 / 6</div>
            <div style={{fontSize: 24, color: C.ink, fontWeight: 700}}>仅纯文本六分之一</div>
          </div>
        </div>
      )}
    </div>
  );
}

function Shot07HalfvecGuess({frame, fps, shot}) {
  const ev = animEvents['7'];
  const pSetup = springProgress(frame, 0, fps);
  const pGuess = springProgress(frame, ev.guess, fps);
  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 24, height: '100%', justifyContent: 'center'}}>
      <div
        style={{
          borderRadius: 18,
          background: C.tealSoft,
          border: `2.5px solid ${C.teal}`,
          padding: '26px 28px',
          opacity: pSetup,
        }}
      >
        <div style={{fontSize: 24, fontWeight: 800, color: C.teal, marginBottom: 10}}>已知条件</div>
        <div style={{fontSize: 30, fontWeight: 750, color: C.ink, lineHeight: 1.55, whiteSpace: 'pre-wrap'}}>
          1. 存储体积从 4,100 B 砍到 2,052 B（省一半）{'\n'}
          2. 同题复查：「附件没提前下载，飞机上没网还能打开吗？」
        </div>
      </div>

      <div
        style={{
          borderRadius: 20,
          background: C.card,
          border: `3px solid ${C.rust}`,
          padding: '30px 30px',
          opacity: pGuess,
          transform: `translateY(${(1 - pGuess) * 20}px)`,
        }}
      >
        <div style={{fontSize: 26, fontWeight: 800, color: C.rust, marginBottom: 12}}>你的预测</div>
        <div style={{fontSize: 38, fontWeight: 800, color: C.ink, lineHeight: 1.45}}>
          改用半精度 halfvec 之后，这 6 段资料的检索排名会变吗？
        </div>
      </div>

      <CountdownBar frame={frame} startFrame={ev.countdownStart ?? shot.speechEnd} durationFrames={shot.pauseFrames || 120} fps={fps} />
    </div>
  );
}

function Shot08PrecisionResult({frame, fps}) {
  const ev = animEvents['8'];
  const pTable = springProgress(frame, 0, fps);
  const pDiff = springProgress(frame, ev.diff, fps);
  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 16, height: '100%'}}>
      <div
        style={{
          borderRadius: 16,
          background: C.tealSoft,
          border: `2px solid ${C.teal}`,
          padding: '16px 22px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          opacity: pTable,
        }}
      >
        <span style={{fontSize: 26, fontWeight: 800, color: C.teal}}>实测揭晓 · 6 条排名 100% 一致</span>
        <span style={{fontFamily: mono, fontSize: 22, color: C.muted}}>qwen3-embedding:0.6b</span>
      </div>

      <div
        style={{
          borderRadius: 18,
          background: C.card,
          border: `2px solid ${C.rule}`,
          padding: '16px 20px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div style={{display: 'flex', fontSize: 21, fontWeight: 750, color: C.muted, padding: '0 12px'}}>
          <span style={{width: 64}}>名次</span>
          <span style={{flex: 1}}>来源片段</span>
          <span style={{width: 150, textAlign: 'right', fontFamily: mono}}>halfvec</span>
          <span style={{width: 150, textAlign: 'right', fontFamily: mono}}>float32</span>
          <span style={{width: 130, textAlign: 'right', fontFamily: mono}}>差值</span>
        </div>
        {PRECISION_ROWS.map((row, idx) => {
          const rp = springProgress(frame, 30 + idx * 14, fps);
          const isTop = idx === 0;
          return (
            <div
              key={row.id}
              style={{
                height: 66,
                padding: '0 12px',
                borderRadius: 12,
                background: isTop ? C.tealSoft : idx === 1 ? C.paperWarm : '#faf8f1',
                border: `1.5px solid ${isTop ? C.teal : C.rule}`,
                display: 'flex',
                alignItems: 'center',
                opacity: rp,
                transform: `translateY(${(1 - rp) * 14}px)`,
              }}
            >
              <span style={{width: 64, fontFamily: mono, fontSize: 24, fontWeight: 850, color: isTop ? C.teal : C.muted}}>
                #{idx + 1}
              </span>
              <span style={{flex: 1, fontSize: 22, fontWeight: isTop ? 800 : 600, color: C.ink}}>
                {row.knowledge_title.replace('.txt', '')} · 块{row.chunk_index + 1}
              </span>
              <span style={{width: 150, textAlign: 'right', fontFamily: mono, fontSize: 23, fontWeight: 750, color: C.teal}}>
                {row.halfvec_score.toFixed(6)}
              </span>
              <span style={{width: 150, textAlign: 'right', fontFamily: mono, fontSize: 23, color: C.muted}}>
                {row.float32_score.toFixed(6)}
              </span>
              <span style={{width: 130, textAlign: 'right', fontFamily: mono, fontSize: 22, fontWeight: 750, color: C.rust}}>
                {row.abs_diff.toFixed(6)}
              </span>
            </div>
          );
        })}
      </div>

      {pDiff > 0 && (
        <div
          style={{
            marginTop: 'auto',
            borderRadius: 18,
            background: C.amberSoft,
            border: `2.5px solid ${C.amber}`,
            padding: '22px 26px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            opacity: pDiff,
            transform: `translateY(${(1 - pDiff) * 18}px)`,
          }}
        >
          <div>
            <div style={{fontSize: 24, fontWeight: 800, color: C.rust}}>最大相似度差值</div>
            <div style={{fontSize: 27, color: C.ink, marginTop: 4}}>省一半空间，排序几乎不受影响</div>
          </div>
          <span style={{fontFamily: mono, fontSize: 40, fontWeight: 850, color: C.rust}}>0.000019</span>
        </div>
      )}
    </div>
  );
}

function Shot13Summary({frame, fps}) {
  const ev = animEvents['13'];
  const p1 = springProgress(frame, ev.a1, fps);
  const p2 = springProgress(frame, ev.a2, fps);
  const p3 = springProgress(frame, ev.a3, fps);
  const rows = [
    {tag: '结论一', title: '已有 PostgreSQL，不必另起独立库', desc: '装上 pgvector 扩展，业务字段与向量同表共存，一条 SQL 连表核对原文。', p: p1, color: C.teal},
    {tag: '结论二', title: '用专用向量列，别存普通文本', desc: '按精度需求选 vector（4,100 B）或省一半空间的 halfvec（2,052 B）。', p: p2, color: C.amber},
    {tag: '结论三', title: '按模型策略选固定或动态维度', desc: '固定单模型写死维度防误写；多模型配 dimension 列，查前必筛选。', p: p3, color: C.rust},
  ];
  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 24, height: '100%', justifyContent: 'center'}}>
      {rows.map(r => (
        <div
          key={r.tag}
          style={{
            borderRadius: 20,
            background: C.card,
            border: `2px solid ${C.rule}`,
            borderLeft: `10px solid ${r.color}`,
            padding: '26px 30px',
            opacity: r.p,
            transform: `translateY(${(1 - r.p) * 20}px)`,
          }}
        >
          <div style={{fontSize: 23, fontWeight: 800, color: r.color, marginBottom: 8}}>{r.tag}</div>
          <div style={{fontSize: 33, fontWeight: 800, color: C.ink, marginBottom: 8}}>{r.title}</div>
          <div style={{fontSize: 26, color: C.muted, lineHeight: 1.5}}>{r.desc}</div>
        </div>
      ))}
    </div>
  );
}

function Shot14NextLesson({frame, fps}) {
  const ev = animEvents['14'];
  const p1 = springProgress(frame, 0, fps);
  const p2 = springProgress(frame, ev.next, fps);
  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 28, height: '100%', justifyContent: 'center'}}>
      <div
        style={{
          borderRadius: 20,
          background: '#1c2b26',
          color: '#ecf3ee',
          padding: '30px 34px',
          border: `2.5px solid ${C.teal}`,
          opacity: p1,
        }}
      >
        <div style={{fontSize: 24, color: '#95c9b4', marginBottom: 12}}>刚才 SQL 中用到的距离运算符</div>
        <div style={{fontFamily: mono, fontSize: 44, fontWeight: 850, color: C.amber}}>
          embedding &lt;=&gt; query
        </div>
      </div>

      <div
        style={{
          borderRadius: 22,
          background: C.tealSoft,
          border: `2.5px solid ${C.teal}`,
          padding: '32px 34px',
          opacity: p2,
          transform: `translateY(${(1 - p2) * 22}px)`,
        }}
      >
        <div style={{fontSize: 25, fontWeight: 800, color: C.teal, marginBottom: 10}}>下一课 · 第 17 课</div>
        <div style={{fontSize: 40, fontWeight: 850, color: C.ink, lineHeight: 1.4, marginBottom: 18}}>
          向量距离算法：Cosine、Dot Product、L2 有什么区别？
        </div>
        <div style={{display: 'flex', gap: 14}}>
          {['<=> 余弦距离', '<#> 负内积', '<-> 欧氏距离'].map(op => (
            <span
              key={op}
              style={{
                padding: '10px 18px',
                borderRadius: 12,
                background: C.card,
                border: `2px solid ${C.teal}`,
                fontFamily: mono,
                fontSize: 24,
                fontWeight: 750,
                color: C.ink,
              }}
            >
              {op}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function ShotFrame({shot, design, globalFrame}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const rawCaption = shot.cues.find(cue => cue.from <= frame && frame < cue.to)?.text;
  const caption = rawCaption ? rawCaption.replace(/`/g, '') : rawCaption;
  const headingSize = fittedSize(design.heading, 914, 90, 72, 1.1);
  const ev = animEvents[String(shot.id)];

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
        {shot.id === 1 && <Shot01OpeningQuestions frame={frame} fps={fps} />}
        {shot.id === 2 && <Shot02CourseIntro frame={frame} fps={fps} />}
        {shot.id === 3 && <Shot03Concepts frame={frame} fps={fps} />}
        {shot.id === 4 && <Shot04RealTable frame={frame} fps={fps} />}
        {shot.id === 5 && <Shot05TextVsVector frame={frame} fps={fps} />}
        {shot.id === 6 && <Shot06Halfvec frame={frame} fps={fps} />}
        {shot.id === 7 && <Shot07HalfvecGuess frame={frame} fps={fps} shot={shot} />}
        {shot.id === 8 && <Shot08PrecisionResult frame={frame} fps={fps} />}
        {shot.id === 9 && <Shot09FixedDimensionGate frame={frame} fps={fps} events={ev} />}
        {shot.id === 10 && <Shot10FlexibleHalfvecTable frame={frame} fps={fps} events={ev} />}
        {shot.id === 11 && <Shot11MixedQueryGuess frame={frame} fps={fps} shot={shot} events={ev} />}
        {shot.id === 12 && <Shot12ErrorFilterAndJoin frame={frame} fps={fps} events={ev} />}
        {shot.id === 13 && <Shot13Summary frame={frame} fps={fps} />}
        {shot.id === 14 && <Shot14NextLesson frame={frame} fps={fps} />}
      </div>
    </LessonPaper>
  );
}

export function Lesson16FullAnimation() {
  // 对齐 gridOrigin: 9 的透视网格相位
  const originShot = timing.shots.find(s => s.id === story.gridOrigin);
  const gridOffset = originShot ? originShot.from : 0;
  return (
    <AbsoluteFill>
      {timing.shots.map(shot => {
        const design = story.shots.find(item => item.id === shot.id);
        return (
          <Sequence key={shot.id} from={shot.from} durationInFrames={shot.length}>
            <ShotFrame shot={shot} design={design} globalFrame={shot.from - gridOffset} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
}
