// Money in the engine is always integer cents; rates are basis points
// (1800 = 18%). The database keeps Decimal(12,2); the services convert at the
// edge with `toCents` / `fromCents` so no float ever reaches a total.

export type Cents = number;
export type BasisPoints = number;

export const sum = (values: readonly Cents[]): Cents =>
  values.reduce((a, b) => a + b, 0);

export const sumBy = <T>(rows: readonly T[], pick: (row: T) => Cents): Cents =>
  rows.reduce((a, row) => a + pick(row), 0);

/** Net from gross: gross ÷ (1 + vat), to the nearest cent (spec 6.5). */
export const netFromGross = (gross: Cents, vatBp: BasisPoints): Cents =>
  Math.round((gross * 10_000) / (10_000 + vatBp));

/** Gross from net: net × (1 + vat), to the nearest cent. */
export const grossFromNet = (net: Cents, vatBp: BasisPoints): Cents =>
  Math.round((net * (10_000 + vatBp)) / 10_000);

/** A share of an amount, to the nearest cent. */
export const share = (amount: Cents, bp: BasisPoints): Cents =>
  Math.round((amount * bp) / 10_000);

/** `part` as basis points of `whole` (0 when `whole` is 0). */
export const ratioBp = (part: Cents, whole: Cents): BasisPoints =>
  whole === 0 ? 0 : Math.round((part * 10_000) / whole);

/**
 * A Decimal(12,2) value (Prisma Decimal, string or number) to cents. Goes
 * through the string form so 0.1 + 0.2 style float errors cannot appear.
 */
export const toCents = (
  value: { toString(): string } | number | string,
): Cents => {
  const text = typeof value === 'number' ? value.toFixed(2) : value.toString();
  const negative = text.trim().startsWith('-');
  const [whole, frac = ''] = text.replace('-', '').trim().split('.');
  const cents = Number(whole) * 100 + Number((frac + '00').slice(0, 2));
  return negative ? -cents : cents;
};

/** Cents to the 2-decimal string Prisma accepts for a Decimal column. */
export const fromCents = (cents: Cents): string => {
  const negative = cents < 0;
  const abs = Math.abs(cents);
  const text = `${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
  return negative ? `-${text}` : text;
};
