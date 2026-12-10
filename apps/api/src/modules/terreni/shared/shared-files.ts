// The files both apps compile against. Canonical here; the web keeps a
// byte-identical copy (scripts/sync-terreni-shared.mjs copies them,
// shared-copies.spec.ts checks them). Add a file here and run
// `npm run terreni:sync-shared`.
export const SHARED_FILES = [
  'terreni-progress.ts',
  'terreni-blueprint.ts',
  'terreni-types.ts',
  'terreni-kulm.ts',
  'terreni-units.ts',
  'terreni-fazat.ts',
] as const;

/** From this folder to the web's copy. */
export const WEB_SHARED_DIR = '../../../../../web/src/features/terreni/shared';
