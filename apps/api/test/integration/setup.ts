// Runs before every integration test file. Stops the run unless it is
// pointed at a throwaway test database (scripts/test-integration.sh): these
// tests create and delete rows.
const url = process.env.DATABASE_URL ?? '';
const db = url.split('?')[0].split('/').pop() ?? '';

if (process.env.NODE_ENV !== 'test' || !/(_it_|test)/.test(db)) {
  throw new Error(
    'Integration tests run only through `npm run test:integration` ' +
      `(NODE_ENV=test and a test database), not against "${db}".`,
  );
}
