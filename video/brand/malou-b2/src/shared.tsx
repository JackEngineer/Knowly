import React, {useEffect, useState} from 'react';
import {Img, staticFile, useCurrentFrame, useDelayRender, useVideoConfig} from 'remotion';
import cycles from './avatar-cycles.json';

// 两版片头共用的核心文案、时长与素材；差异只体现在字体造型、字重层次、
// 排版节奏、动效气质与视觉氛围上。
export const brandName = '吗喽小李';
export const greeting = '大家好，我是吗喽小李';
export const introFrames = 144;
export const introFps = 24;
export const audioStartFrame = 30;

export const avatarSheets = Object.entries(cycles).map(([name, frames]) => ({
  name,
  src: staticFile(`avatar-loops/${name}.png`),
  frames,
  columns: Math.max(...frames) + 1,
}));

export type FontSpec = {
  family: string;
  /** 缺省表示使用系统已安装字体，不随工程分发 */
  src?: string;
  format?: string;
  weight: number;
};

export const FontFaces: React.FC<{fonts: FontSpec[]}> = ({fonts}) => (
  <style>
    {fonts
      .filter((f) => f.src)
      .map(
        (f) =>
          `@font-face{font-family:"${f.family}";src:url('${f.src}')${f.format ? ` format('${f.format}')` : ''};font-weight:${f.weight};font-style:normal}`,
      )
      .join('')}
  </style>
);

export const useIntroAssets = (fonts: FontSpec[]) => {
  const {delayRender, continueRender, cancelRender} = useDelayRender();
  const [handle] = useState(() => delayRender('加载片头字体与动作头像'));
  useEffect(() => {
    const fontJobs = fonts.map(async (f) => {
      const loaded = await document.fonts.load(`${f.weight} 120px "${f.family}"`, brandName);
      if (f.src && loaded.length === 0) throw new Error(`字体未加载：${f.family}`);
    });
    const imageJobs = avatarSheets.map(({src}) => {
      const image = new Image();
      image.src = src;
      return image.decode();
    });
    Promise.all([...fontJobs, ...imageJobs])
      .then(() => continueRender(handle))
      .catch(cancelRender);
    // 字体清单在单次渲染内固定，无需列入依赖。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handle, continueRender, cancelRender]);
};

export type PatternProps = {
  /** 整体倾斜角度，负值表示左低右高 */
  angle: number;
  /** 文字向左、头像向右的滚动速度，单位像素/秒 */
  speed: number;
  rows: number;
  textFamily: string;
  textWeight: number;
  textSize: number;
  tracking: number;
  nameGap: number;
  rowGap: number;
  strokeWidth: number;
  strokeColor: string;
  avatarSize: number;
  avatarStride: number;
  avatarRadius: number;
  avatarBorder?: string;
  avatarFill?: string;
  avatarShadow?: string;
  avatarOpacity: number;
  /** 动作头像每秒步进帧数 */
  tickRate?: number;
};

export const Pattern: React.FC<PatternProps> = (p) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const distance = (frame * p.speed) / fps;
  const tick = Math.floor((frame * (p.tickRate ?? 8)) / fps);
  const textStride = brandName.length * (p.textSize + p.tracking) + p.nameGap;
  const avatarRepeat = p.avatarStride * avatarSheets.length;
  return (
    <div
      style={{
        position: 'absolute',
        inset: -600,
        transform: `rotate(${p.angle}deg)`,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: p.rowGap,
        overflow: 'hidden',
      }}
    >
      {Array.from({length: p.rows}, (_, row) => {
        const textX = -((distance + (row * textStride) / 2) % textStride);
        const avatarX = ((distance + (row * p.avatarStride) / 2) % avatarRepeat) - avatarRepeat;
        return (
          <React.Fragment key={row}>
            <div
              style={{
                display: 'flex',
                flex: 'none',
                gap: p.nameGap,
                whiteSpace: 'nowrap',
                fontFamily: p.textFamily,
                fontWeight: p.textWeight,
                fontSize: p.textSize,
                letterSpacing: p.tracking,
                lineHeight: 1,
                color: 'transparent',
                WebkitTextStroke: `${p.strokeWidth}px ${p.strokeColor}`,
                transform: `translateX(${textX}px)`,
              }}
            >
              {Array.from({length: 6}, (_, i) => (
                <span key={i} style={{flex: 'none'}}>
                  {brandName}
                </span>
              ))}
            </div>
            <div
              style={{
                display: 'flex',
                flex: 'none',
                gap: p.avatarStride - p.avatarSize,
                opacity: p.avatarOpacity,
                transform: `translateX(${avatarX}px)`,
              }}
            >
              {Array.from({length: 14}, (_, i) => {
                const action = (i + row) % avatarSheets.length;
                const {src, frames, columns} = avatarSheets[action];
                const cell = frames[(tick + action * 2 + row) % frames.length];
                return (
                  <span
                    key={i}
                    style={{
                      flex: `0 0 ${p.avatarSize}px`,
                      height: p.avatarSize,
                      boxSizing: 'border-box',
                      borderRadius: p.avatarRadius,
                      overflow: 'hidden',
                      border: p.avatarBorder ?? 'none',
                      background: p.avatarFill ?? 'transparent',
                      boxShadow: p.avatarShadow,
                    }}
                  >
                    <span
                      style={{
                        display: 'block',
                        width: '100%',
                        height: '100%',
                        backgroundImage: `url('${src}')`,
                        backgroundSize: `${columns * 100}% 100%`,
                        backgroundPosition: `${(cell * 100) / (columns - 1)}% 0`,
                        backgroundRepeat: 'no-repeat',
                        imageRendering: 'pixelated',
                      }}
                    />
                  </span>
                );
              })}
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
};

type TypingAvatarProps = {
  width: number;
  frameRate?: number;
  radius?: number;
  border?: string;
  shadow?: string;
  background?: string;
  /** 强制外框为正方形，帧图按宽度适配并在框内垂直居中，用于正圆徽章 */
  square?: boolean;
};

/** 前景头像：使用用户原头像制作的敲键盘循环帧图，共 16 帧 */
export const TypingAvatar: React.FC<TypingAvatarProps> = ({
  width,
  frameRate = 10,
  radius = 0,
  border = 'none',
  shadow,
  background = '#fff5db',
  square = false,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const index = Math.floor((frame * frameRate) / fps) % 16;
  const imageHeight = (width * 228) / 250;
  const boxHeight = square ? width : imageHeight;
  return (
    <div
      style={{
        flex: 'none',
        width,
        height: boxHeight,
        boxSizing: 'border-box',
        overflow: 'hidden',
        borderRadius: radius,
        border,
        boxShadow: shadow,
        background,
      }}
    >
      <Img
        src={staticFile('typing-avatar-frames.png')}
        style={{
          display: 'block',
          width: width * 16,
          height: imageHeight,
          transform: `translate(${-(width * index)}px, ${(boxHeight - imageHeight) / 2}px)`,
        }}
      />
    </div>
  );
};
