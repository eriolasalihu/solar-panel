/**
 * "1 projekt", "3 projekte". Albanian plurals are irregular, so the plural
 * form is always required.
 * With `{ hideCount: true }` returns just the word ("projekt"/"projekte").
 */
export const pluralize = (
  count: number,
  singular: string,
  plural: string,
  { hideCount = false } = {},
) => {
  const word = count === 1 ? singular : plural;
  return hideCount ? word : `${count} ${word}`;
};
