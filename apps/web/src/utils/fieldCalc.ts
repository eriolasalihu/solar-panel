import type { FieldLayoutBlock } from '@/interfaces';

// The field calculations from the client's PDF ("Llogaritjet e terrenit",
// p.14) as plain functions: degrees and metres in, unrounded numbers out.
// The screens round what they show.
//
// The PDF's example, Prishtinë (42.6°), two vertical panels (L = 4.6 m),
// tilt β = 25°:
//   α = winterSunAngle(42.6)        ≈ 23.95°  ("≈ 24°")
//   H = tableHeight(4.6, 25)        ≈ 1.94 m
//   D = shadowLength(1.94, 23.95)   ≈ 4.38 m  ("≈ 4.4 m")
//   P = pitch(4.6, 25, 23.95)       ≈ 8.55 m  ("≈ 8.5 m")
//   GCR = gcr(4.6, 8.55)            ≈ 0.54

const RAD = Math.PI / 180;

/** The sun's tilt at the winter solstice (°). */
const WINTER_DECLINATION = 23.45;

/**
 * α — the sun's height at noon on the shortest day of the year:
 * α = 90° − latitude − 23.45°.
 * @example winterSunAngle(42.6) // ≈ 23.95 (Prishtinë, "≈ 24°")
 */
export const winterSunAngle = (latDeg: number) =>
  90 - latDeg - WINTER_DECLINATION;

/**
 * H — how high the back edge of a table stands: H = L × sin β.
 * @param lengthM L, the table's sloped length (4.6 m = 2 vertical panels)
 * @param tiltDeg β, the tilt
 * @example tableHeight(4.6, 25) // ≈ 1.94
 */
export const tableHeight = (lengthM: number, tiltDeg: number) =>
  lengthM * Math.sin(tiltDeg * RAD);

/**
 * D — the shadow a table casts behind it: D = H ÷ tan α.
 * Infinity when the sun doesn't rise above the horizon (α ≤ 0).
 * @example shadowLength(1.94, 23.95) // ≈ 4.38 ("≈ 4.4 m")
 */
export const shadowLength = (heightM: number, sunDeg: number) =>
  sunDeg > 0 ? heightM / Math.tan(sunDeg * RAD) : Infinity;

/**
 * P — the distance from one row to the next (front edge to front edge)
 * with no shade at winter noon: P = D + L × cos β.
 * @example pitch(4.6, 25, winterSunAngle(42.6)) // ≈ 8.55 ("≈ 8.5 m")
 */
export const pitch = (lengthM: number, tiltDeg: number, sunDeg: number) =>
  shadowLength(tableHeight(lengthM, tiltDeg), sunDeg) +
  lengthM * Math.cos(tiltDeg * RAD);

/**
 * GCR — how much of the ground the panels cover: GCR = L ÷ P.
 * @example gcr(4.6, 8.55) // ≈ 0.54
 */
export const gcr = (lengthM: number, pitchM: number) =>
  pitchM > 0 && Number.isFinite(pitchM) ? lengthM / pitchM : 0;

/**
 * Posts to drive, all blocks: Σ rows × tables per row × posts per table
 * (the order quantity and the rammer's plan). A block missing a number
 * counts 0.
 * @example postsTotal([{ name: 'A', rows: 12, tablesPerRow: 8, postsPerTable: 3 },
 *   { name: 'B', rows: 12, tablesPerRow: 8, postsPerTable: 3 }]) // 576
 */
export const postsTotal = (blocks: FieldLayoutBlock[]) =>
  blocks.reduce(
    (sum, b) => sum + b.rows * (b.tablesPerRow ?? 0) * (b.postsPerTable ?? 0),
    0,
  );

/**
 * Panels for the day's material request: planned rows × panels per row.
 * @example panelsForRows(6, 56) // 336
 */
export const panelsForRows = (rows: number, panelsPerRow: number) =>
  Math.max(0, rows) * Math.max(0, panelsPerRow);

/**
 * Cable to order: trace length × number of cables × 1.05 (5 % spare).
 * @example cableMetres(120, 4) // 504
 */
export const cableMetres = (traceM: number, cables: number) =>
  traceM * cables * 1.05;
