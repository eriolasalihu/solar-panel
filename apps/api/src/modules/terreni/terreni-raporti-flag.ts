/**
 * The feature flag TERRENI_RAPORTI_V2 (docs/terreni-raporti/SPEC.md A-4):
 * the new report screens — the report sheet, the queue in three groups,
 * the archive, the rebuilt form — and the rules that come with them (the
 * six checks, "Mirato me korrigjim", a reporter sees only his own reports,
 * only an engineer overrides a blocking check, a second decision returns
 * the first). Off (the default): everything works exactly as before; the
 * new columns are still written so switching on later finds full data.
 * Read on every call, so tests and a restart-free switch both work.
 */
export const raportiV2Enabled = () =>
  ['1', 'true', 'on', 'yes'].includes(
    (process.env.TERRENI_RAPORTI_V2 ?? '').trim().toLowerCase(),
  );
