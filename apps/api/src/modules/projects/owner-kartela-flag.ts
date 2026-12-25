/**
 * The feature flag OWNER_KARTELA: the owner's project page (Kartela and
 * Përmbledhja) for owners and admins. Off (the default): every role keeps
 * today's project page. Only the web reads it (GET /projects/kartela); no
 * data or rule changes with it. Read on every call, so a restart-free
 * switch works.
 */
export const ownerKartelaEnabled = () =>
  ['1', 'true', 'on', 'yes'].includes(
    (process.env.OWNER_KARTELA ?? '').trim().toLowerCase(),
  );
