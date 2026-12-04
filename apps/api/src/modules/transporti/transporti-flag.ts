/**
 * The feature flag TRANSPORTI_V1 (docs/transporti). Off (the default): no
 * "Transporti" tab, no Sot cards, and every /transporti route answers 404
 * except /transporti/me, which tells the web the flag is off. Read on every
 * call, so tests and a restart-free switch both work.
 */
export const transportiEnabled = () =>
  ['1', 'true', 'on', 'yes'].includes(
    (process.env.TRANSPORTI_V1 ?? '').trim().toLowerCase(),
  );

export const TRANSPORTI_OFF = 'Transporti nuk është aktiv ende.';

/** Ofertat-style: long enough for ~100 ms a query to Neon. */
export const TRANSPORTI_TX = { timeout: 30_000, maxWait: 10_000 };
