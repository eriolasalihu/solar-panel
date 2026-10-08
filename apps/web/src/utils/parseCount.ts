/** "24" -> 24; anything that isn't a whole number (yet) -> null. */
export const parseCount = (text: string) =>
  /^\d+$/.test(text.trim()) ? Number(text.trim()) : null;

/**
 * "52,8" or "52.8" -> 52.8, "9 000" -> 9000 (spaces between digit groups
 * are dropped); blank or not a number -> null.
 */
export const parseDecimal = (text: string) => {
  const clean = text.replace(/\s/g, '');
  const value = Number(clean.replace(',', '.'));
  return clean === '' || Number.isNaN(value) ? null : value;
};
