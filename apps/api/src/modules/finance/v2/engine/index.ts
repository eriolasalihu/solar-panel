// Financa v2 engine: pure functions for every formula in spec section 6.
// No database access in here; services pass rows in and get numbers back.
// Tested against docs/financa/fixtures.json (engine.fixtures.spec.ts).

export * from './dates';
export * from './money';
export * from './money-in';
export * from './money-out';
export * from './project-cost';
export * from './bank-loan';
export * from './forecast';
export * from './totals';
