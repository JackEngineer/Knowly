import React from 'react';

/**
 * 行动按钮图标：收藏 / 关注 / 赞。
 *
 * 路径取自 Google Material Icons（Apache License 2.0）实心 24px 版本，
 * 三个图标同属一套，造型语言一致。原始 SVG 存放在 assets/icons/，
 * 许可证全文存放在 assets/icons/LICENSE。
 *
 * 统一处理：
 * - 同一描边圆角（roundJoin），把星形尖角、加号直角、人形方角统一成同一圆角半径，
 *   与站酷快乐体的圆润笔画一致；
 * - OPTICAL 中的缩放与偏移来自对实际渲染像素的量取（见 测量/icon_measure.py），
 *   使三个图标的视觉尺寸与墨迹重量接近，而不是简单等比放大；
 * - 图标盒按墨迹外框收紧（INK），使「图标到文字」的间隙在三个按钮上完全一致，
 *   不受各图标墨迹宽度差异影响。
 */
export const iconRoundJoin = 1.4;

const PATHS = {
  /** 收藏：星形 */
  star: 'M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z',
  /** 关注：人形加号 */
  follow:
    'M15 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm-9-2V7H4v3H1v2h3v3h2v-3h3v-2H6zm9 4c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z',
  /** 赞：心形 */
  like: 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z',
} as const;

export type IconName = keyof typeof PATHS;

type Optical = {
  scale: number;
  dx: number;
  dy: number;
  /** 归一化后墨迹外框（24 网格坐标），图标盒按此收紧 */
  ink: {x0: number; y0: number; x1: number; y1: number};
};

/**
 * 光学归一化参数：在 24 网格坐标系内，把各图标墨迹缩放到同一视觉尺寸
 * （外框几何均值），按墨迹面积做温和重量补偿，并把墨迹中心移到网格中心。
 * 数值由 测量/icon_measure.py 对实际渲染像素量取后写入，改动图标或圆角后需重算。
 */
export const OPTICAL: Record<IconName, Optical> = {
  star: {scale: 1.0224, dx: 0, dy: 0.4907, ink: {x0: 1.081, y0: 1.572, x1: 22.919, y1: 22.428}},
  follow: {scale: 1.0256, dx: 0, dy: 0, ink: {x0: 0, y0: 3.077, x1: 24, y1: 20.923}},
  like: {scale: 0.9613, dx: 0, dy: -0.1442, ink: {x0: 1.734, y0: 2.512, x1: 22.266, y1: 21.488}},
};

export const Icon: React.FC<{
  name: IconName;
  /**
   * 图标视觉尺寸（像素），定义为墨迹外框的几何均值 sqrt(宽×高)。
   * 三个图标传同一个值即可得到一致的视觉大小；图标盒按墨迹外框收紧，
   * 因此「图标到文字」的间隙在三个按钮上完全相同。
   */
  size: number;
  color: string;
  /** 关闭光学归一化与墨迹收紧，仅用于测量原始路径 */
  raw?: boolean;
}> = ({name, size, color, raw = false}) => {
  const o = OPTICAL[name];
  const inkW = o.ink.x1 - o.ink.x0;
  const inkH = o.ink.y1 - o.ink.y0;
  const geo = Math.sqrt(inkW * inkH);
  // raw：24 网格铺满 size；否则让墨迹几何均值等于 size
  const unit = raw ? size / 24 : size / geo;
  const boxW = raw ? size : inkW * unit;
  const boxH = raw ? size : inkH * unit;
  const offX = raw ? 0 : -o.ink.x0 * unit;
  const offY = raw ? 0 : -o.ink.y0 * unit;
  const scale = raw ? 1 : o.scale;
  const dx = raw ? 0 : o.dx;
  const dy = raw ? 0 : o.dy;
  return (
    <div
      style={{
        position: 'relative',
        flex: 'none',
        width: boxW,
        height: boxH,
      }}
      data-icon={name}
    >
      <svg
        width={24 * unit}
        height={24 * unit}
        viewBox="0 0 24 24"
        style={{
          position: 'absolute',
          left: offX,
          top: offY,
          display: 'block',
          overflow: 'visible',
        }}
        aria-hidden="true"
      >
        <g transform={`translate(${12 + dx} ${12 + dy}) scale(${scale}) translate(-12 -12)`}>
          <path d={PATHS[name]} fill={color} stroke={color} strokeWidth={iconRoundJoin} strokeLinejoin="round" />
        </g>
      </svg>
    </div>
  );
};
