import { isRoofTemplate } from '@/features/terreni/shared/terreni-kulm';
import { ATLAS } from './atlas-index';
import type { AtlasFigure, AtlasSection, AtlasSheet } from './atlasTypes';

/** The atlas book a project template reads from (ground when none). */
export const atlasSection = (template?: string): AtlasSection =>
  isRoofTemplate(template) ? 'kulm' : 'toke';

/** The atlas page of a phase or step code, if the PDF has one. */
export const atlasSheet = (
  code: string,
  template?: string,
): AtlasSheet | undefined => ATLAS[atlasSection(template)][code];

/** The public URL of one figure. */
export const atlasFigureUrl = (
  code: string,
  fig: AtlasFigure,
  template?: string,
) =>
  `/terreni/atlas/${atlasSection(template)}/${encodeURIComponent(code)}-${fig.n}.webp`;
