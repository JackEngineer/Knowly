import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {DepthGrid} from './episodes/03-cosine-similarity/edition2/DepthGrid';

// 由 render.py 在共享 video 工程目录编译，对齐第六课定稿的第 3895 帧。
const plate = <svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920">
  <rect width="1080" height="1920" fill="#141a19"/>
  <DepthGrid frame={3895 - 3200} fps={24} opacity={0.48}/>
</svg>;
process.stdout.write(renderToStaticMarkup(plate));
