import React from 'react';
import {CosineLesson} from '../scenes/FullLesson';
import {AtlasFrame, BaseFrame, DepthFrame, GridFrame} from './AtlasFrame';
import {ArchiveOpening} from './ArchiveOpening';
import {AngleDial} from './AngleDial';
import {GeometryLab, UnitLab} from './GeometryLab';
import {LibraryPlan} from './LibraryPlan';
import {RankLab} from './RankLab';
import {ScoreScales} from './ScoreScales';

const views = {
  1: ArchiveOpening, 3: LibraryPlan, 4: LibraryPlan, 5: LibraryPlan,
  6: AngleDial, 8: UnitLab, 9: GeometryLab,
  12: ScoreScales, 13: RankLab, 14: RankLab,
};

export function AtlasLesson({blackGrid = false}) {
  return <CosineLesson Frame={blackGrid ? GridFrame : AtlasFrame} views={views}/>;
}

export function DepthLesson({baseOnly = false}) {
  return <CosineLesson Frame={baseOnly ? BaseFrame : DepthFrame} views={views}/>;
}
