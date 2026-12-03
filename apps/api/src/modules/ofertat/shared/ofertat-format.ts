// Numbers as the offer module writes them (spec C-4), the same in the
// engine's messages, the API and the screens:
//   money in tables "€340,460.88", big figures "€442,200", price per Wp
//   "€0.550/Wp", power "803.88 kWp", percentages "23.0%", dates
//   "24 Dhj 2026". Minus is a real minus sign, as in Financa.
//
// Shared file: canonical in the API, copied into the web app.

import { Q } from './ofertat-exact';

export const MONTHS_SHORT = [
  'Jan',
  'Shk',
  'Mar',
  'Pri',
  'Maj',
  'Qer',
  'Kor',
  'Gus',
  'Sht',
  'Tet',
  'Nën',
  'Dhj',
] as const;

const MINUS = '−';

const group = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** A Q (or number) with `dp` decimals and thousands commas: "1,029.6". */
export const fmtNum = (x: Q | number, dp = 0): string => {
  const text = (x instanceof Q ? x : Q.of(x)).toFixed(dp);
  const neg = text.startsWith('-');
  const [whole, frac] = (neg ? text.slice(1) : text).split('.');
  return `${neg ? MINUS : ''}${group(whole ?? '0')}${frac ? `.${frac}` : ''}`;
};

/** Cents → "€340,460.88" (dp 2) or "€442,200" (dp 0). */
export const fmtEur = (cents: number, dp: 0 | 2 = 2): string => {
  const text = fmtNum(Q.frac(cents, 100), dp);
  return text.startsWith(MINUS) ? `${MINUS}€${text.slice(1)}` : `€${text}`;
};

/** Euro per Wp → "€0.550/Wp". */
export const fmtEurPerWp = (x: Q): string => {
  const text = fmtNum(x, 3);
  return text.startsWith(MINUS)
    ? `${MINUS}€${text.slice(1)}/Wp`
    : `€${text}/Wp`;
};

/** A share (0.23) → "23.0%". */
export const fmtShare = (x: Q, dp = 1): string => `${fmtNum(x.mul(100), dp)}%`;

/** A limit in basis points → "20%", "12.5%" (no trailing ".0"). */
export const fmtBpLimit = (bp: number): string => {
  const text = fmtNum(Q.frac(bp, 100), 2).replace(/\.?0+$/, '');
  return `${text}%`;
};

/** "2026-12-24" → "24 Dhj 2026"; withYear false → "24 Dhj". */
export const fmtDate = (iso: string, withYear = true): string => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return '—';
  return `${d} ${MONTHS_SHORT[m - 1]}${withYear ? ` ${y}` : ''}`;
};

/** Whole days from one ISO day to another (to − from). */
export const daysBetween = (fromIso: string, toIso: string): number => {
  const ms = (iso: string) =>
    Date.UTC(
      Number(iso.slice(0, 4)),
      Number(iso.slice(5, 7)) - 1,
      Number(iso.slice(8, 10)),
    );
  return Math.round((ms(toIso) - ms(fromIso)) / 86_400_000);
};

/** An ISO day plus n days. */
export const addDays = (iso: string, n: number): string => {
  const t = Date.UTC(
    Number(iso.slice(0, 4)),
    Number(iso.slice(5, 7)) - 1,
    Number(iso.slice(8, 10)) + n,
  );
  return new Date(t).toISOString().slice(0, 10);
};
