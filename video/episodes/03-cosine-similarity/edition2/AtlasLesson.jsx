import React from 'react';
import {CosineLesson} from '../scenes/FullLesson';
import {AtlasFrame} from './AtlasFrame';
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

export function AtlasLesson() {
  return <CosineLesson Frame={AtlasFrame} views={views}/>;
}
