// Money and dates as Financa writes them (spec C-4): "€592,400.00" and
// "21 Nën 2026". Amounts arrive from the API as integer cents.

/** Short months as the reference screens write them. */
export const FINANCE_MONTHS = [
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

const grouped = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** 59240000 → "€592,400.00"; -1205 → "−€12.05" (with a real minus sign). */
export const formatCents = (cents: number) => {
  const abs = Math.abs(Math.round(cents));
  const text = `€${grouped(Math.floor(abs / 100))}.${String(abs % 100).padStart(2, '0')}`;
  return cents < 0 ? `−${text}` : text;
};

/** Signed, for amounts that go in or out: "+€21,240.00", "−€7,356.00". */
export const formatSignedCents = (cents: number) =>
  cents > 0 ? `+${formatCents(cents)}` : formatCents(cents);

/** 59240000 → "€592k" for chart labels; under €1,000 the whole euros. */
export const formatCentsShort = (cents: number) => {
  const eur = Math.round(cents / 100);
  const abs = Math.abs(eur);
  const sign = eur < 0 ? '−' : '';
  return abs >= 1000 ? `${sign}€${Math.round(abs / 1000)}k` : `${sign}€${abs}`;
};

/** "2026-11-21" → "21 Nën 2026"; `withYear: false` → "21 Nën". */
export const formatFinanceDate = (
  iso: string | null | undefined,
  withYear = true,
) => {
  if (!iso) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return '—';
  return `${d} ${FINANCE_MONTHS[m - 1]}${withYear ? ` ${y}` : ''}`;
};

/** "2026-12" or a date in it → "Dhjetor 2026" (month picker). */
const MONTHS_LONG = [
  'Janar',
  'Shkurt',
  'Mars',
  'Prill',
  'Maj',
  'Qershor',
  'Korrik',
  'Gusht',
  'Shtator',
  'Tetor',
  'Nëntor',
  'Dhjetor',
] as const;

export const formatFinanceMonth = (iso: string) => {
  const [y, m = 1] = iso.split('-').map(Number);
  return `${MONTHS_LONG[m - 1]} ${y}`;
};

/** 1800 → "18%", 1500 → "15%", 1250 → "12.5%". */
export const formatBp = (bp: number) => {
  const pct = bp / 100;
  return `${Number.isInteger(pct) ? pct : pct.toFixed(1)}%`;
};

/**
 * What someone typed as euros → cents, or null if it is not an amount:
 * "150000", "150,000.00", "150.000,00", "1 250,5", "€99.9". With both
 * separators the last one is the decimal point; a lone separator followed
 * by one or two digits is a decimal point, by three a thousands one.
 */
export const parseEuroToCents = (text: string): number | null => {
  let s = text.replace(/[€\s]/g, '');
  if (!s) return null;
  const negative = s.startsWith('-') || s.startsWith('−');
  s = s.replace(/^[-−]/, '');
  if (!/^[\d.,]+$/.test(s)) return null;
  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  let whole = s;
  let fraction = '';
  if (lastDot >= 0 && lastComma >= 0) {
    const at = Math.max(lastDot, lastComma);
    whole = s.slice(0, at);
    fraction = s.slice(at + 1);
  } else if (lastDot >= 0 || lastComma >= 0) {
    const at = Math.max(lastDot, lastComma);
    const after = s.slice(at + 1);
    const sep = s.charAt(at);
    const count = s.split(sep).length - 1;
    if (count === 1 && after.length > 0 && after.length <= 2) {
      whole = s.slice(0, at);
      fraction = after;
    }
  }
  // Thousands groups are three digits each ("12,345,67" is refused).
  const groups = whole.split(/[.,]/);
  if (groups.slice(1).some((g) => g.length !== 3)) return null;
  whole = groups.join('');
  if (!/^\d*$/.test(whole) || !/^\d{0,2}$/.test(fraction)) return null;
  if (!whole && !fraction) return null;
  const cents =
    Number(whole || '0') * 100 + Number(fraction.padEnd(2, '0') || '0');
  return negative ? -cents : cents;
};

/** Cents → what goes back into an amount field: 15000000 → "150000.00". */
export const centsToInput = (cents: number) =>
  `${Math.trunc(cents / 100)}.${String(Math.abs(cents) % 100).padStart(2, '0')}`;
