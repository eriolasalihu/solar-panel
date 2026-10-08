// Albanian number words for the engineer workspace: a decimal comma and a
// space between thousands ("9 650 kWh", "7,15 kWp", "€4 920").

/** 7.15 -> "7,15"; 9650 -> "9 650"; at most `digits` decimals. */
export const decimalText = (n: number, digits = 2) =>
  n
    .toLocaleString('de-DE', { maximumFractionDigits: digits })
    .replace(/\./g, ' ');

/** 4920 -> "€4 920". */
export const euroText = (n: number) => `€${decimalText(Math.round(n), 0)}`;

/** "Besnik Gashi" -> "Besnik". */
export const firstName = (fullName: string) =>
  fullName.trim().split(/\s+/)[0] || fullName;

/** "Klienti Çështja Ë" -> "klienti-ceshtja-e" (for file names). */
export const slug = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'klient';

/**
 * Rounds up, ignoring floating-point noise: 25 × 2 × 1.1 is
 * 55.00000000000001 in JavaScript, and that is 55 m of cable, not 56.
 */
export const wholeUp = (n: number) => Math.ceil(Number(n.toFixed(6)));
