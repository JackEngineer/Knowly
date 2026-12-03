import React, {useLayoutEffect} from 'react';
import {Composition, registerRoot, useCurrentFrame} from 'remotion';
import {EvidenceScene} from './Scene';
import story from './story.json';

function checkLayout() {
  const stage = document.querySelector('[data-drawing]');
  const rects = [];
  const nodes = document.querySelectorAll('[data-paper-text], [data-paper-tag], [data-board-heading], [data-caption]');
  for (const node of nodes) {
    const range = document.createRange();
    range.selectNodeContents(node);
    const container = node.hasAttribute('data-caption') ? node
      : node.hasAttribute('data-board-heading') ? node.parentElement
      : node.closest('[data-paper-panel]') ?? stage;
    const bounds = container.getBoundingClientRect();
    for (const r of range.getClientRects()) {
      if (!r.width || !r.height) continue;
      if (r.left < bounds.left - 2 || r.right > bounds.right + 2 ||
          r.top < bounds.top - 2 || r.bottom > bounds.bottom + 2) {
        throw Error('文字越出画框：' + node.textContent);
      }
      for (const previous of rects) {
        const overlapX = Math.min(r.right, previous.r.right) - Math.max(r.left, previous.r.left);
        const overlapY = Math.min(r.bottom, previous.r.bottom) - Math.max(r.top, previous.r.top);
        if (previous.node !== node && overlapX > 3 && overlapY > 4) {
          throw Error('文字相叠：' + node.textContent + ' / ' + previous.node.textContent);
        }
      }
      rects.push({node, r});
    }
  }
}

function Board() {
  const frame = useCurrentFrame();
  const shot = story[Math.floor(frame / 3)];
  const step = frame % 3;
  useLayoutEffect(checkLayout, [frame]);
  return <EvidenceScene shot={shot} step={step} caption={shot.states[step].caption}
    gridFrame={frame * 10}/>;
}

registerRoot(() => <Composition id="CleaningBoard" component={Board}
  width={1080} height={1920} fps={30} durationInFrames={story.length * 3}/>);
