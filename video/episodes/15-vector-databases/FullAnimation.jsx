import React from 'react';
import {AbsoluteFill, Sequence, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import LessonPaper from '../06-tokens-and-context-window/scenes/LessonPaper';
import {
  BEFORE_ROWS,
  BEFORE_SEARCH,
  C,
  CHUNK_TITLES,
  DatabaseIcon,
  HighlightSpan,
  RankCard,
  Shot08IncrementalGuess,
  Shot09VerifyVectors,
  Shot10RerankAndCondition,
  VectorBars,
  VectorRow,
  clamp,
  ease,
  fittedSize,
  mono,
  springProgress,
} from './SampleAnimation';
import evidence from '../../../lessons/15-vector-databases/实验/平台回读.json';
import story from './story.json';
import fullTiming from './full-build/timing.json';
import fullEvents from './full-build/animation-events.json';

const AFTER_PRACTICE = evidence.after.searches[1].results[0];

/** 第 01 镜：飞机断网场景 + 5 块切片 + 两个卡点 */
function Shot01AirplaneQuestion({frame, fps}) {
  const ev = fullEvents['1'];
  const qP = springProgress(frame, 0, fps);
  const chunksP = springProgress(frame, ev.chunks, fps);
  const dilemmaP = springProgress(frame, ev.dilemma, fps);

  return (
    <div style={{position: 'absolute', left: 88, top: 386, width: 904, height: 1170}}>
      {/* 飞机离线场景卡 */}
      <div
        style={{
          borderRadius: 18,
          background: C.rustSoft,
          border: `3px solid ${C.rust}`,
          padding: '24px 28px',
          opacity: qP,
          transform: `translateY(${(1 - qP) * 20}px)`,
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14}}>
          <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
            <span
              style={{
                padding: '6px 14px',
                borderRadius: 999,
                background: C.rust,
                color: '#fff',
                fontSize: 23,
                fontWeight: 750,
              }}
            >
              ✈ 飞行模式 · 无网络
            </span>
            <span style={{fontSize: 24, fontWeight: 700, color: C.rust}}>附件忘了提前下载</span>
          </div>
          <span style={{fontSize: 23, fontFamily: mono, color: C.muted}}>离线状态</span>
        </div>
        <div style={{fontSize: 38, fontWeight: 750, lineHeight: 1.4, color: C.ink}}>
          飞机上没网，忘了提前下载的附件，{'\n'}现在还能打开吗？
        </div>
      </div>

      {/* 承接第 14 课的 5 块切片示意图 */}
      {chunksP > 0 && (
        <div
          style={{
            marginTop: 26,
            borderRadius: 18,
            background: C.card,
            border: `2px solid ${C.rule}`,
            padding: '22px 26px',
            opacity: chunksP,
            transform: `translateY(${(1 - chunksP) * 24}px)`,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16}}>
            <span style={{fontSize: 27, fontWeight: 750, color: C.teal}}>上一课切出的《知笺使用说明》</span>
            <span style={{fontSize: 23, fontFamily: mono, color: C.muted}}>100 字符 · 共 5 块</span>
          </div>
          <div style={{display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 12}}>
            {[1, 2, 3, 4, 5].map((num, idx) => {
              const p = springProgress(frame, ev.chunks + idx * 4, fps);
              return (
                <div
                  key={num}
                  style={{
                    height: 180,
                    borderRadius: 12,
                    border: `2px solid ${C.tealLine}`,
                    background: C.paperWarm,
                    padding: '14px 12px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    opacity: p,
                    transform: `translateY(${(1 - p) * 18}px)`,
                  }}
                >
                  <div style={{fontSize: 24, fontWeight: 800, fontFamily: mono, color: C.teal}}>#{num}</div>
                  <div style={{display: 'flex', flexDirection: 'column', gap: 8}}>
                    <div style={{height: 8, borderRadius: 4, background: C.rule, width: '92%'}} />
                    <div style={{height: 8, borderRadius: 4, background: C.rule, width: '78%'}} />
                    <div style={{height: 8, borderRadius: 4, background: C.rule, width: '85%'}} />
                  </div>
                  <div style={{fontSize: 20, color: C.muted, textAlign: 'center'}}>?</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 底部两个卡点 */}
      {dilemmaP > 0 && (
        <div
          style={{
            marginTop: 26,
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 18,
            opacity: dilemmaP,
            transform: `translateY(${(1 - dilemmaP) * 22}px)`,
          }}
        >
          <div style={{borderRadius: 16, background: C.card, border: `2px solid ${C.rust}`, padding: '22px 24px'}}>
            <div style={{fontSize: 24, fontWeight: 750, color: C.rust, marginBottom: 8}}>卡点 1</div>
            <div style={{fontSize: 31, fontWeight: 700, color: C.ink, lineHeight: 1.4}}>不知道该翻哪一块</div>
          </div>
          <div style={{borderRadius: 16, background: C.card, border: `2px solid ${C.rust}`, padding: '22px 24px'}}>
            <div style={{fontSize: 24, fontWeight: 750, color: C.rust, marginBottom: 8}}>卡点 2</div>
            <div style={{fontSize: 31, fontWeight: 700, color: C.ink, lineHeight: 1.4}}>不知道写没写附件的事</div>
          </div>
        </div>
      )}
    </div>
  );
}

/** 第 02 镜：课程定位与三节点流程图 */
function Shot02LessonTopic({frame, fps}) {
  const ev = fullEvents['2'];
  const cP = springProgress(frame, 0, fps);
  const tP = springProgress(frame, ev.topic, fps);
  const n2 = springProgress(frame, ev.topic + 12, fps);
  const n3 = springProgress(frame, ev.topic + 24, fps);

  return (
    <div style={{position: 'absolute', left: 88, top: 386, width: 904, height: 1170}}>
      <div
        style={{
          borderRadius: 18,
          background: C.tealSoft,
          border: `3px solid ${C.teal}`,
          padding: '28px 32px',
          opacity: cP,
          transform: `translateY(${(1 - cP) * 20}px)`,
        }}
      >
        <div style={{fontSize: 25, fontWeight: 750, color: C.teal, marginBottom: 8}}>
          知识库实战学习 · 第 3 周 · 第 15 课
        </div>
        <div style={{fontSize: 44, fontWeight: 800, color: C.ink}}>为什么需要向量数据库？</div>
      </div>

      {/* 三节点数据链路 */}
      <div style={{marginTop: 48, display: 'flex', flexDirection: 'column', gap: 26}}>
        <div
          style={{
            borderRadius: 16,
            background: C.card,
            border: `2px solid ${C.rule}`,
            padding: '24px 30px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            opacity: tP,
            transform: `translateY(${(1 - tP) * 22}px)`,
          }}
        >
          <div>
            <div style={{fontSize: 24, fontWeight: 700, color: C.muted}}>第 1 步（第 14 课）</div>
            <div style={{fontSize: 34, fontWeight: 750, color: C.ink, marginTop: 4}}>切好的文字片段</div>
          </div>
          <div style={{padding: '10px 18px', borderRadius: 10, background: C.paperWarm, fontSize: 24, fontFamily: mono, color: C.ink}}>
            chunk #1 .. #5
          </div>
        </div>

        <div style={{textAlign: 'center', fontSize: 34, fontWeight: 800, color: C.teal, opacity: n2}}>↓ 算成一串数</div>

        <div
          style={{
            borderRadius: 16,
            background: C.card,
            border: `2px solid ${C.teal}`,
            padding: '24px 30px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            opacity: n2,
            transform: `translateY(${(1 - n2) * 22}px)`,
          }}
        >
          <div>
            <div style={{fontSize: 24, fontWeight: 700, color: C.teal}}>第 2 步（第 01–04 课）</div>
            <div style={{fontSize: 34, fontWeight: 750, color: C.ink, marginTop: 4}}>1024 维向量</div>
          </div>
          <VectorBars sha={BEFORE_ROWS[0].vector_sha256} color={C.teal} />
        </div>

        <div style={{textAlign: 'center', fontSize: 34, fontWeight: 800, color: C.rust, opacity: n3}}>↓ 存到哪里、怎样找？</div>

        <div
          style={{
            borderRadius: 18,
            background: C.rustSoft,
            border: `3px solid ${C.rust}`,
            padding: '26px 30px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            opacity: n3,
            transform: `translateY(${(1 - n3) * 22}px)`,
          }}
        >
          <div style={{display: 'flex', alignItems: 'center', gap: 18}}>
            <DatabaseIcon color={C.rust} size={46} />
            <div>
              <div style={{fontSize: 24, fontWeight: 750, color: C.rust}}>本课焦点</div>
              <div style={{fontSize: 36, fontWeight: 800, color: C.ink}}>专门的向量数据库</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** 第 03 镜：不用向量库会卡在哪儿（规模 + 现算太慢 + 普通数据库对比） */
function Shot03WhyNeedVectorDB({frame, fps}) {
  const ev = fullEvents['3'];
  const sP = springProgress(frame, 0, fps);
  const rP = springProgress(frame, ev.recompute, fps);
  const nP = springProgress(frame, ev.normaldb, fps);
  const loopPhase = ((frame - ev.recompute) % 45) / 45;

  return (
    <div style={{position: 'absolute', left: 88, top: 386, width: 904, height: 1170}}>
      {/* 规模与问法变多 */}
      <div
        style={{
          borderRadius: 16,
          background: C.paperWarm,
          border: `2px solid ${C.rule}`,
          padding: '20px 26px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          opacity: sP,
        }}
      >
        <div>
          <div style={{fontSize: 23, fontWeight: 700, color: C.teal}}>团队资料变多以后</div>
          <div style={{fontSize: 32, fontWeight: 750, color: C.ink, marginTop: 4}}>
            几百份说明书 × 每个人换着话问
          </div>
        </div>
        <div style={{padding: '10px 18px', borderRadius: 12, background: C.card, border: `2px solid ${C.teal}`, fontSize: 25, fontWeight: 750, color: C.teal}}>
          上千片段
        </div>
      </div>

      {/* 卡点一：每次临时现算 */}
      {rP > 0 && (
        <div
          style={{
            marginTop: 24,
            borderRadius: 18,
            background: C.card,
            border: `3px solid ${C.rust}`,
            padding: '24px 28px',
            opacity: rP,
            transform: `translateY(${(1 - rP) * 24}px)`,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12}}>
            <span style={{fontSize: 26, fontWeight: 750, color: C.rust}}>卡点一 · 每次提问全量现算</span>
            <span style={{fontSize: 22, fontWeight: 700, color: C.rust, background: C.rustSoft, padding: '4px 12px', borderRadius: 8}}>
              又慢又费资源
            </span>
          </div>
          <div style={{fontSize: 31, fontWeight: 650, color: C.ink, marginBottom: 16}}>
            来一个问题 → 重算几百份文档的向量
          </div>
          <div style={{height: 16, borderRadius: 999, background: C.rustSoft, overflow: 'hidden'}}>
            <div style={{height: '100%', width: `${(0.15 + 0.8 * loopPhase) * 100}%`, borderRadius: 999, background: C.rust}} />
          </div>
        </div>
      )}

      {/* 卡点二：存普通数据库 */}
      {nP > 0 && (
        <div
          style={{
            marginTop: 24,
            borderRadius: 18,
            background: C.card,
            border: `3px solid ${C.rust}`,
            padding: '24px 28px',
            opacity: nP,
            transform: `translateY(${(1 - nP) * 24}px)`,
          }}
        >
          <div style={{fontSize: 26, fontWeight: 750, color: C.rust, marginBottom: 16}}>
            卡点二 · 存进普通表格数据库
          </div>
          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18}}>
            <div style={{borderRadius: 12, background: C.tealSoft, padding: '18px 20px', border: `2px solid ${C.tealLine}`}}>
              <div style={{fontSize: 24, fontWeight: 750, color: C.teal, marginBottom: 8}}>✓ 擅长按编号 / 字面查</div>
              <div style={{fontSize: 22, fontFamily: mono, color: C.ink, lineHeight: 1.55}}>
                编号 = #1024{'\n'}订单号 = 20261207
              </div>
            </div>
            <div style={{borderRadius: 12, background: C.rustSoft, padding: '18px 20px', border: `2px solid ${C.rust}`}}>
              <div style={{fontSize: 24, fontWeight: 750, color: C.rust, marginBottom: 8}}>✗ 不擅长比千维小数</div>
              <div style={{fontSize: 22, fontFamily: mono, color: C.ink, lineHeight: 1.55}}>
                [0.018, -0.042, …]{'\n'}哪段意思更接近？
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** 第 04 镜：向量数据库怎样入库与检索（双阶段流程图） */
function Shot04HowVectorDBWorks({frame, fps}) {
  const ev = fullEvents['4'];
  const defP = springProgress(frame, 0, fps);
  const inP = springProgress(frame, ev.ingest, fps);
  const qP = springProgress(frame, ev.query, fps);

  return (
    <div style={{position: 'absolute', left: 88, top: 386, width: 904, height: 1170}}>
      <div
        style={{
          borderRadius: 16,
          background: C.tealSoft,
          border: `2.5px solid ${C.teal}`,
          padding: '20px 26px',
          opacity: defP,
        }}
      >
        <div style={{fontSize: 23, fontWeight: 750, color: C.teal, marginBottom: 4}}>向量数据库做什么</div>
        <div style={{fontSize: 33, fontWeight: 750, color: C.ink}}>
          把资料的向量长期存下来，按意思帮你找回原文
        </div>
      </div>

      {/* 阶段一：入库时 */}
      {inP > 0 && (
        <div
          style={{
            marginTop: 24,
            borderRadius: 18,
            background: C.card,
            border: `2.5px solid ${C.teal}`,
            padding: '24px 26px',
            opacity: inP,
            transform: `translateY(${(1 - inP) * 22}px)`,
          }}
        >
          <div style={{fontSize: 26, fontWeight: 750, color: C.teal, marginBottom: 18}}>
            ① 入库时（算一次，连编号一起存好）
          </div>
          <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10}}>
            <div style={{flex: 1, padding: '16px', borderRadius: 12, background: C.paperWarm, textAlign: 'center', fontSize: 25, fontWeight: 700}}>
              文本片段{'\n'}<span style={{fontSize: 21, fontFamily: mono, color: C.muted}}>#01..#05</span>
            </div>
            <div style={{fontSize: 28, fontWeight: 800, color: C.teal}}>→</div>
            <div style={{flex: 1, padding: '16px 10px', borderRadius: 12, background: C.tealSoft, textAlign: 'center', fontSize: 24, fontWeight: 700, color: C.teal}}>
              向量模型{'\n'}<span style={{fontSize: 20, fontWeight: 500}}>算出向量</span>
            </div>
            <div style={{fontSize: 28, fontWeight: 800, color: C.teal}}>→</div>
            <div style={{flex: 1.25, padding: '14px 16px', borderRadius: 12, background: C.card, border: `2px solid ${C.teal}`, display: 'flex', alignItems: 'center', gap: 10}}>
              <DatabaseIcon color={C.teal} size={32} />
              <div style={{fontSize: 22, fontWeight: 750, color: C.ink}}>
                存向量 + 编号
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 阶段二：提问时 */}
      {qP > 0 && (
        <div
          style={{
            marginTop: 24,
            borderRadius: 18,
            background: C.card,
            border: `2.5px solid ${C.rust}`,
            padding: '24px 26px',
            opacity: qP,
            transform: `translateY(${(1 - qP) * 22}px)`,
          }}
        >
          <div style={{fontSize: 26, fontWeight: 750, color: C.rust, marginBottom: 18}}>
            ② 提问时（算问题，找相近向量，顺编号回原文）
          </div>
          <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10}}>
            <div style={{flex: 1, padding: '16px 10px', borderRadius: 12, background: C.rustSoft, textAlign: 'center', fontSize: 24, fontWeight: 700, color: C.rust}}>
              用户问题
            </div>
            <div style={{fontSize: 28, fontWeight: 800, color: C.rust}}>→</div>
            <div style={{flex: 1, padding: '16px 10px', borderRadius: 12, background: C.tealSoft, textAlign: 'center', fontSize: 24, fontWeight: 700, color: C.teal}}>
              同一模型{'\n'}<span style={{fontSize: 20, fontWeight: 500}}>问题向量</span>
            </div>
            <div style={{fontSize: 28, fontWeight: 800, color: C.rust}}>→</div>
            <div style={{flex: 1.25, padding: '16px 12px', borderRadius: 12, background: C.paperWarm, border: `2px solid ${C.rust}`, textAlign: 'center', fontSize: 22, fontWeight: 750, color: C.ink}}>
              找相近向量{'\n'}→ 读回原文
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** 第 05 镜：WeKnora 上传 5 块对照底层 5 条 1024 维向量 */
function Shot05WeKnoraFiveVectors({frame, fps}) {
  const ev = fullEvents['5'];
  const upP = springProgress(frame, 0, fps);
  const chunksP = springProgress(frame, ev.chunks, fps);
  const vectorsOn = frame >= ev.vectors;

  return (
    <div style={{position: 'absolute', left: 88, top: 386, width: 904, height: 1170}}>
      <div
        style={{
          borderRadius: 14,
          background: C.paperWarm,
          border: `2px solid ${C.rule}`,
          padding: '16px 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 18,
          opacity: upP,
        }}
      >
        <div>
          <div style={{fontSize: 27, fontWeight: 750, color: C.ink}}>WeKnora · 《知笺使用说明》</div>
          <div style={{fontSize: 21, fontFamily: mono, color: C.muted, marginTop: 4}}>
            100 字符 · 重叠 0 · qwen3-embedding:0.6b
          </div>
        </div>
        {chunksP > 0 && (
          <div
            style={{
              padding: '10px 18px',
              borderRadius: 12,
              background: C.tealSoft,
              border: `2px solid ${C.teal}`,
              color: C.teal,
              fontSize: 26,
              fontWeight: 750,
              fontFamily: mono,
              opacity: chunksP,
            }}
          >
            {vectorsOn ? '5 块 = 5 条 · 1024 维' : '查看分块：共 5 块'}
          </div>
        )}
      </div>

      <div style={{display: 'flex', flexDirection: 'column', gap: 14}}>
        {BEFORE_ROWS.map((row, idx) => {
          const p = springProgress(frame, ev.chunks + idx * 5, fps);
          return (
            <VectorRow
              key={row.chunk_id}
              index={idx + 1}
              title={CHUNK_TITLES[idx]}
              sha={row.vector_sha256}
              enterProgress={p}
              badgeText={vectorsOn ? '已对回原文' : undefined}
              badgeTone="teal"
            />
          );
        })}
      </div>
    </div>
  );
}

/** 第 06 镜：纯向量搜索参数面板 + 提问框 */
function Shot06PureVectorSearch({frame, fps}) {
  const ev = fullEvents['6'];
  const mP = springProgress(frame, 0, fps);
  const sP = springProgress(frame, ev.settings, fps);
  const qP = springProgress(frame, ev.query, fps);

  const items = [
    {label: '向量检索', value: '开启 ON', tone: 'teal'},
    {label: '关键词匹配', value: '关闭 OFF', tone: 'rust'},
    {label: '最低分数门槛', value: '0（不设门槛）', tone: 'rust'},
    {label: '每次返回条数', value: '固定前 3 条', tone: 'teal'},
  ];

  return (
    <div style={{position: 'absolute', left: 88, top: 386, width: 904, height: 1170}}>
      <div
        style={{
          borderRadius: 16,
          background: C.paperWarm,
          border: `2px solid ${C.teal}`,
          padding: '20px 26px',
          opacity: mP,
        }}
      >
        <div style={{fontSize: 24, fontWeight: 750, color: C.teal}}>WeKnora 检索设置</div>
        <div style={{fontSize: 34, fontWeight: 750, color: C.ink, marginTop: 4}}>只看向量库自己找回了什么</div>
      </div>

      {sP > 0 && (
        <div
          style={{
            marginTop: 24,
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 16,
            opacity: sP,
            transform: `translateY(${(1 - sP) * 20}px)`,
          }}
        >
          {items.map(item => (
            <div
              key={item.label}
              style={{
                borderRadius: 14,
                background: item.tone === 'teal' ? C.tealSoft : C.rustSoft,
                border: `2px solid ${item.tone === 'teal' ? C.teal : C.rust}`,
                padding: '20px 24px',
              }}
            >
              <div style={{fontSize: 22, fontWeight: 700, color: C.muted}}>{item.label}</div>
              <div style={{fontSize: 32, fontWeight: 800, color: item.tone === 'teal' ? C.teal : C.rust, marginTop: 6}}>
                {item.value}
              </div>
            </div>
          ))}
        </div>
      )}

      {qP > 0 && (
        <div
          style={{
            marginTop: 34,
            borderRadius: 18,
            background: C.card,
            border: `3px solid ${C.teal}`,
            padding: '28px 30px',
            boxShadow: '0 10px 26px rgba(23, 104, 92, 0.14)',
            opacity: qP,
            transform: `translateY(${(1 - qP) * 24}px)`,
          }}
        >
          <div style={{fontSize: 25, fontWeight: 750, color: C.teal, marginBottom: 12}}>输入问题 · 开始纯向量搜索</div>
          <div style={{fontSize: 38, fontWeight: 750, color: C.ink, lineHeight: 1.45}}>
            「附件没提前下载，{'\n'}飞机上没网还能打开吗？」
          </div>
        </div>
      )}
    </div>
  );
}

/** 第 07 镜：首轮结果前三条与未设门槛原因 */
function Shot07FirstRoundResult({frame, fps}) {
  const ev = fullEvents['7'];
  const p1 = ease(interpolate(frame, [0, 22], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
  const oP = springProgress(frame, ev.others, fps);
  const p2 = ease(interpolate(frame, [ev.others, ev.others + 20], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
  const rP = springProgress(frame, ev.reason, fps);

  return (
    <div style={{position: 'absolute', left: 88, top: 386, width: 904, height: 1170}}>
      <div style={{position: 'relative', height: 640}}>
        <RankCard
          rank={1}
          title="说明第 4 块（回收站恢复）"
          score={BEFORE_SEARCH[0].score}
          barProgress={p1}
          scoreLabel={`约 ${(BEFORE_SEARCH[0].score * p1).toFixed(2)}`}
          tone="rust"
          top={0}
          badge="后半段写回收站恢复"
        />
        {oP > 0 && (
          <>
            <RankCard
              rank={2}
              title="说明第 3 块（搜索笔记）"
              score={BEFORE_SEARCH[1].score}
              barProgress={p2}
              scoreLabel={`约 ${(BEFORE_SEARCH[1].score * p2).toFixed(2)}`}
              tone="rust"
              top={214}
              opacity={oP * 0.88}
            />
            <RankCard
              rank={3}
              title="说明第 2 块（整理笔记）"
              score={BEFORE_SEARCH[2].score}
              barProgress={p2}
              scoreLabel={`约 ${(BEFORE_SEARCH[2].score * p2).toFixed(2)}`}
              tone="rust"
              top={428}
              opacity={oP * 0.78}
            />
          </>
        )}
      </div>

      {rP > 0 && (
        <div
          style={{
            marginTop: 22,
            borderRadius: 18,
            background: C.rustSoft,
            border: `3px solid ${C.rust}`,
            padding: '24px 28px',
            opacity: rP,
            transform: `translateY(${(1 - rP) * 24}px)`,
          }}
        >
          <div style={{fontSize: 26, fontWeight: 750, color: C.rust, marginBottom: 10}}>为什么回收站排了第一？</div>
          <div style={{fontSize: 31, fontWeight: 650, lineHeight: 1.5, color: C.ink}}>
            1. 没设分数门槛，只能从现有 5 块里硬挑最接近的 3 块；{'\n'}
            2. 翻完《知笺使用说明》，压根没写离线附件怎么办。
          </div>
        </div>
      )}
    </div>
  );
}

/** 第 11 镜：换题复用猜一猜 + 4 秒倒计时条 */
function Shot11SwitchQuestionGuess({frame, fps, shot}) {
  const ev = fullEvents['11'];
  const kP = springProgress(frame, 0, fps);
  const qP = springProgress(frame, ev.newquery, fps);
  const gP = springProgress(frame, ev.guess, fps);
  const counting = frame >= ev.countdownStart;
  const remainFrames = Math.max(0, shot.length - frame);
  const remainSec = Math.min(4, Math.ceil(remainFrames / fps));
  const countdownRatio = counting ? clamp(remainFrames / (shot.length - ev.countdownStart)) : 1;

  return (
    <div style={{position: 'absolute', left: 88, top: 386, width: 904, height: 1170}}>
      <div
        style={{
          borderRadius: 14,
          background: C.paperWarm,
          border: `2px solid ${C.teal}`,
          padding: '18px 24px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          opacity: kP,
        }}
      >
        <div>
          <div style={{fontSize: 26, fontWeight: 750, color: C.ink}}>两份资料留在库里 · 不重传旧说明</div>
          <div style={{fontSize: 21, color: C.teal, fontWeight: 650, marginTop: 4}}>复用已存好的 6 条 1024 维向量</div>
        </div>
        <div style={{padding: '8px 16px', borderRadius: 10, background: C.tealSoft, fontSize: 25, fontWeight: 750, fontFamily: mono, color: C.teal}}>
          6 条保留
        </div>
      </div>

      {qP > 0 && (
        <div
          style={{
            marginTop: 26,
            borderRadius: 18,
            background: C.card,
            border: `3px solid ${C.teal}`,
            padding: '26px 28px',
            opacity: qP,
            transform: `translateY(${(1 - qP) * 20}px)`,
          }}
        >
          <div style={{fontSize: 25, fontWeight: 750, color: C.teal, marginBottom: 10}}>只换一个新问题</div>
          <div style={{fontSize: 38, fontWeight: 800, color: C.ink}}>
            「删掉的笔记最多在回收站留多久？」
          </div>
        </div>
      )}

      {gP > 0 && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 14,
            borderRadius: 18,
            background: C.card,
            border: `3px solid ${C.rust}`,
            padding: '26px 28px',
            opacity: gP,
            transform: `translateY(${(1 - gP) * 26}px)`,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16}}>
            <span style={{fontSize: 26, fontWeight: 750, color: C.rust}}>你的预测 · 这次排第 1 的是谁？</span>
            <span style={{fontSize: 24, fontWeight: 750, fontFamily: mono, color: counting ? C.rust : C.muted}}>
              {counting ? `思考倒计时 ${remainSec}s` : '想一想'}
            </span>
          </div>

          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 22}}>
            <div style={{borderRadius: 14, background: C.paperWarm, border: `2px solid ${C.rule}`, padding: '20px 22px'}}>
              <div style={{fontSize: 23, fontWeight: 700, color: C.muted}}>选项 A</div>
              <div style={{fontSize: 30, fontWeight: 750, color: C.ink, marginTop: 6}}>还是第 4 块（恢复）？</div>
            </div>
            <div style={{borderRadius: 14, background: C.paperWarm, border: `2px solid ${C.rule}`, padding: '20px 22px'}}>
              <div style={{fontSize: 23, fontWeight: 700, color: C.muted}}>选项 B</div>
              <div style={{fontSize: 30, fontWeight: 750, color: C.ink, marginTop: 6}}>换到别的片段？</div>
            </div>
          </div>

          <div style={{height: 14, borderRadius: 999, background: C.tealSoft, overflow: 'hidden'}}>
            <div style={{height: '100%', width: `${countdownRatio * 100}%`, borderRadius: 999, background: counting ? C.rust : C.teal}} />
          </div>
        </div>
      )}
    </div>
  );
}

/** 第 12 镜：换题揭晓（第 5 块 0.83 + 第 4/5 块分工对照 + 免重传复用） */
function Shot12SwitchQuestionReveal({frame, fps}) {
  const ev = fullEvents['12'];
  const barP = ease(interpolate(frame, [ev.hit, ev.hit + 24], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
  const hlP = ease(interpolate(frame, [ev.hit + 24, ev.hit + 42], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
  const cmpP = springProgress(frame, ev.compare, fps);
  const reuseP = springProgress(frame, ev.reuse, fps);

  return (
    <div style={{position: 'absolute', left: 88, top: 386, width: 904, height: 1170}}>
      <div style={{position: 'relative', height: 205}}>
        <RankCard
          rank={1}
          title="《知笺使用说明》 · 第 5 块"
          score={AFTER_PRACTICE.score}
          barProgress={barP}
          scoreLabel={`约 ${(AFTER_PRACTICE.score * barP).toFixed(2)}`}
          tone="teal"
          top={0}
          badge="精准命中保留期限"
        />
      </div>

      {/* 命中原文与荧光笔 */}
      <div
        style={{
          marginTop: 18,
          borderRadius: 16,
          background: C.card,
          border: `2px solid ${C.teal}`,
          padding: '22px 26px',
        }}
      >
        <div style={{fontSize: 23, fontWeight: 750, color: C.teal, marginBottom: 10}}>命中原文（第 5 块）</div>
        <div style={{fontSize: 34, lineHeight: 1.5, color: C.ink}}>
          回收站只保留
          <HighlightSpan progress={hlP} color={C.amber}>
            删除未满 30 天
          </HighlightSpan>
          的笔记。到期后系统会自动清除。
        </div>
      </div>

      {/* 第 4 块 vs 第 5 块 */}
      {cmpP > 0 && (
        <div
          style={{
            marginTop: 20,
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 16,
            opacity: cmpP,
            transform: `translateY(${(1 - cmpP) * 18}px)`,
          }}
        >
          <div style={{borderRadius: 14, background: C.paperWarm, border: `2px solid ${C.rule}`, padding: '18px 22px'}}>
            <div style={{fontSize: 23, fontWeight: 750, color: C.muted}}>第 4 块（上一次命中）</div>
            <div style={{fontSize: 29, fontWeight: 700, color: C.ink, marginTop: 6}}>写的是「怎么恢复」</div>
          </div>
          <div style={{borderRadius: 14, background: C.tealSoft, border: `2px solid ${C.teal}`, padding: '18px 22px'}}>
            <div style={{fontSize: 23, fontWeight: 750, color: C.teal}}>第 5 块（这一次命中）</div>
            <div style={{fontSize: 29, fontWeight: 700, color: C.ink, marginTop: 6}}>写了「保留期限」</div>
          </div>
        </div>
      )}

      {reuseP > 0 && (
        <div
          style={{
            marginTop: 22,
            borderRadius: 16,
            background: C.tealSoft,
            border: `3px solid ${C.teal}`,
            padding: '22px 26px',
            opacity: reuseP,
            transform: `translateY(${(1 - reuseP) * 18}px)`,
          }}
        >
          <div style={{fontSize: 32, fontWeight: 800, color: C.teal}}>
            未重新上传 · 未重算向量 → 换句问法直接找回另一段原文
          </div>
        </div>
      )}
    </div>
  );
}

/** 第 13 镜：三条核心价值总结 + 第 16 课预告 */
function Shot13SummaryAndNext({frame, fps}) {
  const ev = fullEvents['13'];
  const p1 = springProgress(frame, 0, fps);
  const p2 = springProgress(frame, ev.incremental, fps);
  const p3 = springProgress(frame, ev.next, fps);

  const pillars = [
    {num: '01', title: '存得住 · 算一次反复用', desc: '资料入库算好的向量长期保存，留给后面许多问题复用。', p: p1},
    {num: '02', title: '加得快 · 补新不重算旧的', desc: '新增文档只算新增向量，原有片段编号和数值原封不动。', p: p2},
    {num: '03', title: '找得回 · 顺编号回原件', desc: '按意思命中片段后，顺着编号回到原文件核对适用条件。', p: p2},
  ];

  return (
    <div style={{position: 'absolute', left: 88, top: 386, width: 904, height: 1170}}>
      <div style={{display: 'flex', flexDirection: 'column', gap: 18}}>
        {pillars.map(item => (
          <div
            key={item.num}
            style={{
              borderRadius: 16,
              background: C.card,
              border: `2px solid ${C.teal}`,
              padding: '22px 26px',
              display: 'flex',
              alignItems: 'center',
              gap: 20,
              opacity: item.p,
              transform: `translateY(${(1 - item.p) * 20}px)`,
            }}
          >
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: 14,
                background: C.tealSoft,
                color: C.teal,
                fontFamily: mono,
                fontSize: 28,
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {item.num}
            </div>
            <div>
              <div style={{fontSize: 31, fontWeight: 750, color: C.teal}}>{item.title}</div>
              <div style={{fontSize: 26, color: C.ink, marginTop: 6, lineHeight: 1.4}}>{item.desc}</div>
            </div>
          </div>
        ))}
      </div>

      {p3 > 0 && (
        <div
          style={{
            marginTop: 28,
            borderRadius: 18,
            background: C.paperWarm,
            border: `3px solid ${C.rust}`,
            padding: '26px 30px',
            display: 'flex',
            alignItems: 'center',
            gap: 20,
            opacity: p3,
            transform: `translateY(${(1 - p3) * 22}px)`,
          }}
        >
          <DatabaseIcon color={C.rust} size={48} />
          <div>
            <div style={{fontSize: 25, fontWeight: 750, color: C.rust}}>下一课 · 第 16 课</div>
            <div style={{fontSize: 33, fontWeight: 750, color: C.ink, marginTop: 4, lineHeight: 1.4}}>
              打开这次用的 PostgreSQL，看看 pgvector 扩展怎样把向量存进数据表。
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function FullShotFrame({shot, design, gridOffset}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const caption = shot.cues.find(cue => cue.from <= frame && frame < cue.to)?.text;
  const headingSize = fittedSize(design.heading, 914, 90, 72, 1.1);

  return (
    <LessonPaper
      frame={gridOffset + shot.from + frame}
      fps={fps}
      shot={shot.id}
      lessonNumber={story.lessonNumber}
      totalShots={story.shots.length}
      section={design.section}
      heading={<span style={{fontSize: headingSize}}>{design.heading}</span>}
      caption={caption}
    >
      {shot.id === 1 && <Shot01AirplaneQuestion frame={frame} fps={fps} />}
      {shot.id === 2 && <Shot02LessonTopic frame={frame} fps={fps} />}
      {shot.id === 3 && <Shot03WhyNeedVectorDB frame={frame} fps={fps} />}
      {shot.id === 4 && <Shot04HowVectorDBWorks frame={frame} fps={fps} />}
      {shot.id === 5 && <Shot05WeKnoraFiveVectors frame={frame} fps={fps} />}
      {shot.id === 6 && <Shot06PureVectorSearch frame={frame} fps={fps} />}
      {shot.id === 7 && <Shot07FirstRoundResult frame={frame} fps={fps} />}
      {shot.id === 8 && <Shot08IncrementalGuess frame={frame} fps={fps} shot={shot} />}
      {shot.id === 9 && <Shot09VerifyVectors frame={frame} fps={fps} />}
      {shot.id === 10 && <Shot10RerankAndCondition frame={frame} fps={fps} />}
      {shot.id === 11 && <Shot11SwitchQuestionGuess frame={frame} fps={fps} shot={shot} />}
      {shot.id === 12 && <Shot12SwitchQuestionReveal frame={frame} fps={fps} />}
      {shot.id === 13 && <Shot13SummaryAndNext frame={frame} fps={fps} />}
    </LessonPaper>
  );
}

export function Lesson15FullAnimation() {
  // 对齐到第 08 镜起点，使第 08–10 镜透视网格相位与样片完全保持连续
  const originShot = fullTiming.shots.find(s => s.id === (story.gridOrigin ?? 8));
  const gridOffset = originShot ? -originShot.from : 0;
  return (
    <AbsoluteFill>
      {fullTiming.shots.map(shot => {
        const design = story.shots.find(item => item.id === shot.id);
        return (
          <Sequence key={shot.id} from={shot.from} durationInFrames={shot.length}>
            <FullShotFrame shot={shot} design={design} gridOffset={gridOffset} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
}
