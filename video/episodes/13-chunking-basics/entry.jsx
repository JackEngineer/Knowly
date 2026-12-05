import React, {useLayoutEffect} from 'react';
import {Composition, registerRoot, useCurrentFrame} from 'remotion';
import {ChunkingScene} from './Scene';
import story from './story.json';

function checkLayout(shot, step) {
  const drawing = document.querySelector('[data-drawing]');
  const nodes = document.querySelectorAll('[data-board-text], [data-board-heading], [data-caption]');
  const occupied = [];
  for (const node of nodes) {
    const container = node.hasAttribute('data-caption') ? node
      : node.hasAttribute('data-board-heading') ? node.parentElement
      : node.closest('[data-board-panel]') ?? drawing;
    const range = document.createRange();
    range.selectNodeContents(node);
    const bounds = container.getBoundingClientRect();
    const canvas = (drawing.contains(node) ? drawing : container).getBoundingClientRect();
    for (const rect of range.getClientRects()) {
      if (!rect.width || !rect.height) continue;
      const outside = [bounds, canvas].some(box => rect.left < box.left - 2 || rect.right > box.right + 2 ||
        rect.top < box.top - 2 || rect.bottom > box.bottom + 2);
      if (outside) throw new Error(`第 ${shot} 镜第 ${step + 1} 幅文字超出画框：${node.textContent}`);
      for (const previous of occupied) {
        if (previous.node === node) continue;
        const overlapX = Math.min(rect.right, previous.rect.right) - Math.max(rect.left, previous.rect.left);
        const overlapY = Math.min(rect.bottom, previous.rect.bottom) - Math.max(rect.top, previous.rect.top);
        if (overlapX > 3 && overlapY > 4) {
          throw new Error(`第 ${shot} 镜第 ${step + 1} 幅文字相叠：${node.textContent} / ${previous.node.textContent}`);
        }
      }
      occupied.push({node, rect});
    }
  }
}

function Board({practice}) {
  const frame = useCurrentFrame();
  const shot = story[Math.floor(frame / 3)];
  const step = frame % 3;
  useLayoutEffect(() => checkLayout(shot.id, step), [shot.id, step]);
  return <ChunkingScene shot={shot} step={step} caption={shot.states[step].caption}
    gridFrame={frame * 10} practice={practice}/>;
}

registerRoot(() => <Composition id="ChunkingBoard" component={Board}
  width={1080} height={1920} fps={30} durationInFrames={story.length * 3}
  defaultProps={{practice: []}}/>);
