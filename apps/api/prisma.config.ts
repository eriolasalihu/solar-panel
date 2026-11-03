import { defineConfig } from 'prisma/config';

// With a config file Prisma no longer reads .env by itself. Locally the
// database URL is in .env; on Render it is already in the environment.
try {
  process.loadEnvFile();
} catch {
  // No .env file: the variables come from the environment.
}

// The schema is a folder (one .prisma file per area of the app) and the
// migrations live next to it, in prisma/migrations.
export default defineConfig({
  schema: 'prisma/schema',
  migrations: {
    path: 'prisma/migrations',
    seed: 'ts-node prisma/seeds/seed.ts',
  },
});
