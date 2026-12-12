import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import timeline from './full-build/timing.json';
import anchors from './full-build/animation-events.json';
import results from '../../../lessons/23-top-k-retrieval/实验/实验回读.json';

const ink = '#093d3c',
  teal = '#007568',
  red = '#c83e22',
  paper = '#fff9e9';
const shadow = '0 6px 0 #c8b794, 0 20px 35px #40270930';
const at = (left, top) => ({position: 'absolute', left, top});
const ease = (f, d = 18) => 1 - Math.pow(1 - Math.min(1, Math.max(0, f / d)), 3);
const center = {display: 'flex', alignItems: 'center', justifyContent: 'center'};
const relief = {background: paper, boxShadow: shadow, borderRadius: 18};
const topics = ['创建笔记', '移动笔记', '置顶与搜索', '找回误删的笔记', '回收站保留规则', '离线查看附件'];

function Drawer({s, b, t, f}) {
  const remove = s === 6;
  const sorted = s === 2 ? (b === 0 ? 0 : ease(f - 77, 32)) : 1;
  const fade = remove ? ease(f - 90, 28) : 0;
  const closed = remove ? ease(f - 318, 20) : 0;
  const k = s === 2 ? ease(f - 183, 22) : s === 4 ? 1 + ease(f - 70, 26) : 6;
  const heading =
    s === 2
      ? ['知笺', '相似度', '取第一条', 'Top-K', 'K = 1'][b]
      : remove
        ? ['模拟漏收', '抽走 #55', 'K = 6', '只有 5 条', '缺了原文'][b]
        : s === 5
          ? '全拿？'
          : b
            ? 'K = 2'
            : 'K = 1';
  const note =
    s === 2
      ? ['6 段原文', '余弦 · 从高到低', '线以上的留下', '取前 K 条', '最多取 1 条'][b]
      : remove
        ? ['假设少了一段', '模拟漏收', '能找到期限吗？', '期限缺失', '取完也找不到'][b]
        : s === 5
          ? 'K = 6'
          : b
            ? '第二条也留下'
            : '保持原顺序';
  const countdown = remove && b === 2 && t >= 87;
  return (
    <>
      <div
        style={{...at(130, 323), fontSize: 99, fontWeight: 900, letterSpacing: -3, color: remove ? red : ink}}
      >
        {heading}
        <div style={{fontSize: 48, marginTop: 25, letterSpacing: 1}}>{note}</div>
        {countdown && <div style={{fontSize: 118}}>{t < 117 ? 2 : 1}</div>}
      </div>
      <div
        style={{
          ...at(745, 96),
          width: 1000,
          height: 774,
          background: '#0b4745',
          borderRadius: 40,
          boxShadow: 'inset 0 12px 23px #021b1b99, 0 12px 0 #092d2b,0 32px 55px #34190045',
        }}
      >
        {remove && (
          <div
            style={{
              ...at(40, 164),
              width: 904,
              height: 97,
              border: '5px dashed #fcab87',
              borderRadius: 14,
              opacity: fade * (1 - closed),
              color: paper,
              ...center,
              fontSize: 48,
              transform: 'translateY(' + closed * 472 + 'px)',
            }}
          >
            #55　？
          </div>
        )}
        {results[2].ids.map((id, i) => {
          const slot = (id - 51) * (1 - sorted) + i * sorted - (i > 1 ? closed : 0);
          const hidden = !remove && s !== 5 && k > 0 ? Math.max(0, Math.min(1, i + 1 - k)) : 0;
          const reveal = s === 2 && b === 0 ? ease(t - i * 4, 20) : 1;
          return (
            <div
              key={id}
              style={{
                ...at(40, 44 + slot * 118),
                ...relief,
                width: 920,
                height: 99,
                ...center,
                justifyContent: 'space-between',
                padding: '0 35px',
                boxSizing: 'border-box',
                fontSize: 46,
                fontWeight: 750,
                background: remove && i === 1 ? '#ffd1b6' : paper,
                transform: 'translateX(' + ((i === 1 ? fade * 1280 : 0) + (1 - reveal) * 500) + 'px)',
                opacity: reveal * (1 - hidden * 0.64) * (i === 1 ? 1 - fade : 1),
                filter: 'blur(' + hidden * 3 + 'px)',
              }}
            >
              <span style={{color: teal}}>#{id}</span>
              <span>{topics[id - 51]}</span>
              <span style={{opacity: sorted, fontVariantNumeric: 'tabular-nums'}}>
                {results[2].scores[i].toFixed(3)}
              </span>
            </div>
          );
        })}
        {k > 0 && (
          <div
            style={{
              ...at(-40, 23 + 118 * (k - closed)),
              width: 1080,
              height: 15,
              background: '#ff5531',
              boxShadow: '0 4px 6px #3006',
              borderRadius: 6,
              opacity: Math.min(1, k * 3),
            }}
          />
        )}
      </div>
    </>
  );
}

function Page({s, b, t, f}) {
  const first = s === 3,
    n = first ? b : b - 2;
  const lines = first
    ? ['打开回收站，选中误删的笔记，', '再点「恢复」。']
    : ['回收站只保留删除未满 30 天的笔记。', '到期后系统会自动清除。'];
  const sweep = ease(f - (first ? 92 : 248), 53);
  return (
    <div
      style={{
        ...at(232, 126),
        ...relief,
        width: 1450,
        height: 690,
        transform:
          'perspective(2200px) rotateX(' + (1 - ease(t, 20)) * (n === 0 ? 42 : 0) + 'deg) rotate(-1.4deg)',
        background: 'repeating-linear-gradient(#fffaf0 0 97px,#dfdccd 98px 100px)',
      }}
    >
      <div style={{...at(80, 38), fontSize: 44, fontWeight: 700, color: teal}}>知笺使用说明　/　第四章</div>
      <div style={{...at(1080, 35), fontSize: 46}}>
        第 {first ? 1 : 2} 名　#{first ? 54 : 55}
      </div>
      <>
        {!first && n === 0 && (
          <div style={{...at(95, 228), fontSize: 90, fontWeight: 800}}>回收站保留规则</div>
        )}
      </>
      {lines.map((line, i) => (
        <div
          key={line}
          style={{
            ...at(100, 207 + i * 100),
            opacity: first || n > 0 ? 1 : 0,
            fontSize: 70,
            fontWeight: 800,
            whiteSpace: 'nowrap',
          }}
        >
          <div
            style={{
              ...at(0, 40),
              height: 48,
              width: 100 * ease(sweep * 2 - i, 1) + '%',
              background: '#ffdf80',
            }}
          />
          <span style={{position: 'relative'}}>{line}</span>
        </div>
      ))}
      {first && n >= 2 && (
        <div
          style={{
            ...at(106, 511),
            fontSize: 62,
            color: teal,
            fontWeight: 800,
            transform: 'scale(' + (n === 2 ? 1.4 - 0.4 * ease(t) : 1) + ')',
          }}
        >
          ✓　恢复步骤
        </div>
      )}
      {first && n === 3 && (
        <div style={{...at(825, 502), fontSize: 65, color: red, fontWeight: 900, opacity: ease(t)}}>
          保留期限　＿＿ 天
        </div>
      )}
    </div>
  );
}

function Measure({b, f, t}) {
  return (
    <>
      <div style={{...at(190, 104), fontSize: 62, fontWeight: 700}}>
        原文长度　<span style={{fontSize: 38}}>含标点与换行</span>
      </div>
      {[106, 453].map((count, i) => {
        const p = ease(f - [96, 196][i], 48);
        return (
          p > 0 && (
            <div key={count} style={{...at(190, 260 + i * 273), fontSize: 53, fontWeight: 800}}>
              取 {i ? 6 : 2} 条　　 {Math.round(count * p)} 字符
              <div
                style={{
                  marginTop: 22,
                  width: count * 3.25 * p,
                  height: 116,
                  background: teal,
                  boxShadow: shadow,
                  position: 'relative',
                  borderRadius: 9,
                  overflow: 'hidden',
                }}
              >
                {i === 1 && b >= 3 && (
                  <div
                    style={{
                      ...at(391 * 3.25, 0),
                      height: '100%',
                      width: 62 * 3.25,
                      background: red,
                      color: paper,
                      fontSize: 40,
                      ...center,
                      opacity: b === 3 ? ease(t) : 1,
                    }}
                  >
                    离线附件
                  </div>
                )}
              </div>
            </div>
          )
        );
      })}
      {b === 4 && (
        <div
          style={{
            ...at(935, 233),
            fontSize: 126,
            fontWeight: 900,
            color: red,
            transform: 'scale(' + ease(t) + ')',
          }}
        >
          4.27 倍
        </div>
      )}
    </>
  );
}

function Diagnose({b, t}) {
  const gone = b === 4;
  const shift = b === 3 ? ease(t, 32) : 0;
  const lens = b === 1;
  return (
    <>
      <div style={{...at(125, 134), fontSize: 46, fontWeight: 700, color: teal}}>
        {['期限没找到', '知笺使用说明 · 第四章', '查看排名', '调整取舍线', '检查候选集'][b]}
      </div>
      <div style={{...at(115, 260), fontSize: 90, fontWeight: 900, lineHeight: 1.36}}>
        {['排在后面？', '先找原文', '第 2 名', '取前 2 条', '查导入'][b]}
        <br />
        <span style={{color: red}}>{['还是没进来？', '未满 30 天', '#55', '留下 #55', '再查过滤'][b]}</span>
      </div>
      <div style={{...at(860, 176), ...relief, width: 860, height: 566, transform: 'rotate(3deg)'}}>
        {lens ? (
          <div style={{...at(55, 156), fontSize: 62, fontWeight: 650, lineHeight: 1.65}}>
            回收站只保留删除
            <br />
            未满 30 天的笔记。
            <svg style={{...at(-18, 73)}} width="400" height="168">
              <ellipse
                cx="171"
                cy="83"
                rx="160"
                ry="65"
                fill="none"
                stroke={red}
                strokeWidth="10"
                pathLength="1"
                strokeDasharray="1"
                strokeDashoffset={1 - ease(t, 42)}
              />
            </svg>
          </div>
        ) : (
          ['恢复步骤', '保留期限', '移动笔记'].map((line, i) => (
            <div
              key={i}
              style={{
                ...at(62, 69 + 152 * i),
                width: 720,
                height: 115,
                ...center,
                fontSize: 55,
                border: '4px dashed #b3a383',
                borderRadius: 15,
                fontWeight: 750,
                color: i === 1 ? red : ink,
                background: i === 1 && !gone ? '#ffe3ac' : 'transparent',
                opacity: i === 1 && gone ? 1 - ease(t, 30) : 1,
              }}
            >
              {i === 1 && b === 0 ? '？' : line}
            </div>
          ))
        )}
        {gone && (
          <div style={{...at(220, 241), fontSize: 55, color: red, opacity: ease(t - 28)}}>没有这段原文</div>
        )}
        {!lens && !gone && (
          <div style={{...at(-40, 205 + shift * 152), height: 12, width: 940, background: red}} />
        )}
      </div>
    </>
  );
}

function CloseUp({s, b, t}) {
  const [label, main, foot] = {
    1: [
      ['第 1 名', '恢复', ''],
      ['误删的笔记', '几天还能恢复？', ''],
      ['误删已有一阵子', '明天再恢复？', '还来得及吗？'],
      ['知笺使用说明', '倒回搜索那一刻', ''],
    ],
    4: [
      null,
      null,
      null,
      null,
      ['未满 30 天', '已满 29 天', '今天'],
      ['到期自动清除', '已满 30 天', '再等 1 天'],
    ],
    8: [
      ['自己的知识库', '10 个常问问题', ''],
      ['逐题标出必要原文', 'K = 1　 2　 5', ''],
      ['同一批问题', '证据齐了吗？', '再比原文长度'],
      ['置顶评论', '复算代码', ''],
      ['你的知识库', '哪句话差一名？', ''],
    ],
  }[s][b];
  const dark = s === 1 || s === 8;
  const calendar = s === 4;
  return (
    <AbsoluteFill
      style={{
        ...center,
        flexDirection: 'column',
        height: 1170,
        top: -60,
        color: dark ? paper : ink,
        background: dark ? 'radial-gradient(ellipse at 38% 30%,#176660,#052e30 82%)' : 'transparent',
      }}
    >
      <div style={{fontSize: 55, letterSpacing: 5, fontWeight: 600, marginBottom: 45}}>{label}</div>
      <div
        style={{
          ...center,
          fontSize: main.length > 9 ? 123 : 156,
          fontWeight: 900,
          letterSpacing: -3,
          transform:
            'perspective(1600px) rotateX(' +
            (calendar ? 78 : 18) * (1 - ease(t)) +
            'deg) translateY(' +
            (1 - ease(t)) * 42 +
            'px)',
          ...(calendar || (s === 1 && b === 0)
            ? {...relief, padding: '25px 98px', color: calendar && b === 5 ? red : ink}
            : {}),
          ...(s === 1 && b === 0
            ? {transform: 'scale(' + (1 - 0.08 * Math.exp(-(((t - 25) / 4) ** 2))) + ')'}
            : {}),
        }}
      >
        {main}
      </div>
      <div
        style={{
          height: 114,
          fontSize: 63,
          color: dark ? '#ffce76' : red,
          marginTop: 45,
          fontWeight: 750,
          opacity: ease(t - 10),
        }}
      >
        {foot}
      </div>
      {s === 1 &&
        b === 3 &&
        [54, 55, 52, 53, 51, 56].map((id, i) => (
          <div
            key={id}
            style={{
              ...at(422 + i * 185, 713),
              ...center,
              ...relief,
              width: 155,
              height: 96,
              fontSize: 44,
              fontWeight: 800,
              color: ink,
              transform: 'translateX(' + (1 - ease(t - (5 - i) * 4, 28)) * 1400 + 'px) rotate(-4deg)',
            }}
          >
            #{id}
          </div>
        ))}
      {s === 8 &&
        b === 0 &&
        Array.from({length: 10}, (_, i) => (
          <div
            key={i}
            style={{
              ...at(330 + i * 128, 680),
              ...relief,
              ...center,
              width: 105,
              height: 123,
              color: ink,
              fontSize: 52,
              transform: 'translateY(' + (1 - ease(t - i * 4)) * 580 + 'px)',
            }}
          >
            {i + 1}
          </div>
        ))}
      {s === 8 &&
        b === 1 &&
        [0, 1, 2].map((i) => (
          <div
            key={i}
            style={{
              ...at(879 + i * 239, 696),
              height: 12,
              width: 120,
              background: '#ffbd63',
              opacity: ease(t - 58 - i * 22),
            }}
          />
        ))}
      {s === 8 && b === 4 && (
        <div style={{...at(350, 699), width: 1220 * ease(t, 35), height: 11, background: '#fb613b'}} />
      )}
    </AbsoluteFill>
  );
}

export default function Film() {
  const frame = useCurrentFrame();
  const shot = timeline.shots.findLast((x) => frame >= x.start);
  const s = shot.id,
    f = frame - shot.start,
    events = anchors[s];
  const cues = [events.beat0, events.beat1, events.beat2, events.beat3, events.beat4, events.beat5];
  const b = cues.findLastIndex((x) => x <= f),
    t = f - cues[b];
  const Component =
    s === 2 || s === 6 || (s === 4 && b < 2) || (s === 5 && b === 0)
      ? Drawer
      : s === 3 || (s === 4 && b < 4)
        ? Page
        : s === 5
          ? Measure
          : s === 7
            ? Diagnose
            : CloseUp;
  return (
    <AbsoluteFill
      style={{
        background: 'radial-gradient(ellipse at 30% 35%,#fffdf1,#eddfc1)',
        fontFamily: 'PingFang SC, sans-serif',
        color: ink,
      }}
    >
      <AbsoluteFill style={{transform: 'scale(' + (1 + (0.035 * f) / shot.length) + ') translateY(-34px)'}}>
        <Component {...{s, b, t, f}} />
      </AbsoluteFill>
      <div style={{...at(0, 913), width: '100%', ...center}}>
        <div
          style={{
            background: '#05292bf5',
            color: '#fffdf4',
            padding: '14px 42px',
            fontSize: 54,
            borderRadius: 16,
            fontWeight: 600,
          }}
        >
          {shot.lines[b]}
        </div>
      </div>
    </AbsoluteFill>
  );
}
