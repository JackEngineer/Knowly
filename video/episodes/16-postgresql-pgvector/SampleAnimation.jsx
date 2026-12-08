import React from 'react';
import {AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import LessonPaper from '../06-tokens-and-context-window/scenes/LessonPaper';
import evidence from '../../../lessons/16-postgresql-pgvector/实验/实验回读.json';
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
};

export const mono = '"SF Mono", Menlo, Monaco, Consolas, monospace';

export const STORAGE_ROWS = evidence.storage_rows;
export const TOP3_RESULTS = evidence.dimension_constraints.flex_filtered_top3;
export const FIXED_ERR = evidence.dimension_constraints.fixed_vector_1024_insert_1536_error;
export const FLEX_ERR = evidence.dimension_constraints.flex_unfiltered_query_error;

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

function hashHeights(sha) {
  const heights = [];
  for (let i = 0; i < 10; i++) {
    const val = parseInt(sha.slice(i * 2, i * 2 + 2), 16);
    heights.push(12 + Math.round((val / 255) * 24));
  }
  return heights;
}

export function VectorBars({sha, color = C.teal, dim = false}) {
  const bars = hashHeights(sha);
  return (
    <div style={{display: 'flex', alignItems: 'center', gap: 4, height: 38, opacity: dim ? 0.38 : 1}}>
      {bars.map((h, idx) => (
        <div
          key={idx}
          style={{
            width: 6,
            height: h,
            borderRadius: 3,
            background: idx % 3 === 0 ? color : `${color}aa`,
          }}
        />
      ))}
    </div>
  );
}

export function HighlightSpan({children, progress, color = C.amber}) {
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
      <span style={{position: 'relative', zIndex: 1, fontWeight: 750}}>{children}</span>
    </span>
  );
}

export function CountdownBar({frame, startFrame, durationFrames = 120, fps = 30}) {
  if (frame < startFrame) return null;
  const elapsed = clamp(frame - startFrame, 0, durationFrames);
  const remain = Math.max(1, Math.ceil((durationFrames - elapsed) / fps));
  const ratio = 1 - elapsed / durationFrames;
  return (
    <div
      style={{
        marginTop: 22,
        padding: '18px 24px',
        borderRadius: 16,
        background: C.amberSoft,
        border: `2px solid ${C.amber}`,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
      }}
    >
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
        <span style={{fontSize: 28, fontWeight: 750, color: C.ink}}>先想一想，马上揭晓实测结果</span>
        <span style={{fontSize: 32, fontWeight: 800, fontFamily: mono, color: C.rust}}>{remain}s</span>
      </div>
      <div style={{height: 12, borderRadius: 6, background: '#efe0ae', overflow: 'hidden'}}>
        <div style={{width: `${ratio * 100}%`, height: '100%', background: C.rust, borderRadius: 6}} />
      </div>
    </div>
  );
}

export function Shot09FixedDimensionGate({frame, fps, events}) {
  const ev = events || animEvents['9'] || {};
  const ddlP = springProgress(frame, 0, fps);
  const okP = springProgress(frame, ev.okInsert ?? 75, fps);
  const errP = springProgress(frame, ev.errInsert ?? 175, fps);
  const tradeP = springProgress(frame, ev.tradeoff ?? 300, fps);

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 22, height: '100%'}}>
      {/* DDL 安检门卡片 */}
      <div
        style={{
          borderRadius: 18,
          background: '#1c2b26',
          color: '#ecf3ee',
          padding: '24px 28px',
          border: `2px solid ${C.teal}`,
          opacity: ddlP,
          transform: `translateY(${(1 - ddlP) * 20}px)`,
        }}
      >
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14}}>
          <span style={{fontSize: 24, fontWeight: 700, color: '#8ec0ac'}}>固定维度建表（临时表实测）</span>
          <span style={{fontSize: 22, fontFamily: mono, padding: '4px 12px', borderRadius: 8, background: '#28453b', color: C.amber}}>
            维度锁死 = 1024
          </span>
        </div>
        <div style={{fontFamily: mono, fontSize: 28, lineHeight: 1.55, whiteSpace: 'pre-wrap'}}>
          <span style={{color: '#95c9b4'}}>CREATE TEMP TABLE</span> lab_fixed ({'\n'}
          {'  '}id int,{'\n'}
          {'  '}embedding <span style={{background: '#a54024', color: '#fff', padding: '2px 10px', borderRadius: 8, fontWeight: 700}}>vector(1024)</span>
          {'\n'});
        </div>
      </div>

      {/* 写入 1024 维：通过 */}
      <div
        style={{
          borderRadius: 16,
          background: C.tealSoft,
          border: `2px solid ${C.teal}`,
          padding: '20px 26px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          opacity: okP,
          transform: `translateX(${(1 - okP) * -40}px)`,
        }}
      >
        <div style={{display: 'flex', flexDirection: 'column', gap: 6}}>
          <span style={{fontSize: 28, fontWeight: 750, color: C.ink}}>写入 id=56（离线附件说明）</span>
          <span style={{fontSize: 23, fontFamily: mono, color: C.muted}}>1024 维 · vector(1024)</span>
        </div>
        <div style={{display: 'flex', alignItems: 'center', gap: 16}}>
          <VectorBars sha={STORAGE_ROWS[5].vector_sha256} color={C.teal} />
          <span style={{padding: '8px 16px', borderRadius: 10, background: C.teal, color: '#fff', fontSize: 24, fontWeight: 750, fontFamily: mono}}>
            ✓ INSERT 0 1
          </span>
        </div>
      </div>

      {/* 写入 1536 维：当场报错拦下 */}
      {errP > 0 && (
        <div
          style={{
            borderRadius: 18,
            background: C.rustSoft,
            border: `3px solid ${C.rust}`,
            padding: '22px 26px',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            opacity: errP,
            transform: `translateX(${(1 - errP) * 40}px)`,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontSize: 28, fontWeight: 750, color: C.rust}}>模拟换模型 · 写入 id=999（1536 维）</span>
            <span style={{padding: '6px 14px', borderRadius: 10, background: C.rust, color: '#fff', fontSize: 24, fontWeight: 750}}>
              ✕ 写入被拦下
            </span>
          </div>
          <div
            style={{
              padding: '16px 20px',
              borderRadius: 12,
              background: '#2b1612',
              color: '#ffd8cc',
              fontFamily: mono,
              fontSize: 24,
              lineHeight: 1.45,
            }}
          >
            {FIXED_ERR}
          </div>
        </div>
      )}

      {/* 权衡结论卡 */}
      {tradeP > 0 && (
        <div
          style={{
            marginTop: 'auto',
            borderRadius: 16,
            background: C.card,
            border: `2px solid ${C.rule}`,
            borderLeft: `10px solid ${C.amber}`,
            padding: '22px 26px',
            display: 'flex',
            justifyContent: 'space-between',
            gap: 20,
            opacity: tradeP,
            transform: `translateY(${(1 - tradeP) * 18}px)`,
          }}
        >
          <div style={{flex: 1}}>
            <div style={{fontSize: 24, fontWeight: 750, color: C.teal, marginBottom: 6}}>优点 · 像安检门</div>
            <div style={{fontSize: 28, color: C.ink, lineHeight: 1.4}}>绝不会混进错维度的向量</div>
          </div>
          <div style={{width: 2, background: C.rule}} />
          <div style={{flex: 1}}>
            <div style={{fontSize: 24, fontWeight: 750, color: C.rust, marginBottom: 6}}>代价 · 换模型麻烦</div>
            <div style={{fontSize: 28, color: C.ink, lineHeight: 1.4}}>换新维度模型必须改表</div>
          </div>
        </div>
      )}
    </div>
  );
}

export function Shot10FlexibleHalfvecTable({frame, fps, events}) {
  const ev = events || animEvents['10'] || {};
  const schemaP = springProgress(frame, 0, fps);
  const idxP = springProgress(frame, ev.indexes ?? 130, fps);
  const rowsP = springProgress(frame, ev.insert6 ?? 240, fps);
  const row1536P = springProgress(frame, ev.insert1536 ?? 320, fps);

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 18, height: '100%'}}>
      {/* WeKnora 真实表结构卡片 */}
      <div
        style={{
          borderRadius: 18,
          background: C.card,
          border: `2px solid ${C.teal}`,
          padding: '20px 26px',
          opacity: schemaP,
          transform: `translateY(${(1 - schemaP) * 18}px)`,
        }}
      >
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12}}>
          <span style={{fontSize: 27, fontWeight: 750, color: C.teal}}>WeKnora 真实表结构 · public.embeddings</span>
          <span style={{fontSize: 22, fontFamily: mono, color: C.muted}}>halfvec（不写死维数）</span>
        </div>
        <div style={{display: 'flex', gap: 12, flexWrap: 'wrap'}}>
          {['id', 'chunk_id', 'knowledge_base_id', 'dimension (int)', 'embedding (halfvec)'].map((col, idx) => (
            <span
              key={col}
              style={{
                padding: '8px 14px',
                borderRadius: 10,
                fontFamily: mono,
                fontSize: 22,
                fontWeight: idx >= 3 ? 750 : 600,
                background: idx >= 3 ? C.tealSoft : C.paperWarm,
                border: `1.5px solid ${idx >= 3 ? C.teal : C.rule}`,
                color: C.ink,
              }}
            >
              {col}
            </span>
          ))}
        </div>

        {idxP > 0 && (
          <div
            style={{
              marginTop: 14,
              paddingTop: 14,
              borderTop: `1.5px dashed ${C.rule}`,
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              opacity: idxP,
            }}
          >
            <span style={{fontSize: 22, fontWeight: 700, color: C.muted}}>按维度建条件索引：</span>
            <span style={{padding: '5px 12px', borderRadius: 8, background: '#1c2b26', color: '#95c9b4', fontFamily: mono, fontSize: 21}}>
              WHERE dimension = 1024
            </span>
            <span style={{padding: '5px 12px', borderRadius: 8, background: '#1c2b26', color: '#f6d265', fontFamily: mono, fontSize: 21}}>
              WHERE dimension = 3584
            </span>
          </div>
        )}
      </div>

      {/* 临时表混存实测 */}
      <div
        style={{
          borderRadius: 18,
          background: C.card,
          border: `2px solid ${C.rule}`,
          padding: '18px 24px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          opacity: rowsP > 0 ? 1 : 0.25,
        }}
      >
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4}}>
          <span style={{fontSize: 25, fontWeight: 750, color: C.ink}}>临时表 lab_flex 混存实测</span>
          <div style={{display: 'flex', gap: 10}}>
            <span style={{padding: '4px 12px', borderRadius: 8, background: C.tealSoft, color: C.teal, fontSize: 21, fontWeight: 750, fontFamily: mono}}>
              1024 维 × 6
            </span>
            {row1536P > 0 && (
              <span style={{padding: '4px 12px', borderRadius: 8, background: C.amberSoft, color: C.rust, fontSize: 21, fontWeight: 750, fontFamily: mono, opacity: row1536P}}>
                1536 维 × 1
              </span>
            )}
          </div>
        </div>

        {STORAGE_ROWS.map((row, i) => {
          const itemP = springProgress(frame, (ev.insert6 ?? 240) + i * 6, fps);
          return (
            <div
              key={row.id}
              style={{
                height: 54,
                padding: '0 18px',
                borderRadius: 10,
                background: C.tealSoft,
                border: `1.5px solid ${C.tealLine}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                opacity: itemP,
                transform: `translateY(${(1 - itemP) * 14}px)`,
              }}
            >
              <span style={{fontFamily: mono, fontSize: 22, fontWeight: 700, color: C.teal}}>id={row.id}</span>
              <span style={{fontSize: 22, color: C.ink, flex: 1, marginLeft: 16}}>
                {row.knowledge_title} · 第 {row.chunk_index + 1} 块
              </span>
              <span style={{fontFamily: mono, fontSize: 21, fontWeight: 700, color: C.teal}}>dim=1024</span>
            </div>
          );
        })}

        {row1536P > 0 && (
          <div
            style={{
              height: 62,
              padding: '0 18px',
              borderRadius: 12,
              background: C.amberSoft,
              border: `2.5px solid ${C.rust}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              opacity: row1536P,
              transform: `translateY(${(1 - row1536P) * 18}px)`,
            }}
          >
            <span style={{fontFamily: mono, fontSize: 23, fontWeight: 800, color: C.rust}}>id=999</span>
            <span style={{fontSize: 23, fontWeight: 700, color: C.ink, flex: 1, marginLeft: 16}}>
              模拟新模型向量（demo-1536）
            </span>
            <span style={{padding: '4px 12px', borderRadius: 8, background: C.rust, color: '#fff', fontFamily: mono, fontSize: 21, fontWeight: 750}}>
              dim=1536 ✓ 写入成功
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export function Shot11MixedQueryGuess({frame, fps, shot, events}) {
  const ev = events || animEvents['11'] || {};
  const tableP = springProgress(frame, 0, fps);
  const queryP = springProgress(frame, ev.query ?? 90, fps);
  const guessP = springProgress(frame, ev.guess ?? 210, fps);
  const countdownStart = ev.countdownStart ?? shot.speechEnd;

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 20, height: '100%'}}>
      {/* 混存表概览 */}
      <div
        style={{
          borderRadius: 18,
          background: C.card,
          border: `2px solid ${C.rule}`,
          padding: '22px 26px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          opacity: tableP,
        }}
      >
        <div>
          <div style={{fontSize: 26, fontWeight: 750, color: C.ink, marginBottom: 6}}>同一张表 lab_flex 当前数据</div>
          <div style={{fontSize: 23, color: C.muted}}>两类维度的 halfvec 同时存在表里</div>
        </div>
        <div style={{display: 'flex', gap: 12}}>
          <div style={{padding: '10px 16px', borderRadius: 12, background: C.tealSoft, border: `2px solid ${C.teal}`, textAlign: 'center'}}>
            <div style={{fontFamily: mono, fontSize: 28, fontWeight: 800, color: C.teal}}>6 行</div>
            <div style={{fontFamily: mono, fontSize: 20, color: C.muted}}>1024 维</div>
          </div>
          <div style={{padding: '10px 16px', borderRadius: 12, background: C.amberSoft, border: `2px solid ${C.rust}`, textAlign: 'center'}}>
            <div style={{fontFamily: mono, fontSize: 28, fontWeight: 800, color: C.rust}}>1 行</div>
            <div style={{fontFamily: mono, fontSize: 20, color: C.rust}}>1536 维</div>
          </div>
        </div>
      </div>

      {/* 无筛选查询 SQL */}
      <div
        style={{
          borderRadius: 18,
          background: '#1c2b26',
          color: '#ecf3ee',
          padding: '22px 26px',
          border: `2px solid ${C.amber}`,
          opacity: queryP,
          transform: `translateY(${(1 - queryP) * 18}px)`,
        }}
      >
        <div style={{fontSize: 23, color: C.amber, fontWeight: 700, marginBottom: 10}}>
          用 1024 维问题向量，不加 WHERE 直接查全表
        </div>
        <div style={{fontFamily: mono, fontSize: 25, lineHeight: 1.55, whiteSpace: 'pre-wrap'}}>
          <span style={{color: '#95c9b4'}}>SELECT</span> id, embedding &lt;=&gt; query_1024 <span style={{color: '#95c9b4'}}>AS</span> dist{'\n'}
          <span style={{color: '#95c9b4'}}>FROM</span> lab_flex{'\n'}
          <span style={{color: '#f6d265'}}>-- 没有写 WHERE dimension = 1024</span>{'\n'}
          <span style={{color: '#95c9b4'}}>ORDER BY</span> dist <span style={{color: '#95c9b4'}}>LIMIT</span> 3;
        </div>
      </div>

      {/* 预测选项卡 */}
      {guessP > 0 && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            opacity: guessP,
            transform: `translateY(${(1 - guessP) * 18}px)`,
          }}
        >
          <div style={{fontSize: 28, fontWeight: 800, color: C.rust}}>你的预测：PostgreSQL 会怎样处理？</div>
          <div style={{display: 'flex', gap: 16}}>
            <div
              style={{
                flex: 1,
                padding: '22px 22px',
                borderRadius: 16,
                background: C.card,
                border: `2.5px solid ${C.teal}`,
              }}
            >
              <div style={{fontSize: 24, fontWeight: 800, color: C.teal, marginBottom: 8}}>选项 A</div>
              <div style={{fontSize: 30, fontWeight: 700, color: C.ink, lineHeight: 1.4}}>
                自动跳过 1536 维，只返回 1024 维结果
              </div>
            </div>
            <div
              style={{
                flex: 1,
                padding: '22px 22px',
                borderRadius: 16,
                background: C.card,
                border: `2.5px solid ${C.rust}`,
              }}
            >
              <div style={{fontSize: 24, fontWeight: 800, color: C.rust, marginBottom: 8}}>选项 B</div>
              <div style={{fontSize: 30, fontWeight: 700, color: C.ink, lineHeight: 1.4}}>
                无法比较不同维度，直接当场报错
              </div>
            </div>
          </div>
          <CountdownBar frame={frame} startFrame={countdownStart} durationFrames={shot.pauseFrames || 120} fps={fps} />
        </div>
      )}
    </div>
  );
}

export function Shot12ErrorFilterAndJoin({frame, fps, events}) {
  const ev = events || animEvents['12'] || {};
  const errP = springProgress(frame, 0, fps);
  const filterP = springProgress(frame, ev.filter ?? 170, fps);
  const joinP = springProgress(frame, ev.join ?? 340, fps);
  const hlStart = ev.highlight ?? 490;
  const hlP = clamp((frame - hlStart) / 36, 0, 1);

  const top1 = TOP3_RESULTS[0];

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 18, height: '100%'}}>
      {/* 1. 当场报错 */}
      <div
        style={{
          borderRadius: 16,
          background: C.rustSoft,
          border: `3px solid ${C.rust}`,
          padding: '18px 24px',
          opacity: errP,
          transform: `translateY(${(1 - errP) * 16}px)`,
        }}
      >
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8}}>
          <span style={{fontSize: 25, fontWeight: 800, color: C.rust}}>实测揭晓 · 选 B：当场报错</span>
          <span style={{fontSize: 21, color: C.muted}}>不同维度无法算距离</span>
        </div>
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 10,
            background: '#2b1612',
            color: '#ffd8cc',
            fontFamily: mono,
            fontSize: 23,
          }}
        >
          {FLEX_ERR}
        </div>
      </div>

      {/* 2. 加上 WHERE dimension = 1024 跑通 */}
      {filterP > 0 && (
        <div
          style={{
            borderRadius: 16,
            background: '#1c2b26',
            color: '#ecf3ee',
            padding: '18px 24px',
            border: `2.5px solid ${C.teal}`,
            opacity: filterP,
            transform: `translateY(${(1 - filterP) * 18}px)`,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8}}>
            <span style={{fontSize: 23, fontWeight: 700, color: '#95c9b4'}}>破局 · 先按维度和知识库筛选</span>
            <span style={{padding: '4px 12px', borderRadius: 8, background: C.teal, color: '#fff', fontSize: 21, fontWeight: 700}}>
              ✓ 立刻跑通
            </span>
          </div>
          <div style={{fontFamily: mono, fontSize: 23, lineHeight: 1.55, whiteSpace: 'pre-wrap'}}>
            <span style={{background: '#17685c', color: '#fff', padding: '2px 10px', borderRadius: 6, fontWeight: 700}}>
              WHERE dimension = 1024
            </span>
            {' '}AND knowledge_base_id = ...{'\n'}
            <span style={{color: '#95c9b4'}}>JOIN</span> chunks c <span style={{color: '#95c9b4'}}>ON</span> c.id = e.chunk_id
          </div>
        </div>
      )}

      {/* 3. 连表回原文 + 荧光笔划词 */}
      {joinP > 0 && (
        <div
          style={{
            borderRadius: 18,
            background: C.card,
            border: `2.5px solid ${C.teal}`,
            borderLeft: `10px solid ${C.teal}`,
            padding: '22px 26px',
            boxShadow: '0 8px 24px rgba(32, 60, 52, 0.08)',
            opacity: joinP,
            transform: `translateY(${(1 - joinP) * 20}px)`,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14}}>
            <span style={{fontSize: 25, fontWeight: 800, color: C.teal}}>
              #1 连表命中 · {top1.knowledge_title}
            </span>
            <span style={{fontFamily: mono, fontSize: 22, fontWeight: 750, color: C.rust}}>
              字符 {top1.start_at}..{top1.end_at} · 相似度 {top1.halfvec_score.toFixed(2)}
            </span>
          </div>
          <div style={{fontSize: 33, lineHeight: 1.58, color: C.ink}}>
            打开离线模式后，可以在没有网络时打开附件。
            <div style={{marginTop: 14, paddingTop: 14, borderTop: `2px dashed ${C.rule}`}}>
              这只适用于
              <HighlightSpan progress={hlP} color={C.amber}>
                断网前已经下载的附件
              </HighlightSpan>
              。未下载的附件要联网后再打开。
            </div>
          </div>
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
        {shot.id === 9 && <Shot09FixedDimensionGate frame={frame} fps={fps} />}
        {shot.id === 10 && <Shot10FlexibleHalfvecTable frame={frame} fps={fps} />}
        {shot.id === 11 && <Shot11MixedQueryGuess frame={frame} fps={fps} shot={shot} />}
        {shot.id === 12 && <Shot12ErrorFilterAndJoin frame={frame} fps={fps} />}
      </div>
    </LessonPaper>
  );
}

export function Lesson16SampleAnimation() {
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
