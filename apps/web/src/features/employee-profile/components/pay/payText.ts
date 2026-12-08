import { formatEur } from '@/utils';

// How Paga dhe bonuset writes amounts. Hidden by default (rule A-4).

export const HIDDEN = '€ ••••';

export const money = (cents: number | null, shown: boolean) =>
  shown && cents !== null ? formatEur(cents / 100) : HIDDEN;

export const METHOD_LABEL = {
  BANKE: 'Me bankë',
  TJETER: 'Tjetër mënyrë',
} as const;

export const cents = (v: string | number) =>
  v === '' ? null : Math.round(Number(v) * 100);

export const bpToPercent = (bp: number | null) => (bp === null ? '' : bp / 100);

export const percentToBp = (v: string | number) =>
  v === '' ? null : Math.round(Number(v) * 100);

/** "anuluar nga Edon: shuma e gabuar" under a cancelled row. */
export const cancelledText = (
  c: { by: string | null; note: string | null } | null,
) => c && `anuluar${c.by ? ` nga ${c.by}` : ''}: ${c.note ?? ''}`;
