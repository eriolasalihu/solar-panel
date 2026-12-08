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

  // R2 (uploads in the bucket instead of on disk): all four or none, so a
  // half-filled setup fails at startup, not on the first upload.
  const r2 = [
    'R2_ACCOUNT_ID',
    'R2_ACCESS_KEY_ID',
    'R2_SECRET_ACCESS_KEY',
    'R2_BUCKET',
  ];
  const r2Set = r2.filter((key) => text(key));
  if (r2Set.length > 0 && r2Set.length < r2.length) {
    problems.push(
      `R2 needs all of ${r2.join(', ')}; missing: ${r2.filter((key) => !text(key)).join(', ')}`,
    );
  }

  // Profili i punonjësit: the key that encrypts the personal number and
  // the bank account (rule A-9). Optional (the profile refuses to save
  // those two fields without it); when set, 32 bytes in base64.
  const profileKey = text('PROFILE_DATA_KEY');
  if (profileKey && Buffer.from(profileKey, 'base64').length !== 32) {
    problems.push(
      'PROFILE_DATA_KEY must be 32 random bytes in base64 ' +
        "(node -e \"console.log(require('crypto').randomBytes(32).toString('base64'))\")",
    );
  }

  // API docs (/docs): on in development, off in production unless
  // SWAGGER_ENABLED=true. In production they need a user name and password,
  // so the list of routes is never public.
  const production = text('NODE_ENV') === 'production';
  const swaggerFlag = text('SWAGGER_ENABLED');
  if (swaggerFlag && swaggerFlag !== 'true' && swaggerFlag !== 'false') {
    problems.push(
      `SWAGGER_ENABLED must be true or false, got "${swaggerFlag}"`,
    );
  }
  const swaggerEnabled = swaggerFlag ? swaggerFlag === 'true' : !production;
  const swaggerUser = text('SWAGGER_USER');
  const swaggerPassword = text('SWAGGER_PASSWORD');
  if (Boolean(swaggerUser) !== Boolean(swaggerPassword)) {
    problems.push(
      'SWAGGER_USER and SWAGGER_PASSWORD go together: set both or neither',
    );
  }
  if (swaggerEnabled && production) {
    if (!swaggerUser || !swaggerPassword) {
      problems.push(
        'SWAGGER_ENABLED in production needs SWAGGER_USER and SWAGGER_PASSWORD',
      );
    } else if (swaggerPassword.length < 16) {
      problems.push(
        'SWAGGER_PASSWORD must be at least 16 characters in production',
      );
    }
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

  const whole = (key: string, fallback: number) => {
    const raw = text(key);
    if (!raw) return fallback;
    const value = Number(raw);
    if (!Number.isInteger(value) || value < 1) {
      problems.push(`${key} must be a whole number above 0, got "${raw}"`);
    }
    return value;
  };

  const validated = {
    ...env,
    PORT: port('PORT', 3001),
    SMTP_PORT: port('SMTP_PORT', 587),
    // Where uploaded project files are kept (relative to the working dir).
    UPLOADS_DIR: text('UPLOADS_DIR') || './uploads',
    SWAGGER_ENABLED: swaggerEnabled,
    // Requests per address per 5 minutes in production (see http-security.ts).
    RATE_LIMIT_MAX: whole('RATE_LIMIT_MAX', 3000),
  };

  if (problems.length > 0) {
    throw new Error(`Invalid configuration:\n- ${problems.join('\n- ')}`);
  }
  return validated;
}
