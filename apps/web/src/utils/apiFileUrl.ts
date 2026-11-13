import { ENV_VARIABLES } from '@/config';

/**
 * A file link from the API ('/projects/files/12/content?exp=…&sig=…') as
 * the browser can open it: under the same base as every API call. The
 * link is signed, so <img> and new tabs need no login header. A link that
 * is already complete (https:, data:, blob:) is left as it is.
 */
export const apiFileUrl = (path: string) =>
  /^(?:https?:|data:|blob:)/.test(path)
    ? path
    : `${ENV_VARIABLES.API_BASE_URL.replace(/\/$/, '')}${path}`;
