import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {VariantB2} from './src/variantB2';
import {Outro} from './src/outro';

// 在更宽的舞台上重绘背景，保留原 1080 坐标系中的头像和鼠标轨迹。
const adapt = (Clip) =>
  function WideBrand() {
    return (
      <div
        style={{
          position: 'absolute',
          width: 1080,
          height: 1920,
          left: 420,
          top: -420,
          transform: 'scale(1.23)',
        }}
      >
        <Clip />
      </div>
    );
  };
const IntroWide = adapt(VariantB2);
const OutroWide = adapt(Outro);
registerRoot(() => (
  <>
    <Composition
      id="IntroWide"
      width={1920}
      height={1080}
      fps={24}
      durationInFrames={144}
      component={IntroWide}
    />
    <Composition
      id="OutroWide"
      width={1920}
      height={1080}
      fps={24}
      durationInFrames={240}
      component={OutroWide}
    />
  </>
));
