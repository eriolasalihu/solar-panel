// Self-check of src/field/field-progress.ts with the PDF's numbers (no jest).
// Run: npx ts-node --transpile-only test/field-progress.check.ts
import { strict as assert } from 'assert';
import {
  addWorkingDays,
  cableMeters,
  currentPhase,
  dailyRate,
  kosovoDay,
  kosovoMinutes,
  lateWarning,
  layoutTotals,
  normalizePhone,
  panelsForTomorrow,
  phaseProgress,
  projectFieldPct,
  projectForecast,
  rowPitch,
  syncStageFor,
} from '../src/field/field-progress';

const near = (
  actual: number,
  expected: number,
  tolerance: number,
  what: string,
) =>
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${what}: ${actual} is not ≈ ${expected}`,
  );

// "Shtylla gjithsej = Rreshta × tavolina për rresht × shtylla për tavolinë":
// blocks A and B, 12 rows each, 8 tables/row, 3 posts/table -> 576.
const blocks = [
  { name: 'A', rows: 12, tablesPerRow: 8, postsPerTable: 3, panelsPerRow: 56 },
  { name: 'B', rows: 12, tablesPerRow: 8, postsPerTable: 3, panelsPerRow: 56 },
];
assert.deepEqual(layoutTotals(blocks), {
  PILES: 576,
  STRUCTURE: 24,
  PANELS: 1344,
});
assert.equal(layoutTotals([{ name: 'A', rows: 5 }]).PILES, null);

// Pitch (Prishtinë 42.6°, L 4.6 m, β 25°): α≈24°, H≈1.94, D≈4.4, P≈8.5, GCR≈0.54
const pitch = rowPitch(42.6, 4.6, 25);
near(pitch.alpha, 24, 0.1, 'α');
near(pitch.h, 1.94, 0.01, 'H');
near(pitch.d, 4.4, 0.05, 'D');
near(pitch.p, 8.5, 0.06, 'P');
near(pitch.gcr, 0.54, 0.005, 'GCR');
near(cableMeters(100, 4), 420, 1e-9, 'cable +5 %');
assert.equal(panelsForTomorrow(6, 56), 336);

// Ritmi ditor = mean of the last 5 report-days (two reports one day = one day).
const today = '2026-10-08'; // Thursday
const approved = [
  { date: '2026-09-30', qty: 40 },
  { date: '2026-10-01', qty: 50 },
  { date: '2026-10-02', qty: 30 },
  { date: '2026-10-02', qty: 30 }, // same day: 60
  { date: '2026-10-03', qty: 70 },
  { date: '2026-10-06', qty: 80 },
  { date: '2026-10-07', qty: 90 },
  { date: '2026-10-09', qty: 999 }, // after today: ignored
];
assert.equal(dailyRate(approved, today), (60 + 70 + 80 + 90 + 50) / 5); // 70
assert.equal(dailyRate([], today), 0);

const piles = phaseProgress(
  {
    status: 'IN_PROGRESS',
    unit: 'shtylla',
    total: 576,
    approved: approved.slice(0, 7), // 390 done
    subphasesDone: 2,
    subphasesTotal: 6,
    checksDone: 0,
    checksTotal: 4,
    plannedEnd: '2026-10-09',
  },
  today,
);
// done 390 of 576 -> 67 %; remaining 186 ÷ 70 -> 3 working days from
// Thursday: Fri 9, Sat 10, (Sun off) Mon 12; planned Fri 9 -> 2 days late.
assert.equal(piles.done, 390);
assert.equal(piles.pct, 67);
assert.equal(piles.dailyRate, 70);
assert.equal(piles.daysLeft, 3);
assert.equal(piles.forecastEnd, '2026-10-12');
assert.equal(piles.late, true);
assert.equal(piles.lateDays, 2);
assert.equal(
  lateWarning('3 · Shtyllat', piles.lateDays),
  'Faza 3 · Shtyllat do të vonohet 2 ditë sipas ritmit.',
);

const slower = phaseProgress(
  {
    status: 'IN_PROGRESS',
    unit: 'shtylla',
    total: 576,
    approved: [{ date: '2026-10-07', qty: 390 }],
    subphasesDone: 0,
    subphasesTotal: 6,
    checksDone: 0,
    checksTotal: 4,
    plannedEnd: '2026-10-12',
  },
  today,
);
assert.equal(slower.daysLeft, 1); // 186 ÷ 390
const rate70 = phaseProgress(
  {
    status: 'IN_PROGRESS',
    unit: 'shtylla',
    total: 576,
    approved: [
      { date: '2026-10-01', qty: 70 },
      { date: '2026-10-02', qty: 70 },
      { date: '2026-10-03', qty: 70 },
      { date: '2026-10-06', qty: 70 },
      { date: '2026-10-07', qty: 110 },
    ], // 390 done, rate 78
    subphasesDone: 0,
    subphasesTotal: 6,
    checksDone: 0,
    checksTotal: 4,
    plannedEnd: '2026-10-12',
  },
  today,
);
assert.equal(rate70.dailyRate, 78);
assert.equal(rate70.daysLeft, 3); // ceil(186 ÷ 78)
assert.equal(rate70.forecastEnd, '2026-10-12'); // Fri, Sat, Mon
assert.equal(rate70.late, false);
assert.equal(addWorkingDays('2026-10-10', 1), '2026-10-12'); // Sat -> Mon

// Capped at the total; no rate -> no forecast; overdue without rate is late.
const capped = phaseProgress(
  {
    status: 'IN_PROGRESS',
    unit: 'rreshta',
    total: 24,
    approved: [{ date: '2026-10-07', qty: 30 }],
    subphasesDone: 0,
    subphasesTotal: 6,
    checksDone: 0,
    checksTotal: 4,
    plannedEnd: null,
  },
  today,
);
assert.equal(capped.done, 24);
assert.equal(capped.pct, 100);
assert.equal(capped.daysLeft, 0);
const idle = phaseProgress(
  {
    status: 'IN_PROGRESS',
    unit: 'metra kanal',
    total: 1200,
    approved: [],
    subphasesDone: 0,
    subphasesTotal: 7,
    checksDone: 0,
    checksTotal: 5,
    plannedEnd: '2026-10-06',
  },
  today,
);
assert.equal(idle.dailyRate, 0);
assert.equal(idle.daysLeft, null);
assert.equal(idle.forecastEnd, null);
assert.equal(idle.lateDays, 2); // Wed 7, Thu 8

// OFFICE / HANDOVER: sub-phases + checks.
const office = phaseProgress(
  {
    status: 'IN_PROGRESS',
    unit: null,
    total: null,
    approved: [],
    subphasesDone: 3,
    subphasesTotal: 4,
    checksDone: 1,
    checksTotal: 4,
    plannedEnd: null,
  },
  today,
);
assert.equal(office.pct, 50);
assert.equal(office.done, 4);
assert.equal(office.total, 8);

assert.equal(projectFieldPct([100, 100, 100, 78, 29, 10, 0, 0, 0, 0]), 41);
assert.equal(
  currentPhase([
    { number: 0, status: 'DONE' },
    { number: 4, status: 'IN_PROGRESS' },
    { number: 3, status: 'IN_PROGRESS' },
    { number: 5, status: 'NOT_STARTED' },
  ])?.number,
  3,
);
assert.deepEqual(projectForecast('2026-10-20', [piles, rate70]), {
  forecastEnd: '2026-10-22',
  late: true,
  lateDays: 2,
});

// Commercial stage sync.
const ph = (
  key: string,
  number: number,
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'DONE',
) => ({ key, number, status });
assert.equal(syncStageFor([ph('OFFICE', 0, 'DONE')]), null);
assert.equal(
  syncStageFor([ph('OFFICE', 0, 'DONE'), ph('SURVEY', 1, 'IN_PROGRESS')]),
  'INSTALLATION',
);
assert.equal(syncStageFor([ph('TESTING', 8, 'IN_PROGRESS')]), 'GRID');
assert.equal(syncStageFor([ph('HANDOVER', 9, 'IN_PROGRESS')]), 'HANDOVER');
assert.equal(syncStageFor([ph('HANDOVER', 9, 'DONE')]), 'WARRANTY');

// Phones.
for (const p of [
  '044 111 222',
  '+383 44 111 222',
  '38344111222',
  '0038344111222',
  '044-111-222',
  '44111222',
]) {
  assert.equal(normalizePhone(p), '+38344111222', p);
}
assert.equal(normalizePhone('+41 79 123 45 67'), '+41791234567');
assert.equal(normalizePhone('12345'), null);
assert.equal(normalizePhone('abc'), null);
assert.equal(normalizePhone('+383 44 111 22'), null);

// Kosovo clock: 15:30 UTC in October (CEST) is 17:30 there.
assert.equal(kosovoMinutes(new Date('2026-10-08T15:30:00Z')), 17 * 60 + 30);
assert.equal(kosovoDay(new Date('2026-10-08T22:30:00Z')), '2026-10-09');

console.log('field-progress: all checks passed');
