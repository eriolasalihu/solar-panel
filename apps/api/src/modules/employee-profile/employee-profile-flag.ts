/**
 * The feature flag EMPLOYEE_PROFILE (docs/profili/PROFILI-SPEC.md B-3).
 * Off (the default): the app works exactly as today and every
 * /employee-profile route answers 404, except /employee-profile/me, which
 * tells the web the flag is off. Read on every call, so tests and a
 * restart-free switch both work.
 */
export const employeeProfileEnabled = () =>
  ['1', 'true', 'on', 'yes'].includes(
    (process.env.EMPLOYEE_PROFILE ?? '').trim().toLowerCase(),
  );

export const EMPLOYEE_PROFILE_OFF =
  'Profili i punonjësit nuk është aktiv ende.';
