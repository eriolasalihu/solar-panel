// The files both apps compile against: the offer engine runs on the server
// (its result counts) and in the browser (the page answers at once), spec
// 4.3. Canonical here; the web keeps a byte-identical copy
// (scripts/sync-ofertat-shared.mjs copies them, shared-copies.spec.ts
// checks them). Add a file here and run `npm run ofertat:sync-shared`.
export const SHARED_FILES = [
  'ofertat-exact.ts',
  'ofertat-format.ts',
  'ofertat-engine.ts',
  'ofertat-offer.ts',
] as const;

/** From this folder to the web's copy. */
export const WEB_SHARED_DIR = '../../../../../web/src/features/ofertat/shared';
