import { DEFAULT_THEME } from '@mantine/core';
import type { PartnerType } from '@/interfaces';
import { PARTNER_TYPE_COLORS } from './partners';
import { brand } from './MantineTheme';

// Hex colors for places that need a raw value (SVG strokes, ring sections).
// Taken from the Mantine palette so they match badges and buttons exactly.
const shade = (name: string, index: number) =>
  DEFAULT_THEME.colors[name]?.[index] ?? '#868e96';

/**
 * One color per entity, used everywhere that entity is charted, so a reader
 * never has to re-learn it. Always shown next to a text label: amber and
 * green fall below 3:1 contrast on white (checked with the dataviz validator).
 */
export const ENTITY_COLORS = {
  partners: shade('blue', 6),
  suppliers: brand[5],
  deals: shade('violet', 6),
} as const;

/** Finance chart series: invoiced vs paid (validated as a CVD-safe pair). */
export const FINANCE_SERIES_COLORS = {
  invoiced: '#228be6',
  paid: '#0ca678',
} as const;

/** The partner type's chart colour as hex, for the bars of the partner mix. */
export const partnerTypeHex = (type: PartnerType) =>
  shade(PARTNER_TYPE_COLORS[type], 6);
