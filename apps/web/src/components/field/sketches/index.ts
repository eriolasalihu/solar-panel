import type { ComponentType } from 'react';
import { FieldPhaseKey } from '@/interfaces';
import HandoverSketch from './HandoverSketch';
import InvertersSketch from './InvertersSketch';
import OfficeSketch from './OfficeSketch';
import PanelsSketch from './PanelsSketch';
import PilesSketch from './PilesSketch';
import SiteSketch from './SiteSketch';
import StructureSketch from './StructureSketch';
import SurveySketch from './SurveySketch';
import TestingSketch from './TestingSketch';
import TrenchesSketch from './TrenchesSketch';
import type { SketchProps } from './palette';

/** One flat illustration per field phase (the PDF's style). */
export const PHASE_SKETCHES: Record<
  FieldPhaseKey,
  ComponentType<SketchProps>
> = {
  [FieldPhaseKey.OFFICE]: OfficeSketch,
  [FieldPhaseKey.SURVEY]: SurveySketch,
  [FieldPhaseKey.SITE]: SiteSketch,
  [FieldPhaseKey.PILES]: PilesSketch,
  [FieldPhaseKey.STRUCTURE]: StructureSketch,
  [FieldPhaseKey.TRENCHES]: TrenchesSketch,
  [FieldPhaseKey.PANELS]: PanelsSketch,
  [FieldPhaseKey.INVERTERS]: InvertersSketch,
  [FieldPhaseKey.TESTING]: TestingSketch,
  [FieldPhaseKey.HANDOVER]: HandoverSketch,
};
