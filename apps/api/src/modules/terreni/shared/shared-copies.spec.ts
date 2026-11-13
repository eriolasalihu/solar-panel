import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { SHARED_FILES, WEB_SHARED_DIR } from './shared-files';

// The engine and the contract types live here and are copied, byte for
// byte, into the web app (apps/web/src/features/terreni/shared): one source
// of truth for both builds without a workspace package (Render builds the
// API alone, Vercel the web alone). `npm run terreni:sync-shared` copies;
// this test fails when a copy drifts.
describe('Terreni shared files', () => {
  const webDir = join(__dirname, WEB_SHARED_DIR);

  it.each(SHARED_FILES)('%s is identical in apps/web', (file) => {
    const webFile = join(webDir, file);
    if (!existsSync(join(webDir, '..'))) {
      // The API checked out alone (a deploy): nothing to compare with.
      return;
    }
    expect(existsSync(webFile)).toBe(true);
    expect(readFileSync(webFile, 'utf8')).toBe(
      readFileSync(join(__dirname, file), 'utf8'),
    );
  });
});
