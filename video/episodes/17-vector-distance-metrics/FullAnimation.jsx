import React from 'react';
import {AbsoluteFill, Sequence, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import LessonPaperWide from '../../lesson/LessonPaperWide';
import evidence from '../../../lessons/17-vector-distance-metrics/实验/实验回读.json';
import story from './story.json';
import fullTiming from './full-build/timing.json';
import fullAnimEvents from './full-build/animation-events.json';
import {
  C,
  CountdownBar,
  Shot08ScaleAndGuess,
  Shot09ThreeRankingsReveal,
  Shot10IndexAndExplain,
  clamp,
  fittedSize,
  mono,
  springProgress,
} from './SampleAnimation';

const NORM_METRICS = evidence.normalized_experiment.metrics;
const STORED_ROWS = evidence.stored_halfvec_rows;
const ROW_BY_ID = Object.fromEntries(STORED_ROWS.map(r => [r.id, r]));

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

/** 第 01 镜：开场三符号与两问 */
function Shot01OpeningQuestions({frame, fps, events}) {
  const opP = springProgress(frame, 0, fps);
  const moreP = springProgress(frame, events.ops ?? 140, fps);
  const q1P = springProgress(frame, events.q1 ?? 280, fps);
  const q2P = springProgress(frame, events.q2 ?? 420, fps);

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 24, height: '100%'}}>
      {/* 三操作符横排 */}
      <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 22}}>
        {[
          {op: '<=>', name: '余弦距离 Cosine', sub: '上一课 SQL 用到的距离符号', p: opP, accent: C.teal, soft: C.tealSoft},
          {op: '<#>', name: '负内积 Dot Product', sub: 'pgvector 支持的点积符号', p: moreP, accent: C.rust, soft: C.rustSoft},
          {op: '<->', name: '欧氏距离 L2', sub: 'pgvector 支持的直线距离符号', p: moreP, accent: C.ink, soft: C.paperWarm},
        ].map(item => (
          <div
            key={item.op}
            style={{
              borderRadius: 20,
              background: C.card,
              border: `2.5px solid ${item.accent}`,
              padding: '24px 26px',
              opacity: item.p,
              transform: `translateY(${(1 - item.p) * 18}px)`,
            }}
          >
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
              <span style={{fontFamily: mono, fontSize: 44, fontWeight: 850, color: item.accent, background: item.soft, padding: '4px 18px', borderRadius: 12}}>
                {item.op}
              </span>
              <span style={{fontSize: 24, fontWeight: 800, color: C.ink}}>{item.name}</span>
            </div>
            <div style={{fontSize: 22, color: C.muted, marginTop: 14}}>{item.sub}</div>
          </div>
        ))}
      </div>

      {/* 两道核心开场问题 */}
      <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, flex: 1}}>
        <div
          style={{
            borderRadius: 22,
            background: C.card,
            border: `2.5px solid ${C.tealLine}`,
            borderLeft: `12px solid ${C.teal}`,
            padding: '32px 34px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 16,
            opacity: q1P,
            transform: `translateY(${(1 - q1P) * 20}px)`,
          }}
        >
          <span style={{fontFamily: mono, fontSize: 24, fontWeight: 800, color: C.teal}}>QUESTION 01 · 排序结果</span>
          <div style={{fontSize: 38, fontWeight: 850, color: C.ink, lineHeight: 1.38, whiteSpace: 'pre-line'}}>
            同一个问题、同一批文档，{'\n'}换个距离符号，第一名会变吗？
          </div>
        </div>

        <div
          style={{
            borderRadius: 22,
            background: C.card,
            border: `2.5px solid ${C.rust}`,
            borderLeft: `12px solid ${C.rust}`,
            padding: '32px 34px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 16,
            opacity: q2P,
            transform: `translateY(${(1 - q2P) * 20}px)`,
          }}
        >
          <span style={{fontFamily: mono, fontSize: 24, fontWeight: 800, color: C.rust}}>QUESTION 02 · 索引生效</span>
          <div style={{fontSize: 38, fontWeight: 850, color: C.ink, lineHeight: 1.38, whiteSpace: 'pre-line'}}>
            如果只换查询符号，{'\n'}之前建好的索引还能用吗？
          </div>
        </div>
      </div>
    </div>
  );
}

/** 第 02 镜：课程引入与 6 段说明书对象 */
function Shot02CourseIntro({frame, fps, events}) {
  const leftP = springProgress(frame, 0, fps);
  const rightP = springProgress(frame, events.topic ?? 160, fps);

  return (
    <div style={{display: 'grid', gridTemplateColumns: '760px 1fr', gap: 28, height: '100%'}}>
      <div
        style={{
          borderRadius: 22,
          background: C.codeBg,
          color: C.codeText,
          padding: '42px 40px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          border: `3px solid ${C.teal}`,
          opacity: leftP,
          transform: `translateY(${(1 - leftP) * 18}px)`,
        }}
      >
        <div>
          <span style={{fontSize: 24, fontWeight: 750, color: C.amber, background: '#28453b', padding: '6px 16px', borderRadius: 10}}>
            第 3 周 · 向量数据库与索引
          </span>
          <div style={{fontSize: 48, fontWeight: 850, marginTop: 26, lineHeight: 1.28, whiteSpace: 'pre-line'}}>
            《知识库实战学习》{'\n'}第 17 课
          </div>
          <div style={{fontSize: 28, color: '#a8c6ba', marginTop: 18, lineHeight: 1.5, whiteSpace: 'pre-line'}}>
            Cosine · Dot Product · L2{'\n'}三种向量距离算法实测对比
          </div>
        </div>
        <div style={{fontSize: 24, color: '#95c9b4', borderTop: '1.5px solid #2e4b41', paddingTop: 18}}>
          讲师：吗喽小李 · PostgreSQL 17.11 + pgvector 0.8.4
        </div>
      </div>

      <div
        style={{
          borderRadius: 22,
          background: C.card,
          border: `2px solid ${C.rule}`,
          padding: '28px 32px',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          opacity: rightP,
          transform: `translateY(${(1 - rightP) * 18}px)`,
        }}
      >
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4}}>
          <span style={{fontSize: 28, fontWeight: 850, color: C.ink}}>延续上一课的 6 段真实说明书</span>
          <span style={{fontFamily: mono, fontSize: 22, color: C.teal, background: C.tealSoft, padding: '4px 14px', borderRadius: 8}}>
            id: 51 .. 56
          </span>
        </div>
        {STORED_ROWS.map(row => (
          <div
            key={row.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '13px 18px',
              borderRadius: 14,
              background: row.id === 56 ? C.tealSoft : row.id === 54 ? C.rustSoft : C.paperWarm,
              border: `1.5px solid ${row.id === 56 ? C.tealLine : row.id === 54 ? C.rust : C.rule}`,
            }}
          >
            <div style={{display: 'flex', alignItems: 'center', gap: 16}}>
              <span style={{fontFamily: mono, fontSize: 23, fontWeight: 850, color: row.id === 56 ? C.teal : row.id === 54 ? C.rust : C.muted}}>
                #{row.id}
              </span>
              <span style={{fontSize: 24, fontWeight: 750, color: C.ink}}>
                {row.knowledge_title} · 片段 #{row.chunk_index}
              </span>
            </div>
            <span style={{fontFamily: mono, fontSize: 20, color: C.muted}}>
              字符 {row.start_at}..{row.end_at}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** 第 03 镜：向量箭头模型与余弦距离 <=> */
function Shot03ArrowAndCosine({frame, fps, events}) {
  const arrowP = springProgress(frame, 0, fps);
  const cosP = springProgress(frame, events.cosine ?? 150, fps);
  const angP = springProgress(frame, events.angle ?? 320, fps);
  const stretchP = springProgress(frame, events.stretch ?? 470, fps, {damping: 18, stiffness: 90});

  const ox = 140;
  const oy = 470;
  const baseLen = 240;
  const lenB = interpolate(stretchP, [0, 1], [baseLen, 480]);
  const ax = ox + 360 * Math.cos(-0.92);
  const ay = oy + 360 * Math.sin(-0.92);
  const bx = ox + lenB * Math.cos(-0.28);
  const by = oy + lenB * Math.sin(-0.28);

  return (
    <div style={{display: 'grid', gridTemplateColumns: '920px 1fr', gap: 28, height: '100%'}}>
      <div
        style={{
          borderRadius: 20,
          background: C.card,
          border: `2px solid ${C.rule}`,
          padding: '20px 24px',
          opacity: arrowP,
        }}
      >
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8}}>
          <span style={{fontSize: 27, fontWeight: 850, color: C.ink}}>几何直觉 · 从原点出发的箭头</span>
          <span style={{fontFamily: mono, fontSize: 23, fontWeight: 800, color: C.teal, background: C.tealSoft, padding: '4px 14px', borderRadius: 10}}>
            Cosine {'<=>'}
          </span>
        </div>
        <svg width={870} height={570} viewBox="0 0 870 570">
          <defs>
            <marker id="arr3T" markerWidth="11" markerHeight="11" refX="8" refY="5.5" orient="auto">
              <path d="M0,1 L10,5.5 L0,10 Z" fill={C.teal} />
            </marker>
            <marker id="arr3R" markerWidth="11" markerHeight="11" refX="8" refY="5.5" orient="auto">
              <path d="M0,1 L10,5.5 L0,10 Z" fill={C.rust} />
            </marker>
          </defs>
          <line x1={50} y1={oy} x2={820} y2={oy} stroke="#dce4da" strokeWidth={2} strokeDasharray="6 6" />
          <line x1={ox} y1={40} x2={ox} y2={530} stroke="#dce4da" strokeWidth={2} strokeDasharray="6 6" />

          {/* 夹角扇形 */}
          {angP > 0 && (
            <g opacity={angP}>
              <path
                d={`M ${ox} ${oy} L ${ox + 120 * Math.cos(-0.92)} ${oy + 120 * Math.sin(-0.92)} A 120 120 0 0 1 ${ox + 120 * Math.cos(-0.28)} ${oy + 120 * Math.sin(-0.28)} Z`}
                fill="rgba(246, 210, 101, 0.42)"
                stroke={C.amber}
                strokeWidth={2}
              />
              <text x={ox + 132} y={oy - 76} fontSize={28} fontWeight={850} fill={C.ink}>
                夹角 θ（保持不变）
              </text>
            </g>
          )}

          {/* 问句箭头 */}
          <line x1={ox} y1={oy} x2={ax} y2={ay} stroke={C.teal} strokeWidth={6} markerEnd="url(#arr3T)" />
          <rect x={ax + 14} y={ay - 24} width={220} height={44} rx={10} fill={C.tealSoft} stroke={C.tealLine} />
          <text x={ax + 30} y={ay + 5} fontSize={24} fontWeight={800} fill={C.teal}>问题向量（方向）</text>

          {/* 文本箭头（可拉长） */}
          <line x1={ox} y1={oy} x2={bx} y2={by} stroke={C.rust} strokeWidth={6.5} markerEnd="url(#arr3R)" />
          <rect x={Math.min(bx + 14, 560)} y={by - 26} width={280} height={46} rx={10} fill={C.rustSoft} stroke={C.rust} />
          <text x={Math.min(bx + 28, 574)} y={by + 5} fontSize={23} fontWeight={800} fill={C.rust}>
            {stretchP > 0.3 ? '沿原方向拉长 · 夹角不变' : '文档片段向量'}
          </text>

          <circle cx={ox} cy={oy} r={7} fill={C.ink} />
          <text x={ox - 34} y={oy + 30} fontFamily={mono} fontSize={24} fontWeight={800} fill={C.ink}>O</text>
        </svg>
      </div>

      <div style={{display: 'flex', flexDirection: 'column', gap: 20, justifyContent: 'center'}}>
        {[
          {title: '1. 只要长度 > 0 就可比方向', desc: '问题和每段文字都是从原点出发的箭头，余弦距离专注比较它们的指向。', p: cosP, accent: C.teal},
          {title: '2. 夹角越小，余弦距离越小', desc: '方向越一致，Cosine 距离越接近 0，在 pgvector 里写作 <=>。', p: angP, accent: C.teal},
          {title: '3. 沿原方向拉长，夹角不变', desc: '把箭头变长或变短，只要不偏转方向，余弦距离完全不受影响。', p: stretchP, accent: C.rust},
        ].map(c => (
          <div
            key={c.title}
            style={{
              borderRadius: 18,
              background: C.card,
              border: `2px solid ${c.accent}`,
              borderLeft: `10px solid ${c.accent}`,
              padding: '24px 28px',
              opacity: c.p,
              transform: `translateY(${(1 - c.p) * 18}px)`,
            }}
          >
            <div style={{fontSize: 29, fontWeight: 850, color: c.accent}}>{c.title}</div>
            <div style={{fontSize: 24, color: C.ink, marginTop: 10, lineHeight: 1.5}}>{c.desc}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** 第 04 镜：点积 <#> 与欧氏距离 <-> */
function Shot04DotAndL2({frame, fps, events}) {
  const dotP = springProgress(frame, 0, fps);
  const negP = springProgress(frame, events.neg ?? 260, fps);
  const l2P = springProgress(frame, events.l2 ?? 530, fps);

  return (
    <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 28, height: '100%'}}>
      {/* 左：点积与负内积 */}
      <div
        style={{
          borderRadius: 22,
          background: C.card,
          border: `2.5px solid ${C.rust}`,
          padding: '28px 32px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          opacity: dotP,
          transform: `translateY(${(1 - dotP) * 18}px)`,
        }}
      >
        <div>
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontSize: 32, fontWeight: 850, color: C.rust}}>第二种：点积 / 内积</span>
            <span style={{fontFamily: mono, fontSize: 32, fontWeight: 850, color: '#fff', background: C.rust, padding: '4px 16px', borderRadius: 12}}>
              {'<#>'}
            </span>
          </div>
          <div style={{borderRadius: 16, background: C.rustSoft, padding: '20px 24px', marginTop: 20, fontFamily: mono, fontSize: 28, fontWeight: 800, color: C.ink, textAlign: 'center'}}>
            点积 = cos(θ) × ||a|| × ||b||
          </div>
          <div style={{fontSize: 25, color: C.ink, marginTop: 18, lineHeight: 1.55}}>
            既看夹角余弦，也乘上两根箭头的长度。分数越大，排在越前面。
          </div>
        </div>

        <div
          style={{
            borderRadius: 16,
            background: C.codeBg,
            color: C.codeText,
            padding: '20px 24px',
            opacity: negP,
            transform: `translateY(${(1 - negP) * 14}px)`,
          }}
        >
          <div style={{fontSize: 22, fontWeight: 800, color: C.amber, marginBottom: 10}}>
            为什么 pgvector 的 {'<#>'} 返回负内积？
          </div>
          <div style={{fontFamily: mono, fontSize: 22, lineHeight: 1.55}}>
            ORDER BY embedding {'<#>'} query ASC
          </div>
          <div style={{fontSize: 21, color: '#cfe0d8', marginTop: 8}}>
            取负号后从小到大排，正好把点积最大的片段排到第 1。
          </div>
        </div>
      </div>

      {/* 右：欧氏距离 L2 */}
      <div
        style={{
          borderRadius: 22,
          background: C.card,
          border: `2.5px solid ${C.teal}`,
          padding: '28px 32px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          opacity: l2P,
          transform: `translateY(${(1 - l2P) * 18}px)`,
        }}
      >
        <div>
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontSize: 32, fontWeight: 850, color: C.teal}}>第三种：L2 欧氏距离</span>
            <span style={{fontFamily: mono, fontSize: 32, fontWeight: 850, color: '#fff', background: C.teal, padding: '4px 16px', borderRadius: 12}}>
              {'<->'}
            </span>
          </div>
          <div style={{fontSize: 25, color: C.ink, marginTop: 18, lineHeight: 1.55}}>
            直接量两根箭头尖端之间的直线距离，越短越靠前。
          </div>
        </div>

        <svg width={780} height={340} viewBox="0 0 780 340" style={{background: C.paperWarm, borderRadius: 16, border: `1.5px solid ${C.rule}`}}>
          <defs>
            <marker id="arr4T" markerWidth="11" markerHeight="11" refX="8" refY="5.5" orient="auto">
              <path d="M0,1 L10,5.5 L0,10 Z" fill={C.teal} />
            </marker>
            <marker id="arr4I" markerWidth="11" markerHeight="11" refX="8" refY="5.5" orient="auto">
              <path d="M0,1 L10,5.5 L0,10 Z" fill={C.ink} />
            </marker>
          </defs>
          <line x1={120} y1={280} x2={340} y2={84} stroke={C.teal} strokeWidth={6} markerEnd="url(#arr4T)" />
          <line x1={120} y1={280} x2={590} y2={200} stroke={C.ink} strokeWidth={6} markerEnd="url(#arr4I)" />
          {/* 尖端直线距离 */}
          <line x1={346} y1={80} x2={596} y2={198} stroke={C.rust} strokeWidth={5} strokeDasharray="10 8" />
          <circle cx={346} cy={80} r={8} fill={C.teal} />
          <circle cx={596} cy={198} r={8} fill={C.ink} />
          <rect x={442} y={76} width={250} height={46} rx={10} fill={C.rustSoft} stroke={C.rust} strokeWidth={2} />
          <text x={460} y={107} fontSize={24} fontWeight={850} fill={C.rust}>尖端直线距离 L2</text>
          <circle cx={120} cy={280} r={7} fill={C.ink} />
          <text x={92} y={306} fontFamily={mono} fontSize={22} fontWeight={800} fill={C.ink}>O</text>
        </svg>
      </div>
    </div>
  );
}

/** 第 05 镜：单精度向量模长实测全为 1.000000 vs 半精度偏差 */
function Shot05NormExperimentSetup({frame, fps, events}) {
  const qP = springProgress(frame, 0, fps);
  const normP = springProgress(frame, events.norm1 ?? 460, fps);
  const halfP = springProgress(frame, events.half ?? 700, fps);

  return (
    <div style={{display: 'grid', gridTemplateColumns: '790px 1fr', gap: 26, height: '100%'}}>
      <div style={{display: 'flex', flexDirection: 'column', gap: 20}}>
        <div
          style={{
            borderRadius: 20,
            background: C.tealSoft,
            border: `2.5px solid ${C.teal}`,
            padding: '24px 28px',
            opacity: qP,
          }}
        >
          <div style={{fontSize: 22, fontWeight: 800, color: C.teal}}>实测问句</div>
          <div style={{fontSize: 33, fontWeight: 850, color: C.ink, marginTop: 10, lineHeight: 1.38}}>
            「附件没提前下载，飞机上没网还能打开吗？」
          </div>
          <div style={{fontFamily: mono, fontSize: 21, color: C.muted, marginTop: 14}}>
            本机 Ollama /api/embed · qwen3-embedding:0.6b · vector(1024)
          </div>
        </div>

        <div
          style={{
            borderRadius: 20,
            background: C.card,
            border: `2px solid ${C.rule}`,
            padding: '24px 28px',
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: halfP,
            transform: `translateY(${(1 - halfP) * 16}px)`,
          }}
        >
          <div style={{fontSize: 26, fontWeight: 850, color: C.ink}}>单精度 vs 上一课库内半精度</div>
          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16}}>
            <div style={{borderRadius: 14, background: C.tealSoft, padding: '18px 20px', border: `2px solid ${C.tealLine}`}}>
              <div style={{fontSize: 22, fontWeight: 800, color: C.teal}}>本次重新生成</div>
              <div style={{fontFamily: mono, fontSize: 22, color: C.ink, marginTop: 6}}>vector(1024)</div>
              <div style={{fontFamily: mono, fontSize: 32, fontWeight: 850, color: C.teal, marginTop: 10}}>1.000000</div>
            </div>
            <div style={{borderRadius: 14, background: C.amberSoft, padding: '18px 20px', border: `2px solid ${C.amber}`}}>
              <div style={{fontSize: 22, fontWeight: 800, color: C.rust}}>库内已存近似值</div>
              <div style={{fontFamily: mono, fontSize: 22, color: C.ink, marginTop: 6}}>halfvec(1024)</div>
              <div style={{fontFamily: mono, fontSize: 24, fontWeight: 850, color: C.rust, marginTop: 14}}>0.999981–1.000018</div>
            </div>
          </div>
        </div>
      </div>

      {/* 右栏：7 条单精度向量模长实测表 */}
      <div
        style={{
          borderRadius: 20,
          background: C.card,
          border: `2.5px solid ${C.teal}`,
          padding: '24px 28px',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          opacity: normP,
          transform: `translateY(${(1 - normP) * 18}px)`,
        }}
      >
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <span style={{fontSize: 27, fontWeight: 850, color: C.ink}}>7 条单精度向量 L2 模长实测</span>
          <span style={{fontFamily: mono, fontSize: 22, fontWeight: 800, color: '#fff', background: C.teal, padding: '4px 14px', borderRadius: 8}}>
            全部归一化为 1
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '13px 18px',
            borderRadius: 12,
            background: C.codeBg,
            color: C.codeText,
          }}
        >
          <span style={{fontSize: 23, fontWeight: 750}}>问句 Q（飞机上没网能打开附件吗）</span>
          <span style={{fontFamily: mono, fontSize: 25, fontWeight: 850, color: C.amber}}>1.000000</span>
        </div>

        {STORED_ROWS.map(row => (
          <div
            key={row.id}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '11px 18px',
              borderRadius: 12,
              background: C.paperWarm,
              border: `1px solid ${C.rule}`,
            }}
          >
            <span style={{fontSize: 23, fontWeight: 700, color: C.ink}}>
              #{row.id} · {row.knowledge_title} #{row.chunk_index}
            </span>
            <span style={{fontFamily: mono, fontSize: 24, fontWeight: 850, color: C.teal}}>1.000000</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** 第 06 镜：预测题 1（模长全为 1 时第一名会变吗？含 4 秒木击倒计时） */
function Shot06PredictNormalized({frame, fps, shot, events}) {
  const condP = springProgress(frame, 0, fps);
  const threeP = springProgress(frame, events.three ?? 180, fps);
  const guessP = springProgress(frame, events.guess ?? 310, fps);

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 22, height: '100%', justifyContent: 'space-between'}}>
      <div
        style={{
          borderRadius: 18,
          background: C.tealSoft,
          border: `2px solid ${C.tealLine}`,
          padding: '20px 28px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          opacity: condP,
        }}
      >
        <span style={{fontSize: 29, fontWeight: 850, color: C.ink}}>前提条件：6 段说明书 + 1 个问句，单精度模长全为 1.000000</span>
        <span style={{fontFamily: mono, fontSize: 25, fontWeight: 850, color: C.teal, background: '#fff', padding: '6px 16px', borderRadius: 10}}>
          ||v|| = 1.0
        </span>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr 1fr',
          gap: 24,
          opacity: threeP,
          transform: `translateY(${(1 - threeP) * 18}px)`,
        }}
      >
        {[
          {title: '按夹角排序', op: 'Cosine <=>', desc: '只看方向夹角', color: C.teal, soft: C.tealSoft},
          {title: '按点积排序', op: 'Dot Product <#>', desc: '夹角余弦 × 模长乘积', color: C.rust, soft: C.rustSoft},
          {title: '按尖端距离排序', op: 'L2 <->', desc: '两箭头尖端直线距离', color: C.ink, soft: C.paperWarm},
        ].map(box => (
          <div
            key={box.title}
            style={{
              borderRadius: 20,
              background: C.card,
              border: `2.5px solid ${box.color}`,
              padding: '28px 26px',
              textAlign: 'center',
            }}
          >
            <div style={{fontSize: 30, fontWeight: 850, color: box.color}}>{box.title}</div>
            <div style={{fontFamily: mono, fontSize: 28, fontWeight: 850, color: C.ink, background: box.soft, padding: '8px 16px', borderRadius: 12, margin: '16px 0'}}>
              {box.op}
            </div>
            <div style={{fontSize: 23, color: C.muted}}>{box.desc}</div>
          </div>
        ))}
      </div>

      <div
        style={{
          borderRadius: 20,
          background: C.card,
          border: `2.5px solid ${C.ink}`,
          padding: '22px 28px',
          opacity: guessP,
          transform: `translateY(${(1 - guessP) * 16}px)`,
        }}
      >
        <div style={{fontSize: 33, fontWeight: 850, color: C.ink, textAlign: 'center'}}>
          先猜一下：各排一次，这批数据的第一名会变吗？
        </div>
        <CountdownBar
          frame={frame}
          startFrame={events.countdownStart ?? shot.speechEnd}
          durationFrames={shot.pauseFrames || 120}
          fps={fps}
        />
      </div>
    </div>
  );
}

/** 第 07 镜：归一化揭晓与单位向量恒等式 */
function Shot07NormalizedReveal({frame, fps, events}) {
  const tableP = springProgress(frame, 0, fps);
  const formulaP = springProgress(frame, events.formula ?? 620, fps);
  const num56P = springProgress(frame, events.num56 ?? 840, fps);
  const row56 = NORM_METRICS[0];

  return (
    <div style={{display: 'grid', gridTemplateColumns: '1040px 1fr', gap: 26, height: '100%'}}>
      {/* 左栏：6 条三算法实测总表 */}
      <div
        style={{
          borderRadius: 20,
          background: C.card,
          border: `2.5px solid ${C.teal}`,
          padding: '22px 26px',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          opacity: tableP,
        }}
      >
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <span style={{fontSize: 28, fontWeight: 850, color: C.teal}}>实测结果：三张榜 6 条顺序完全一致</span>
          <span style={{fontFamily: mono, fontSize: 21, fontWeight: 800, color: '#fff', background: C.teal, padding: '4px 14px', borderRadius: 8}}>
            56 → 54 → 53 → 52 → 55 → 51
          </span>
        </div>

        <div style={{display: 'grid', gridTemplateColumns: '76px 1fr 165px 165px 165px', padding: '10px 16px', fontSize: 21, fontWeight: 800, color: C.muted, borderBottom: `2px solid ${C.rule}`}}>
          <span>名次</span>
          <span>文档片段</span>
          <span style={{textAlign: 'right'}}>余弦距离 {'<=>'}</span>
          <span style={{textAlign: 'right'}}>点积内积</span>
          <span style={{textAlign: 'right'}}>L2 距离 {'<->'}</span>
        </div>

        {NORM_METRICS.map((m, idx) => (
          <div
            key={m.id}
            style={{
              display: 'grid',
              gridTemplateColumns: '76px 1fr 165px 165px 165px',
              alignItems: 'center',
              padding: '13px 16px',
              borderRadius: 12,
              background: idx === 0 ? C.tealSoft : idx === 1 ? C.amberSoft : C.paperWarm,
              border: idx === 0 ? `2px solid ${C.teal}` : `1px solid ${C.rule}`,
            }}
          >
            <span style={{fontFamily: mono, fontSize: 23, fontWeight: 850, color: idx === 0 ? C.teal : C.muted}}>#{idx + 1}</span>
            <span style={{fontSize: 23, fontWeight: idx < 2 ? 800 : 650, color: C.ink}}>
              {m.id} · {ROW_BY_ID[m.id]?.knowledge_title} #{ROW_BY_ID[m.id]?.chunk_index}
            </span>
            <span style={{fontFamily: mono, fontSize: 23, fontWeight: 800, textAlign: 'right', color: C.ink}}>{m.cosine_distance.toFixed(4)}</span>
            <span style={{fontFamily: mono, fontSize: 23, fontWeight: 800, textAlign: 'right', color: C.teal}}>{m.dot_product.toFixed(4)}</span>
            <span style={{fontFamily: mono, fontSize: 23, fontWeight: 800, textAlign: 'right', color: C.rust}}>{m.l2_distance.toFixed(4)}</span>
          </div>
        ))}
      </div>

      {/* 右栏：恒等式 + 56 号实测数值对照 */}
      <div style={{display: 'flex', flexDirection: 'column', gap: 20}}>
        <div
          style={{
            borderRadius: 20,
            background: C.codeBg,
            color: C.codeText,
            padding: '26px 28px',
            border: `2px solid ${C.teal}`,
            opacity: formulaP,
            transform: `translateY(${(1 - formulaP) * 16}px)`,
          }}
        >
          <div style={{fontSize: 25, fontWeight: 800, color: C.amber, marginBottom: 14}}>
            所有箭头长度固定为 1 时
          </div>
          <div style={{fontFamily: mono, fontSize: 26, lineHeight: 1.75, whiteSpace: 'pre-line'}}>
            点积 = 余弦相似度{'\n'}
            L2² = 2 × 余弦距离
          </div>
          <div style={{fontSize: 21, color: '#b7cfc5', marginTop: 12}}>
            夹角越小，点积越大，尖端直线也越近，三者排序严格等价。
          </div>
        </div>

        <div
          style={{
            borderRadius: 20,
            background: C.card,
            border: `2.5px solid ${C.ink}`,
            padding: '24px 28px',
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: num56P,
            transform: `translateY(${(1 - num56P) * 16}px)`,
          }}
        >
          <div style={{fontSize: 26, fontWeight: 850, color: C.ink}}>56 号《离线附件说明》数值对照</div>
          <div style={{display: 'flex', flexDirection: 'column', gap: 12, fontFamily: mono, fontSize: 23}}>
            <div style={{display: 'flex', justifyContent: 'space-between', padding: '10px 14px', borderRadius: 10, background: C.tealSoft}}>
              <span>余弦距离 {'<=>'}</span>
              <strong>{row56.cosine_distance.toFixed(4)}</strong>
            </div>
            <div style={{display: 'flex', justifyContent: 'space-between', padding: '10px 14px', borderRadius: 10, background: C.tealSoft}}>
              <span>相似度 / 点积</span>
              <strong>{row56.dot_product.toFixed(4)}</strong>
            </div>
            <div style={{display: 'flex', justifyContent: 'space-between', padding: '10px 14px', borderRadius: 10, background: C.amberSoft}}>
              <span>L2 距离（L2²≈2×余弦）</span>
              <strong>{row56.l2_distance.toFixed(4)}</strong>
            </div>
          </div>
          <div style={{fontSize: 19, color: C.muted}}>
            浮点计算在小数末位存在舍入差异（0.578937 vs 0.578936）
          </div>
        </div>
      </div>
    </div>
  );
}

/** 第 11 镜：核对 56 号原文 + 工程选型两条原则 */
function Shot11VerifySourceAndGuide({frame, fps, events}) {
  const origP = springProgress(frame, 0, fps);
  const hlP = springProgress(frame, events.highlight ?? 240, fps, {damping: 20, stiffness: 110});
  const dotP = springProgress(frame, events.dotCheck ?? 590, fps);
  const idxP = springProgress(frame, events.idxCheck ?? 820, fps);

  return (
    <div style={{display: 'grid', gridTemplateColumns: '940px 1fr', gap: 28, height: '100%'}}>
      {/* 左栏：56 号原文核对与结论 */}
      <div
        style={{
          borderRadius: 22,
          background: C.card,
          border: `2.5px solid ${C.teal}`,
          borderLeft: `12px solid ${C.teal}`,
          padding: '28px 34px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          opacity: origP,
        }}
      >
        <div>
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18}}>
            <span style={{fontSize: 27, fontWeight: 850, color: C.teal}}>#1 余弦命中 · 离线附件说明.txt</span>
            <span style={{fontFamily: mono, fontSize: 22, fontWeight: 800, color: C.rust}}>
              56 号 · 字符 0..62
            </span>
          </div>
          <div style={{fontSize: 36, lineHeight: 1.65, color: C.ink}}>
            打开离线模式后，可以在没有网络时打开附件。
            <div style={{marginTop: 18, paddingTop: 18, borderTop: `2px dashed ${C.rule}`}}>
              这只适用于
              <HighlightSpan progress={hlP} color={C.amber}>
                断网前已经下载的附件
              </HighlightSpan>
              。未下载的附件要联网后再打开。
            </div>
          </div>
        </div>

        <div style={{borderRadius: 16, background: C.rustSoft, border: `2px solid ${C.rust}`, padding: '18px 24px'}}>
          <div style={{fontSize: 24, fontWeight: 850, color: C.rust}}>回到原问句核对结论</div>
          <div style={{fontSize: 26, fontWeight: 750, color: C.ink, marginTop: 6}}>
            这个附件没提前下载，在飞机上没网打不开，须等联网后再打开。
          </div>
        </div>
      </div>

      {/* 右栏：两条实战选型核对 */}
      <div style={{display: 'flex', flexDirection: 'column', gap: 22, justifyContent: 'center'}}>
        <div
          style={{
            borderRadius: 20,
            background: C.card,
            border: `2.5px solid ${C.teal}`,
            padding: '28px 30px',
            opacity: dotP,
            transform: `translateY(${(1 - dotP) * 18}px)`,
          }}
        >
          <span style={{fontFamily: mono, fontSize: 22, fontWeight: 850, color: '#fff', background: C.teal, padding: '5px 14px', borderRadius: 8}}>
            选型检查 01
          </span>
          <div style={{fontSize: 32, fontWeight: 850, color: C.ink, marginTop: 16}}>
            想改用点积并沿用余弦排名？
          </div>
          <div style={{fontSize: 25, color: C.muted, marginTop: 12, lineHeight: 1.55}}>
            先核对所有候选向量的模长是否一致，避免长度差异把不相关片段顶上第 1。
          </div>
        </div>

        <div
          style={{
            borderRadius: 20,
            background: C.codeBg,
            color: C.codeText,
            border: `2.5px solid ${C.amber}`,
            padding: '28px 30px',
            opacity: idxP,
            transform: `translateY(${(1 - idxP) * 18}px)`,
          }}
        >
          <span style={{fontFamily: mono, fontSize: 22, fontWeight: 850, color: C.ink, background: C.amber, padding: '5px 14px', borderRadius: 8}}>
            选型检查 02
          </span>
          <div style={{fontSize: 32, fontWeight: 850, marginTop: 16}}>
            想用 HNSW 加速点积排序？
          </div>
          <div style={{fontFamily: mono, fontSize: 23, color: '#95c9b4', marginTop: 12, lineHeight: 1.55}}>
            {'<=>'} 配 cosine_ops · {'<#>'} 配 ip_ops · {'<->'} 配 l2_ops
          </div>
        </div>
      </div>
    </div>
  );
}

/** 第 12 镜：下集预告（精确搜索与近似搜索） */
function Shot12NextLesson({frame, fps, events}) {
  const leftP = springProgress(frame, 0, fps);
  const scaleP = springProgress(frame, events.scale ?? 160, fps);
  const nextP = springProgress(frame, events.next ?? 370, fps);

  return (
    <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 28, height: '100%'}}>
      <div
        style={{
          borderRadius: 22,
          background: C.card,
          border: `2px solid ${C.rule}`,
          padding: '34px 36px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          opacity: leftP,
        }}
      >
        <div>
          <span style={{fontFamily: mono, fontSize: 22, fontWeight: 800, color: C.teal, background: C.tealSoft, padding: '5px 14px', borderRadius: 8}}>
            规模变化
          </span>
          <div style={{fontSize: 36, fontWeight: 850, color: C.ink, marginTop: 20, lineHeight: 1.4}}>
            6 段文字：逐条算完就能排精确名次
          </div>
        </div>

        <div
          style={{
            borderRadius: 18,
            background: C.rustSoft,
            border: `2px solid ${C.rust}`,
            padding: '26px 28px',
            opacity: scaleP,
            transform: `translateY(${(1 - scaleP) * 16}px)`,
          }}
        >
          <div style={{fontSize: 32, fontWeight: 850, color: C.rust, lineHeight: 1.4}}>
            涨到几十万段时：
          </div>
          <div style={{fontSize: 26, color: C.ink, marginTop: 12, lineHeight: 1.55, whiteSpace: 'pre-line'}}>
            1. 怎样减少要比较的片段？{'\n'}
            2. 怎样知道近似搜索漏掉了哪些？
          </div>
        </div>
      </div>

      <div
        style={{
          borderRadius: 22,
          background: C.codeBg,
          color: C.codeText,
          border: `3px solid ${C.amber}`,
          padding: '44px 42px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 22,
          opacity: nextP,
          transform: `translateY(${(1 - nextP) * 18}px)`,
        }}
      >
        <span style={{fontSize: 25, fontWeight: 850, color: C.amber}}>下一课 · 第 18 课预告</span>
        <div style={{fontSize: 52, fontWeight: 850, lineHeight: 1.28}}>
          精确搜索与近似搜索
        </div>
        <div style={{fontSize: 28, color: '#a8c6ba', lineHeight: 1.55, whiteSpace: 'pre-line'}}>
          为什么不能每次都遍历所有向量？{'\n'}速度与召回率如何量化权衡？
        </div>
      </div>
    </div>
  );
}

function FullShotFrame({shot, design}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const caption = shot.cues.find(cue => cue.from <= frame && frame < cue.to)?.text;
  const headingSize = fittedSize(design.heading, 1744, 62, 50, 1.15);
  const events = fullAnimEvents[String(shot.id)] || {};

  return (
    <LessonPaperWide
      frame={shot.from + frame}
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
        {shot.id === 1 && <Shot01OpeningQuestions frame={frame} fps={fps} events={events} />}
        {shot.id === 2 && <Shot02CourseIntro frame={frame} fps={fps} events={events} />}
        {shot.id === 3 && <Shot03ArrowAndCosine frame={frame} fps={fps} events={events} />}
        {shot.id === 4 && <Shot04DotAndL2 frame={frame} fps={fps} events={events} />}
        {shot.id === 5 && <Shot05NormExperimentSetup frame={frame} fps={fps} events={events} />}
        {shot.id === 6 && <Shot06PredictNormalized frame={frame} fps={fps} shot={shot} events={events} />}
        {shot.id === 7 && <Shot07NormalizedReveal frame={frame} fps={fps} events={events} />}
        {shot.id === 8 && <Shot08ScaleAndGuess frame={frame} fps={fps} shot={shot} events={events} />}
        {shot.id === 9 && <Shot09ThreeRankingsReveal frame={frame} fps={fps} events={events} />}
        {shot.id === 10 && <Shot10IndexAndExplain frame={frame} fps={fps} events={events} />}
        {shot.id === 11 && <Shot11VerifySourceAndGuide frame={frame} fps={fps} events={events} />}
        {shot.id === 12 && <Shot12NextLesson frame={frame} fps={fps} events={events} />}
      </div>
    </LessonPaperWide>
  );
}

export function Lesson17FullAnimation() {
  return (
    <AbsoluteFill>
      {fullTiming.shots.map(shot => {
        const design = story.shots.find(item => item.id === shot.id);
        return (
          <Sequence key={shot.id} from={shot.from} durationInFrames={shot.length}>
            <FullShotFrame shot={shot} design={design} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
}
