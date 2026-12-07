import React from 'react';
import {AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import LessonPaper from '../06-tokens-and-context-window/scenes/LessonPaper';
import evidence from '../../../lessons/15-vector-databases/实验/平台回读.json';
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

export const CHUNK_TITLES = [
  '第 1 块 · 创建笔记与配图',
  '第 2 块 · 完成与整理笔记',
  '第 3 块 · 置顶与搜索笔记',
  '第 4 块 · 文件夹搜索与回收站恢复',
  '第 5 块 · 回收站未满 30 天期限',
  '第 1 块 · 离线查看附件说明',
];

export const BEFORE_ROWS = evidence.before.vector_store.rows;
export const AFTER_ROWS = evidence.after.vector_store.rows;
export const BEFORE_SEARCH = evidence.before.searches[0].results;
export const AFTER_SEARCH = evidence.after.searches[0].results;
export const OFFLINE_DOC = evidence.after.documents[1].chunks[0].content.trim();

export const ease = t => t * t * (3 - 2 * t);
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
  for (let i = 0; i < 12; i++) {
    const val = parseInt(sha.slice(i * 2, i * 2 + 2), 16);
    heights.push(14 + Math.round((val / 255) * 32));
  }
  return heights;
}

export function VectorBars({sha, color = C.teal, dim = false}) {
  const bars = hashHeights(sha);
  return (
    <div style={{display: 'flex', alignItems: 'center', gap: 4, height: 46, opacity: dim ? 0.5 : 1}}>
      {bars.map((h, idx) => (
        <div
          key={idx}
          style={{
            width: 7,
            height: h,
            borderRadius: 3,
            background: idx % 3 === 0 ? color : `${color}aa`,
          }}
        />
      ))}
    </div>
  );
}

export function DatabaseIcon({color = C.teal, size = 34}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <ellipse cx="12" cy="5.5" rx="8" ry="3" stroke={color} strokeWidth="2" />
      <path d="M4 5.5v6.5c0 1.66 3.58 3 8 3s8-1.34 8-3V5.5" stroke={color} strokeWidth="2" />
      <path d="M4 12v6.5c0 1.66 3.58 3 8 3s8-1.34 8-3V12" stroke={color} strokeWidth="2" />
    </svg>
  );
}

export function VectorRow({
  index,
  title,
  sha,
  dim = false,
  highlight = false,
  badgeText,
  badgeTone = 'teal',
  questionPulse = 0,
  enterProgress = 1,
  style,
}) {
  const borderColor = highlight ? C.rust : badgeTone === 'teal' && badgeText ? C.teal : C.rule;
  const bg = highlight ? C.rustSoft : C.card;
  return (
    <div
      style={{
        height: 92,
        boxSizing: 'border-box',
        border: `2px solid ${borderColor}`,
        borderRadius: 14,
        background: bg,
        padding: '0 22px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 14,
        opacity: (dim ? 0.58 : 1) * enterProgress,
        transform: `translateY(${(1 - enterProgress) * 18}px) scale(${highlight ? 1.015 : 1})`,
        boxShadow: highlight ? '0 6px 18px rgba(165, 64, 36, 0.14)' : '0 2px 6px rgba(32, 60, 52, 0.05)',
        ...style,
      }}
    >
      <div style={{display: 'flex', alignItems: 'center', gap: 14, minWidth: 0, flex: 1}}>
        <div
          style={{
            width: 58,
            height: 44,
            borderRadius: 10,
            background: highlight ? C.rust : C.tealSoft,
            color: highlight ? '#fff' : C.teal,
            fontFamily: mono,
            fontWeight: 700,
            fontSize: 24,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          #{String(index).padStart(2, '0')}
        </div>
        <div style={{minWidth: 0, flex: 1}}>
          <div style={{fontSize: 27, fontWeight: 650, color: C.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>
            {title}
          </div>
          <div style={{fontSize: 20, fontFamily: mono, color: C.muted, marginTop: 2}}>
            1024 维 · sha256:{sha.slice(0, 8)}…
          </div>
        </div>
      </div>

      <VectorBars sha={sha} color={highlight ? C.rust : C.teal} dim={dim} />

      {badgeText ? (
        <div
          style={{
            padding: '7px 14px',
            borderRadius: 999,
            background: badgeTone === 'rust' ? C.rust : C.tealSoft,
            color: badgeTone === 'rust' ? '#fff' : C.teal,
            fontSize: 22,
            fontWeight: 700,
            whiteSpace: 'nowrap',
            flexShrink: 0,
          }}
        >
          {badgeText}
        </div>
      ) : questionPulse > 0 ? (
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: 999,
            background: C.amberSoft,
            border: `2px solid ${C.rust}`,
            color: C.rust,
            fontSize: 26,
            fontWeight: 800,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transform: `scale(${0.92 + 0.1 * questionPulse})`,
            flexShrink: 0,
          }}
        >
          ?
        </div>
      ) : null}
    </div>
  );
}

/** 第 08 镜：#147 堆叠卡片 + 补入新文档 + 4 秒倒计时条 */
export function Shot08IncrementalGuess({frame, fps, shot}) {
  const ev = animEvents['8'];
  const addP = springProgress(frame, ev.add, fps);
  const guessP = springProgress(frame, ev.guess, fps);
  const counting = frame >= ev.countdownStart;
  const remainFrames = Math.max(0, shot.length - frame);
  const remainSec = Math.min(4, Math.ceil(remainFrames / fps));
  const countdownRatio = counting ? clamp(remainFrames / (shot.length - ev.countdownStart)) : 1;
  const pulse = frame >= ev.guess ? 0.5 + 0.5 * Math.sin((frame - ev.guess) * 0.22) : 0;

  return (
    <div style={{position: 'absolute', left: 88, top: 386, width: 904, height: 1170}}>
      {/* 顶部数据库状态条 */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '16px 24px',
          borderRadius: 14,
          background: C.paperWarm,
          border: `2px solid ${C.rule}`,
          marginBottom: 18,
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
          <DatabaseIcon color={C.teal} size={34} />
          <div>
            <div style={{fontSize: 28, fontWeight: 700, color: C.ink}}>embeddings 向量表</div>
            <div style={{fontSize: 21, color: C.muted}}>《知笺使用说明》已入库片段</div>
          </div>
        </div>
        <div
          style={{
            padding: '10px 20px',
            borderRadius: 12,
            background: C.card,
            border: `2px solid ${C.teal}`,
            color: C.teal,
            fontSize: 28,
            fontWeight: 750,
            fontFamily: mono,
          }}
        >
          5 条 · 1024 维
        </div>
      </div>

      {/* 5 张堆叠向量卡 */}
      <div style={{display: 'flex', flexDirection: 'column', gap: 12}}>
        {BEFORE_ROWS.map((row, idx) => {
          const p = springProgress(frame, idx * 4, fps);
          return (
            <VectorRow
              key={row.chunk_id}
              index={idx + 1}
              title={CHUNK_TITLES[idx]}
              sha={row.vector_sha256}
              enterProgress={p}
              questionPulse={pulse}
            />
          );
        })}

        {/* 新补入的《离线附件说明》虚线卡 */}
        {addP > 0 && (
          <div
            style={{
              height: 98,
              boxSizing: 'border-box',
              border: `3px dashed ${C.rust}`,
              borderRadius: 14,
              background: C.rustSoft,
              padding: '0 22px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              opacity: addP,
              transform: `translateX(${(1 - addP) * 180}px)`,
            }}
          >
            <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
              <div
                style={{
                  padding: '8px 14px',
                  borderRadius: 10,
                  background: C.rust,
                  color: '#fff',
                  fontSize: 24,
                  fontWeight: 750,
                }}
              >
                + 补件
              </div>
              <div>
                <div style={{fontSize: 28, fontWeight: 700, color: C.rust}}>《离线附件说明》（第 1 块）</div>
                <div style={{fontSize: 21, color: C.ink}}>准备写入同一个知识库……</div>
              </div>
            </div>
            <div style={{fontSize: 24, fontWeight: 700, color: C.rust}}>待生成向量 →</div>
          </div>
        )}
      </div>

      {/* 底部预测提问卡 + 4 秒倒计时进度条 */}
      {guessP > 0 && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 12,
            borderRadius: 18,
            background: C.card,
            border: `3px solid ${C.teal}`,
            padding: '24px 28px',
            boxShadow: '0 10px 26px rgba(23, 104, 92, 0.14)',
            opacity: guessP,
            transform: `translateY(${(1 - guessP) * 32}px)`,
          }}
        >
          <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12}}>
            <span style={{fontSize: 26, fontWeight: 750, color: C.teal}}>你的预测 · 增量入库</span>
            <span
              style={{
                fontSize: 24,
                fontWeight: 750,
                color: counting ? C.rust : C.muted,
                fontFamily: mono,
              }}
            >
              {counting ? `思考倒计时 ${remainSec}s` : '想一想'}
            </span>
          </div>
          <div style={{fontSize: 36, fontWeight: 700, lineHeight: 1.4, color: C.ink}}>
            加了新文档之后，{'\n'}原来那 5 块需要重新算一遍向量吗？
          </div>
          <div
            style={{
              marginTop: 18,
              height: 14,
              borderRadius: 999,
              background: C.tealSoft,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${countdownRatio * 100}%`,
                borderRadius: 999,
                background: counting ? C.rust : C.teal,
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

/** 第 09 镜：#147 堆叠落位 + 青绿校验扫描光带 + 编号连线原文 */
export function Shot09VerifyVectors({frame, fps}) {
  const ev = animEvents['9'];
  const countP = springProgress(frame, ev.count, fps);
  const scanP = interpolate(frame, [ev.verifyStart, ev.unchanged], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const addedP = springProgress(frame, ev.added, fps);
  const totalCount = frame >= ev.count ? 6 : 5;
  const badgeScale = frame >= ev.count ? 1 + 0.14 * Math.sin(Math.min(1, (frame - ev.count) / 10) * Math.PI) : 1;

  return (
    <div style={{position: 'absolute', left: 88, top: 386, width: 904, height: 1170}}>
      {/* 顶部计数状态栏 */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '14px 24px',
          borderRadius: 14,
          background: C.paperWarm,
          border: `2px solid ${frame >= ev.count ? C.teal : C.rule}`,
          marginBottom: 12,
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
          <DatabaseIcon color={C.teal} size={34} />
          <div>
            <div style={{fontSize: 28, fontWeight: 700, color: C.ink}}>embeddings 向量表（补件后）</div>
            <div style={{fontSize: 21, color: frame >= ev.unchanged ? C.teal : C.muted, fontWeight: 650}}>
              {frame >= ev.unchanged ? '原有 5 条编号与 SHA-256 全部一致 · 0 条重算' : '逐条核对片段编号与向量指纹'}
            </div>
          </div>
        </div>
        <div
          style={{
            padding: '10px 20px',
            borderRadius: 12,
            background: frame >= ev.count ? C.teal : C.card,
            border: `2px solid ${C.teal}`,
            color: frame >= ev.count ? '#fff' : C.teal,
            fontSize: 28,
            fontWeight: 750,
            fontFamily: mono,
            transform: `scale(${badgeScale})`,
          }}
        >
          {totalCount} 条 · 1024 维
        </div>
      </div>

      {/* 6 张堆叠向量卡 + 扫描光带 */}
      <div style={{position: 'relative', display: 'flex', flexDirection: 'column', gap: 9}}>
        {AFTER_ROWS.map((row, idx) => {
          const isSixth = idx === 5;
          if (isSixth && countP === 0) return null;
          const rowThreshold = (idx + 0.6) / 5;
          const verified = !isSixth && scanP >= rowThreshold;
          return (
            <VectorRow
              key={row.chunk_id}
              index={idx + 1}
              title={CHUNK_TITLES[idx]}
              sha={row.vector_sha256}
              dim={!isSixth && addedP > 0.2}
              highlight={isSixth && addedP > 0.2}
              badgeText={isSixth ? '新增第 6 条' : verified ? '✓ 未重算' : undefined}
              badgeTone={isSixth ? 'rust' : 'teal'}
              enterProgress={isSixth ? countP : 1}
            />
          );
        })}

        {/* 校验扫描光带（仅在 verifyStart ~ unchanged + 15 帧内扫过前 5 张卡） */}
        {frame >= ev.verifyStart && frame <= ev.unchanged + 18 && (
          <div
            style={{
              position: 'absolute',
              left: -8,
              right: -8,
              top: interpolate(scanP, [0, 1], [0, 480]),
              height: 46,
              borderRadius: 12,
              background: 'linear-gradient(180deg, rgba(23,104,92,0) 0%, rgba(23,104,92,0.22) 50%, rgba(23,104,92,0) 100%)',
              borderBottom: `3px solid ${C.teal}`,
              pointerEvents: 'none',
            }}
          />
        )}
      </div>

      {/* 底部连接箭头 + 《离线附件说明》原文预览卡 */}
      {addedP > 0 && (
        <div
          style={{
            position: 'relative',
            marginTop: 12,
            opacity: addedP,
            transform: `translateY(${(1 - addedP) * 26}px)`,
          }}
        >
          <svg width="904" height="54" viewBox="0 0 904 54" style={{display: 'block'}}>
            <path
              d="M 105 2 C 105 28, 175 22, 175 46"
              fill="none"
              stroke={C.rust}
              strokeWidth="4"
              strokeDasharray="8 6"
            />
            <polygon points="175,53 166,40 184,40" fill={C.rust} />
            <text x="195" y="34" fill={C.rust} fontSize="24" fontWeight="700">
              顺着片段编号指向新加文档原文
            </text>
          </svg>

          <div
            style={{
              borderRadius: 16,
              background: C.card,
              border: `3px solid ${C.rust}`,
              padding: '16px 26px',
              boxShadow: '0 8px 22px rgba(165, 64, 36, 0.12)',
            }}
          >
            <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: 8}}>
              <span style={{fontSize: 24, fontWeight: 750, color: C.rust}}>《离线附件说明.txt》 · 第 1 块</span>
              <span style={{fontSize: 21, fontFamily: mono, color: C.muted}}>
                chunk:{AFTER_ROWS[5].chunk_id.slice(0, 8)}
              </span>
            </div>
            <div style={{fontSize: 27, lineHeight: 1.42, color: C.ink, whiteSpace: 'pre-line'}}>
              {OFFLINE_DOC}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function HighlightSpan({children, progress, color = C.amber}) {
  return (
    <span style={{position: 'relative', display: 'inline', padding: '0 4px'}}>
      <span
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 2,
          top: 4,
          background: color,
          borderRadius: 6,
          transformOrigin: 'left center',
          transform: `scaleX(${clamp(progress)})`,
          zIndex: 0,
        }}
      />
      <span style={{position: 'relative', zIndex: 1, fontWeight: 750}}>{children}</span>
    </span>
  );
}

export function RankCard({rank, title, score, barProgress, scoreLabel, tone = 'teal', top, opacity = 1, badge}) {
  const barColor = tone === 'teal' ? C.teal : C.rust;
  const bg = tone === 'teal' ? C.tealSoft : C.card;
  const border = tone === 'teal' ? C.teal : C.rule;
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top,
        height: 190,
        boxSizing: 'border-box',
        borderRadius: 16,
        border: `3px solid ${border}`,
        background: bg,
        padding: '22px 26px',
        opacity,
        boxShadow: tone === 'teal' ? '0 8px 22px rgba(23, 104, 92, 0.14)' : '0 2px 8px rgba(32, 60, 52, 0.06)',
      }}
    >
      <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, marginBottom: 16}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 12, minWidth: 0}}>
          <div
            style={{
              padding: '6px 16px',
              borderRadius: 999,
              background: barColor,
              color: '#fff',
              fontSize: 25,
              fontWeight: 750,
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            第 {rank} 名
          </div>
          <div style={{fontSize: 29, fontWeight: 750, color: C.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>
            {title}
          </div>
        </div>
        <div style={{fontSize: 32, fontWeight: 800, fontFamily: mono, color: barColor, whiteSpace: 'nowrap', flexShrink: 0}}>
          {scoreLabel}
        </div>
      </div>

      {/* 相似度进度条 */}
      <div style={{height: 20, borderRadius: 999, background: '#e7eadf', overflow: 'hidden'}}>
        <div
          style={{
            height: '100%',
            width: `${clamp(score * barProgress) * 100}%`,
            borderRadius: 999,
            background: barColor,
          }}
        />
      </div>

      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14}}>
        <span style={{fontSize: 24, color: C.muted}}>纯向量余弦相似度（满分 1.00）</span>
        {badge && (
          <span
            style={{
              fontSize: 23,
              fontWeight: 750,
              color: tone === 'teal' ? C.teal : C.rust,
              background: tone === 'teal' ? '#fff' : C.rustSoft,
              padding: '4px 12px',
              borderRadius: 8,
            }}
          >
            {badge}
          </span>
        )}
      </div>
    </div>
  );
}

/** 第 10 镜：#144 前后排名垂直位移 + 进度条跃升 + #080 荧光笔划重点 */
export function Shot10RerankAndCondition({frame, fps}) {
  const ev = animEvents['10'];
  const rerankMove = ease(interpolate(frame, [ev.rerank, ev.rerank + 24], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  }));
  const newCardP = springProgress(frame, ev.rerank + 4, fps);
  const newBarP = ease(interpolate(frame, [ev.rerank + 6, ev.scoreUp + 12], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  }));
  const oldDropShown = frame >= ev.oldDrop;

  // quote1 起将排名区收拢为顶部对比横条，下方展开原件与荧光笔
  const splitToDoc = ease(interpolate(frame, [ev.quote1, ev.quote1 + 20], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  }));
  const docP = springProgress(frame, ev.quote1 + 6, fps);
  const quote2P = springProgress(frame, ev.quote2, fps);
  const hl1 = ease(interpolate(frame, [ev.highlight1, ev.highlight1 + 18], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  }));
  const hl2 = ease(interpolate(frame, [ev.highlight2, ev.highlight2 + 18], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  }));
  const conclusionP = springProgress(frame, ev.conclusion, fps);

  const score1Now = AFTER_SEARCH[0].score * newBarP;
  const slot1Top = 166;
  const slot2Top = 392;
  const slot3Top = 618;

  const fourthTop = interpolate(rerankMove, [0, 1], [slot1Top, slot2Top]);
  const thirdTop = interpolate(rerankMove, [0, 1], [slot2Top, slot3Top]);
  const secondOpacity = interpolate(rerankMove, [0, 0.7], [1, 0], {extrapolateRight: 'clamp'});

  return (
    <div style={{position: 'absolute', left: 88, top: 386, width: 904, height: 1170}}>
      {/* 顶部固定问题胶囊 */}
      <div
        style={{
          padding: '18px 24px',
          borderRadius: 14,
          background: C.paperWarm,
          border: `2px solid ${C.teal}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
        }}
      >
        <div>
          <div style={{fontSize: 22, fontWeight: 700, color: C.teal, marginBottom: 4}}>同一问题复查（一个字未改）</div>
          <div style={{fontSize: 30, fontWeight: 750, color: C.ink}}>
            「附件没提前下载，飞机上没网还能打开吗？」
          </div>
        </div>
        <div
          style={{
            padding: '8px 14px',
            borderRadius: 10,
            background: C.card,
            border: `1.5px solid ${C.rule}`,
            color: C.muted,
            fontSize: 21,
            fontWeight: 650,
            whiteSpace: 'nowrap',
            flexShrink: 0,
          }}
        >
          纯向量 · 阈值 0
        </div>
      </div>

      {/* 上半场：真实位移对比榜单（quote1 后渐隐） */}
      {splitToDoc < 1 && (
        <div style={{position: 'relative', height: 860, opacity: 1 - splitToDoc, transform: `translateY(${-splitToDoc * 24}px)`}}>
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: 112,
              fontSize: 25,
              fontWeight: 700,
              color: rerankMove > 0 ? C.teal : C.rust,
            }}
          >
            {rerankMove > 0 ? '补入《离线附件说明》后 · 实时重排' : '补件前 · 库里只有《知笺使用说明》'}
          </div>

          {/* 新第 1 名：《离线附件说明》 */}
          {newCardP > 0 && (
            <RankCard
              rank={1}
              title="《离线附件说明》 · 第 1 块"
              score={AFTER_SEARCH[0].score}
              barProgress={newBarP}
              scoreLabel={`约 ${score1Now.toFixed(2)}`}
              tone="teal"
              top={slot1Top}
              opacity={newCardP}
              badge={frame >= ev.scoreUp ? '跃居第一 · ↑ +0.27' : '新文档命中'}
            />
          )}

          {/* 原第 1 名（第 4 块）平滑滑落到第 2 槽位 */}
          <RankCard
            rank={rerankMove > 0.5 ? 2 : 1}
            title="说明第 4 块（回收站恢复）"
            score={BEFORE_SEARCH[0].score}
            barProgress={1}
            scoreLabel={`仍为 ${BEFORE_SEARCH[0].score.toFixed(2)}`}
            tone="rust"
            top={fourthTop}
            badge={oldDropShown ? '退居第 2 · 分数未变' : undefined}
          />

          {/* 原第 2 名（第 3 块）平滑滑落到第 3 槽位 */}
          <RankCard
            rank={rerankMove > 0.5 ? 3 : 2}
            title="说明第 3 块（搜索笔记）"
            score={BEFORE_SEARCH[1].score}
            barProgress={1}
            scoreLabel={BEFORE_SEARCH[1].score.toFixed(2)}
            tone="rust"
            top={thirdTop}
            opacity={0.78}
          />

          {/* 原第 3 名（第 2 块）淡出前 3 榜 */}
          {secondOpacity > 0.02 && (
            <RankCard
              rank={3}
              title="说明第 2 块（整理笔记）"
              score={BEFORE_SEARCH[2].score}
              barProgress={1}
              scoreLabel={BEFORE_SEARCH[2].score.toFixed(2)}
              tone="rust"
              top={slot3Top}
              opacity={secondOpacity * 0.72}
            />
          )}
        </div>
      )}

      {/* 下半场：顶部紧凑排名对照 + 纸质原件卡与 #080 荧光笔划重点 + 最终结论卡 */}
      {splitToDoc > 0 && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 130,
            opacity: splitToDoc,
          }}
        >
          {/* 顶部紧凑分屏对照条 */}
          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 22}}>
            <div
              style={{
                padding: '14px 20px',
                borderRadius: 12,
                background: C.tealSoft,
                border: `2px solid ${C.teal}`,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span style={{fontSize: 25, fontWeight: 750, color: C.teal}}>#1 《离线附件说明》</span>
              <span style={{fontSize: 26, fontWeight: 800, fontFamily: mono, color: C.teal}}>0.71</span>
            </div>
            <div
              style={{
                padding: '14px 20px',
                borderRadius: 12,
                background: C.card,
                border: `2px solid ${C.rule}`,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span style={{fontSize: 25, fontWeight: 650, color: C.muted}}>#2 说明第 4 块 回收站</span>
              <span style={{fontSize: 26, fontWeight: 750, fontFamily: mono, color: C.rust}}>0.44</span>
            </div>
          </div>

          {/* 仿纸质原件阅读卡片 + #080 荧光笔动画 */}
          <div
            style={{
              borderRadius: 18,
              background: C.card,
              border: `2px solid ${C.rule}`,
              borderLeft: `10px solid ${C.teal}`,
              padding: '28px 32px',
              boxShadow: '0 8px 24px rgba(32, 60, 52, 0.08)',
              opacity: docP,
              transform: `translateY(${(1 - docP) * 24}px)`,
            }}
          >
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18}}>
              <span style={{fontSize: 27, fontWeight: 750, color: C.teal}}>命中原件 · 离线附件说明.txt</span>
              <span style={{fontSize: 22, color: C.muted}}>核对适用条件</span>
            </div>

            <div style={{fontSize: 38, lineHeight: 1.55, color: C.ink, marginBottom: quote2P > 0 ? 24 : 0}}>
              打开离线模式后，可以在没有网络时打开附件。
            </div>

            {quote2P > 0 && (
              <div
                style={{
                  paddingTop: 22,
                  borderTop: `2px dashed ${C.rule}`,
                  fontSize: 38,
                  lineHeight: 1.62,
                  color: C.ink,
                  opacity: quote2P,
                  transform: `translateY(${(1 - quote2P) * 16}px)`,
                }}
              >
                这只适用于
                <HighlightSpan progress={hl1} color={C.amber}>
                  断网前已经下载
                </HighlightSpan>
                的附件。
                <br />
                <HighlightSpan progress={hl2} color="#ffd0b8">
                  未下载的附件要联网后再打开。
                </HighlightSpan>
              </div>
            )}
          </div>

          {/* 最终结论卡 */}
          {conclusionP > 0 && (
            <div
              style={{
                marginTop: 24,
                borderRadius: 18,
                background: C.rustSoft,
                border: `3px solid ${C.rust}`,
                padding: '24px 30px',
                boxShadow: '0 10px 26px rgba(165, 64, 36, 0.14)',
                opacity: conclusionP,
                transform: `translateY(${(1 - conclusionP) * 24}px)`,
              }}
            >
              <div style={{fontSize: 25, fontWeight: 750, color: C.rust, marginBottom: 8}}>
                回到开场问题 · 核对结论
              </div>
              <div style={{fontSize: 36, fontWeight: 750, lineHeight: 1.45, color: C.ink}}>
                飞机断网 + 附件没提前下载{'\n'}→ 开了离线模式也没用，得等有网再打开。
              </div>
            </div>
          )}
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
      {shot.id === 8 && <Shot08IncrementalGuess frame={frame} fps={fps} shot={shot} />}
      {shot.id === 9 && <Shot09VerifyVectors frame={frame} fps={fps} shot={shot} />}
      {shot.id === 10 && <Shot10RerankAndCondition frame={frame} fps={fps} shot={shot} />}
    </LessonPaper>
  );
}

export function Lesson15SampleAnimation() {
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
