/**
 * Single place where raw `import.meta.env` access is allowed. Everything else
 * reads from ENV_VARIABLES so a missing key fails here rather than at a call site.
 */
export const ENV_VARIABLES = {
  /** Base path for API calls. In dev this is proxied to nestjs-api (see vite.config.ts). */
  API_BASE_URL: import.meta.env.VITE_API_BASE_URL ?? '/api',
  APP_NAME: import.meta.env.VITE_APP_NAME ?? 'ACE Solar Energy',
  /**
   * Every admin page requires a login. Only VITE_AUTH_ENABLED=false (in
   * .env.local, for UI work) turns it off, so a deploy that forgets the
   * variable is still locked.
   */
  AUTH_ENABLED: import.meta.env.VITE_AUTH_ENABLED !== 'false',
} as const;
