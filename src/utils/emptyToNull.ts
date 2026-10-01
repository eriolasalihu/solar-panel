// Form fields are strings; the API wants null for "not set" so a cleared
// field is actually cleared on PATCH instead of being saved as ''.
export const emptyToNull = (value: string | undefined): string | null => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};
