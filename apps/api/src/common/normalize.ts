// Turn optional DTO fields into what Prisma should write, keeping the PATCH
// meaning of each value: undefined = "not sent, leave as is", null = "clear it".

/** Trims text; blank text becomes null. */
export const trimToNull = (value?: string | null) =>
  value === undefined
    ? undefined
    : value === null
      ? null
      : value.trim() || null;

/** "2026-10-06" -> Date. */
export const toDate = (value?: string | null) =>
  value === undefined ? undefined : value === null ? null : new Date(value);

// ---------- Phone numbers ----------

/**
 * "044 111 222", "+383 44 111 222", "38344111222", "0038344111222" ->
 * "+38344111222". Other countries need the "+" or "00". null if not a phone.
 */
export const normalizePhone = (input: string): string | null => {
  const raw = input.trim();
  if (!/^[+\d\s\-().\/]+$/.test(raw)) return null;
  let digits = raw.replace(/\D/g, '');
  const plus = raw.startsWith('+');
  if (!plus && digits.startsWith('00')) digits = digits.slice(2);
  else if (!plus && digits.startsWith('383')) {
    // already international without "+"
  } else if (!plus && digits.startsWith('0')) digits = `383${digits.slice(1)}`;
  else if (!plus && digits.length === 8) digits = `383${digits}`;
  else if (!plus) return null;
  // Kosovo: 383 + 8 digits (mobile 4x…, landline 2x…/3x…).
  if (digits.startsWith('383') && digits.length !== 11) return null;
  if (digits.length < 8 || digits.length > 15) return null;
  return `+${digits}`;
};
