import { validateEnv } from './env.validation';

const base = {
  DATABASE_URL: 'postgresql://localhost/acsolar',
  JWT_SECRET: 'x'.repeat(48),
};

describe('validateEnv: API docs (Swagger)', () => {
  it('turns the docs on in development by default', () => {
    expect(validateEnv(base).SWAGGER_ENABLED).toBe(true);
  });

  it('keeps them off in production by default', () => {
    expect(
      validateEnv({ ...base, NODE_ENV: 'production' }).SWAGGER_ENABLED,
    ).toBe(false);
  });

  it('can turn them off in development', () => {
    expect(
      validateEnv({ ...base, SWAGGER_ENABLED: 'false' }).SWAGGER_ENABLED,
    ).toBe(false);
  });

  it('refuses them in production without a user and password', () => {
    expect(() =>
      validateEnv({ ...base, NODE_ENV: 'production', SWAGGER_ENABLED: 'true' }),
    ).toThrow('needs SWAGGER_USER and SWAGGER_PASSWORD');
  });

  it('refuses a short password in production', () => {
    expect(() =>
      validateEnv({
        ...base,
        NODE_ENV: 'production',
        SWAGGER_ENABLED: 'true',
        SWAGGER_USER: 'docs',
        SWAGGER_PASSWORD: 'short',
      }),
    ).toThrow('at least 16 characters');
  });

  it('allows them in production with a user and a long password', () => {
    const env = validateEnv({
      ...base,
      NODE_ENV: 'production',
      SWAGGER_ENABLED: 'true',
      SWAGGER_USER: 'docs',
      SWAGGER_PASSWORD: 'a-long-docs-password',
    });
    expect(env.SWAGGER_ENABLED).toBe(true);
  });

  it('refuses a user without a password', () => {
    expect(() => validateEnv({ ...base, SWAGGER_USER: 'docs' })).toThrow(
      'go together',
    );
  });

  it('refuses a flag that is not true or false', () => {
    expect(() => validateEnv({ ...base, SWAGGER_ENABLED: 'yes' })).toThrow(
      'must be true or false',
    );
  });
});
