import { IconCircleCheck, IconClock, IconFileOff } from '@tabler/icons-react';
import type { StatusLook } from '@/config/tones';
import { MONTHS_SHORT } from '../shared/ofertat-format';

// The table classes (as Financa's hand-built tables), the status words of
// the catalogue and the recipes, and two formatters.

export const TH =
  'px-3 py-3 text-left text-caption font-semibold text-secondary';
export const TD = 'px-3 py-2.5 align-middle text-sub text-default';
export const TR =
  'border-b border-line transition-colors hover:bg-surface-hover';

export const CONFIRMED: StatusLook = {
  label: 'Konfirmuar',
  tone: 'success',
  icon: IconCircleCheck,
};
export const UNCONFIRMED: StatusLook = {
  label: 'Pret konfirmimin',
  tone: 'warning',
  icon: IconClock,
};
export const NO_SHEET: StatusLook = {
  label: 'Pa fletë teknike',
  tone: 'neutral',
  icon: IconFileOff,
};
export const INACTIVE: StatusLook = {
  label: 'Jo në përdorim',
  tone: 'neutral',
  icon: IconClock,
};

/** "2026-12-02T08:40" → "2 Dhj 2026, 08:40". */
export const fmtWhen = (iso: string) => {
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}, ${hh}:${mm}`;
};

/** A decimal from the server ("20.000000") for a field ("20"). */
export const decText = (v: string | null | undefined) => {
  if (v === null || v === undefined) return '';
  return v.includes('.') ? v.replace(/0+$/, '').replace(/\.$/, '') : v;
};
