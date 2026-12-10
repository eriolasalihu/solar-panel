// Copies the Terreni shared files (progress engine, blueprint helpers,
// contract types) from the API, where they are canonical, into the web app:
//
//   npm run terreni:sync-shared          copy
//   npm run terreni:sync-shared -- --check   only report what differs (exit 1)
//
// The unit test src/modules/terreni/shared/shared-copies.spec.ts fails when
// a copy drifts, so `npm test` keeps both apps on the same engine.
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const from = resolve(here, '..', 'src/modules/terreni/shared');
const to = resolve(here, '..', '..', 'web/src/features/terreni/shared');
const files = [
  'terreni-progress.ts',
  'terreni-blueprint.ts',
  'terreni-types.ts',
  'terreni-kulm.ts',
  'terreni-units.ts',
  'terreni-fazat.ts',
];
const check = process.argv.includes('--check');

let drift = 0;
mkdirSync(to, { recursive: true });
for (const file of files) {
  const source = join(from, file);
  const target = join(to, file);
  const same =
    existsSync(target) &&
    readFileSync(source, 'utf8') === readFileSync(target, 'utf8');
  if (same) continue;
  drift += 1;
  if (check) {
    console.error(`differs: ${file}`);
  } else {
    copyFileSync(source, target);
    console.log(`copied: ${file}`);
  }
}
if (check && drift) process.exit(1);
if (!drift) console.log('Terreni shared files are in sync.');
