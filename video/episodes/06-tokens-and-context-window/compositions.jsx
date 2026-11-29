import React from 'react';
import {Composition, Folder} from 'remotion';
import timing from './assets/sample.json';
import BudgetSample from './scenes/BudgetSample';

export function TokenWindowCompositions() {
  return <Folder name="第06课-Token与上下文窗口">
    <Composition id="TokenWindowBudgetSample" component={BudgetSample}
      width={1080} height={1920} fps={24} durationInFrames={timing.durationInFrames}/>
  </Folder>;
}
