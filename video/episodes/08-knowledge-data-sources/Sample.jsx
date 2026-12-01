import React from 'react';
import {Audio, Composition, Folder} from 'remotion';
import timing from './assets/sample-07-10/timing.json';
import source from './assets/sample-07-10/source.json';
import narration from './assets/sample-07-10/narration.m4a';
import pdfText from './assets/sample-07-10/B-文字层.png';
import pdfImage from './assets/sample-07-10/B-纯图像.png';
import PdfSourceSample from './scenes/PdfSourceSample';

// counts 是本课直接读取两份 PDF 的实测值，不是按页面内容估算。
export default function KnowlyKnowledgeDataSourcesSample() {
  return <>
    <Audio src={narration}/>
    <PdfSourceSample timing={timing} source={source} counts={{text: 21, image: 0}}
      assets={{pdfText, pdfImage}}/>
  </>;
}

// 只注册已审 07—10 镜样片；绝对帧和唯一的 DepthGrid 均由 PdfSourceSample 管理。
export function KnowledgeDataSourcesSampleComposition() {
  return <Folder name="第08课-知识数据来源">
    <Composition id="KnowlyKnowledgeDataSourcesSample" component={KnowlyKnowledgeDataSourcesSample}
      width={1080} height={1920} fps={30} durationInFrames={timing.durationInFrames}/>
  </Folder>;
}
