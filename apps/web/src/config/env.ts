/**
 * Single place where raw `import.meta.env` access is allowed. Everything else
 * reads from ENV_VARIABLES so a missing key fails here rather than at a call site.
 */
export const ENV_VARIABLES = {
  /** Base path for API calls. In dev this is proxied to nestjs-api (see vite.config.ts). */
  API_BASE_URL: import.meta.env.VITE_API_BASE_URL ?? '/api',
  APP_NAME: import.meta.env.VITE_APP_NAME ?? 'ACE Solar Energy',
  /**
   * When true, every admin page requires a login (VITE_AUTH_ENABLED=true in
   * .env.local). Leave it off to work on the UI without logging in.
   */
  AUTH_ENABLED: import.meta.env.VITE_AUTH_ENABLED === 'true',
} as const;
