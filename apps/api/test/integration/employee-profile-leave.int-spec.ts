import { randomBytes } from 'crypto';
import { StockRole } from '@prisma/client';
import { kosovoDay } from '../../src/common/kosovo-time';
import { startTestApp } from './test-app';

type TestApp = Awaited<ReturnType<typeof startTestApp>>;

// Profili i punonjësit, phase 2 (docs/profili/PROFILI-SPEC.md): Pushimet.
// Spec 13 test 11 end to end (the employee asks, the owner approves in one
// tap, every counter agrees), the states of 6.5, and the leave cells of
// section 9, through the real guards on a throwaway database.

const DAY_MS = 86_400_000;
const add = (d: string, n: number) =>
  new Date(Date.parse(`${d}T00:00:00Z`) + n * DAY_MS)
    .toISOString()
    .slice(0, 10);
const weekday = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
/** The first Monday on or after `d`. */
const mondayFrom = (d: string) => {
  let x = d;
  while (weekday(x) !== 1) x = add(x, 1);
  return x;
};

describe('Employee profile · phase 2 leave (real database)', () => {
  let t: TestApp;
  const before = {
    flag: process.env.EMPLOYEE_PROFILE,
    key: process.env.PROFILE_DATA_KEY,
  };
  let person: number; // Agon
  const u: Record<
    'owner' | 'owner2' | 'self' | 'finance' | 'colleague',
    number
  > = { owner: 0, owner2: 0, self: 0, finance: 0, colleague: 0 };

  const today = kosovoDay(new Date());
  // The request: Monday to Wednesday, at least 15 days ahead (no late notice).
  const reqFrom = mondayFrom(add(today, 15));
  const reqTo = add(reqFrom, 2);
  // The demo year is the request's year, so 12 + 3 = 15 in one counter.
  const Y = Number(reqFrom.slice(0, 4));
  const inY = (mmdd: string) => mondayFrom(`${Y}-${mmdd}`);

  const leave = async (who: number) =>
    (
      await t
        .as(who)
        .get(`/employee-profile/${person}/leave?year=${Y}`)
        .expect(200)
    ).body;
  const absence = (who: number, body: Record<string, unknown>) =>
    t.as(who).post(`/employee-profile/${person}/absences`, body);

  beforeAll(async () => {
    process.env.PROFILE_DATA_KEY = randomBytes(32).toString('base64');
    process.env.EMPLOYEE_PROFILE = 'true';
    t = await startTestApp();
    person = (await t.fixtures.employee()).id;
    u.owner = (await t.fixtures.user(StockRole.ADMIN)).id;
    u.owner2 = (await t.fixtures.user(StockRole.ADMIN)).id;
    u.self = (await t.fixtures.user(StockRole.REQUESTER, person)).id;
    u.finance = (await t.fixtures.user(StockRole.VIEWER)).id;
    await t.prisma.user.update({
      where: { id: u.finance },
      data: { customsFinance: true },
    });
    u.colleague = (await t.fixtures.user(StockRole.MANAGER)).id;

    // A contract from two years back: 20 days, no first-year rule.
    await t
      .as(u.owner)
      .upload(
        `/employee-profile/${person}/contracts`,
        'file',
        {
          buffer: Buffer.from('%PDF-1.4\n%%EOF\n'),
          name: 'kontrata.pdf',
        },
        {
          kind: 'CONTRACT',
          type: 'PA_AFAT',
          startsOn: `${Y - 2}-03-01`,
          hoursPerWeek: '40',
        },
      )
      .expect(201);
  });

  afterAll(async () => {
    for (const [k, v] of [
      ['EMPLOYEE_PROFILE', before.flag],
      ['PROFILE_DATA_KEY', before.key],
    ] as const) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    await t.app.close();
  });

  it('owners add absences approved at once; the counters give the demo numbers', async () => {
    // Nothing carried in from last year in this demo.
    await t
      .as(u.owner)
      .put(`/employee-profile/${person}/leave/entitlement`, {
        year: Y,
        carriedOverDays: 0,
      })
      .expect(200);
    const july = inY('07-08');
    for (const body of [
      { kind: 'VJETOR', fromOn: july, toOn: add(july, 11) }, // 10
      { kind: 'VJETOR', fromOn: inY('08-10'), toOn: add(inY('08-10'), 1) }, // 2
      // Early February: no public holiday in that week in any year (in
      // March 2027 the same Monday-Wednesday met Fitër Bajrami).
      { kind: 'MJEKESOR', fromOn: inY('02-01'), toOn: add(inY('02-01'), 2) }, // 3
      {
        kind: 'PA_PAGESE',
        fromOn: add(inY('10-12'), 4),
        toOn: add(inY('10-12'), 4),
      }, // 1
    ]) {
      const res = await absence(u.owner, body).expect(201);
      expect(res.body.state).toBe('APROVUAR');
    }
    const l = await leave(u.owner);
    expect(l.balance.annual).toMatchObject({ used: 12, left: 8, total: 20 });
    expect(l.balance.sick).toEqual({ used: 3, of: 20 });
    expect([l.balance.leje, l.balance.unpaid, l.balance.taken]).toEqual([
      0, 1, 16,
    ]);
    expect(l.can).toMatchObject({ decide: true, ask: false });
  });

  it('refuses a clash, an empty range and fewer days than the law', async () => {
    const july = inY('07-08');
    await absence(u.owner, { kind: 'VJETOR', fromOn: july, toOn: july }).expect(
      409,
    );
    const saturday = add(july, 5);
    await absence(u.owner, {
      kind: 'VJETOR',
      fromOn: saturday,
      toOn: add(saturday, 1),
    }).expect(400);
    await absence(u.owner, {
      kind: 'LEJE',
      fromOn: reqFrom,
      toOn: reqFrom,
    }).expect(400);
    await t
      .as(u.owner)
      .put(`/employee-profile/${person}/leave/entitlement`, {
        year: Y,
        annualDays: 15,
      })
      .expect(400);
  });

  let requestId = 0;

  it('the employee asks on the phone; the request waits and shows everywhere', async () => {
    const preview = await t
      .as(u.self)
      .post(`/employee-profile/${person}/leave/preview`, {
        kind: 'VJETOR',
        fromOn: reqFrom,
        toOn: reqTo,
      })
      .expect(201);
    expect(preview.body.candidates).toEqual([reqFrom, add(reqFrom, 1), reqTo]);
    expect(preview.body.checks.balance).toMatchObject({
      ok: true,
      leftAfter: 5,
    });
    expect(preview.body.checks.notice.ok).toBe(true);

    const res = await absence(u.self, {
      kind: 'VJETOR',
      fromOn: reqFrom,
      toOn: reqTo,
      note: 'Festat me familjen',
    }).expect(201);
    expect(res.body.state).toBe('KERKUAR');
    requestId = res.body.id;

    // A request is not taken from the counter.
    const l = await leave(u.owner);
    expect(l.balance.annual).toMatchObject({ used: 12, left: 8, pending: 3 });
    expect(l.requests).toHaveLength(1);
    expect(l.requests[0].checks.balance.leftAfter).toBe(5);

    const p = (
      await t.as(u.owner).get(`/employee-profile/${person}`).expect(200)
    ).body;
    expect(p.overview.attention[0]).toMatchObject({
      kind: 'leave_request',
      absenceId: requestId,
      tab: 'pushimet',
    });
    expect(p.header.openRequests).toBe(1);

    const decisions = await t
      .as(u.owner)
      .get('/employee-profile/leave/decisions')
      .expect(200);
    expect(
      decisions.body.requests.map((r: { absenceId: number }) => r.absenceId),
    ).toContain(requestId);
    await t
      .as(u.colleague)
      .get('/employee-profile/leave/decisions')
      .expect(403);

    // Both owners are told; the employee is not told of their own request.
    // Other suites share the database (and its owners): count ours only.
    const told = await t.prisma.notification.findMany({
      where: { type: 'LEAVE_REQUEST', userId: { in: Object.values(u) } },
      select: { userId: true },
    });
    expect(told.map((n) => n.userId).sort()).toEqual(
      [u.owner, u.owner2].sort(),
    );
  });

  it('the owner approves in one tap; every counter and calendar agrees', async () => {
    await t
      .as(u.owner)
      .post(`/employee-profile/absences/${requestId}/approve`)
      .expect(201);
    // A second tap (or the other owner) changes nothing.
    await t
      .as(u.owner2)
      .post(`/employee-profile/absences/${requestId}/approve`)
      .expect(409);

    const l = await leave(u.self);
    expect(l.balance.annual).toMatchObject({ used: 15, left: 5, pending: 0 });
    expect(l.requests).toEqual([]);
    const row = l.absences.find((a: { id: number }) => a.id === requestId);
    expect(row).toMatchObject({
      state: 'APROVUAR',
      days: [reqFrom, add(reqFrom, 1), reqTo],
    });
    expect(row.decidedBy).toBeTruthy();

    const away = await t
      .as(u.colleague)
      .get(`/employee-profile/leave/away?from=${reqFrom}&to=${reqTo}`)
      .expect(200);
    const mine = away.body.find(
      (a: { employee: { id: number } }) => a.employee.id === person,
    );
    expect(mine.untilFrom).toBe(reqTo);
    // Only dates go to a colleague, never the kind of absence.
    expect(JSON.stringify(away.body)).not.toMatch(/VJETOR|MJEKESOR/);

    const told = await t.prisma.notification.findFirst({
      where: { userId: u.self, type: 'LEAVE_APPROVED' },
    });
    expect(told).not.toBeNull();

    const audit = await t
      .as(u.owner)
      .get(`/employee-profile/${person}/audit`)
      .expect(200);
    const actions = audit.body.map((a: { action: string }) => a.action);
    expect(actions).toEqual(
      expect.arrayContaining([
        'absence.add',
        'absence.request',
        'absence.approve',
      ]),
    );
  });

  it('sick leave from the phone is approved at once and owners are told', async () => {
    // The next working day: on a weekend or a public holiday (25 December)
    // a sick day counts 0 days and is refused.
    const holidays = new Set(
      (
        await t.prisma.publicHoliday.findMany({
          where: { cancelledAt: null },
          select: { onDate: true },
        })
      ).map((h) => h.onDate.toISOString().slice(0, 10)),
    );
    let day = today;
    while ([0, 6].includes(weekday(day)) || holidays.has(day)) {
      day = add(day, 1);
    }
    const res = await t
      .as(u.self)
      .upload(
        `/employee-profile/${person}/absences`,
        'file',
        { buffer: Buffer.from('\x89PNG\r\n\x1a\n'), name: 'raporti.png' },
        { kind: 'MJEKESOR', fromOn: day, toOn: day },
      );
    // A PNG header alone may be refused by the content check; without the
    // photo the day must still be saved.
    if (res.status !== 201) {
      await absence(u.self, {
        kind: 'MJEKESOR',
        fromOn: day,
        toOn: day,
      }).expect(201);
    }
    const told = await t.prisma.notification.count({
      where: { type: 'LEAVE_SICK', userId: { in: Object.values(u) } },
    });
    expect(told).toBe(2);
    const sick = await t.prisma.absence.findFirst({
      where: { employeeId: person, kind: 'MJEKESOR', requestedById: u.self },
    });
    expect(sick?.state).toBe('APROVUAR');
  });

  it('refusal changes nothing; the employee cancels before it starts, not after', async () => {
    const later = mondayFrom(add(reqTo, 7));
    const asked = await absence(u.self, {
      kind: 'PA_PAGESE',
      fromOn: later,
      toOn: later,
    }).expect(201);
    await t
      .as(u.owner)
      .post(`/employee-profile/absences/${asked.body.id}/refuse`, {
        note: 'Atë ditë kemi montim',
      })
      .expect(201);
    const after = await leave(u.owner);
    expect(after.balance.unpaid).toBe(1);

    const again = await absence(u.self, {
      kind: 'VJETOR',
      fromOn: later,
      toOn: later,
    }).expect(201);
    await t
      .as(u.self)
      .post(`/employee-profile/absences/${again.body.id}/cancel`, {
        note: 'Nuk më duhet më',
      })
      .expect(201);
    // A past (started) absence is the owner's to cancel, not the employee's.
    const july = after.absences.find(
      (a: { kind: string; workingDays: number }) =>
        a.kind === 'VJETOR' && a.workingDays === 10,
    );
    if (july.fromOn <= today) {
      await t
        .as(u.self)
        .post(`/employee-profile/absences/${july.id}/cancel`, { note: 'Gabim' })
        .expect(403);
    }
    // Nothing is deleted: the cancelled row stays readable.
    const rows = await t.prisma.absence.findMany({
      where: { id: { in: [asked.body.id, again.body.id] } },
      orderBy: { id: 'asc' },
    });
    expect(rows.map((r) => r.state)).toEqual(['REFUZUAR', 'ANULUAR']);
    expect(rows[1]?.cancelNote).toBe('Nuk më duhet më');
  });

  it('rights: finance sees, the colleague sees only "në pushim deri"', async () => {
    const f = await leave(u.finance);
    expect(f.can).toMatchObject({ decide: false, ask: false });
    expect(f.balance.annual.used).toBe(15);
    await absence(u.finance, {
      kind: 'VJETOR',
      fromOn: reqFrom,
      toOn: reqFrom,
    }).expect(403);
    await t
      .as(u.finance)
      .post(`/employee-profile/absences/${requestId}/cancel`, { note: 'test' })
      .expect(403);

    await t
      .as(u.colleague)
      .get(`/employee-profile/${person}/leave`)
      .expect(403);
    await absence(u.colleague, {
      kind: 'VJETOR',
      fromOn: reqFrom,
      toOn: reqFrom,
    }).expect(403);
    const p = (
      await t.as(u.colleague).get(`/employee-profile/${person}`).expect(200)
    ).body;
    expect(p.overview).toBeNull();
    expect(p.header.openRequests).toBe(0);
    expect('awayUntil' in p.header).toBe(true);

    const sums = await t
      .as(u.colleague)
      .get('/employee-profile/summaries')
      .expect(200);
    const s = sums.body.find(
      (x: { employeeId: number }) => x.employeeId === person,
    );
    expect(s.leaveLeft).toBeNull();

    await t
      .as(u.colleague)
      .post('/employee-profile/holidays', {
        onDate: `${Y}-11-28`,
        name: 'Test',
      })
      .expect(403);
  });

  it('a new holiday recounts leave that has not started', async () => {
    const mid = add(reqFrom, 1);
    const h = await t
      .as(u.owner)
      .post('/employee-profile/holidays', { onDate: mid, name: 'Festë prove' })
      .expect(201);
    let row = await t.prisma.absence.findUniqueOrThrow({
      where: { id: requestId },
    });
    expect(row.workingDays).toBe(2);
    expect((await leave(u.owner)).balance.annual.used).toBe(14);

    await t
      .as(u.owner)
      .post(`/employee-profile/holidays/${h.body.id}/cancel`)
      .expect(201);
    row = await t.prisma.absence.findUniqueOrThrow({
      where: { id: requestId },
    });
    expect(row.workingDays).toBe(3);
  });

  it('keeps absences out of "Zhbëj" and is closed while the flag is off', async () => {
    expect(
      await t.prisma.changeRow.count({ where: { table: 'Absence' } }),
    ).toBe(0);
    process.env.EMPLOYEE_PROFILE = 'false';
    await t.as(u.owner).get(`/employee-profile/${person}/leave`).expect(404);
    await t.as(u.owner).get('/employee-profile/holidays').expect(404);
    process.env.EMPLOYEE_PROFILE = 'true';
  });
});
