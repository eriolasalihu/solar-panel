// Runs after `npm run build`: checks the folder Render will start from, not
// the source. Fails the build (and so the deploy) if something is off.
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const dist = resolve(import.meta.dirname, '..', 'dist');

for (const file of ['main.js', 'app.module.js', 'docs/swagger.js']) {
  assert(existsSync(resolve(dist, file)), `Missing from the build: dist/${file}`);
}

// Tests and seeds must never ship: they could be started by mistake, and
// they hold test-only shortcuts.
const leaked = readdirSync(dist, { recursive: true })
  .map(String)
  .filter((f) => /\.(spec|int-spec|test)\.js$/.test(f) || /^(test|prisma)[/\\]/.test(f));
assert.deepEqual(leaked, [], `Not part of the app, but in dist/: ${leaked.join(', ')}`);

console.log('Build verified: dist/ has the app and nothing else.');
