// Copies the Transporti shared file (the load count and the checks of a
// request) from the API, where they are canonical, into the web app:
//
//   npm run transporti:sync-shared          copy
//   npm run transporti:sync-shared -- --check   only report what differs (exit 1)
//
// The unit test src/modules/transporti/shared/shared-copies.spec.ts fails when
// a copy drifts, so `npm test` keeps both apps on the same checks.
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const from = resolve(here, '..', 'src/modules/transporti/shared');
const to = resolve(here, '..', '..', 'web/src/features/transporti/shared');
// The list lives in shared-files.ts (one place for the script and the test).
const files = [
  ...readFileSync(join(from, 'shared-files.ts'), 'utf8')
    .split('SHARED_FILES = [')[1]
    .split(']')[0]
    .matchAll(/'([^']+\.ts)'/g),
].map((m) => m[1]);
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
if (!drift) console.log('Transporti shared files are in sync.');
