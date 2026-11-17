// Shared classes and helpers for the planner's components. Colours are the
// --c-pl-* tokens (theme.css), as Tailwind classes `pl-*`.

import type {
  HoverTone,
  PhaseState,
} from '@/features/terreni/components/planner/model';

/** The phase number and name take their state's colour. */
export const NAME_INK: Record<PhaseState, string> = {
  done_on_time: 'text-pl-done-ink',
  done_late: 'text-pl-done-ink',
  late_running: 'text-pl-late-line',
  late_not_started: 'text-pl-late-line',
  in_progress: 'text-pl-run-ink',
  planned: 'text-pl-plan-ink',
};

/** The bar (or track) and its 1.5px border. */
export const BAR_TONE: Record<PhaseState, string> = {
  done_on_time: 'tr-plan-done bg-pl-done border-pl-done-line',
  done_late: 'tr-plan-done bg-pl-done border-pl-done-line',
  late_running: 'bg-pl-late-bg border-pl-late-line',
  late_not_started: 'bg-pl-late-bg border-pl-late-line',
  in_progress: 'bg-pl-plan-bg border-pl-plan-line',
  planned: 'bg-pl-plan-bg border-pl-plan-line',
};

/** The hover box's status line. */
export const TIP_TONE: Record<HoverTone, string> = {
  ok: 'text-pl-tip-ok',
  late: 'text-pl-tip-late',
  running: 'text-pl-tip-date',
  planned: 'text-pl-tip-label',
};

/** The open row is tinted; otherwise every second row, faintly. */
export const rowTint = (index: number, open: boolean) =>
  open ? 'bg-pl-row/[0.06]' : index % 2 === 1 && 'bg-pl-row/[0.018]';

/** A CSS percentage. */
export const pct = (n: number) => `${n}%`;
