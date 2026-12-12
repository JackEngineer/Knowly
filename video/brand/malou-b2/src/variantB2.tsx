import React from 'react';
import {AbsoluteFill, Audio, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {FontFaces, Pattern, TypingAvatar, audioStartFrame, brandName, greeting, useIntroAssets} from './shared';

// 方案 B2「弹力圆黑 · 秩序版」：在方案 B 基础上提升专业感。
// 数值体系：除字号外，所有尺寸、描边、间距、留白均为 8 像素的整数倍。
// 动效纪律：只有一条入场曲线（spring，阻尼 16 / 刚度 140 / 质量 0.8），
// 两个入场事件——标题组对齐「大家好」起音，问候胶囊对齐「我是吗喽小李」起音；
// 入场完成后前景完全静止，背景滚动降速，光斑静止。
const fonts = [{family: 'ZCOOL KuaiLe', src: staticFile('fonts/ZCOOLKuaiLe-Regular.ttf'), weight: 400}];
const clamp = {extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const};

// 布局常量（8 像素网格）
const avatarSize = 208; // 26 × 8
const avatarBorder = 8;
const groupGap = 24; // 3 × 8
const titleSize = 152; // 19 × 8
const titleStroke = 8;
const titleRing = 16; // 2 × 8
const capsuleGap = 48; // 6 × 8
const capsuleFontSize = 56; // 7 × 8
const capsulePadY = 16; // 2 × 8
const capsulePadX = 48; // 6 × 8
const capsuleBorder = 8;
const groupTop = 780; // 头像顶边；前景整体垂直居中于 960
const capsuleTop = groupTop + avatarSize + capsuleGap; // 1036

// 背景常量（8 像素网格）
const bgTextSize = 152;
const bgTextTracking = 8;
const bgNameGap = 40; // 5 × 8
const bgRowGap = 120; // 15 × 8
const bgAvatarSize = 152; // 19 × 8
const bgAvatarStride = 304; // 38 × 8

// 音画对齐点（由 测量/音画对齐.md 的语音段换算到片头时间轴）
const titleHitFrame = 30; // 「大家好」起音
const capsuleHitFrame = 55; // 「我是吗喽小李」起音

const springConfig = {damping: 16, stiffness: 140, mass: 0.8};
// 标题墨迹中心相对行框中心的偏移，实测后校正，使墨迹中心与头像中心重合
const titleOpticalShift = -3.5;

const brightBlue = 'radial-gradient(ellipse at 50% 38%, #3b93ff 0%, #1d66e0 44%, #0f44b4 80%, #0a2f8a 100%)';
const scrim = 'radial-gradient(ellipse at 50% 50%, rgba(3,16,56,0.50) 0%, rgba(3,16,56,0.30) 44%, rgba(3,16,56,0) 72%)';
const nameFill = 'linear-gradient(176deg, #fffef4 10%, #fff09a 50%, #ffd644 92%)';
const nameStroke = '#ffae1f';
const ring = (radius: number, color: string) =>
  Array.from({length: 16}, (_, i) => {
    const angle = (i * Math.PI) / 8;
    return `${(Math.cos(angle) * radius).toFixed(1)}px ${(Math.sin(angle) * radius).toFixed(1)}px 0 ${color}`;
  }).join(', ');

// 静止光斑：只提供氛围，不参与运动
const bokeh = [
  {x: 120, y: 210, size: 400},
  {x: 930, y: 420, size: 280},
  {x: 200, y: 1560, size: 340},
];

export const VariantB2: React.FC<{hideBackground?: boolean}> = ({hideBackground = false}) => {
  useIntroAssets(fonts);
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();

  const titleIn = spring({frame: f - titleHitFrame, fps, config: springConfig});
  const titleOpacity = interpolate(f, [titleHitFrame, titleHitFrame + 4], [0, 1], clamp);
  const capsuleIn = spring({frame: f - capsuleHitFrame, fps, config: springConfig});
  const capsuleOpacity = interpolate(f, [capsuleHitFrame, capsuleHitFrame + 4], [0, 1], clamp);

  return (
    <AbsoluteFill style={{background: hideBackground ? '#000000' : 'transparent', overflow: 'visible'}}>
      <FontFaces fonts={fonts} />
      <div style={{position:'absolute',inset:'0 -320px',background:brightBlue}} />
      {hideBackground ? null : (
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
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.05) 46%, rgba(255,255,255,0) 72%)',
              }}
            />
          ))}
          <div style={{position: 'absolute', top: 700, left: -300, right: -300, height: 520, background: scrim}} />
        </>
      )}

      <div
        style={{
          position: 'absolute',
          top: groupTop,
          left: 0,
          right: 0,
          height: avatarSize,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: groupGap,
          opacity: titleOpacity,
          transform: `scale(${0.88 + 0.12 * titleIn})`,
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
            transform: `translateY(${titleOpticalShift}px)`,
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

      <div
        style={{
          position: 'absolute',
          top: capsuleTop,
          left: 0,
          right: 0,
          display: 'flex',
          justifyContent: 'center',
          opacity: capsuleOpacity,
          transform: `scale(${0.88 + 0.12 * capsuleIn})`,
        }}
      >
        <div
          style={{
            fontFamily: '"ZCOOL KuaiLe"',
            fontWeight: 400,
            fontSize: capsuleFontSize,
            letterSpacing: 0,
            color: '#12306e',
            whiteSpace: 'nowrap',
            padding: `${capsulePadY}px ${capsulePadX}px`,
            borderRadius: 999,
            background: '#ffd24a',
            border: `${capsuleBorder}px solid #ffffff`,
            boxShadow: '0 16px 24px rgba(4,20,70,0.45)',
          }}
        >
          {greeting}
        </div>
      </div>

      <Sequence from={audioStartFrame}>
        <Audio src={staticFile('intro.wav')} />
      </Sequence>
    </AbsoluteFill>
  );
};
