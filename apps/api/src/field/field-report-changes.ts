import { FieldFileKind } from '@prisma/client';
import { FieldPhaseTemplate } from './field-process';
import { NeedLine } from './field-report-view';

/** One changed field of a report (contract: FieldReportChange). */
export interface ReportChange {
  field: string;
  label: string;
  from: string | null;
  to: string | null;
}

/** The user-visible state of a report, before or after an edit. */
export interface ReportSnapshot {
  workDone: string | null;
  problems: string | null;
  needs: string | null;
  planTomorrow: string | null;
  progressQty: number | null;
  zone: unknown;
  values: Record<string, unknown>;
  /** "Panel 550 W × 20" per line (names resolved by the caller). */
  needLines: string[];
  files: Record<FieldFileKind, number>;
}

/** What the edit did to the files of each kind. */
export type FileDelta = Record<
  FieldFileKind,
  { added: number; removed: number }
>;

const MAX_TEXT = 120;

/** Short text for history: one line, cut at ~120 characters. */
export function shortText(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const text = value.replace(/\s+/g, ' ').trim();
  if (!text) return null;
  return text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT - 1)}…` : text;
}

const number = (n: number) =>
  Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);

/** A report field value as text ("Po", "12", "A: 3, B: 2", …). */
function valueText(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'boolean') return value ? 'Po' : 'Jo';
  if (typeof value === 'number') return number(value);
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    const parts = value.map(valueText).filter((v) => v !== null);
    return parts.length ? parts.join(', ') : null;
  }
  if (typeof value === 'object') {
    const o = value as Record<string, unknown>;
    if ('value' in o) {
      const main = valueText(o.value);
      const note = valueText(o.note);
      if (main === null) return note;
      return note ? `${main} (${note})` : main;
    }
    // Zone: { block, rowsFrom, rowsTo }
    if ('block' in o) {
      const from = o.rowsFrom as number | null | undefined;
      const to = o.rowsTo as number | null | undefined;
      const rows =
        from == null
          ? ''
          : to == null || to === from
            ? `, rreshti ${from}`
            : `, rreshtat ${from}–${to}`;
      return `Blloku ${String(o.block as string)}${rows}`;
    }
    const parts = Object.entries(o)
      .map(([k, v]) => [k, valueText(v)] as const)
      .filter(([, v]) => v !== null)
      .map(([k, v]) => `${k}: ${v}`);
    return parts.length ? parts.join(', ') : null;
  }
  return null;
}

const FILE_LABELS: Record<
  FieldFileKind,
  { field: string; label: string; unit: (n: number) => string }
> = {
  PHOTO: { field: 'photos', label: 'Fotot', unit: (n) => `${n} foto` },
  PROBLEM_PHOTO: {
    field: 'problemPhotos',
    label: 'Fotot e problemeve',
    unit: (n) => `${n} foto`,
  },
  FILE: {
    field: 'files',
    label: 'Skedarët',
    unit: (n) => `${n} ${n === 1 ? 'skedar' : 'skedarë'}`,
  },
  VOICE: {
    field: 'voice',
    label: 'Mesazhi me zë',
    unit: (n) => (n === 0 ? 'pa mesazh' : `${n} mesazh`),
  },
};

/**
 * Each user-visible field an edit changed, before → after, in Albanian
 * ("Puna e kryer: 86 shtylla → 90 shtylla"). Empty when nothing changed.
 */
export function reportChanges(
  t: FieldPhaseTemplate,
  before: ReportSnapshot,
  after: ReportSnapshot,
  files: FileDelta,
): ReportChange[] {
  const changes: ReportChange[] = [];
  const add = (
    field: string,
    label: string,
    from: string | null,
    to: string | null,
  ) => {
    const a = shortText(from);
    const b = shortText(to);
    if (a !== b) changes.push({ field, label, from: a, to: b });
  };

  add('workDone', 'Puna e kryer', before.workDone, after.workDone);

  const unit = t.progress.unit ? ` ${t.progress.unit}` : '';
  const qty = (n: number | null) => (n === null ? null : `${number(n)}${unit}`);
  // The progress usually comes from one of the values; then it shows there.
  const progressKey = t.progress.fieldKey;
  const progressInValues =
    progressKey !== null &&
    JSON.stringify(before.values[progressKey] ?? null) !==
      JSON.stringify(after.values[progressKey] ?? null);
  if (!progressInValues)
    add(
      'progressQty',
      'Progresi',
      qty(before.progressQty),
      qty(after.progressQty),
    );

  const keys = new Set([
    ...t.reportFields.map((f) => f.key),
    ...Object.keys(before.values),
    ...Object.keys(after.values),
  ]);
  for (const key of keys) {
    const a = before.values[key];
    const b = after.values[key];
    if (JSON.stringify(a ?? null) === JSON.stringify(b ?? null)) continue;
    const field = t.reportFields.find((f) => f.key === key);
    const suffix = field?.unit ? ` ${field.unit}` : '';
    const text = (v: unknown) => {
      const s = valueText(v);
      return s !== null && typeof v === 'number' ? `${s}${suffix}` : s;
    };
    changes.push({
      field: `values.${key}`,
      label: field?.label ?? key,
      from: shortText(text(a)),
      to: shortText(text(b)),
    });
  }

  add('zone', 'Zona', valueText(before.zone), valueText(after.zone));
  add('problems', 'Problemet', before.problems, after.problems);
  add('needs', 'Çka nevojitet', before.needs, after.needs);

  const lines = (l: string[]) =>
    l.length === 0
      ? null
      : `${l.length} ${l.length === 1 ? 'artikull' : 'artikuj'}: ${l.join(', ')}`;
  if (JSON.stringify(before.needLines) !== JSON.stringify(after.needLines))
    changes.push({
      field: 'needLines',
      label: 'Materiali i kërkuar',
      from: shortText(lines(before.needLines)),
      to: shortText(lines(after.needLines)),
    });

  add(
    'planTomorrow',
    'Plani për nesër',
    before.planTomorrow,
    after.planTomorrow,
  );

  for (const kind of Object.keys(FILE_LABELS) as FieldFileKind[]) {
    const { added, removed } = files[kind];
    if (added === 0 && removed === 0) continue;
    const l = FILE_LABELS[kind];
    const from = before.files[kind];
    const to = after.files[kind];
    const detail =
      added && removed
        ? kind === FieldFileKind.VOICE
          ? ' (i ri)'
          : ` (+${added}, −${removed})`
        : '';
    changes.push({
      field: l.field,
      label: l.label,
      from: l.unit(from),
      to: `${l.unit(to)}${detail}`,
    });
  }
  return changes;
}

/** Counts per file kind. */
export function fileCounts(
  files: { kind: FieldFileKind }[],
): Record<FieldFileKind, number> {
  const counts = { PHOTO: 0, PROBLEM_PHOTO: 0, FILE: 0, VOICE: 0 };
  for (const f of files) counts[f.kind] += 1;
  return counts;
}

/** "Panel 550 W × 20" per need line. */
export function needLineTexts(
  lines: NeedLine[] | null | undefined,
  names: Map<number, string>,
): string[] {
  return (lines ?? []).map(
    (l) =>
      `${names.get(l.productId) ?? `Produkti ${l.productId}`} × ${number(l.quantity)}`,
  );
}
