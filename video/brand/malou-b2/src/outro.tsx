import React from 'react';
import {AbsoluteFill, Audio, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {FontFaces, useIntroAssets} from './shared';
import {Icon} from './outroIcons';
import {
  Background,
  BrandGroup,
  CTA_ITEMS,
  SCRIM_LEAD,
  SCRIM_HEIGHT,
  Scrim,
  avatarSize,
  brightBlue,
  capsuleFontSize,
  capsuleBorder,
  capsulePadY,
  capsuleStyle,
  ctaGap,
  ctaPadX,
  captionFontSize,
  fonts,
  iconGap,
  iconSize,
  ring,
  rowGap,
} from './outroProposal';

// 通用片尾（按 B2 规范）：布局采用方案 A「三层居中」，加一条口播字幕，
// 三个按钮先是可点态，鼠标指针依次点「收藏 / 关注 / 赞」，
// 被点中的按钮才显示黄色胶囊，点击瞬间对齐口播起音。
//
// 数值体系：除字号外，所有尺寸、描边、间距、留白均为 8 像素的整数倍。
// 动效纪律：沿用片头唯一一条 spring（阻尼 16 / 刚度 140 / 质量 0.8），
// 缩放 0.88 → 1 配合 4 帧淡入；入场完成后前景完全静止，
// 只有背景滚动和头像敲键盘持续运动。
//
// 入场事件（5 个）：品牌组 + 字幕第 1 行 + 三个按钮的可点态同时入场 →
// 字幕换第 2 行 → 点「收藏」→ 点「关注」→ 点「赞」→ 感谢胶囊。
// 按钮点击与鼠标指针是主公确认的偏离：片头只有 2 个入场事件；
// 但按钮可点态已在第 24 帧就位，点击只是按下与抬起，画面没有空白等待。
export const outroFrames = 240;
export const outroFps = 24;
/** 音频起点：与片头第 30 帧的节奏接近，留 1 秒纯背景 */
export const outroAudioStart = 24;

const clamp = {extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const};
const springConfig = {damping: 16, stiffness: 140, mass: 0.8};

// 布局（8 像素网格）。前景总高 620，顶边 648，底边 1268，垂直中心 958（偏离 -2px）。
// 字幕墨迹高 44px（含 4px 描边），在 56px 高的容器内居中，因此容器顶边比墨迹顶边高 8px。
const groupTop = 648; // 81 × 8
const ctaTop = groupTop + avatarSize + rowGap; // 904
const thanksTop = ctaTop + 104 + rowGap; // 1056
const captionTop = 1216; // 152 × 8；字幕墨迹顶边 1224，与感谢胶囊外框底边 1160 相距 64px
/** 字幕单行容器高度，与布局稿的 captionLineHeight 一致 */
const captionHeight = 56;

// 音画对齐点：由 测量/片尾音画对齐.md 的实测语音段换算到片尾时间轴
// （片尾时间轴帧号 = outroAudioStart + 音频时间 × 24）
export const HIT = {
  /** 段 1「如果各位看官老爷们喜欢这个视频的话」起音 0.005s → 帧 24.1 */
  group: 24,
  /** 字幕第 1 行与品牌组同时入场 */
  caption1: 24,
  /** 段 2「那就点个收藏关注赞吧」起音 3.830s → 帧 115.9 */
  caption2: 116,
  /** 「收藏」声母起点 4.66s → 帧 135.8 */
  star: 136,
  /** 「关注」声母起点 5.21s → 帧 149.0 */
  follow: 149,
  /** 「赞」声母起点 5.60s → 帧 158.4 */
  like: 158,
  /** 段 3「小李不甚感激」起音 6.415s → 帧 178.0 */
  thanks: 178,
  /** 语音结束 7.800s → 帧 211.2 */
  speechEnd: 211,
};
const ctaHitFrames = [HIT.star, HIT.follow, HIT.like];

/**
 * 字幕文案：感谢语已在胶囊上，字幕不重复。
 * 不加句末标点：全角逗号占一个字宽但墨迹只在左下角，会让字幕墨迹中心偏左约 11px。
 */
const CAPTIONS = ['如果各位看官老爷们喜欢这个视频的话', '那就点个收藏关注赞吧'];

/** 品牌组：与片头完全一致，第 24 帧入场 */
const AnimatedBrandGroup: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: f - HIT.group, fps, config: springConfig});
  const opacity = interpolate(f, [HIT.group, HIT.group + 4], [0, 1], clamp);
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        opacity,
        transform: `scale(${0.88 + 0.12 * s})`,
        transformOrigin: `50% ${groupTop + avatarSize / 2}px`,
      }}
    >
      <BrandGroup top={groupTop} />
    </div>
  );
};

// 按钮行：先与品牌组同时淡入为「可点态」，口播念到哪个词就「点」哪个，
// 被点中的按钮才显示黄色胶囊。
//
// 可点态与胶囊态同尺寸、同位置、同字距，只有明度与饱和度不同，
// 因此点击过程不产生任何位移或重排。
//
// 点击的三个动作（全部只用同一条 spring 与线性淡入，不新增缓动）：
//   1. 按下：命中前 3 帧，缩放 1 → 0.94，底色与描边同时提亮（手指按下）
//   2. 抬起：命中帧起，胶囊 4 帧淡入，缩放用 spring 从 0.94 回到 1（松手回弹）
//   3. 水波：命中帧起 8 帧，白色描边环外扩 16% 并淡出（点击反馈）

/** 可点态底色：深蓝半透明；按下时提高不透明度，模拟按压反馈 */
const idleFill = '6,26,92';
const idleFillAlpha = 0.38;
const pressedFillAlpha = 0.62;
/** 可点态描边：亮白，按下时到纯白 */
const idleBorderAlpha = 0.85;
const pressedBorderAlpha = 1;
/** 可点态字与图标：接近纯白，保证「可点」而不是「禁用」 */
const idleTextAlpha = 0.92;

/** 按下提前量（帧）：约 125 ms，足够被看见又不拖慢口播 */
const pressLead = 3;
/** 按下深度：缩放 1 → 0.94 */
const pressDepth = 0.06;
/** 水波：时长（帧）、最大外扩、描边宽度 */
const rippleFrames = 8;
const rippleScale = 1.16;
const rippleBorder = 6;

const AnimatedCtaRow: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  // 整行可点态与品牌组同时入场（1 个入场事件）
  const rowSpring = spring({frame: f - HIT.group, fps, config: springConfig});
  const rowOpacity = interpolate(f, [HIT.group, HIT.group + 4], [0, 1], clamp);
  const rowScale = 0.88 + 0.12 * rowSpring;
  return (
    <div
      style={{
        position: 'absolute',
        top: ctaTop,
        left: 0,
        right: 0,
        display: 'flex',
        justifyContent: 'center',
        gap: ctaGap,
        opacity: rowOpacity,
        transform: `scale(${rowScale})`,
        transformOrigin: '50% 50%',
      }}
    >
      {CTA_ITEMS.map(({label, icon, nudge}, i) => {
        const hit = ctaHitFrames[i];
        // 按下进度：命中前 3 帧 0 → 1
        const press = interpolate(f, [hit - pressLead, hit], [0, 1], clamp);
        // 抬起：命中帧起 spring 回到 1
        const litSpring = spring({frame: f - hit, fps, config: springConfig});
        const litOpacity = interpolate(f, [hit, hit + 4], [0, 1], clamp);
        // 缩放：按下阶段线性下压，命中后由 spring 回弹，两段在命中帧连续。
        // 缩放挂在两个图层各自身上（而不是外层容器）：静止态的 DOM 与布局稿一致，
        // 实测外层容器挂 transform 会让图标与文字间隙的栅格化漂 1px。
        const scale = f < hit ? 1 - pressDepth * press : 1 - pressDepth + pressDepth * litSpring;
        // 水波：命中帧起 8 帧
        const ripple = interpolate(f, [hit, hit + rippleFrames], [0, 1], clamp);
        const inner: React.CSSProperties = {
          ...capsuleStyle,
          padding: `${capsulePadY}px ${ctaPadX}px`,
          display: 'flex',
          alignItems: 'center',
          gap: iconGap,
          gridArea: '1 / 1',
        };
        const fillAlpha = idleFillAlpha + (pressedFillAlpha - idleFillAlpha) * press;
        const borderAlpha = idleBorderAlpha + (pressedBorderAlpha - idleBorderAlpha) * press;
        return (
          // 两层叠放：下层可点态、上层胶囊。胶囊完全透明时可点态可见，
          // 完全不透明后恰好覆盖可点态，中间 4 帧是交叉淡入，不会出现整体变暗。
          <div key={label} style={{display: 'grid', position: 'relative'}}>
            <div
              style={{
                ...inner,
                background: `rgba(${idleFill},${fillAlpha.toFixed(3)})`,
                border: `${capsuleBorder}px solid rgba(255,255,255,${borderAlpha.toFixed(3)})`,
                color: `rgba(255,255,255,${idleTextAlpha})`,
                boxShadow: 'none',
                transform: `scale(${scale})`,
              }}
            >
              <Icon name={icon} size={iconSize} color={`rgba(255,255,255,${idleTextAlpha})`} />
              <span style={{display: 'block', transform: `translateX(${nudge}px)`}}>{label}</span>
            </div>
            <div style={{...inner, opacity: litOpacity, transform: `scale(${scale})`}}>
              <Icon name={icon} size={iconSize} color="#12306e" />
              <span style={{display: 'block', transform: `translateX(${nudge}px)`}}>{label}</span>
            </div>
            {ripple > 0 && ripple < 1 ? (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: 999,
                  border: `${rippleBorder}px solid rgba(255,255,255,0.85)`,
                  opacity: 0.85 * (1 - ripple),
                  transform: `scale(${1 + (rippleScale - 1) * ripple})`,
                }}
              />
            ) : null}
          </div>
        );
      })}
    </div>
  );
};

/**
 * 鼠标指针：依次点「收藏」「关注」「赞」，点击瞬间与口播起音对齐。
 *
 * 卡通化处理：箭头加粗加宽（宽高比 0.69）、12px 深蓝粗描边、圆角连接、
 * 白色填充再叠一层同色细描边把尖角磨圆，最后加一层硬边贴纸阴影 + 一层柔和投影。
 *
 * 指针尖端（箭头顶点）落在按钮右侧内边距里、字墨底边下方 9px，
 * 指针身体向右下伸出按钮，因此三个按钮的图标与文字全程不被遮挡。
 * 位移沿用同一条 spring（带约 2.6% 过冲，像真实鼠标的轻微修正），
 * 按下时指针缩到 0.84，与按钮的按下同步。
 */
const CURSOR_HEIGHT = 128;
/** 箭头路径的原始尺寸（宽 × 高），按高度等比放大 */
const CURSOR_PATH_W = 22.5;
const CURSOR_PATH_H = 32.5;
/** 加粗加宽的卡通箭头：尖端 (0,0)，左缘垂直，右肩在 y 19.2，尾部略收 */
const CURSOR_PATH = 'M0 0 L0 27 L6.8 21 L11.2 32.5 L17.2 29.8 L12.8 19.2 L22.5 19.2 Z';
const CURSOR_UNIT = CURSOR_HEIGHT / CURSOR_PATH_H;
/** 可见描边 8px（比 B2 胶囊的 8px 白边更沉，取卡通感） */
const CURSOR_OUTLINE = 8;
/** 填充层同色细描边：把填充的尖角磨圆 */
const CURSOR_ROUND = 3;
/** 描边层实际线宽：外侧 9.5px，扣掉填充层外扩的 1.5px 后可见 8px */
const CURSOR_STROKE = 2 * (CURSOR_OUTLINE + CURSOR_ROUND);
const CURSOR_PAD = CURSOR_STROKE / CURSOR_UNIT;

/**
 * 指针尖端落点：三个按钮右侧内边距内、字墨底边下方。
 * 描边是圆角连接，会在尖端外再占 9.5px，所以落点比字墨底边低 17px、右缘外 22px 以上。
 */
const CURSOR_TIPS = [
  {x: 380, y: 998},
  {x: 673, y: 998},
  {x: 913, y: 998},
];
/** 指针起点与离场点：都在按钮行与字幕之间的空档，不压字幕、不压感谢胶囊 */
const CURSOR_START = {x: 150, y: 1040};
const CURSOR_EXIT = {x: 980, y: 1120};
/** 各段位移的起始帧：点击后下一帧立刻出发 */
const CURSOR_MOVES = [114, HIT.star + 1, HIT.follow + 1, HIT.like + 2];
/** 淡入与淡出 */
const CURSOR_IN = 108;
const CURSOR_OUT = 162;
const CURSOR_OUT_END = 170;
/** 按下时指针的缩放 */
const CURSOR_PRESS_SCALE = 0.84;

const Cursor: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const targets = [CURSOR_TIPS[0], CURSOR_TIPS[1], CURSOR_TIPS[2], CURSOR_EXIT];
  const froms = [CURSOR_START, CURSOR_TIPS[0], CURSOR_TIPS[1], CURSOR_TIPS[2]];
  // 逐段累加：前一段已收敛后，后一段才从当前位置出发
  let x = CURSOR_START.x;
  let y = CURSOR_START.y;
  for (let i = 0; i < CURSOR_MOVES.length; i++) {
    const k = spring({frame: f - CURSOR_MOVES[i], fps, config: springConfig});
    x += (targets[i].x - froms[i].x) * k;
    y += (targets[i].y - froms[i].y) * k;
  }
  const opacity =
    interpolate(f, [CURSOR_IN, CURSOR_IN + 4], [0, 1], clamp) *
    interpolate(f, [CURSOR_OUT, CURSOR_OUT_END], [1, 0], clamp);
  // 按下：命中前 3 帧缩小，命中后 3 帧恢复，与按钮的按下同步
  const press = ctaHitFrames.reduce((acc, hit) => {
    const p = interpolate(f, [hit - pressLead, hit, hit + pressLead], [0, 1, 0], clamp);
    return Math.max(acc, p);
  }, 0);
  if (opacity <= 0) {
    return null;
  }
  const boxW = CURSOR_PATH_W * CURSOR_UNIT + CURSOR_STROKE;
  const boxH = CURSOR_HEIGHT + CURSOR_STROKE;
  return (
    <div
      style={{
        position: 'absolute',
        left: x - CURSOR_STROKE / 2,
        top: y - CURSOR_STROKE / 2,
        width: boxW,
        height: boxH,
        opacity,
        transform: `scale(${1 - (1 - CURSOR_PRESS_SCALE) * press})`,
        // 以箭头尖端为缩放中心，按下时指针不会离开落点
        transformOrigin: `${CURSOR_STROKE / 2}px ${CURSOR_STROKE / 2}px`,
        // 硬边贴纸阴影（卡通感）+ 柔和投影（与 B2 一致）
        filter: 'drop-shadow(0 10px 0 rgba(15,42,102,0.55)) drop-shadow(0 18px 20px rgba(4,20,70,0.35))',
        zIndex: 10,
      }}
    >
      <svg
        width={boxW}
        height={boxH}
        viewBox={`${-CURSOR_PAD / 2} ${-CURSOR_PAD / 2} ${CURSOR_PATH_W + CURSOR_PAD} ${CURSOR_PATH_H + CURSOR_PAD}`}
      >
        <path d={CURSOR_PATH} fill="none" stroke="#0f2a66" strokeWidth={CURSOR_PAD} strokeLinejoin="round" />
        <path
          d={CURSOR_PATH}
          fill="#ffffff"
          stroke="#ffffff"
          strokeWidth={CURSOR_ROUND / CURSOR_UNIT}
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};

/** 感谢胶囊：对齐段 3 起音 */
const AnimatedThanks: React.FC = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: f - HIT.thanks, fps, config: springConfig});
  const opacity = interpolate(f, [HIT.thanks, HIT.thanks + 4], [0, 1], clamp);
  return (
    <div
      style={{
        position: 'absolute',
        top: thanksTop,
        left: 0,
        right: 0,
        display: 'flex',
        justifyContent: 'center',
        opacity,
        transform: `scale(${0.88 + 0.12 * s})`,
      }}
    >
      <div style={capsuleStyle}>小李不甚感激</div>
    </div>
  );
};

/**
 * 口播字幕：固定单行位置，随语音逐句替换。
 * 第 1 行在段 1 入场，第 2 行在段 2 替换，两句位置相同，不跳动。
 */
const Caption: React.FC = () => {
  const f = useCurrentFrame();
  const line1 =
    interpolate(f, [HIT.caption1, HIT.caption1 + 4], [0, 1], clamp) *
    interpolate(f, [HIT.caption2 - 2, HIT.caption2 + 2], [1, 0], clamp);
  const line2 = interpolate(f, [HIT.caption2, HIT.caption2 + 4], [0, 1], clamp);
  const lineStyle: React.CSSProperties = {
    gridArea: '1 / 1',
    fontFamily: '"ZCOOL KuaiLe"',
    fontWeight: 400,
    fontSize: captionFontSize,
    lineHeight: 1,
    color: '#ffffff',
    whiteSpace: 'nowrap',
    textShadow: `${ring(4, '#0f2a66')}, 0 8px 16px rgba(4,20,70,0.6)`,
  };
  return (
    <div
      style={{
        position: 'absolute',
        top: captionTop,
        left: 108,
        right: 108,
        height: captionHeight,
        display: 'grid',
        placeItems: 'center',
      }}
    >
      <div style={{...lineStyle, opacity: line1}}>{CAPTIONS[0]}</div>
      <div style={{...lineStyle, opacity: line2}}>{CAPTIONS[1]}</div>
    </div>
  );
};

export const Outro: React.FC<{hideBackground?: boolean}> = ({hideBackground = false}) => {
  useIntroAssets(fonts);
  return (
    <AbsoluteFill style={{background: hideBackground ? '#000000' : 'transparent', overflow: 'visible'}}>
      <FontFaces fonts={fonts} />
      <div style={{position:'absolute',inset:'0 -320px',background:brightBlue}} />
      {hideBackground ? null : (
        <>
          <Background />
          <Scrim top={groupTop - SCRIM_LEAD} height={SCRIM_HEIGHT} />
        </>
      )}
      <AnimatedBrandGroup />
      <AnimatedCtaRow />
      <AnimatedThanks />
      <Caption />
      {/* 指针只在成片里出现；测量合成（仅前景）不含指针，避免干扰外框量取 */}
      {hideBackground ? null : <Cursor />}
      {hideBackground ? null : (
        <Sequence from={outroAudioStart}>
          <Audio src={staticFile('outro.wav')} />
        </Sequence>
      )}
    </AbsoluteFill>
  );
};
