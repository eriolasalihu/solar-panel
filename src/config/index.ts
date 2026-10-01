/**
 * Single place where raw `import.meta.env` access is allowed. Everything else
 * reads from ENV_VARIABLES so a missing key fails here rather than at a call site.
 */
export const ENV_VARIABLES = {
  /** Base path for API calls. In dev this is proxied to nestjs-api (see vite.config.ts). */
  API_BASE_URL: import.meta.env.VITE_API_BASE_URL ?? '/api',
  APP_NAME: import.meta.env.VITE_APP_NAME ?? 'Solar Panel Company',
} as const;

export { theme } from './MantineTheme';
export * from './constants';
