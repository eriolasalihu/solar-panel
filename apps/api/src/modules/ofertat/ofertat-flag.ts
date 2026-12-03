/**
 * The feature flag OFERTAT_V1 (docs/ofertat/OFERTAT-SPEC.md B-3). Off (the
 * default): Kalkulo works exactly as today and every /ofertat route
 * answers 404, except /ofertat/me, which tells the web the flag is off.
 * On: "Ofertat" replaces "Kalkulo" in the menu and /engineer/calc redirects.
 * Read on every call, so tests and a restart-free switch both work.
 */
export const ofertatEnabled = () =>
  ['1', 'true', 'on', 'yes'].includes(
    (process.env.OFERTAT_V1 ?? '').trim().toLowerCase(),
  );

export const OFERTAT_OFF = 'Ofertat nuk janë aktive ende.';
