/*
 * Terreni units — what a sub-phase is counted on (Raporti nga terreni v2).
 * Pure, no imports.
 *
 * Canonical copy: apps/api/src/modules/terreni/shared/terreni-units.ts
 * Identical copy:  apps/web/src/features/terreni/shared/terreni-units.ts
 * (`npm run terreni:sync-shared` copies; shared-copies.spec.ts checks.)
 *
 * A report line names the units it was done on (TerreniReportLine.unitLabels):
 * the units are what the reporter taps in the form, what the report sheet
 * draws in "Ku u punua", and what check "vendi" compares. Where they come
 * from (docs/terreni-raporti/00-discovery.md §5, approved 1 Dec 2026):
 *
 * - ground inverters and sensors: no rows of their own; INV-01…INV-n and
 *   S-01…S-n from the project's quantities `invertere` / `senzore`;
 * - ground tables (8.3.2–8.3.6, 8.4, 8.4.1): the Harta's tables, A1…C12;
 * - ground trench (8.6, 8.7.x): the 50 m segments, by 0-based index;
 * - roof fields (7.2.1–7.2.5, 7.4.1) and strings (7.3.1, 7.4, 7.5.5);
 * - roof inverters (the other 7.5 sub-phases): INV1…INVn from the strings.
 *
 * Old lines stored their place in tableLabel / segmentIndex / fieldLabel /
 * stringLabels; lineUnits() reads those too, so old reports keep their place.
 */

export type UnitKind =
  | 'inverter'
  | 'sensor'
  | 'table'
  | 'segment'
  | 'field'
  | 'string'
  | 'roof_inverter';

export interface UnitSet {
  kind: UnitKind;
  /** The units, in their order on screen. */
  labels: string[];
  /** The plural word for the sub-phase's count: "inverterë", "tabela". */
  noun: string;
}

/** What unitSetFor needs to know of the project. */
export interface UnitContext {
  /** "toke-v1" / "kulm-v1". */
  templateCode: string;
  quantities: Record<string, number>;
  /** Ground: the Harta's table labels, in order. */
  tables: string[];
  /** Ground: how many trench segments there are. */
  segments: number;
  /** Roof: field labels and string names, in order. */
  fields: string[];
  strings: string[];
}

/** What unitSetFor needs to know of the phase and the sub-phase. */
export interface UnitTarget {
  phaseCode: string;
  /** null = the phase itself (a line without a sub-phase). */
  stepCode: string | null;
  kind: 'unit' | 'check';
  unitQuantityKey: string | null;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

const count = (q: Record<string, number>, key: string) => {
  const n = Math.floor(Number(q[key] ?? 0));
  return Number.isFinite(n) && n > 0 ? Math.min(n, 500) : 0;
};

const isRoof = (code: string) => code.startsWith('kulm');

// Roof sub-phases counted in fields / strings (as roofPlaceKind in
// terreni-kulm.ts, plus 7.2.1 U-profila which is per field too).
const ROOF_FIELD_STEPS = new Set([
  'F2.1',
  'F2.2',
  'F2.3',
  'F2.4',
  'F2.5',
  'F4.1',
]);
const ROOF_STRING_STEPS = new Set(['F3.1', 'F5.5']);

/** INV-01…INV-n */
export const inverterLabels = (n: number) =>
  Array.from({ length: n }, (_, i) => `INV-${pad2(i + 1)}`);

/** S-01…S-n */
export const sensorLabels = (n: number) =>
  Array.from({ length: n }, (_, i) => `S-${pad2(i + 1)}`);

/** "INV1-S03" -> 1 */
const inverterOf = (stringName: string) => {
  const m = /^INV(\d+)-/.exec(stringName);
  return m ? Number(m[1]) : null;
};

/**
 * The units a sub-phase (or a phase-level line) is counted on, or null
 * when it is not counted on units (pila, metres of fence, check steps):
 * those keep a number field.
 */
export function unitSetFor(
  ctx: UnitContext,
  target: UnitTarget,
): UnitSet | null {
  if (target.kind === 'check') return null;
  const key = target.unitQuantityKey;
  if (isRoof(ctx.templateCode)) {
    if (target.stepCode && ROOF_FIELD_STEPS.has(target.stepCode)) {
      return ctx.fields.length
        ? { kind: 'field', labels: [...ctx.fields], noun: 'fusha' }
        : null;
    }
    const strings =
      (target.stepCode && ROOF_STRING_STEPS.has(target.stepCode)) ||
      (target.phaseCode === 'F4' && target.stepCode === null);
    if (strings) {
      return ctx.strings.length
        ? { kind: 'string', labels: [...ctx.strings], noun: 'stringje' }
        : null;
    }
    if (key === 'invertere') {
      const inverters = [
        ...new Set(
          ctx.strings.map(inverterOf).filter((n): n is number => n !== null),
        ),
      ].sort((a, b) => a - b);
      return inverters.length
        ? {
            kind: 'roof_inverter',
            labels: inverters.map((n) => `INV${n}`),
            noun: 'inverterë',
          }
        : null;
    }
    return null;
  }
  if (key === 'invertere') {
    const n = count(ctx.quantities, 'invertere');
    return n
      ? { kind: 'inverter', labels: inverterLabels(n), noun: 'inverterë' }
      : null;
  }
  if (key === 'senzore') {
    const n = count(ctx.quantities, 'senzore');
    return n
      ? { kind: 'sensor', labels: sensorLabels(n), noun: 'senzorë' }
      : null;
  }
  if (key === 'tabela' || (key === 'panele' && target.phaseCode === 'F4')) {
    return ctx.tables.length
      ? { kind: 'table', labels: [...ctx.tables], noun: 'tabela' }
      : null;
  }
  if (key === 'kanale' && ctx.segments > 0) {
    return {
      kind: 'segment',
      labels: Array.from({ length: ctx.segments }, (_, i) => String(i)),
      noun: 'segmente',
    };
  }
  return null;
}

/** A unit as it is written on screen: "INV-07", "A3", "Seg. 4", "INV1-S03". */
export const unitDisplay = (kind: UnitKind, label: string) =>
  kind === 'segment' ? `Seg. ${Number(label) + 1}` : label;

/** The short form inside a grid cell: "07", "A3", "4", "S03". */
export const unitShort = (kind: UnitKind, label: string) => {
  if (kind === 'inverter' || kind === 'sensor')
    return label.replace(/^[A-Z]+-/, '');
  if (kind === 'segment') return String(Number(label) + 1);
  if (kind === 'string') return label.replace(/^INV\d+-/, '');
  return label;
};

/** The old and new place columns of a line, as unit labels. */
export interface LinePlace {
  unitLabels?: string[] | null;
  tableLabel?: string | null;
  segmentIndex?: number | null;
  fieldLabel?: string | null;
  stringLabels?: string[] | null;
}

/** The units a line was done on (new column first, then the old ones). */
export function lineUnits(line: LinePlace): string[] {
  if (line.unitLabels?.length) return [...line.unitLabels];
  if (line.stringLabels?.length) return [...line.stringLabels];
  if (line.tableLabel) return [line.tableLabel];
  if (line.segmentIndex !== null && line.segmentIndex !== undefined) {
    return [String(line.segmentIndex)];
  }
  if (line.fieldLabel) return [line.fieldLabel];
  return [];
}

/** A line with its correction (Raporti v2 "Mirato me korrigjim"). */
export interface LineAcceptance extends LinePlace {
  /** null / undefined = accepted as reported. */
  qtyAccepted?: unknown;
  acceptedUnitLabels?: string[] | null;
}

/**
 * The units a line counts for once decided: as reported, or the ones the
 * engineer kept when he corrected it ("Prano 2" leaves INV-07 out).
 */
export function acceptedUnits(line: LineAcceptance): string[] {
  if (line.qtyAccepted === null || line.qtyAccepted === undefined) {
    return lineUnits(line);
  }
  return [...(line.acceptedUnitLabels ?? [])];
}
