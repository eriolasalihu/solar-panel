// The file both apps compile against: the load count and the request's
// checks run on the server (they count) and in the browser (the form
// answers at once). Canonical here; the web keeps a byte-identical copy
// (scripts/sync-transporti-shared.mjs copies it, shared-copies.spec.ts
// checks it). Add a file here and run `npm run transporti:sync-shared`.
export const SHARED_FILES = ['transporti-load.ts'] as const;

/** From this folder to the web's copy. */
export const WEB_SHARED_DIR =
  '../../../../../web/src/features/transporti/shared';
