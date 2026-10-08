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
