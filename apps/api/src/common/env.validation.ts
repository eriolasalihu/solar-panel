// Checks the environment once at startup (ConfigModule `validate`), so a
// missing or unsafe setting stops the app with a clear message instead of
// failing later on the first request that needs it.
export function validateEnv(env: Record<string, unknown>) {
  const problems: string[] = [];
  const text = (key: string) =>
    typeof env[key] === 'string' ? (env[key] as string).trim() : '';

  if (!text('DATABASE_URL')) {
    problems.push('DATABASE_URL is required');
  }

  const secret = text('JWT_SECRET');
  if (secret.length < 32 || secret === 'change-me') {
    problems.push(
      'JWT_SECRET must be a random string of at least 32 characters ' +
        '(see .env.example for how to generate one)',
    );
  }

  const port = (key: string, fallback: number) => {
    const raw = text(key);
    if (!raw) return fallback;
    const value = Number(raw);
    if (!Number.isInteger(value) || value < 1 || value > 65535) {
      problems.push(`${key} must be a port number (1-65535), got "${raw}"`);
    }
    return value;
  };

  const validated = {
    ...env,
    PORT: port('PORT', 3001),
    SMTP_PORT: port('SMTP_PORT', 587),
    // Where uploaded project files are kept (relative to the working dir).
    UPLOADS_DIR: text('UPLOADS_DIR') || './uploads',
  };

  if (problems.length > 0) {
    throw new Error(`Invalid configuration:\n- ${problems.join('\n- ')}`);
  }
  return validated;
}
