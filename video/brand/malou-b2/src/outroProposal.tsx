import React from 'react';
import {AbsoluteFill, staticFile} from 'remotion';
import {FontFaces, Pattern, TypingAvatar, brandName, useIntroAssets} from './shared';
import {Icon, IconName} from './outroIcons';

// 片尾方案布局稿：只做静态构图，供审看后再决定动效与时长。
// 沿用方案 B2 的全部视觉规范（配色、字体、描边、数值体系、背景）。
export const fonts = [{family: 'ZCOOL KuaiLe', src: staticFile('fonts/ZCOOLKuaiLe-Regular.ttf'), weight: 400}];

// 布局常量（8 像素网格）
export const avatarSize = 208;
const avatarBorder = 8;
const groupGap = 24;
const titleSize = 152;
const titleStroke = 8;
const titleRing = 16;
export const rowGap = 48;
export const capsuleFontSize = 56;
export const capsulePadY = 16;
export const capsulePadX = 48;
export const capsuleBorder = 8;
export const ctaGap = 24;
export const captionFontSize = 40;
export const captionLineHeight = 56;

// 行动按钮：图标尺寸、图标与文字间隙、按钮横向内边距。
// 内边距取 40 而非问候胶囊的 48，是为了让三个按钮加图标后的总宽仍满足
// 「前景左右留白 ≥ 128px」；见 片尾方案说明.md 的宽度核算。
export const iconSize = 48;
export const iconGap = 16;
export const ctaPadX = 40;

// 背景常量，与片头一致
const bgTextSize = 152;
const bgTextTracking = 8;
const bgNameGap = 40;
const bgRowGap = 120;
const bgAvatarSize = 152;
const bgAvatarStride = 304;

export const brightBlue = 'radial-gradient(ellipse at 50% 38%, #3b93ff 0%, #1d66e0 44%, #0f44b4 80%, #0a2f8a 100%)';
export const scrim = 'radial-gradient(ellipse at 50% 50%, rgba(3,16,56,0.50) 0%, rgba(3,16,56,0.30) 44%, rgba(3,16,56,0) 72%)';
const nameFill = 'linear-gradient(176deg, #fffef4 10%, #fff09a 50%, #ffd644 92%)';
const nameStroke = '#ffae1f';
export const ring = (radius: number, color: string) =>
  Array.from({length: 16}, (_, i) => {
    const angle = (i * Math.PI) / 8;
    return `${(Math.cos(angle) * radius).toFixed(1)}px ${(Math.sin(angle) * radius).toFixed(1)}px 0 ${color}`;
  }).join(', ');

const bokeh = [
  {x: 120, y: 210, size: 400},
  {x: 930, y: 420, size: 280},
  {x: 200, y: 1560, size: 340},
];

export const Background: React.FC = () => (
  <>
    <Pattern
      angle={-4}
      speed={200}
      rows={8}
      textFamily='"ZCOOL KuaiLe"'
      textWeight={400}
      textSize={bgTextSize}
      tracking={bgTextTracking}
      nameGap={bgNameGap}
      rowGap={bgRowGap}
      strokeWidth={2.5}
      strokeColor="rgba(255,255,255,0.35)"
      avatarSize={bgAvatarSize}
      avatarStride={bgAvatarStride}
      avatarRadius={bgAvatarSize / 2}
      avatarFill="#fff5db"
      avatarOpacity={0.42}
    />
    {bokeh.map((b, i) => (
      <div
        key={i}
        style={{
          position: 'absolute',
          left: b.x - b.size / 2,
          top: b.y - b.size / 2,
          width: b.size,
          height: b.size,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.05) 46%, rgba(255,255,255,0) 72%)',
        }}
      />
    ))}
  </>
);
// 暗场与片头保持相同的相对关系：顶边在品牌组顶边上方 80px，高度 520px。
// 实测表明若随前景整体下移，标题附近的压暗会变弱，标题对背景的对比度会掉到 4.0 以下。
export const SCRIM_LEAD = 80;
export const SCRIM_HEIGHT = 520;

/** 品牌组：圆形头像 + 品牌名，与片头完全一致 */
export const BrandGroup: React.FC<{top: number}> = ({top}) => (
  <div
    style={{
      position: 'absolute',
      top,
      left: 0,
      right: 0,
      height: avatarSize,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: groupGap,
    }}
  >
    <TypingAvatar
      width={avatarSize}
      square
      frameRate={10}
      radius={avatarSize / 2}
      border={`${avatarBorder}px solid #ffffff`}
      shadow="0 16px 24px rgba(4,20,70,0.5)"
      background="#fff5db"
    />
    <span
      style={{
        display: 'flex',
        fontFamily: '"ZCOOL KuaiLe"',
        fontWeight: 400,
        fontSize: titleSize,
        letterSpacing: 0,
        lineHeight: 1,
        whiteSpace: 'nowrap',
        transform: 'translateY(-3.5px)',
      }}
    >
      {brandName.split('').map((ch, i) => (
        <span key={i} style={{display: 'grid'}}>
          <span
            aria-hidden="true"
            style={{
              gridArea: '1 / 1',
              color: '#0f2a66',
              textShadow: `${ring(titleRing, '#0f2a66')}, 0 16px 20px rgba(4,20,70,0.45)`,
            }}
          >
            {ch}
          </span>
          <span
            style={{
              gridArea: '1 / 1',
              color: 'transparent',
              WebkitTextStroke: `${titleStroke}px ${nameStroke}`,
              paintOrder: 'stroke fill',
              backgroundImage: nameFill,
              backgroundClip: 'text',
              WebkitBackgroundClip: 'text',
            }}
          >
            {ch}
          </span>
        </span>
      ))}
    </span>
  </div>
);

export const capsuleStyle: React.CSSProperties = {
  fontFamily: '"ZCOOL KuaiLe"',
  fontWeight: 400,
  fontSize: capsuleFontSize,
  letterSpacing: 0,
  lineHeight: 1,
  color: '#12306e',
  whiteSpace: 'nowrap',
  padding: `${capsulePadY}px ${capsulePadX}px`,
  borderRadius: 999,
  background: '#ffd24a',
  border: `${capsuleBorder}px solid #ffffff`,
  boxShadow: '0 16px 24px rgba(4,20,70,0.45)',
};

/**
 * 行动按钮：图标 + 文字。图标与文字同色，视觉上作为同一个词组。
 * nudge 为文字的横向微调（像素）：图标盒已按墨迹收紧，但文字自身的字形留白
 * 仍让三个按钮的「图标到文字」间隙差 3px，按实测值逐个补齐。
 */
export const CTA_ITEMS: {label: string; icon: IconName; nudge: number}[] = [
  {label: '收藏', icon: 'star', nudge: -2},
  {label: '关注', icon: 'follow', nudge: 0},
  {label: '赞', icon: 'like', nudge: 0},
];

const CtaRow: React.FC<{top: number}> = ({top}) => (
  <div
    style={{
      position: 'absolute',
      top,
      left: 0,
      right: 0,
      display: 'flex',
      justifyContent: 'center',
      gap: ctaGap,
    }}
  >
    {CTA_ITEMS.map(({label, icon, nudge}) => (
      <div
        key={label}
        style={{
          ...capsuleStyle,
          padding: `${capsulePadY}px ${ctaPadX}px`,
          display: 'flex',
          alignItems: 'center',
          gap: iconGap,
        }}
      >
        <Icon name={icon} size={iconSize} color="#12306e" />
        <span style={{display: 'block', transform: `translateX(${nudge}px)`}}>{label}</span>
      </div>
    ))}
  </div>
);

/** 感谢胶囊 */
const ThanksCapsule: React.FC<{top: number}> = ({top}) => (
  <div style={{position: 'absolute', top, left: 0, right: 0, display: 'flex', justifyContent: 'center'}}>
    <div style={capsuleStyle}>小李不甚感激</div>
  </div>
);

/** 口播字幕条：B2 规范里没有的元素，仅方案 B 使用 */
const CaptionBar: React.FC<{top: number; lines: string[]}> = ({top, lines}) => (
  <div
    style={{
      position: 'absolute',
      top,
      left: 108,
      right: 108,
      textAlign: 'center',
      fontFamily: '"ZCOOL KuaiLe"',
      fontWeight: 400,
      fontSize: captionFontSize,
      lineHeight: `${captionLineHeight}px`,
      color: '#ffffff',
      textShadow: '0 4px 0 #0f2a66, 0 8px 16px rgba(4,20,70,0.6)',
    }}
  >
    {lines.map((line, i) => (
      <div key={i}>{line}</div>
    ))}
  </div>
);

export const Scrim: React.FC<{top: number; height: number}> = ({top, height}) => (
  <div style={{position: 'absolute', top, left: -300, right: -300, height, background: scrim}} />
);

/**
 * 方案 A「三层居中」：品牌组、三个按钮、感谢胶囊，整体垂直居中。
 * 前景总高 512px（208 + 48 + 104 + 48 + 104），顶边 704，底边 1216。
 */
export const OutroProposalA: React.FC<{hideBackground?: boolean}> = ({hideBackground = false}) => {
  useIntroAssets(fonts);
  const groupTop = 704;
  const ctaTop = groupTop + avatarSize + rowGap; // 960
  const thanksTop = ctaTop + 104 + rowGap; // 1112
  return (
    <AbsoluteFill style={{background: hideBackground ? '#000000' : brightBlue, overflow: 'hidden'}}>
      <FontFaces fonts={fonts} />
      {hideBackground ? null : (
        <>
          <Background />
          <Scrim top={groupTop - SCRIM_LEAD} height={SCRIM_HEIGHT} />
        </>
      )}
      <BrandGroup top={groupTop} />
      <CtaRow top={ctaTop} />
      <ThanksCapsule top={thanksTop} />
    </AbsoluteFill>
  );
};

/**
 * 方案 B「沿用片头位置 + 字幕」：品牌组保持在片头的 y 780，
 * 下方依次是按钮、感谢胶囊、字幕条。底边 1452，仍在推导安全框内。
 */
export const OutroProposalB: React.FC<{hideBackground?: boolean}> = ({hideBackground = false}) => {
  useIntroAssets(fonts);
  const groupTop = 780;
  const ctaTop = groupTop + avatarSize + rowGap; // 1036
  const thanksTop = ctaTop + 104 + rowGap; // 1188
  const captionTop = thanksTop + 104 + rowGap; // 1340
  return (
    <AbsoluteFill style={{background: hideBackground ? '#000000' : brightBlue, overflow: 'hidden'}}>
      <FontFaces fonts={fonts} />
      {hideBackground ? null : (
        <>
          <Background />
          <Scrim top={groupTop - SCRIM_LEAD} height={SCRIM_HEIGHT} />
        </>
      )}
      <BrandGroup top={groupTop} />
      <CtaRow top={ctaTop} />
      <ThanksCapsule top={thanksTop} />
      <CaptionBar top={captionTop} lines={['如果各位看官老爷们喜欢这个视频的话，', '那就点个收藏关注赞吧，']} />
    </AbsoluteFill>
  );
};
