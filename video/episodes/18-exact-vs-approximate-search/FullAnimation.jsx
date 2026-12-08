import React from 'react';
import {AbsoluteFill, Sequence, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import LessonPaperWide from '../../lesson/LessonPaperWide';
import evidence from '../../../lessons/18-exact-vs-approximate-search/实验/实验回读.json';
import story from './story.json';
import fullTiming from './full-build/timing.json';
import fullAnimEvents from './full-build/animation-events.json';
import {AnalogGauge, C, CountdownBar, HighlightSpan, RotaryKnob, clamp, mono, springProgress} from './MotionWidgets';

const BENCH = evidence.benchmark;
const BATCH = BENCH.batch_30_queries_20k;
const FLT = BENCH.filtered_search_1pct;

/** 第 01 镜：6 段说明书扫描 → 2 万/几十万点阵暴涨 → 红色卡顿扫描线 → 核心问句 */
function Shot01Opening({frame, fps, events}) {
  const pSix = springProgress(frame, events.six, fps);
  const pScan6 = clamp((frame - events.scan6) / Math.max(1, events.rank100 - events.scan6), 0, 1);
  const pRank = springProgress(frame, events.rank100, fps);
  const p20k = springProgress(frame, events.scale20k, fps);
  const pMore = springProgress(frame, events.scaleMore, fps);
  const pScanAll = clamp((frame - events.scanAll) / Math.max(1, events.happen - events.scanAll), 0, 1);
  const pHappen = springProgress(frame, events.happen, fps);
  const pWhy = springProgress(frame, events.why, fps);

  const countNum = pMore > 0.1
    ? Math.round(20000 + pMore * 480000).toLocaleString()
    : Math.round(p20k * 20000).toLocaleString();
  const scan6Idx = Math.floor(pScan6 * 6);
  const redRow = Math.floor(pScanAll * 4);

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 22, height: '100%'}}>
      <div style={{display: 'grid', gridTemplateColumns: '1fr 1.15fr', gap: 24, flex: 1}}>
        {/* 左：6 段说明书逐格扫描 */}
        <div
          style={{
            borderRadius: 22,
            background: C.card,
            border: `2.5px solid ${C.teal}`,
            padding: '24px 28px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: pSix,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontFamily: mono, fontSize: 21, fontWeight: 850, color: C.teal}}>上一课 · 6 段说明书</span>
            <span
              style={{
                fontFamily: mono,
                fontSize: 19,
                fontWeight: 900,
                background: C.teal,
                color: '#fff',
                padding: '4px 12px',
                borderRadius: 99,
                opacity: pRank,
                transform: `scale(${0.7 + 0.3 * pRank})`,
              }}
            >
              100% 精确排序
            </span>
          </div>
          <div style={{display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12}}>
            {[51, 52, 53, 54, 55, 56].map((id, i) => {
              const scanned = frame >= events.scan6 && i <= scan6Idx;
              const isWinner = id === 56 && pRank > 0.2;
              return (
                <div
                  key={id}
                  style={{
                    borderRadius: 14,
                    padding: '16px 14px',
                    background: isWinner ? C.teal : scanned ? C.tealSoft : C.paperWarm,
                    border: `2px solid ${isWinner ? C.ink : scanned ? C.teal : C.rule}`,
                    color: isWinner ? '#fff' : C.ink,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    transform: isWinner ? `scale(${1 + 0.05 * pRank})` : 'none',
                  }}
                >
                  <span style={{fontFamily: mono, fontSize: 24, fontWeight: 900}}>#{id}</span>
                  <span style={{fontFamily: mono, fontSize: 18, fontWeight: 800}}>
                    {isWinner ? '#1 命中' : scanned ? '已算 ✓' : '待算'}
                  </span>
                </div>
              );
            })}
          </div>
          <div style={{fontSize: 22, color: C.muted}}>
            {frame < events.scan6 ? '6 段说明书向量已就位' : pRank > 0.2 ? '全部逐条算完，#56 稳居第一' : '探头逐条计算余弦距离…'}
          </div>
        </div>

        {/* 右：规模暴涨 + 卡顿红扫描线 */}
        <div
          style={{
            borderRadius: 22,
            background: C.card,
            border: `2.5px solid ${pHappen > 0.1 ? C.rust : C.rule}`,
            padding: '24px 28px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: p20k,
            transform: `translateY(${(1 - p20k) * 18}px)`,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontFamily: mono, fontSize: 22, fontWeight: 900, color: C.rust}}>
              知识库规模：{countNum} 条向量
            </span>
            <span
              style={{
                fontFamily: mono,
                fontSize: 19,
                fontWeight: 900,
                background: C.rust,
                color: '#fff',
                padding: '4px 12px',
                borderRadius: 99,
                opacity: pHappen,
              }}
            >
              全遍历延迟警告！
            </span>
          </div>

          <div style={{display: 'grid', gridTemplateColumns: 'repeat(16, 1fr)', gap: 6, position: 'relative'}}>
            {Array.from({length: 96}, (_, i) => {
              const row = Math.floor(i / 16);
              const hit = frame >= events.scanAll && row <= redRow;
              return (
                <div
                  key={i}
                  style={{
                    height: 18,
                    borderRadius: 4,
                    background: hit ? C.rust : pMore > 0.3 ? '#9db5aa' : C.tealLine,
                    opacity: i < Math.floor((p20k * 0.5 + pMore * 0.5) * 96) ? 1 : 0.25,
                  }}
                />
              );
            })}
          </div>

          <div style={{display: 'flex', justifyContent: 'space-between', fontSize: 21, color: C.muted}}>
            <span>{frame >= events.scanAll ? '红色扫描线逐行遍历中… 耗时飙升' : '向量密度成百上千倍暴涨'}</span>
            <span style={{fontFamily: mono, color: C.rust, fontWeight: 850}}>
              {frame >= events.scanAll ? `${Math.round(pScanAll * 280)} ms+` : 'O(N)'}
            </span>
          </div>
        </div>
      </div>

      {/* 底部核心问题横幅 */}
      <div
        style={{
          borderRadius: 20,
          background: C.codeBg,
          color: C.codeText,
          padding: '24px 34px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          opacity: pWhy,
          transform: `translateY(${(1 - pWhy) * 16}px)`,
        }}
      >
        <div>
          <div style={{fontFamily: mono, fontSize: 19, color: C.amber, fontWeight: 800}}>CORE QUESTION · 第 18 课</div>
          <div style={{fontSize: 40, fontWeight: 850, marginTop: 4}}>为什么向量数据库不总是遍历全部数据？</div>
        </div>
        <div style={{fontFamily: mono, fontSize: 24, fontWeight: 900, padding: '12px 22px', borderRadius: 12, background: C.rust, color: '#fff'}}>
          Exact KNN vs ANN
        </div>
      </div>
    </div>
  );
}

/** 第 02 镜：开场点题与三条实测赛道 */
function Shot02Intro({frame, fps, events}) {
  const pHello = springProgress(frame, events.hello, fps);
  const pCourse = springProgress(frame, events.course, fps);
  const pTopic = springProgress(frame, events.topic, fps);
  const pDb = springProgress(frame, events.dbBase, fps);

  return (
    <div style={{display: 'grid', gridTemplateColumns: '1.15fr 1fr', gap: 28, height: '100%'}}>
      <div
        style={{
          borderRadius: 24,
          background: C.card,
          border: `2.5px solid ${C.teal}`,
          padding: '38px 40px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 18,
          opacity: pHello,
        }}
      >
        <div style={{fontFamily: mono, fontSize: 22, fontWeight: 850, color: C.teal}}>
          主讲：吗喽小李 · 第 3 周：向量数据库与索引
        </div>
        <div
          style={{
            fontSize: 54,
            fontWeight: 900,
            color: C.ink,
            lineHeight: 1.2,
            opacity: pCourse,
            transform: `translateY(${(1 - pCourse) * 16}px)`,
          }}
        >
          第 18 课<br />精确搜索与近似搜索
        </div>
        <div
          style={{
            fontFamily: mono,
            fontSize: 21,
            fontWeight: 800,
            color: C.teal,
            background: C.tealSoft,
            padding: '10px 16px',
            borderRadius: 12,
            alignSelf: 'flex-start',
            opacity: pDb,
          }}
        >
          实测底座：PostgreSQL 17.11 + pgvector 0.8.4
        </div>
      </div>

      <div
        style={{
          borderRadius: 24,
          background: C.paperWarm,
          border: `2px solid ${C.rule}`,
          padding: '32px 34px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 18,
          opacity: pTopic,
          transform: `translateX(${(1 - pTopic) * 20}px)`,
        }}
      >
        <div style={{fontFamily: mono, fontSize: 22, fontWeight: 850, color: C.rust}}>本课三条实测赛道</div>
        {[
          {n: '01', t: '54 条 → 20,000 条精确全表扫描耗时对比', d: 0},
          {n: '02', t: 'HNSW 四档 ef_search 旋钮与 Recall@10 曲线', d: 12},
          {n: '03', t: '1% 来源过滤后过滤陷阱与迭代扫描修复', d: 24},
        ].map(item => {
          const lp = springProgress(frame, events.topic + item.d, fps);
          return (
            <div
              key={item.n}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 16,
                background: C.card,
                borderRadius: 16,
                padding: '20px 22px',
                border: `2px solid ${C.rule}`,
                opacity: lp,
                transform: `translateY(${(1 - lp) * 12}px)`,
              }}
            >
              <span style={{fontFamily: mono, fontSize: 26, fontWeight: 900, color: C.teal}}>{item.n}</span>
              <span style={{fontSize: 24, fontWeight: 750, color: C.ink}}>{item.t}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** 第 03 镜：精确搜索探头逐格计算 + 线性增长折线图 */
function Shot03ExactConcept({frame, fps, events}) {
  const pIntro = springProgress(frame, events.intro, fps);
  const pExact = springProgress(frame, events.exact, fps);
  const pKnn = springProgress(frame, events.knn, fps);
  const scanRatio = clamp((frame - events.scanEach) / Math.max(1, events.sortTop - events.scanEach), 0, 1);
  const pSort = springProgress(frame, events.sortTop, fps);
  const pPro = springProgress(frame, events.pro, fps);
  const pNoMiss = springProgress(frame, events.noMiss, fps);
  const pCost = springProgress(frame, events.cost, fps);
  const pLinear = springProgress(frame, events.linear, fps);

  const scannedCount = Math.floor(scanRatio * 36);
  const activeIdx = Math.min(35, scannedCount);
  const activeCol = activeIdx % 6;
  const activeRow = Math.floor(activeIdx / 6);

  return (
    <div style={{display: 'grid', gridTemplateColumns: '1.05fr 1fr', gap: 26, height: '100%'}}>
      {/* 左：逐条计算探头矩阵 */}
      <div
        style={{
          borderRadius: 22,
          background: C.card,
          border: `2.5px solid ${C.teal}`,
          padding: '22px 26px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          opacity: pIntro,
        }}
      >
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <span style={{fontFamily: mono, fontSize: 22, fontWeight: 900, color: C.teal, opacity: pExact}}>
            Exact Search {pKnn > 0.1 ? '· 精确 KNN（K 最近邻）' : ''}
          </span>
          <span style={{fontFamily: mono, fontSize: 19, fontWeight: 800, color: C.muted}}>
            {frame >= events.scanEach ? `已算 ${scannedCount} / 36` : '等待扫描'}
          </span>
        </div>

        <svg viewBox="0 0 720 350" style={{width: '100%', height: 350}}>
          <rect x="6" y="6" width="708" height="338" rx="16" fill={C.paperWarm} stroke={C.rule} strokeWidth="2" />
          {/* 查询点 Q */}
          <circle cx="88" cy="175" r="32" fill={C.codeBg} stroke={C.amber} strokeWidth="4" />
          <text x="88" y="184" textAnchor="middle" fontFamily={mono} fontSize="28" fontWeight="900" fill={C.amber}>Q</text>

          {/* 36 颗候选向量点 */}
          {Array.from({length: 36}, (_, i) => {
            const col = i % 6;
            const row = Math.floor(i / 6);
            const cx = 215 + col * 84;
            const cy = 50 + row * 50;
            const scanned = frame >= events.scanEach && i <= scannedCount;
            const isTop = i === 7 || i === 15 || i === 26;
            const isCurrent = frame >= events.scanEach && frame < events.sortTop && i === activeIdx;
            return (
              <g key={i}>
                {isCurrent && (
                  <line x1="120" y1="175" x2={cx} y2={cy} stroke={C.rust} strokeWidth="3.5" strokeDasharray="6 4" />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={isTop && pSort > 0.2 ? 16 : isCurrent ? 14 : 10}
                  fill={isTop && pSort > 0.2 ? C.rust : scanned ? C.teal : '#cfd9d2'}
                  stroke={isTop && pNoMiss > 0.2 ? C.amber : 'none'}
                  strokeWidth="4"
                />
                {isTop && pSort > 0.3 && (
                  <text x={cx} y={cy + 5} textAnchor="middle" fontFamily={mono} fontSize="13" fontWeight="900" fill="#fff">
                    {i === 7 ? '#1' : i === 15 ? '#2' : '#3'}
                  </text>
                )}
              </g>
            );
          })}
          {/* 探头高亮框 */}
          {frame >= events.scanEach && frame < events.sortTop && (
            <circle cx={215 + activeCol * 84} cy={50 + activeRow * 50} r="22" fill="none" stroke={C.rust} strokeWidth="2.5" />
          )}
        </svg>

        <div style={{fontSize: 21, color: C.muted}}>
          执行路径：<span style={{fontFamily: mono, color: C.ink, fontWeight: 850}}>Seq Scan → 全量算距离 → Sort → Limit K</span>
        </div>
      </div>

      {/* 右：上 100% 准确印章 / 下 O(N) 线性增长折线 */}
      <div style={{display: 'flex', flexDirection: 'column', gap: 20}}>
        <div
          style={{
            borderRadius: 22,
            background: C.tealSoft,
            border: `2.5px solid ${C.teal}`,
            padding: '24px 28px',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            opacity: pPro,
            transform: `translateY(${(1 - pPro) * 16}px)`,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontFamily: mono, fontSize: 21, fontWeight: 900, color: C.teal}}>优势 · 100% 准确</span>
            <span style={{fontFamily: mono, fontSize: 20, fontWeight: 900, color: '#fff', background: C.teal, padding: '4px 12px', borderRadius: 99, opacity: pNoMiss}}>
              零漏召回 ✓
            </span>
          </div>
          <div style={{fontSize: 34, fontWeight: 900, color: C.ink}}>Recall@K 恒等于 100%</div>
          <div style={{fontSize: 22, color: C.muted}}>每一条向量都真实参与计算，绝不漏掉任何一条真近邻。</div>
        </div>

        <div
          style={{
            flex: 1,
            borderRadius: 22,
            background: C.card,
            border: `2.5px solid ${C.rust}`,
            padding: '22px 28px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: pCost,
            transform: `translateY(${(1 - pCost) * 16}px)`,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontFamily: mono, fontSize: 21, fontWeight: 900, color: C.rust}}>代价 · O(N) 线性增长</span>
            <span style={{fontFamily: mono, fontSize: 20, fontWeight: 900, color: C.rust, opacity: pLinear}}>每多 1 条，多算 1 次</span>
          </div>
          <svg viewBox="0 0 640 210" style={{width: '100%', height: 210}}>
            <line x1="60" y1="180" x2="600" y2="180" stroke={C.ink} strokeWidth="2.5" />
            <line x1="60" y1="180" x2="60" y2="20" stroke={C.ink} strokeWidth="2.5" />
            <text x="535" y="204" fontSize="18" fontWeight="800" fill={C.muted}>数据量 N</text>
            <text x="12" y="34" fontSize="18" fontWeight="800" fill={C.muted}>耗时</text>
            <line
              x1="60"
              y1="180"
              x2={60 + pLinear * 510}
              y2={180 - pLinear * 145}
              stroke={C.rust}
              strokeWidth="6"
              strokeLinecap="round"
            />
            <circle cx={60 + pLinear * 510} cy={180 - pLinear * 145} r="10" fill={C.rust} opacity={pLinear} />
            <text x="410" y="58" fontFamily={mono} fontSize="24" fontWeight="900" fill={C.rust} opacity={pLinear}>
              耗时 ∝ N
            </text>
          </svg>
        </div>
      </div>
    </div>
  );
}

/** 第 04 镜：ANN 跳点导航 + 边缘漏点 + Recall@K 集合交集演示器 */
function Shot04AnnAndRecall({frame, fps, events}) {
  const pAnn = springProgress(frame, events.ann, fps);
  const pZh = springProgress(frame, events.annZh, fps);
  const pNet = springProgress(frame, events.buildNet, fps);
  const hopProgress = clamp((frame - events.hop) / Math.max(1, events.skip - events.hop), 0, 1);
  const pSkip = springProgress(frame, events.skip, fps);
  const pSpeed = springProgress(frame, events.speed, fps);
  const pMiss = springProgress(frame, events.miss, fps);
  const pMetric = springProgress(frame, events.needMetric, fps);
  const pRecall = springProgress(frame, events.recall, fps);
  const pRecallZh = springProgress(frame, events.recallZh, fps);
  const pAnnTop = springProgress(frame, events.annTopK, fps);
  const pExactTop = springProgress(frame, events.exactTopK, fps);

  const hopNodes = [
    [76, 84],
    [225, 134],
    [388, 92],
    [522, 198],
    [618, 242],
  ];
  const activeStep = hopProgress * (hopNodes.length - 1);

  return (
    <div style={{display: 'grid', gridTemplateColumns: '1.05fr 1fr', gap: 26, height: '100%'}}>
      {/* 左：ANN 跳点图 */}
      <div
        style={{
          borderRadius: 22,
          background: C.card,
          border: `2.5px solid ${C.teal}`,
          padding: '22px 26px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          opacity: pAnn,
        }}
      >
        <div>
          <div style={{fontFamily: mono, fontSize: 22, fontWeight: 900, color: C.teal}}>
            ANN · {pZh > 0.1 ? '近似最近邻搜索（Approximate Nearest Neighbor）' : 'Approximate Nearest Neighbor'}
          </div>
        </div>

        <svg viewBox="0 0 720 360" style={{width: '100%', height: 360}}>
          <rect x="6" y="6" width="708" height="348" rx="16" fill={C.paperWarm} stroke={C.rule} strokeWidth="2" />
          {/* 散点海 */}
          {Array.from({length: 56}, (_, i) => {
            const x = 52 + ((i * 97) % 624);
            const y = 44 + ((i * 53) % 274);
            return <circle key={i} cx={x} cy={y} r="7" fill="#bac9c1" opacity={1 - pSkip * 0.72} />;
          })}
          {/* 建索引时的轻网线 */}
          {pNet > 0.1 && (
            <g opacity={pNet * 0.45}>
              <line x1="76" y1="84" x2="225" y2="134" stroke={C.tealLine} strokeWidth="2" />
              <line x1="225" y1="134" x2="388" y2="92" stroke={C.tealLine} strokeWidth="2" />
              <line x1="388" y1="92" x2="522" y2="198" stroke={C.tealLine} strokeWidth="2" />
              <line x1="522" y1="198" x2="618" y2="242" stroke={C.tealLine} strokeWidth="2" />
              <line x1="225" y1="134" x2="290" y2="270" stroke={C.tealLine} strokeWidth="1.5" />
              <line x1="388" y1="92" x2="590" y2="115" stroke={C.tealLine} strokeWidth="1.5" />
            </g>
          )}
          {/* 按节拍一跳一跳点亮 */}
          {hopNodes.slice(0, -1).map(([x1, y1], idx) => {
            const seg = clamp(activeStep - idx, 0, 1);
            if (seg <= 0) return null;
            const [x2, y2] = hopNodes[idx + 1];
            return (
              <line
                key={idx}
                x1={x1}
                y1={y1}
                x2={x1 + (x2 - x1) * seg}
                y2={y1 + (y2 - y1) * seg}
                stroke={C.teal}
                strokeWidth="5.5"
                strokeLinecap="round"
              />
            );
          })}
          {hopNodes.map(([x, y], idx) => {
            const reached = frame >= events.hop && activeStep >= idx - 0.05;
            return (
              <circle
                key={idx}
                cx={x}
                cy={y}
                r={idx === hopNodes.length - 1 && reached ? 16 : reached ? 12 : 8}
                fill={idx === hopNodes.length - 1 && reached ? C.amber : reached ? C.teal : '#9eb3a8'}
                stroke={reached ? C.ink : 'none'}
                strokeWidth="3"
              />
            );
          })}
          {/* 跳过大片灰区标签 */}
          {pSkip > 0.2 && (
            <g opacity={pSkip}>
              <rect x="44" y="276" width="276" height="44" rx="10" fill={C.card} stroke={C.rule} strokeWidth="2" />
              <text x="182" y="305" textAnchor="middle" fontSize="20" fontWeight="800" fill={C.muted}>
                跳过 95%+ 无关向量
              </text>
            </g>
          )}
          {/* 边缘暗红漏点 */}
          {pMiss > 0.1 && (
            <g opacity={pMiss}>
              <circle cx="592" cy="112" r={12 + 4 * Math.sin(frame * 0.25)} fill={C.rust} opacity="0.28" />
              <circle cx="592" cy="112" r="11" fill={C.rust} stroke="#fff" strokeWidth="2.5" />
              <text x="588" y="84" textAnchor="middle" fontSize="19" fontWeight="900" fill={C.rust}>
                可能漏掉的边缘近邻
              </text>
            </g>
          )}
        </svg>

        <div style={{fontSize: 21, color: C.muted}}>
          {pMiss > 0.2 ? '快几十到几百倍，但视野外的边缘近邻可能被跳过' : '先建索引网，查询时只跳查极少数节点'}
        </div>
      </div>

      {/* 右：速度/代价条 + Recall@K 集合算盘 */}
      <div style={{display: 'flex', flexDirection: 'column', gap: 18}}>
        <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16}}>
          <div style={{borderRadius: 18, background: C.tealSoft, border: `2px solid ${C.teal}`, padding: '18px 20px', opacity: pSpeed}}>
            <div style={{fontFamily: mono, fontSize: 18, fontWeight: 850, color: C.teal}}>优势 · 提速</div>
            <div style={{fontSize: 30, fontWeight: 900, color: C.ink, marginTop: 4}}>快几十到几百倍</div>
          </div>
          <div style={{borderRadius: 18, background: C.rustSoft, border: `2px solid ${C.rust}`, padding: '18px 20px', opacity: pMiss}}>
            <div style={{fontFamily: mono, fontSize: 18, fontWeight: 850, color: C.rust}}>代价 · 漏召回</div>
            <div style={{fontSize: 30, fontWeight: 900, color: C.ink, marginTop: 4}}>可能漏掉少数近邻</div>
          </div>
        </div>

        <div
          style={{
            flex: 1,
            borderRadius: 22,
            background: C.codeBg,
            color: C.codeText,
            padding: '24px 28px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: pMetric,
          }}
        >
          <div>
            <div style={{fontFamily: mono, fontSize: 21, fontWeight: 900, color: C.amber}}>
              {pRecall > 0.1 ? `Recall@K ${pRecallZh > 0.1 ? '· 前 K 召回率' : ''}` : '怎么衡量近似搜索准不准？'}
            </div>
            <div style={{fontFamily: mono, fontSize: 27, fontWeight: 850, color: '#fff', marginTop: 10, opacity: pRecall}}>
              Recall@K = |近似前K ∩ 精确前K| / K
            </div>
          </div>

          {/* 10 颗圆点交集演示 */}
          <div style={{display: 'flex', flexDirection: 'column', gap: 14, opacity: pAnnTop}}>
            <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
              <span style={{fontFamily: mono, fontSize: 18, width: 118, color: '#a8d5c2'}}>近似 Top-10</span>
              {Array.from({length: 10}, (_, i) => (
                <div
                  key={i}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 99,
                    background: i < 9 ? C.teal : C.rust,
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: mono,
                    fontSize: 15,
                    fontWeight: 900,
                  }}
                >
                  {i < 9 ? '✓' : '×'}
                </div>
              ))}
            </div>
            <div style={{display: 'flex', alignItems: 'center', gap: 10, opacity: pExactTop}}>
              <span style={{fontFamily: mono, fontSize: 18, width: 118, color: C.amber}}>精确 Top-10</span>
              {Array.from({length: 10}, (_, i) => (
                <div
                  key={i}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 99,
                    background: '#314940',
                    border: `2px solid ${i < 9 ? C.amber : C.rust}`,
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: mono,
                    fontSize: 15,
                    fontWeight: 900,
                  }}
                >
                  {i + 1}
                </div>
              ))}
            </div>
            <div style={{fontSize: 20, color: '#cde2d8', opacity: pExactTop}}>
              示例：命中 9 条真近邻、漏 1 条 → <b style={{color: C.amber}}>Recall@10 = 90%</b>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** 第 05 镜：54 条真实表 vs 20,000 条临时表精确扫描对比 */
function Shot05ScaleExact({frame, fps, events}) {
  const pHow = springProgress(frame, events.how, fps);
  const pPg = springProgress(frame, events.pgEnv, fps);
  const pVer = springProgress(frame, events.pgVer, fps);
  const pSmall = springProgress(frame, events.small, fps);
  const pSmallScan = springProgress(frame, events.smallScan, fps);
  const pSmallMs = springProgress(frame, events.smallMs, fps);
  const pSmallFast = springProgress(frame, events.smallFast, fps);
  const pScaleNext = springProgress(frame, events.scaleNext, fps);
  const pTemp = springProgress(frame, events.temp, fps);
  const pRealSix = springProgress(frame, events.realSix, fps);
  const pHalf = springProgress(frame, events.halfVec, fps);
  const pSeed = springProgress(frame, events.seedExtra, fps);
  const pSeedGen = springProgress(frame, events.seedGen, fps);
  const pBig20k = springProgress(frame, events.big20k, fps);
  const pBigScan = springProgress(frame, events.bigScan, fps);
  const pBigMs = springProgress(frame, events.bigMs, fps);
  const p345 = springProgress(frame, events.times345, fps);

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 18, height: '100%'}}>
      {/* 顶栏环境与零污染说明 */}
      <div
        style={{
          borderRadius: 16,
          background: C.paperWarm,
          border: `2px solid ${C.rule}`,
          padding: '14px 24px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          opacity: pHow,
        }}
      >
        <div style={{display: 'flex', gap: 14, alignItems: 'center'}}>
          <span style={{fontFamily: mono, fontSize: 20, fontWeight: 900, background: C.codeBg, color: C.amber, padding: '4px 12px', borderRadius: 8, opacity: pPg}}>
            PostgreSQL 17.11
          </span>
          <span style={{fontFamily: mono, fontSize: 20, fontWeight: 900, background: C.teal, color: '#fff', padding: '4px 12px', borderRadius: 8, opacity: pVer}}>
            pgvector 0.8.4
          </span>
          <span style={{fontSize: 21, fontWeight: 800, color: C.ink, opacity: pTemp}}>
            会话级 TEMP TABLE（零污染原表）
          </span>
        </div>
        <div style={{fontFamily: mono, fontSize: 19, color: C.muted, fontWeight: 800, opacity: pRealSix}}>
          6 段真实说明书{pHalf > 0.1 ? ' (halfvec 1024)' : ''}{pSeed > 0.1 ? ' + 19,994 固定种子向量' : ''}{pSeedGen > 0.1 ? ' = 20,000 条' : ''}
        </div>
      </div>

      {/* 左右双表盘 */}
      <div style={{display: 'grid', gridTemplateColumns: '1fr 1.15fr', gap: 24, flex: 1}}>
        {/* 左：54 条 */}
        <div
          style={{
            borderRadius: 22,
            background: C.card,
            border: `2.5px solid ${C.teal}`,
            padding: '26px 30px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: pSmall,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontFamily: mono, fontSize: 21, fontWeight: 850, color: C.teal}}>真实表 · 54 条（1024 维）</span>
            <span style={{fontFamily: mono, fontSize: 18, fontWeight: 900, background: C.tealSoft, color: C.teal, padding: '4px 12px', borderRadius: 99, opacity: pSmallScan}}>
              Seq Scan
            </span>
          </div>
          <div style={{opacity: pSmallMs}}>
            <div style={{fontFamily: mono, fontSize: 80, fontWeight: 950, color: C.teal}}>
              {(BENCH.small_table_54_exact.median_ms * pSmallMs).toFixed(3)} ms
            </div>
            <div style={{fontSize: 23, color: C.muted, marginTop: 6}}>
              5 轮中位耗时 · <b style={{color: C.teal, opacity: pSmallFast}}>肉眼几乎感觉不到慢</b>
            </div>
          </div>
          <div style={{height: 22, borderRadius: 11, background: C.tealSoft, overflow: 'hidden'}}>
            <div style={{width: `${Math.max(2, pSmallMs * 2.5)}%`, height: '100%', background: C.teal}} />
          </div>
        </div>

        {/* 右：20,000 条 */}
        <div
          style={{
            borderRadius: 22,
            background: C.card,
            border: `2.5px solid ${pBigScan > 0.1 ? C.rust : C.rule}`,
            padding: '26px 30px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            opacity: pScaleNext,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontFamily: mono, fontSize: 21, fontWeight: 850, color: C.rust}}>
              {pBig20k > 0.1 ? '临时表 bench_vectors · 20,000 条' : '准备扩展规模对照实验…'}
            </span>
            <span
              style={{
                fontFamily: mono,
                fontSize: 22,
                fontWeight: 950,
                background: C.rust,
                color: '#fff',
                padding: '6px 16px',
                borderRadius: 99,
                opacity: p345,
                transform: `scale(${0.75 + 0.25 * p345})`,
              }}
            >
              345× 变慢
            </span>
          </div>

          <div style={{opacity: pBigMs}}>
            <div style={{fontFamily: mono, fontSize: 80, fontWeight: 950, color: C.rust}}>
              {(BATCH.exact.median_ms * pBigMs).toFixed(2)} ms
            </div>
            <div style={{fontSize: 23, color: C.muted, marginTop: 6}}>
              30 次查询精确全表扫描中位耗时（Actual Rows = 20,000）
            </div>
          </div>

          <div style={{height: 22, borderRadius: 11, background: C.rustSoft, overflow: 'hidden'}}>
            <div style={{width: `${pBigMs * 100}%`, height: '100%', background: C.rust}} />
          </div>
        </div>
      </div>
    </div>
  );
}

/** 第 06 镜：建 HNSW 索引 + 机械旋钮拧到 10 + 预测题一 + 4 秒倒计时 */
function Shot06PredictOne({frame, fps, events}) {
  const pBuild = springProgress(frame, events.build, fps);
  const pHnsw = springProgress(frame, events.hnswIdx, fps);
  const pSec = springProgress(frame, events.buildSec, fps);
  const pEf = springProgress(frame, events.ef, fps);
  const pRole = springProgress(frame, events.efRole, fps);
  const pTurn10 = springProgress(frame, events.turn10, fps, {damping: 14, stiffness: 110});
  const pRun30 = springProgress(frame, events.run30, fps);
  const pGuess = springProgress(frame, events.guess, fps);
  const pFast = springProgress(frame, events.fast200, fps);
  const pKeep90 = springProgress(frame, events.keep90, fps);
  const pZero = springProgress(frame, events.zeroHit, fps);

  // 旋钮从默认 40(+35°) 逆时针真实拧到 10(-120°)
  const knobAngle = 35 - pTurn10 * 155;
  const knobVal = pTurn10 > 0.5 ? 'ef = 10' : 'ef = 40';

  return (
    <div style={{display: 'grid', gridTemplateColumns: '1.02fr 1fr', gap: 24, height: '100%'}}>
      {/* 左：建索引终端 + 机械旋钮 */}
      <div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
        <div style={{borderRadius: 18, background: C.codeBg, color: C.codeText, padding: '18px 22px', opacity: pBuild}}>
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontFamily: mono, fontSize: 19, color: C.amber, fontWeight: 850}}>
              {pHnsw > 0.1 ? 'WeKnora 同款 HNSW 索引' : '正在构建向量索引…'}
            </span>
            <span style={{fontFamily: mono, fontSize: 20, fontWeight: 900, color: '#8ef0c0', opacity: pSec}}>
              建索引完成：{BENCH.index_build.build_seconds}s
            </span>
          </div>
          <pre style={{fontFamily: mono, fontSize: 19, lineHeight: 1.48, margin: '10px 0 0', whiteSpace: 'pre-wrap'}}>
            {`CREATE INDEX bench_hnsw_idx ON bench_vectors\nUSING hnsw (vec halfvec_cosine_ops) WITH (m=16, ef_construction=64);`}
          </pre>
          <div style={{height: 8, borderRadius: 4, background: '#31453e', marginTop: 12, overflow: 'hidden'}}>
            <div style={{width: `${pSec * 100}%`, height: '100%', background: C.amber}} />
          </div>
        </div>

        <div
          style={{
            flex: 1,
            borderRadius: 20,
            background: C.card,
            border: `2.5px solid ${pTurn10 > 0.3 ? C.rust : C.teal}`,
            padding: '18px 24px',
            display: 'flex',
            alignItems: 'center',
            gap: 24,
            opacity: pEf,
          }}
        >
          <RotaryKnob angleDeg={knobAngle} valueLabel={knobVal} size={196} accent={pTurn10 > 0.3 ? C.rust : C.teal} />
          <div style={{display: 'flex', flexDirection: 'column', gap: 12, flex: 1}}>
            <div style={{fontFamily: mono, fontSize: 21, fontWeight: 900, color: C.teal}}>hnsw.ef_search 旋钮</div>
            <div style={{fontSize: 22, color: C.ink, lineHeight: 1.45, opacity: pRole}}>
              控制每次在图里保留多少候选节点。
            </div>
            <div style={{fontSize: 21, fontWeight: 850, color: C.rust, opacity: pTurn10}}>
              ← 逆时针拧小到 10，候选窗口大幅收窄
            </div>
            <div style={{fontFamily: mono, fontSize: 19, color: C.muted, opacity: pRun30}}>
              已发射 30 次测试查询（Top-10）…
            </div>
          </div>
        </div>
      </div>

      {/* 右：预测题一 */}
      <div
        style={{
          borderRadius: 22,
          background: C.card,
          border: `3px solid ${C.rust}`,
          padding: '22px 26px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          opacity: pGuess,
        }}
      >
        <div>
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontFamily: mono, fontSize: 21, fontWeight: 900, color: C.rust}}>PREDICTION 01 · 4 秒猜一猜</span>
            <span style={{fontFamily: mono, fontSize: 19, fontWeight: 900, background: C.tealSoft, color: C.teal, padding: '4px 12px', borderRadius: 99, opacity: pFast}}>
              提速 &gt; 200×
            </span>
          </div>
          <div style={{fontSize: 29, fontWeight: 850, color: C.ink, marginTop: 12, lineHeight: 1.35}}>
            ef_search 拧到 10，平均 Recall@10 还能保住九成吗？会不会出现全漏？
          </div>
          <div style={{display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14}}>
            <div style={{padding: '12px 16px', borderRadius: 12, background: C.paperWarm, border: `1.5px solid ${C.rule}`, fontSize: 22, fontWeight: 750, opacity: pKeep90}}>
              A. 稳在 90% 以上，偶尔漏 1 条
            </div>
            <div style={{padding: '12px 16px', borderRadius: 12, background: C.paperWarm, border: `1.5px solid ${C.rule}`, fontSize: 22, fontWeight: 750, opacity: pZero}}>
              B. 跌破 80%，甚至有查询 10 条全漏（0%）
            </div>
            <div style={{padding: '12px 16px', borderRadius: 12, background: C.paperWarm, border: `1.5px solid ${C.rule}`, fontSize: 22, fontWeight: 750, opacity: pKeep90}}>
              C. 只要建了索引，就一定 100% 找齐
            </div>
          </div>
        </div>
        <CountdownBar frame={frame} startFrame={events.countdownStart} durationFrames={120} fps={fps} />
      </div>
    </div>
  );
}

/** 第 07 镜：四档 ef_search 逐格按台词揭晓 + 顶部实时旋钮刻度 */
function Shot07EfReveal({frame, fps, events}) {
  const pHead = springProgress(frame, events.reveal, fps);
  // 顶部旋钮随四档顺时针逐步拧动
  const t20 = springProgress(frame, events.ef20, fps);
  const t40 = springProgress(frame, events.ef40, fps);
  const t100 = springProgress(frame, events.ef100, fps);
  const knobAngle = -120 + t20 * 75 + t40 * 80 + t100 * 85;
  const knobLabel = t100 > 0.5 ? 'ef = 100' : t40 > 0.5 ? 'ef = 40' : t20 > 0.5 ? 'ef = 20' : 'ef = 10';

  const rowSpecs = [
    {
      ef: '10',
      bad: true,
      pRow: springProgress(frame, events.ef10, fps),
      pMs: springProgress(frame, events.ef10Ms, fps),
      pFast: springProgress(frame, events.ef10Fast, fps),
      pRec: springProgress(frame, events.ef10Rec, fps),
      pPerf: springProgress(frame, events.ef10Perf, fps),
      pTag: springProgress(frame, events.ef10Zero, fps),
      pSub: springProgress(frame, events.ef10Miss, fps),
      tag: '最差单题 0%（全漏）',
    },
    {
      ef: '20',
      bad: true,
      pRow: springProgress(frame, events.ef20, fps),
      pMs: springProgress(frame, events.ef20Ms, fps),
      pFast: springProgress(frame, events.ef20Ms, fps),
      pRec: springProgress(frame, events.ef20Rec, fps),
      pPerf: springProgress(frame, events.ef20Rec, fps),
      pTag: springProgress(frame, events.ef20Zero, fps),
      pSub: springProgress(frame, events.ef20Zero, fps),
      tag: '仍有 1 题 0%',
    },
    {
      ef: '40',
      bad: false,
      pRow: springProgress(frame, events.ef40, fps),
      pMs: springProgress(frame, events.ef40Ms, fps),
      pFast: springProgress(frame, events.ef40Fast, fps),
      pRec: springProgress(frame, events.ef40Rec, fps),
      pPerf: springProgress(frame, events.ef40Perf, fps),
      pTag: springProgress(frame, events.ef40Perf, fps),
      pSub: springProgress(frame, events.ef40Perf, fps),
      tag: 'pgvector 默认 · 仅漏 1 条',
    },
    {
      ef: '100',
      bad: false,
      pRow: springProgress(frame, events.ef100, fps),
      pMs: springProgress(frame, events.ef100Ms, fps),
      pFast: springProgress(frame, events.ef100Ms, fps),
      pRec: springProgress(frame, events.ef100Rec, fps),
      pPerf: springProgress(frame, events.ef100Perf, fps),
      pTag: springProgress(frame, events.ef100Perf, fps),
      pSub: springProgress(frame, events.ef100Rec, fps),
      tag: '30/30 全部满分',
    },
  ];

  return (
    <div style={{display: 'grid', gridTemplateColumns: '230px 1fr', gap: 22, height: '100%'}}>
      {/* 左：同步旋钮仪表柱 */}
      <div
        style={{
          borderRadius: 20,
          background: C.paperWarm,
          border: `2px solid ${C.rule}`,
          padding: '20px 12px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
          opacity: pHead,
        }}
      >
        <div style={{fontFamily: mono, fontSize: 19, fontWeight: 900, color: C.ink}}>ef_search 档位</div>
        <RotaryKnob angleDeg={knobAngle} valueLabel={knobLabel} size={196} accent={t40 > 0.5 ? C.teal : C.rust} />
        <div style={{fontSize: 18, color: C.muted, textAlign: 'center', lineHeight: 1.45}}>
          基准 Exact KNN<br />
          <b style={{fontFamily: mono, color: C.ink}}>27.63 ms / 100%</b>
        </div>
      </div>

      {/* 右：四行逐格揭晓榜 */}
      <div style={{display: 'flex', flexDirection: 'column', gap: 14}}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '110px 155px 125px 1fr 250px',
            padding: '12px 20px',
            borderRadius: 12,
            background: C.codeBg,
            color: C.codeText,
            fontFamily: mono,
            fontSize: 20,
            fontWeight: 800,
            opacity: pHead,
          }}
        >
          <div>档位</div>
          <div>中位耗时</div>
          <div>加速比</div>
          <div>平均 Recall@10（逐档揭晓）</div>
          <div>实测极端情况</div>
        </div>

        <div style={{display: 'flex', flexDirection: 'column', gap: 14, flex: 1}}>
          {rowSpecs.map(r => {
            const item = BATCH.hnsw[r.ef];
            const pct = item.avg_recall_at_10 * 100;
            return (
              <div
                key={r.ef}
                style={{
                  flex: 1,
                  display: 'grid',
                  gridTemplateColumns: '110px 155px 125px 1fr 250px',
                  alignItems: 'center',
                  padding: '0 20px',
                  borderRadius: 16,
                  background: C.card,
                  border: `2.5px solid ${r.bad ? C.rust : C.teal}`,
                  opacity: r.pRow,
                  transform: `translateY(${(1 - r.pRow) * 14}px)`,
                }}
              >
                <div style={{fontFamily: mono, fontSize: 32, fontWeight: 950, color: C.ink}}>{r.ef}</div>
                <div style={{fontFamily: mono, fontSize: 26, fontWeight: 850, color: C.teal, opacity: r.pMs}}>
                  {item.median_ms.toFixed(3)} ms
                </div>
                <div style={{fontFamily: mono, fontSize: 26, fontWeight: 850, color: C.rust, opacity: r.pFast}}>
                  {item.speedup_vs_exact.toFixed(0)}×
                </div>
                <div style={{paddingRight: 20, opacity: r.pRec}}>
                  <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: 6}}>
                    <span style={{fontFamily: mono, fontSize: 24, fontWeight: 900, color: r.bad ? C.rust : C.teal}}>
                      {(pct * r.pRec).toFixed(1)}%
                    </span>
                    <span style={{fontSize: 19, color: C.muted, opacity: r.pPerf}}>
                      满分 {item.perfect_queries}/{item.total_queries} 题
                    </span>
                  </div>
                  <div style={{height: 14, borderRadius: 7, background: C.paperWarm, overflow: 'hidden'}}>
                    <div style={{width: `${pct * r.pRec}%`, height: '100%', background: r.bad ? C.rust : C.teal}} />
                  </div>
                </div>
                <div
                  style={{
                    fontSize: 19,
                    fontWeight: 850,
                    color: r.bad ? C.rust : C.teal,
                    background: r.bad ? C.rustSoft : C.tealSoft,
                    padding: '8px 12px',
                    borderRadius: 10,
                    textAlign: 'center',
                    opacity: Math.max(r.pTag, r.pSub),
                    transform: `scale(${0.85 + 0.15 * Math.max(r.pTag, r.pSub)})`,
                  }}
                >
                  {r.tag}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** 第 08 镜（核心大戏）：机械旋钮实时联动左右双仪表盘（往小拧 → 10，往大拧 → 100） */
function Shot08Tradeoff({frame, fps, events}) {
  const pSum = springProgress(frame, events.summary, fps);
  const pExact = springProgress(frame, events.exactSide, fps);
  const pAnn = springProgress(frame, events.annSide, fps);
  const pCost = springProgress(frame, events.annCost, fps);
  const pSpeed = springProgress(frame, events.annSpeed, fps);
  const pKnob = springProgress(frame, events.knob, fps);
  const pSmall = springProgress(frame, events.turnSmall, fps, {damping: 14, stiffness: 100});
  const pLarge = springProgress(frame, events.turnLarge, fps, {damping: 14, stiffness: 100});

  // 旋钮真实物理运动：初始 40(+35°) -> 往小拧到 10(-120°) -> 往大拧到 100(+120°)
  const angle = 35 - pSmall * 155 + pLarge * 240;
  const latencyMs = 0.172 - pSmall * (0.172 - 0.113) + pLarge * (0.289 - 0.113);
  const recallPct = 99.7 - pSmall * (99.7 - 73.7) + pLarge * (100.0 - 73.7);

  const latencyRatio = clamp((latencyMs - 0.08) / 0.25, 0.08, 0.92);
  const recallRatio = clamp((recallPct - 65) / 35, 0.08, 0.96);

  const mode = pLarge > 0.4 ? 'large' : pSmall > 0.4 ? 'small' : 'default';
  const knobAccent = mode === 'small' ? C.rust : C.teal;
  const knobText = mode === 'small' ? 'ef = 10' : mode === 'large' ? 'ef = 100' : 'ef = 40';

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 18, height: '100%'}}>
      {/* 上半：第一层取舍双卡 */}
      <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 22, opacity: pSum}}>
        <div style={{borderRadius: 18, background: C.tealSoft, border: `2px solid ${C.teal}`, padding: '18px 24px', opacity: pExact}}>
          <div style={{fontFamily: mono, fontSize: 19, fontWeight: 900, color: C.teal}}>EXACT KNN · 精确搜索</div>
          <div style={{fontSize: 28, fontWeight: 900, color: C.ink, marginTop: 4}}>用查询时间，换 100% 准确</div>
        </div>
        <div style={{borderRadius: 18, background: C.rustSoft, border: `2px solid ${C.rust}`, padding: '18px 24px', opacity: pAnn}}>
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontFamily: mono, fontSize: 19, fontWeight: 900, color: C.rust}}>HNSW ANN · 近似搜索</span>
            <span style={{fontFamily: mono, fontSize: 18, fontWeight: 900, background: C.rust, color: '#fff', padding: '3px 10px', borderRadius: 99, opacity: pSpeed}}>
              换 100×+ 极速
            </span>
          </div>
          <div style={{fontSize: 26, fontWeight: 850, color: C.ink, marginTop: 4}}>
            用索引空间{pCost > 0.1 ? '、建索引时间与可控漏召回风险' : ''}
          </div>
        </div>
      </div>

      {/* 下半核心主角：左右双模拟仪表 + 中央精密旋钮 */}
      <div
        style={{
          flex: 1,
          borderRadius: 24,
          background: C.paperWarm,
          border: `2.5px solid ${knobAccent}`,
          padding: '22px 34px',
          display: 'grid',
          gridTemplateColumns: '1fr 260px 1fr',
          alignItems: 'center',
          gap: 24,
          opacity: pKnob,
        }}
      >
        <AnalogGauge
          title="查询耗时 LATENCY"
          valueText={`${latencyMs.toFixed(3)} ms`}
          statusText={mode === 'small' ? '极速 · 更快' : mode === 'large' ? '耗时略升 · 更慢' : '默认均衡'}
          ratio={latencyRatio}
          accent={mode === 'large' ? C.rust : C.teal}
        />

        <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10}}>
          <div style={{fontFamily: mono, fontSize: 20, fontWeight: 900, color: C.ink}}>hnsw.ef_search</div>
          <RotaryKnob angleDeg={angle} valueLabel={knobText} size={230} accent={knobAccent} />
          <div style={{fontSize: 19, fontWeight: 850, color: knobAccent}}>
            {mode === 'small' ? '◄ 往小拧：快但易漏' : mode === 'large' ? '往大拧：准但更慢 ►' : '当前默认档位 40'}
          </div>
        </div>

        <AnalogGauge
          title="前十召回率 RECALL@10"
          valueText={`${recallPct.toFixed(1)}%`}
          statusText={mode === 'small' ? '漏召回红警！' : mode === 'large' ? '满分找齐 · 更准' : '99.7% 高召回'}
          ratio={recallRatio}
          accent={mode === 'small' ? C.rust : C.teal}
          invertColors
        />
      </div>
    </div>
  );
}

/** 第 09 镜：1% 来源过滤染色 + 精确 10 格填满 + 预测题二 + 4 秒倒计时 */
function Shot09PredictFilter({frame, fps, events}) {
  const pPit = springProgress(frame, events.pit, fps);
  const pPost = springProgress(frame, events.postFilter, fps);
  const pTag = springProgress(frame, events.tag, fps);
  const pOff200 = springProgress(frame, events.offline200, fps);
  const pOnePct = springProgress(frame, events.onePct, fps);
  const pArch = springProgress(frame, events.archive, fps);
  const pOrigQ = springProgress(frame, events.origQuery, fps);
  const pPlane = springProgress(frame, events.planeQ, fps);
  const pAddF = springProgress(frame, events.addFilter, fps);
  const pExact = springProgress(frame, events.exactFilter, fps);
  const pRank56 = springProgress(frame, events.rank56, fps);
  const pGuess = springProgress(frame, events.guess2, fps);
  const pToHnsw = springProgress(frame, events.toHnsw, fps);
  const pEf40 = springProgress(frame, events.ef40Off, fps);
  const pHow = springProgress(frame, events.howMany, fps);

  return (
    <div style={{display: 'grid', gridTemplateColumns: '1.05fr 1fr', gap: 24, height: '100%'}}>
      {/* 左：分组染色 + SQL + 精确 10 格 */}
      <div style={{display: 'flex', flexDirection: 'column', gap: 14}}>
        <div style={{borderRadius: 18, background: C.card, border: `2.5px solid ${C.rust}`, padding: '16px 22px', opacity: pPit}}>
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontFamily: mono, fontSize: 20, fontWeight: 900, color: C.rust}}>
              {pPost > 0.1 ? 'Post-filtering 后过滤陷阱' : '近似搜索的隐藏坑'}
            </span>
            <span style={{fontFamily: mono, fontSize: 19, fontWeight: 900, color: C.teal, opacity: pTag}}>20,000 条贴来源标签</span>
          </div>
          <div style={{display: 'flex', height: 38, borderRadius: 10, overflow: 'hidden', marginTop: 12, opacity: pOff200}}>
            <div style={{width: '13%', background: C.rust, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: mono, fontSize: 18, fontWeight: 950}}>
              {pOnePct > 0.1 ? '1%' : '200'}
            </div>
            <div style={{width: '87%', background: C.tealSoft, color: C.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: mono, fontSize: 19, fontWeight: 800, opacity: pArch}}>
              kb_archive · 19,800 条（99%）
            </div>
          </div>
          <div style={{fontSize: 19, color: C.muted, marginTop: 8, opacity: pOff200}}>
            <b style={{color: C.rust}}>kb_offline</b> 仅 200 条（含 6 段真实说明书）
          </div>
        </div>

        <div style={{borderRadius: 18, background: C.codeBg, color: C.codeText, padding: '16px 22px', opacity: pOrigQ}}>
          <div style={{fontSize: 19, color: C.amber, fontWeight: 800}}>
            原问句：「附件没提前下载{pPlane > 0.1 ? '，飞机上没网还能打开吗？' : '…'}」
          </div>
          <pre style={{fontFamily: mono, fontSize: 18, lineHeight: 1.45, margin: '8px 0 0', whiteSpace: 'pre-wrap'}}>
            {`SELECT id FROM bench_vectors\n`}
            <span style={{color: pAddF > 0.1 ? C.amber : '#8da39a', fontWeight: 900}}>
              {`WHERE source_group = 'kb_offline'\n`}
            </span>
            {`ORDER BY vec <=> $query LIMIT 10;`}
          </pre>
        </div>

        {/* 精确 10 格填满 */}
        <div style={{flex: 1, borderRadius: 18, background: C.tealSoft, border: `2px solid ${C.teal}`, padding: '14px 20px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10, opacity: pExact}}>
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontSize: 20, fontWeight: 900, color: C.teal}}>精确搜索基准：稳稳返回满 10 条</span>
            <span style={{fontFamily: mono, fontSize: 18, fontWeight: 900, color: '#fff', background: C.teal, padding: '3px 10px', borderRadius: 99, opacity: pRank56}}>
              #1 = 56 号离线附件说明
            </span>
          </div>
          <div style={{display: 'grid', gridTemplateColumns: 'repeat(10, 1fr)', gap: 8}}>
            {FLT.exact.returned_ids.map((id, i) => {
              const slotP = springProgress(frame, events.exactFilter + i * 3, fps);
              return (
                <div
                  key={id}
                  style={{
                    height: 36,
                    borderRadius: 8,
                    background: i === 0 && pRank56 > 0.1 ? C.rust : C.teal,
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: mono,
                    fontSize: 14,
                    fontWeight: 900,
                    opacity: slotP,
                  }}
                >
                  {i === 0 ? '#56' : i + 1}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 右：预测题二 */}
      <div style={{borderRadius: 22, background: C.card, border: `3px solid ${C.rust}`, padding: '22px 26px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', opacity: pGuess}}>
        <div>
          <div style={{fontFamily: mono, fontSize: 21, fontWeight: 900, color: C.rust}}>PREDICTION 02 · 4 秒猜一猜</div>
          <div style={{display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap'}}>
            <span style={{fontFamily: mono, fontSize: 18, fontWeight: 850, background: C.paperWarm, border: `1.5px solid ${C.rule}`, padding: '4px 10px', borderRadius: 8, opacity: pToHnsw}}>
              HNSW 索引
            </span>
            <span style={{fontFamily: mono, fontSize: 18, fontWeight: 850, background: C.rustSoft, color: C.rust, padding: '4px 10px', borderRadius: 8, opacity: pEf40}}>
              ef_search = 40 · iterative_scan = off
            </span>
          </div>
          <div style={{fontSize: 28, fontWeight: 850, color: C.ink, marginTop: 12, lineHeight: 1.35, opacity: pHow}}>
            同样查 LIMIT 10，先搜索引再按来源过滤，最后能返回几条？
          </div>
          <div style={{display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14, opacity: pHow}}>
            {[
              'A. 仍然返回满 10 条，只是排序略有出入',
              'B. 返回 6~8 条，漏掉两三条',
              'C. 直接跌到只剩 1 条，另外 9 条全丢',
            ].map(opt => (
              <div key={opt} style={{padding: '12px 16px', borderRadius: 12, background: C.paperWarm, border: `1.5px solid ${C.rule}`, fontSize: 21, fontWeight: 750}}>
                {opt}
              </div>
            ))}
          </div>
        </div>
        <CountdownBar frame={frame} startFrame={events.countdownStart} durationFrames={120} fps={fps} />
      </div>
    </div>
  );
}

/** 第 10 镜（核心粒子动画）：40 颗球过筛剩 1 颗 vs 雷达外扩填满 10 格 */
function Shot10FilterReveal({frame, fps, events}) {
  const pOnly1 = springProgress(frame, events.only1, fps);
  const pHave200 = springProgress(frame, events.have200, fps);
  const pWant10 = springProgress(frame, events.want10, fps);
  const pGot56 = springProgress(frame, events.got56, fps);
  const pMiss9 = springProgress(frame, events.miss9, fps);
  const pRec10 = springProgress(frame, events.rec10, fps);
  const pReason = springProgress(frame, events.reason, fps);
  const pFetch40 = springProgress(frame, events.fetch40, fps);
  const pFilter = springProgress(frame, events.applyFilter, fps);
  const pStop1 = springProgress(frame, events.stop1, fps);
  const pEnd = springProgress(frame, events.queryEnd, fps);

  const pFix = springProgress(frame, events.fix, fps);
  const pStrict = springProgress(frame, events.strictOrder, fps);
  const pExpand = clamp((frame - events.expand) / Math.max(1, events.restored10 - events.expand), 0, 1);
  const pAfterOn = springProgress(frame, events.afterOn, fps);
  const pRestored = springProgress(frame, events.restored10, fps);
  const pSame = springProgress(frame, events.sameOrder, fps);
  const pMs = springProgress(frame, events.fixMs, fps);

  return (
    <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, height: '100%'}}>
      {/* 左：后过滤漏斗演出台 */}
      <div style={{borderRadius: 22, background: C.rustSoft, border: `3px solid ${C.rust}`, padding: '20px 24px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', opacity: pOnly1}}>
        <div>
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontFamily: mono, fontSize: 19, fontWeight: 900, color: C.rust}}>
              {pReason > 0.1 ? 'iterative_scan = off（后过滤陷阱）' : '实测结果揭晓'}
            </span>
            <span style={{fontFamily: mono, fontSize: 19, fontWeight: 900, background: C.rust, color: '#fff', padding: '4px 12px', borderRadius: 99, opacity: pRec10}}>
              Recall@10 = 10%
            </span>
          </div>
          <div style={{display: 'flex', alignItems: 'baseline', gap: 16, marginTop: 6}}>
            <span style={{fontFamily: mono, fontSize: 64, fontWeight: 950, color: C.rust}}>1 条</span>
            <span style={{fontSize: 21, fontWeight: 800, color: C.ink, opacity: pHave200}}>
              库里有 200 条符合，{pWant10 > 0.1 ? '要 10 条却漏了 9 条' : ''}
            </span>
          </div>
        </div>

        {/* 40 颗候选球过筛 SVG */}
        <svg viewBox="0 0 740 230" style={{width: '100%', height: 230, background: C.card, borderRadius: 16, border: `2px solid ${C.rust}`}}>
          <text x="20" y="28" fontFamily={mono} fontSize="17" fontWeight="850" fill={C.muted}>
            {pStop1 > 0.2 ? '39 颗灰球被筛掉，仅剩 1 颗 #56 → STOP' : pFetch40 > 0.1 ? 'HNSW 先捞出 40 个最近候选' : '等待候选进入…'}
          </text>
          {/* 滤网 */}
          {pFilter > 0.05 && (
            <g opacity={pFilter}>
              <line x1="24" y1="138" x2="716" y2="138" stroke={C.rust} strokeWidth="4" strokeDasharray="10 6" />
              <rect x="260" y="122" width="220" height="30" rx="8" fill={C.rust} />
              <text x="370" y="143" textAnchor="middle" fontFamily={mono} fontSize="15" fontWeight="900" fill="#fff">
                WHERE kb_offline 滤网
              </text>
            </g>
          )}
          {/* 40 颗球：第 14 颗为红球 #56，其余 39 颗灰球在 stop1 时坠落淡出 */}
          {Array.from({length: 40}, (_, i) => {
            const col = i % 10;
            const row = Math.floor(i / 10);
            const is56 = i === 14;
            const bx = 66 + col * 68;
            const byBase = 52 + row * 22;
            const by = is56 ? byBase + pStop1 * 124 : byBase + pStop1 * 145;
            const op = is56 ? pFetch40 : pFetch40 * (1 - pStop1 * 0.92);
            return (
              <g key={i} opacity={op}>
                <circle cx={bx} cy={by} r={is56 ? 14 : 8} fill={is56 ? C.rust : '#9aa8a2'} stroke={is56 ? C.amber : 'none'} strokeWidth="3" />
                {is56 && pStop1 > 0.3 && (
                  <text x={bx} y={by + 5} textAnchor="middle" fontFamily={mono} fontSize="11" fontWeight="900" fill="#fff">#56</text>
                )}
              </g>
            );
          })}
          {pEnd > 0.2 && (
            <g opacity={pEnd}>
              <rect x="570" y="170" width="144" height="42" rx="10" fill={C.codeBg} stroke={C.rust} strokeWidth="2.5" />
              <text x="642" y="198" textAnchor="middle" fontFamily={mono} fontSize="19" fontWeight="900" fill={C.amber}>STOP 结束</text>
            </g>
          )}
        </svg>

        {/* 10 格结果槽：仅第 1 格命中，其余 9 格红叉 */}
        <div style={{display: 'grid', gridTemplateColumns: 'repeat(10, 1fr)', gap: 6, opacity: pWant10}}>
          {Array.from({length: 10}, (_, i) => (
            <div
              key={i}
              style={{
                height: 36,
                borderRadius: 8,
                background: i === 0 && pGot56 > 0.1 ? C.rust : '#fff',
                border: `2px solid ${i === 0 ? C.rust : '#dfb5aa'}`,
                color: i === 0 ? '#fff' : C.rust,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: mono,
                fontSize: 15,
                fontWeight: 900,
              }}
            >
              {i === 0 ? (pGot56 > 0.1 ? '#56' : '1') : (pMiss9 > 0.1 ? '×' : '空')}
            </div>
          ))}
        </div>
      </div>

      {/* 右：pgvector 0.8 迭代扩搜雷达台 */}
      <div style={{borderRadius: 22, background: C.tealSoft, border: `3px solid ${C.teal}`, padding: '20px 24px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', opacity: pFix}}>
        <div>
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontFamily: mono, fontSize: 19, fontWeight: 900, color: C.teal}}>pgvector 0.8 · 迭代扫描修复</span>
            <span style={{fontFamily: mono, fontSize: 19, fontWeight: 900, background: C.teal, color: '#fff', padding: '4px 12px', borderRadius: 99, opacity: pMs}}>
              {FLT.hnsw_iterative_strict_ef40.median_ms} ms
            </span>
          </div>
          <div style={{fontFamily: mono, fontSize: 20, fontWeight: 900, background: C.codeBg, color: C.amber, padding: '10px 14px', borderRadius: 10, marginTop: 10, opacity: pStrict}}>
            SET hnsw.iterative_scan = strict_order;
          </div>
        </div>

        {/* 外扩雷达波纹 SVG */}
        <svg viewBox="0 0 740 230" style={{width: '100%', height: 230, background: C.card, borderRadius: 16, border: `2px solid ${C.teal}`}}>
          {[0.25, 0.55, 0.85].map((threshold, idx) => {
            const rp = clamp((pExpand - threshold * 0.5) / 0.5, 0, 1);
            return (
              <circle
                key={idx}
                cx="370"
                cy="115"
                r={36 + rp * (70 + idx * 75)}
                fill="none"
                stroke={C.teal}
                strokeWidth="3"
                opacity={rp * 0.55}
              />
            );
          })}
          <circle cx="370" cy="115" r="16" fill={C.codeBg} stroke={C.amber} strokeWidth="3" />
          <text x="370" y="121" textAnchor="middle" fontFamily={mono} fontSize="14" fontWeight="900" fill={C.amber}>Q</text>
          {/* 10 颗被逐步捕获的 kb_offline 目标点 */}
          {[
            [325, 92], [418, 96], [280, 138], [462, 136], [240, 74],
            [504, 78], [210, 165], [534, 164], [156, 114], [586, 114],
          ].map(([x, y], i) => {
            const caught = pExpand > i * 0.095 || pRestored > 0.1;
            return (
              <g key={i} opacity={caught ? 1 : 0.25}>
                <circle cx={x} cy={y} r={caught ? 12 : 7} fill={caught ? C.teal : '#a8bab2'} />
                {caught && (
                  <text x={x} y={y + 4} textAnchor="middle" fontFamily={mono} fontSize="11" fontWeight="900" fill="#fff">
                    {i === 0 ? '56' : i + 1}
                  </text>
                )}
              </g>
            );
          })}
          <text x="20" y="212" fontFamily={mono} fontSize="17" fontWeight="850" fill={C.teal}>
            {pRestored > 0.2 ? '外扩搜齐 10 条 · 顺序与精确搜索 100% 一致' : pAfterOn > 0.1 ? '已捕获全部 10 条！' : '不够 10 条自动沿图继续往外扩搜…'}
          </text>
        </svg>

        {/* 10 格结果槽全绿填满 */}
        <div style={{display: 'flex', flexDirection: 'column', gap: 8}}>
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', opacity: pRestored}}>
            <span style={{fontFamily: mono, fontSize: 30, fontWeight: 950, color: C.teal}}>恢复满 10 条</span>
            <span style={{fontSize: 20, fontWeight: 850, color: C.ink, opacity: pSame}}>Recall@10 = 100% ✓</span>
          </div>
          <div style={{display: 'grid', gridTemplateColumns: 'repeat(10, 1fr)', gap: 6}}>
            {FLT.hnsw_iterative_strict_ef40.returned_ids.map((id, i) => {
              const slotP = springProgress(frame, events.restored10 + i * 3, fps);
              return (
                <div
                  key={id}
                  style={{
                    height: 36,
                    borderRadius: 8,
                    background: C.teal,
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: mono,
                    fontSize: 14,
                    fontWeight: 900,
                    opacity: slotP,
                  }}
                >
                  {i === 0 ? '#56' : i + 1}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/** 第 11 镜：核对 56 号原文荧光笔划线 + 三条工程决策规则 */
function Shot11Checklist({frame, fps, events}) {
  const pBack = springProgress(frame, events.back, fps);
  const pOrig = springProgress(frame, events.orig, fps);
  const pTitle = springProgress(frame, events.origTitle, fps);
  const pMode = springProgress(frame, events.offlineMode, fps);
  const pHL = clamp((frame - events.downloaded) / 36, 0, 1);
  const pNet = springProgress(frame, events.needNet, fps);
  const pEng = springProgress(frame, events.engChoice, fps);
  const pThree = springProgress(frame, events.threeRules, fps);
  const pR1 = springProgress(frame, events.r1, fps);
  const pR1D = springProgress(frame, events.r1Detail, fps);
  const pR1N = springProgress(frame, events.r1NoNeed, fps);
  const pR2 = springProgress(frame, events.r2, fps);
  const pR2B = springProgress(frame, events.r2Bench, fps);
  const pR2T = springProgress(frame, events.r2Tune, fps);
  const pR3 = springProgress(frame, events.r3, fps);
  const pR3F = springProgress(frame, events.r3Fix, fps);
  const pR3P = springProgress(frame, events.r3Pre, fps);
  const pR3G = springProgress(frame, events.r3Guard, fps);

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 18, height: '100%'}}>
      {/* 顶：原文荧光笔核对 */}
      <div style={{borderRadius: 20, background: C.card, border: `2.5px solid ${C.teal}`, padding: '18px 26px', opacity: pBack}}>
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <span style={{fontFamily: mono, fontSize: 20, fontWeight: 900, color: C.teal, opacity: pOrig}}>
            {pTitle > 0.1 ? '#56《离线附件说明.txt》原文 [0, 62)' : '回到原问句：附件没提前下载，飞机上能打开吗？'}
          </span>
          <span style={{fontFamily: mono, fontSize: 19, fontWeight: 900, background: C.rust, color: '#fff', padding: '4px 12px', borderRadius: 99, opacity: pNet}}>
            结论：须联网后再打开
          </span>
        </div>
        <div style={{fontSize: 26, color: C.ink, lineHeight: 1.48, marginTop: 10, opacity: pMode}}>
          打开离线模式后，
          <HighlightSpan progress={pHL} color={C.amber}>
            只有断网前已经下载的附件才能离线打开
          </HighlightSpan>
          。{pNet > 0.1 ? '未下载的附件要联网后再打开。' : ''}
        </div>
      </div>

      {/* 下：三条工程决策规则 */}
      <div style={{fontFamily: mono, fontSize: 20, fontWeight: 900, color: C.muted, opacity: Math.max(pEng, pThree)}}>
        工程决策三条铁律：
      </div>
      <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 20, flex: 1}}>
        <div style={{borderRadius: 20, background: C.card, border: `2.5px solid ${C.teal}`, padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: 10, opacity: pR1}}>
          <div style={{fontFamily: mono, fontSize: 20, fontWeight: 900, color: C.teal}}>规则 01 · &lt; 10,000 条</div>
          <div style={{fontSize: 28, fontWeight: 900, color: C.ink}}>小库直接精确扫</div>
          <div style={{fontSize: 21, color: C.muted, lineHeight: 1.5, opacity: pR1D}}>
            直接全表精确扫描，又快又 100% 准确。
          </div>
          <div style={{fontSize: 19, fontWeight: 850, color: C.teal, background: C.tealSoft, padding: '6px 12px', borderRadius: 10, opacity: pR1N}}>
            ✓ 没必要急着上近似索引
          </div>
        </div>

        <div style={{borderRadius: 20, background: C.card, border: `2.5px solid ${C.ink}`, padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: 10, opacity: pR2}}>
          <div style={{fontFamily: mono, fontSize: 20, fontWeight: 900, color: C.ink}}>规则 02 · ≥ 10,000 条</div>
          <div style={{fontSize: 28, fontWeight: 900, color: C.ink}}>大库用精确抽检调参</div>
          <div style={{fontSize: 21, color: C.muted, lineHeight: 1.5, opacity: pR2B}}>
            定期抽真实查询，拿精确结果当标准答案。
          </div>
          <div style={{fontSize: 19, fontWeight: 850, color: C.ink, background: C.paperWarm, padding: '6px 12px', borderRadius: 10, opacity: pR2T}}>
            ✓ 算出 Recall@K 校准 ef_search
          </div>
        </div>

        <div style={{borderRadius: 20, background: C.card, border: `2.5px solid ${C.rust}`, padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: 10, opacity: pR3}}>
          <div style={{fontFamily: mono, fontSize: 20, fontWeight: 900, color: C.rust}}>规则 03 · WHERE 过滤</div>
          <div style={{fontSize: 28, fontWeight: 900, color: C.ink}}>高选择性过滤防截断</div>
          <div style={{fontSize: 21, color: C.muted, lineHeight: 1.5, opacity: pR3F}}>
            开启 iterative_scan{pR3P > 0.1 ? '，或先过滤缩小范围再精确计算。' : '。'}
          </div>
          <div style={{fontSize: 19, fontWeight: 850, color: C.rust, background: C.rustSoft, padding: '6px 12px', borderRadius: 10, opacity: pR3G}}>
            ✓ 别让后过滤悄悄吞掉结果
          </div>
        </div>
      </div>
    </div>
  );
}

/** 第 12 镜：本课沉淀 + 三层 HNSW 小世界图跨层下钻预演 */
function Shot12Outro({frame, fps, events}) {
  const pRecap = springProgress(frame, events.recap, fps);
  const pKnob = springProgress(frame, events.recapKnob, fps);
  const pLayers = springProgress(frame, events.layers, fps);
  const pLook = springProgress(frame, events.layersLook, fps);
  const hopP = clamp((frame - events.whyHop) / Math.max(1, events.next - events.whyHop), 0, 1);
  const pNext = springProgress(frame, events.next, fps);

  return (
    <div style={{display: 'grid', gridTemplateColumns: '0.92fr 1.18fr', gap: 26, height: '100%'}}>
      {/* 左：本课两枚解锁徽章 */}
      <div style={{display: 'flex', flexDirection: 'column', gap: 18}}>
        <div style={{flex: 1, borderRadius: 20, background: C.paperWarm, border: `2px solid ${C.teal}`, padding: '26px 28px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10, opacity: pRecap}}>
          <div style={{fontFamily: mono, fontSize: 20, fontWeight: 900, color: C.teal}}>已解锁 · 01</div>
          <div style={{fontSize: 30, fontWeight: 900, color: C.ink}}>精确搜索与近似搜索的边界</div>
          <div style={{fontSize: 21, color: C.muted}}>54 条 vs 20,000 条实测与 Recall@K 标尺</div>
        </div>
        <div style={{flex: 1, borderRadius: 20, background: C.paperWarm, border: `2px solid ${C.rust}`, padding: '26px 28px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10, opacity: pKnob}}>
          <div style={{fontFamily: mono, fontSize: 20, fontWeight: 900, color: C.rust}}>已解锁 · 02</div>
          <div style={{fontSize: 30, fontWeight: 900, color: C.ink}}>ef_search 旋钮与后过滤修复</div>
          <div style={{fontSize: 21, color: C.muted}}>往小拧快但易漏，1% 过滤开启 iterative_scan</div>
        </div>
      </div>

      {/* 右：三层半透明 HNSW 小世界图跨层下钻 */}
      <div style={{borderRadius: 22, background: C.codeBg, color: C.codeText, padding: '26px 32px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', opacity: pLayers}}>
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <span style={{fontFamily: mono, fontSize: 21, fontWeight: 900, color: C.amber}}>
            {pNext > 0.1 ? 'NEXT LESSON · 第 19 课：HNSW 索引' : 'HNSW 多层小世界图预演'}
          </span>
          <span style={{fontFamily: mono, fontSize: 18, color: '#9ed6be', opacity: pLook}}>Layer 2 → Layer 1 → Layer 0</span>
        </div>

        <svg viewBox="0 0 780 340" style={{width: '100%', height: 340}}>
          {/* 三层平行四边形平面 */}
          {[
            {y: 34, label: 'Layer 2 · 稀疏高速层', fill: '#284038', p: pLayers},
            {y: 136, label: 'Layer 1 · 中层导航', fill: '#233831', p: pLook},
            {y: 238, label: 'Layer 0 · 全量精细层', fill: '#1e302a', p: pLook},
          ].map((layer, idx) => (
            <g key={idx} opacity={layer.p}>
              <polygon
                points={`120,${layer.y} 720,${layer.y} 660,${layer.y + 68} 60,${layer.y + 68}`}
                fill={layer.fill}
                stroke="#4b6b5f"
                strokeWidth="2"
              />
              <text x="80" y={layer.y + 58} fontFamily={mono} fontSize="16" fontWeight="800" fill="#8fb3a4">
                {layer.label}
              </text>
            </g>
          ))}

          {/* 跨层光束下钻路径 */}
          {(() => {
            const pts = [
              [175, 68],
              [440, 68],
              [440, 170],
              [575, 170],
              [575, 272],
              [632, 272],
            ];
            const segCount = pts.length - 1;
            const cur = hopP * segCount;
            return (
              <g>
                {pts.slice(0, -1).map(([x1, y1], i) => {
                  const s = clamp(cur - i, 0, 1);
                  if (s <= 0) return null;
                  const [x2, y2] = pts[i + 1];
                  return (
                    <line
                      key={i}
                      x1={x1}
                      y1={y1}
                      x2={x1 + (x2 - x1) * s}
                      y2={y1 + (y2 - y1) * s}
                      stroke={i % 2 === 1 ? '#7be6b8' : C.amber}
                      strokeWidth="5"
                      strokeDasharray={i % 2 === 1 ? '6 5' : 'none'}
                      strokeLinecap="round"
                    />
                  );
                })}
                {pts.map(([x, y], i) => (
                  <circle
                    key={i}
                    cx={x}
                    cy={y}
                    r={i === pts.length - 1 ? 13 : 9}
                    fill={cur >= i - 0.05 ? (i === pts.length - 1 ? C.rust : C.amber) : '#557066'}
                    stroke="#fff"
                    strokeWidth={cur >= i - 0.05 ? 2.5 : 0}
                  />
                ))}
              </g>
            );
          })()}
        </svg>

        <div style={{fontSize: 28, fontWeight: 900, color: '#fff', opacity: pNext}}>
          下一课：拆开 HNSW 索引的内部结构，看懂多层跳表怎么跳着找！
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
