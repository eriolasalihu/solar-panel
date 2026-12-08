import { AbsenceKind, AbsenceState, LejeReason } from '@prisma/client';
import {
  AbsenceRow,
  awayUntil,
  balance,
  BalanceInput,
  checkRequest,
  defaultAnnualDays,
  entitlementTooLow,
  LeaveRangeError,
  leaveAttention,
  workingDays,
} from './leave-engine';

// Spec 13, tests 1–6, on the pure engine.

const HOLIDAYS = new Set([
  '2026-01-01',
  '2026-01-02',
  '2026-01-07',
  '2026-02-17',
  '2026-03-20',
  '2026-04-06',
  '2026-04-09',
  '2026-04-13',
  '2026-05-01',
  '2026-05-09',
  '2026-05-27',
  '2026-12-25',
  '2027-01-01',
]);

let nextId = 1;
const absence = (
  kind: AbsenceKind,
  fromOn: string,
  toOn: string,
  state: AbsenceState = AbsenceState.APROVUAR,
  excludedDates: string[] = [],
): AbsenceRow => ({ id: nextId++, kind, state, fromOn, toOn, excludedDates });

const { VJETOR, MJEKESOR, PA_PAGESE } = AbsenceKind;
const { KERKUAR, APROVUAR, REFUZUAR } = AbsenceState;

/** The demo person of spec 13 test 3: 12 used, 8 left, 3 sick, 1 unpaid. */
const demo = (): BalanceInput => ({
  firstStart: '2024-03-01',
  holidays: HOLIDAYS,
  entitlements: [],
  absences: [
    absence(VJETOR, '2026-07-13', '2026-07-24'), // 10
    absence(VJETOR, '2026-08-17', '2026-08-18'), // 2
    absence(MJEKESOR, '2026-03-02', '2026-03-04'), // 3
    absence(PA_PAGESE, '2026-10-16', '2026-10-16'), // 1
  ],
});
const TODAY = '2026-12-08';

describe('leave engine · 1 working days', () => {
  it('skips the weekend', () => {
    expect(workingDays('2026-12-04', '2026-12-07', HOLIDAYS)).toBe(2);
  });
  it('skips a public holiday', () => {
    // Thu 24, Fri 25 (Krishtlindjet), weekend, Mon 28.
    expect(workingDays('2026-12-24', '2026-12-28', HOLIDAYS)).toBe(2);
  });
  it('skips an unticked day', () => {
    expect(
      workingDays('2026-12-07', '2026-12-11', HOLIDAYS, ['2026-12-09']),
    ).toBe(4);
  });
  it('counts one day', () => {
    expect(workingDays('2026-12-08', '2026-12-08', HOLIDAYS)).toBe(1);
  });
  it('refuses a range that ends before it starts', () => {
    expect(() => workingDays('2026-12-10', '2026-12-08', HOLIDAYS)).toThrow(
      LeaveRangeError,
    );
  });
});

describe('leave engine · 2 entitlement', () => {
  it('is 20 by default', () => {
    expect(defaultAnnualDays('2023-01-09', 2026, TODAY).days).toBe(20);
    expect(defaultAnnualDays(null, 2026, TODAY).days).toBe(20);
  });
  it('adds 1 at 5 full years and 2 at 10', () => {
    expect(defaultAnnualDays('2021-02-01', 2026, TODAY)).toMatchObject({
      days: 21,
      seniority: 1,
    });
    expect(defaultAnnualDays('2016-06-01', 2026, TODAY).days).toBe(22);
    // Not yet 5 full years.
    expect(defaultAnnualDays('2021-12-20', 2026, TODAY).days).toBe(20);
  });
  it('accrues 1.5 a month in the first 6 months', () => {
    const start = '2026-03-01';
    expect(defaultAnnualDays(start, 2026, '2026-05-01')).toMatchObject({
      days: 3,
      firstYear: true,
    });
    expect(defaultAnnualDays(start, 2026, '2026-08-01').days).toBe(7.5);
    expect(defaultAnnualDays(start, 2026, '2026-09-01')).toMatchObject({
      days: 20,
      firstYear: false,
    });
  });
  it('an owner may give more, never fewer', () => {
    expect(entitlementTooLow(19, 20)).toBe(true);
    expect(entitlementTooLow(22, 20)).toBe(false);
    const b = balance(
      {
        ...demo(),
        entitlements: [
          { year: 2026, annualDays: 18, extraDays: 2, carriedOverDays: null },
        ],
      },
      2026,
      TODAY,
    );
    // 18 is ignored (below the default); the extra 2 days count.
    expect(b.annual).toMatchObject({ entitlement: 20, extra: 2, total: 22 });
  });
});

describe('leave engine · 3 balances', () => {
  it('gives the demo numbers', () => {
    const b = balance(demo(), 2026, TODAY);
    expect(b.annual).toMatchObject({ used: 12, left: 8, total: 20 });
    expect(b.sick).toEqual({ used: 3, of: 20 });
    expect(b.leje).toBe(0);
    expect(b.unpaid).toBe(1);
    expect(b.taken).toBe(16);
  });
  it('a request changes nothing; approval of 3 days gives 15 and 5; refusal changes nothing', () => {
    const input = demo();
    const request = absence(VJETOR, '2026-12-28', '2026-12-30', KERKUAR);
    input.absences.push(request);
    const asked = balance(input, 2026, TODAY);
    expect(asked.annual).toMatchObject({ used: 12, left: 8, pending: 3 });

    request.state = APROVUAR;
    expect(balance(input, 2026, TODAY).annual).toMatchObject({
      used: 15,
      left: 5,
      pending: 0,
    });

    request.state = REFUZUAR;
    expect(balance(input, 2026, TODAY).annual).toMatchObject({
      used: 12,
      left: 8,
      pending: 0,
    });
  });
  it('splits a leave over new year by the days of each year', () => {
    const input = demo();
    // Mon 28 Dec 2026 – Mon 4 Jan 2027: 28, 29, 30, 31 Dec, 4 Jan.
    input.absences.push(absence(VJETOR, '2026-12-28', '2027-01-04'));
    expect(balance(input, 2026, TODAY).annual.used).toBe(16);
    expect(balance(input, 2027, '2027-01-05').annual.used).toBe(1);
  });
});

describe('leave engine · 4 carry-over', () => {
  it('moves the unused days to the next year and drops them after 30 June', () => {
    const input = demo(); // 8 left at the end of 2026
    input.absences.push(absence(VJETOR, '2027-04-05', '2027-04-07')); // 3
    const spring = balance(input, 2027, '2027-03-01');
    expect(spring.annual.carry).toMatchObject({
      carriedIn: 8,
      deadline: '2027-06-30',
      past: false,
      dropped: 0,
    });
    expect(spring.annual).toMatchObject({ total: 28, used: 3, left: 25 });

    const summer = balance(input, 2027, '2027-07-01');
    expect(summer.annual.carry).toMatchObject({
      carriedIn: 8,
      carryUsed: 3,
      dropped: 5,
      past: true,
    });
    expect(summer.annual).toMatchObject({ total: 23, used: 3, left: 20 });
  });
  it('starts counting in 2026 and takes an owner-typed carry', () => {
    // Started in 2018: the years before 2026 are not known, so 0 carried.
    const input: BalanceInput = { ...demo(), firstStart: '2018-01-08' };
    expect(balance(input, 2026, TODAY).annual.carry.carriedIn).toBe(0);
    input.entitlements = [
      { year: 2026, annualDays: null, extraDays: 0, carriedOverDays: 4 },
    ];
    // Deadline 30 June passed; 4 carried, all used by then? None before July.
    const b = balance(input, 2026, '2026-05-02');
    expect(b.annual.carry).toMatchObject({ carriedIn: 4, past: false });
    expect(b.annual.total).toBe(25); // 21 (8 years) + 4
  });
  it('lists last year’s unused days after 1 May', () => {
    const input = demo();
    const may = balance(input, 2027, '2027-05-02');
    const rows = leaveAttention(
      { absences: input.absences, balance: may },
      '2027-05-02',
    );
    expect(rows.last).toEqual([
      expect.objectContaining({ kind: 'carry_unused', count: 8 }),
    ]);
    const april = balance(input, 2027, '2027-04-20');
    expect(
      leaveAttention({ absences: input.absences, balance: april }, '2027-04-20')
        .last,
    ).toEqual([]);
  });
});

describe('leave engine · 5 checks', () => {
  const base = {
    kind: VJETOR,
    holidays: HOLIDAYS,
    tasks: [],
    phases: [],
  };
  it('enough / not enough balance', () => {
    const ok = checkRequest(
      { ...base, from: '2026-12-28', to: '2026-12-30', annualLeft: 8 },
      '2026-12-07',
    );
    expect(ok.workingDays).toBe(3);
    expect(ok.balance).toEqual({ ok: true, left: 8, leftAfter: 5, short: 0 });
    const short = checkRequest(
      { ...base, from: '2027-01-11', to: '2027-01-25', annualLeft: 8 },
      '2026-12-07',
    );
    expect(short.balance).toMatchObject({ ok: false, short: 3 });
  });
  it('21 days ahead passes and 6 days ahead warns', () => {
    expect(
      checkRequest(
        { ...base, from: '2026-12-28', to: '2026-12-30', annualLeft: 8 },
        '2026-12-07',
      ).notice,
    ).toEqual({ ok: true, daysAhead: 21, required: 15 });
    expect(
      checkRequest(
        { ...base, from: '2026-12-14', to: '2026-12-15', annualLeft: 8 },
        TODAY,
      ).notice,
    ).toMatchObject({ ok: false, daysAhead: 6 });
  });
  it('lists a task with a deadline and a phase inside the range', () => {
    const c = checkRequest(
      {
        ...base,
        from: '2026-12-28',
        to: '2026-12-30',
        annualLeft: 8,
        tasks: [
          { id: 1, title: 'Dërgo ofertën', dueDate: '2026-12-29' },
          { id: 2, title: 'Më vonë', dueDate: '2027-01-15' },
        ],
        phases: [
          {
            id: 7,
            title: 'Montimi',
            project: 'Shtëpia Berisha',
            planStart: '2026-12-21',
            planEnd: '2026-12-28',
          },
        ],
      },
      '2026-12-07',
    );
    expect(c.work.ok).toBe(false);
    expect(c.work.items.map((i) => [i.type, i.id, i.on])).toEqual([
      ['phase', 7, '2026-12-28'],
      ['task', 1, '2026-12-29'],
    ]);
  });
  it('warns over the legal days of a special leave; sick leave has no balance or notice', () => {
    const leje = checkRequest(
      {
        ...base,
        kind: AbsenceKind.LEJE,
        lejeReason: LejeReason.DHURIM_GJAKU,
        from: '2026-12-08',
        to: '2026-12-09',
        annualLeft: 8,
      },
      TODAY,
    );
    expect(leje.leje).toEqual({ ok: false, max: 1 });
    expect(leje.balance).toBeNull();
    const sick = checkRequest(
      { ...base, kind: MJEKESOR, from: TODAY, to: TODAY, annualLeft: 8 },
      TODAY,
    );
    expect(sick.balance).toBeNull();
    expect(sick.notice).toBeNull();
  });
});

describe('leave engine · 6 states', () => {
  it('sick days inside approved annual leave give the days back', () => {
    const input = demo();
    input.absences.push(absence(MJEKESOR, '2026-07-20', '2026-07-21'));
    const b = balance(input, 2026, TODAY);
    expect(b.annual).toMatchObject({ used: 10, left: 10 });
    expect(b.sick.used).toBe(5);
  });
  it('an open request is listed first under Kërkon vëmendje', () => {
    const input = demo();
    const r = absence(VJETOR, '2026-12-28', '2026-12-30', KERKUAR);
    input.absences.push(r);
    const rows = leaveAttention(
      { absences: input.absences, balance: balance(input, 2026, TODAY) },
      TODAY,
    );
    expect(rows.first).toEqual([
      expect.objectContaining({ kind: 'leave_request', absenceId: r.id }),
    ]);
  });
  it('sick days at 15 or more are listed', () => {
    const input = demo();
    input.absences.push(absence(MJEKESOR, '2026-11-02', '2026-11-13')); // 10
    input.absences.push(absence(MJEKESOR, '2026-11-16', '2026-11-17')); // 2
    const b = balance(input, 2026, TODAY);
    expect(b.sick.used).toBe(15);
    expect(
      leaveAttention({ absences: input.absences, balance: b }, TODAY).last,
    ).toEqual([expect.objectContaining({ kind: 'sick_many', count: 15 })]);
  });
  it('"në pushim deri" runs through the weekend into the next approved leave', () => {
    const rows = [
      absence(VJETOR, '2026-12-07', '2026-12-11'),
      absence(VJETOR, '2026-12-14', '2026-12-18'),
      absence(VJETOR, '2026-12-28', '2026-12-30', KERKUAR),
    ];
    expect(awayUntil(rows, TODAY, HOLIDAYS)).toEqual({
      until: '2026-12-18',
      kind: VJETOR,
    });
    expect(awayUntil(rows, '2026-12-28', HOLIDAYS)).toBeNull();
  });
});
