import { readFileSync } from 'fs';
import { join } from 'path';

export type ReleaseInfo = {
  version: string;
  /** The git commit running, when the host tells us (Render does). */
  commit: string | null;
};

const GIT_COMMIT = /^[0-9a-f]{7,40}$/i;

/** Which version of the API is running: answered by GET /health. */
export function getReleaseInfo(
  env: NodeJS.ProcessEnv = process.env,
): ReleaseInfo {
  // package.json sits next to dist/ and src/ alike.
  const pkg = JSON.parse(
    readFileSync(join(__dirname, '..', '..', 'package.json'), 'utf8'),
  ) as { version: string };
  const commit = (env.RENDER_GIT_COMMIT ?? env.GIT_COMMIT ?? '').trim();
  return {
    version: pkg.version,
    commit: GIT_COMMIT.test(commit) ? commit.slice(0, 12) : null,
  };
}
