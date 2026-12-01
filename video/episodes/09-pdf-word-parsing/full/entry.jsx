import React from 'react';
import {registerRoot} from 'remotion';
import {Lesson09FullComposition, Lesson09NewParts} from './Composition';

function Root() {
  return <>
    <Lesson09FullComposition/>
    <Lesson09NewParts/>
  </>;
}

registerRoot(Root);
