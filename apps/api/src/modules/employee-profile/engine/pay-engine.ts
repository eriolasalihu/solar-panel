import { daysUntil } from './profile-engine';

// Paga dhe bonuset and certificates (spec 5, 6.6, 8.2, 8.5): pure
// functions over rows. No database access here.

export const PAY_SETTINGS = {
  /** A certificate is "Skadon së shpejti" this many days before it ends. */
  certReminderDays: 30,
};
export type PaySettings = typeof PAY_SETTINGS;

export interface SalaryRow {
  id: number;
  grossCents: number;
  fromOn: string;
  cancelledAt: Date | string | null;
}

const live = <T extends { cancelledAt: Date | string | null }>(rows: T[]) =>
  rows.filter((r) => !r.cancelledAt);

/** Oldest first; on the same day, the later row wins. */
const byStart = <T extends SalaryRow>(rows: T[]) =>
  [...live(rows)].sort(
    (a, b) => a.fromOn.localeCompare(b.fromOn) || a.id - b.id,
  );

/** The agreed salary today: the latest live row with fromOn <= today. */
export function currentSalary<T extends SalaryRow>(
  rows: T[],
  today: string,
): T | null {
  const started = byStart(rows).filter((r) => r.fromOn <= today);
  return started[started.length - 1] ?? null;
}

/** "Ndryshimet e pagës": newest first, each with the amount it replaced. */
export function salaryChanges<T extends SalaryRow>(rows: T[]) {
  const ordered = byStart(rows);
  return ordered
    .map((row, i) => ({
      row,
      previousCents: i > 0 ? ordered[i - 1]!.grossCents : null,
    }))
    .reverse();
}

export type CertificateState = 'VLEN' | 'SKADON' | 'SKADUAR';

/** Vlen / Skadon së shpejti / Skaduar (8.2). No expiry: Vlen. */
export function certificateState(
  expiresOn: string | null,
  today: string,
  s: PaySettings = PAY_SETTINGS,
): { state: CertificateState; days: number | null } {
  if (!expiresOn) return { state: 'VLEN', days: null };
  const days = daysUntil(today, expiresOn);
  if (days < 0) return { state: 'SKADUAR', days };
  if (days <= s.certReminderDays) return { state: 'SKADON', days };
  return { state: 'VLEN', days };
}

export interface CertificateRow {
  id: number;
  name: string;
  expiresOn: string | null;
  cancelledAt: Date | string | null;
}

/**
 * Certificates that need a new paper: expired, or ending within the
 * reminder window. A certificate replaced by a newer one of the same name
 * (still valid) no longer counts. Expired first, then the soonest.
 */
export function certificatesDue<T extends CertificateRow>(
  rows: T[],
  today: string,
  s: PaySettings = PAY_SETTINGS,
) {
  const rowsLive = live(rows);
  const key = (n: string) => n.trim().toLowerCase();
  const out: { row: T; state: CertificateState; days: number }[] = [];
  for (const row of rowsLive) {
    const { state, days } = certificateState(row.expiresOn, today, s);
    if (state === 'VLEN' || days === null) continue;
    const renewed = rowsLive.some(
      (o) =>
        o.id !== row.id &&
        key(o.name) === key(row.name) &&
        (!o.expiresOn ||
          (row.expiresOn !== null && o.expiresOn > row.expiresOn)) &&
        certificateState(o.expiresOn, today, s).state === 'VLEN',
    );
    if (!renewed) out.push({ row, state, days });
  }
  return out.sort((a, b) => a.days - b.days);
}

/** "5% punonjësi + 5% ACE" from basis points. */
export const percentText = (bp: number) => {
  const n = bp / 100;
  return `${Number.isInteger(n) ? n : n.toFixed(1).replace('.', ',')}%`;
};
