import type {
  LineCorrectionInput,
  ReportSheetStep,
} from '@/features/terreni/shared';

/**
 * The engineer's corrections on a waiting report, by line (SPEC §5.2
 * "Mirato me korrigjim"): accept less than reported, with a reason. Sent
 * with the approval; the server checks them again.
 */
export type Corrections = Record<number, LineCorrectionInput>;

export type SheetLine = ReportSheetStep['lines'][number];

/** A line counted one per unit (3 inverters, INV-07…09): corrected by unit. */
export const byUnit = (line: SheetLine) =>
  line.units.length > 0 && line.units.length === line.qty;

/** What the engineer is about to accept on a line. */
export interface LineDraft {
  qty: number;
  /** Only for a line counted by unit: the units kept. */
  units?: string[];
}

export const draftOf = (line: SheetLine, c?: LineCorrectionInput): LineDraft =>
  c
    ? { qty: c.qtyAccepted, ...(byUnit(line) ? { units: c.units ?? [] } : {}) }
    : { qty: line.qty, ...(byUnit(line) ? { units: [...line.units] } : {}) };

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * The corrections a step's editor gives, or why it cannot be saved.
 * A line left as reported is not a correction.
 */
export const buildCorrections = (
  lines: SheetLine[],
  drafts: Record<number, LineDraft>,
  reason: string,
): { corrections: LineCorrectionInput[] } | { error: string } => {
  const out: LineCorrectionInput[] = [];
  for (const line of lines) {
    const draft = drafts[line.id] ?? draftOf(line);
    const qty = draft.units ? draft.units.length : round2(draft.qty);
    if (!Number.isFinite(qty) || qty < 0 || qty > line.qty) {
      return {
        error: `Sasia e pranuar duhet të jetë nga 0 deri në ${String(line.qty).replace('.', ',')}.`,
      };
    }
    if (qty === line.qty) continue;
    out.push({
      lineId: line.id,
      qtyAccepted: qty,
      reason: reason.trim(),
      ...(draft.units
        ? { units: line.units.filter((u) => draft.units!.includes(u)) }
        : {}),
    });
  }
  if (!out.length) {
    return { error: 'Sasia e pranuar është e njëjtë me të raportuarën.' };
  }
  if (!reason.trim()) return { error: 'Shkruaj arsyen e korrigjimit.' };
  return { corrections: out };
};

/** A step's pending correction: the accepted total and the reason. */
export const pendingOf = (
  step: ReportSheetStep,
  corrections: Corrections | undefined,
): { accepted: number; reason: string; units: string[] } | null => {
  if (!corrections) return null;
  const mine = step.lines.filter((l) => corrections[l.id]);
  if (!mine.length) return null;
  const accepted = round2(
    step.lines.reduce(
      (sum, l) => sum + (corrections[l.id]?.qtyAccepted ?? l.qty),
      0,
    ),
  );
  const units = step.lines.flatMap((l) => {
    const c = corrections[l.id];
    return c ? (c.units ?? []) : l.units;
  });
  return { accepted, reason: corrections[mine[0]!.id]!.reason, units };
};

/** "te raporti nr. 27", "te raportet nr. 20 dhe 27". */
export const reportsText = (nos: number[]) => {
  const sorted = [...nos].sort((a, b) => a - b);
  if (sorted.length <= 1) return `te raporti nr. ${sorted[0] ?? ''}`.trim();
  const last = sorted.pop();
  return `te raportet nr. ${sorted.join(', ')} dhe ${last}`;
};
