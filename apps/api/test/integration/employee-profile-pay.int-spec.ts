import { randomBytes } from 'crypto';
import { StockRole } from '@prisma/client';
import { kosovoDay } from '../../src/common/kosovo-time';
import { ProfileRemindersService } from '../../src/modules/employee-profile/profile-reminders.service';
import { startTestApp } from './test-app';

type TestApp = Awaited<ReturnType<typeof startTestApp>>;

// Profili i punonjësit, phase 3 (docs/profili/PROFILI-SPEC.md): Paga dhe
// bonuset, certificates, the reminders of section 7, Pasqyra's decisions,
// the Financa endpoint and the assistant tools, through the real guards on
// a throwaway database. Done when: the salary is hidden by default for
// every role; an expired certificate and an ending contract appear without
// anyone looking for them.

const DAY_MS = 86_400_000;
const add = (d: string, n: number) =>
  new Date(Date.parse(`${d}T00:00:00Z`) + n * DAY_MS)
    .toISOString()
    .slice(0, 10);
const PDF = { buffer: Buffer.from('%PDF-1.4\n%%EOF\n'), name: 'aneks.pdf' };

describe('Employee profile · phase 3 pay and reminders (real database)', () => {
  let t: TestApp;
  const before = {
    flag: process.env.EMPLOYEE_PROFILE,
    key: process.env.PROFILE_DATA_KEY,
  };
  let person: number; // Agon
  let other: number; // a second person, for the colleague's tools
  const u: Record<'owner' | 'self' | 'finance' | 'colleague', number> = {
    owner: 0,
    self: 0,
    finance: 0,
    colleague: 0,
  };
  const today = kosovoDay(new Date());

  const payOf = async (who: number, show = false) =>
    (
      await t
        .as(who)
        .get(`/employee-profile/${person}/pay${show ? '?show=1' : ''}`)
        .expect(200)
    ).body;
  const notesOf = (userId: number) =>
    t.prisma.notification.findMany({ where: { userId } });

  beforeAll(async () => {
    process.env.PROFILE_DATA_KEY = randomBytes(32).toString('base64');
    process.env.EMPLOYEE_PROFILE = 'true';
    t = await startTestApp();
    person = (await t.fixtures.employee()).id;
    other = (await t.fixtures.employee()).id;
    u.owner = (await t.fixtures.user(StockRole.ADMIN)).id;
    u.self = (await t.fixtures.user(StockRole.REQUESTER, person)).id;
    u.finance = (await t.fixtures.user(StockRole.VIEWER)).id;
    await t.prisma.user.update({
      where: { id: u.finance },
      data: { customsFinance: true },
    });
    u.colleague = (await t.fixtures.user(StockRole.MANAGER, other)).id;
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

  it('starts from Financa → Pagat, and Financa may no longer type it', async () => {
    await t.prisma.employeeSalary.create({
      data: { employeeId: person, monthlyEur: 1000 },
    });
    const hidden = await payOf(u.owner);
    expect(hidden.current).toMatchObject({
      grossCents: null,
      hasSalary: true,
      fromFinance: true,
    });
    expect((await payOf(u.owner, true)).current.grossCents).toBe(100_000);
    // With the profile on, the number has its history on the profile.
    await t
      .as(u.owner)
      .put(`/finance/salaries/employees/${person}`, { monthlyEur: 1500 })
      .expect((res) => expect([403, 409]).toContain(res.status));
  });

  it('a salary change adds a row, keeps the old one, and moves Financa', async () => {
    await t
      .as(u.owner)
      .upload(`/employee-profile/${person}/salaries`, 'file', PDF, {
        grossCents: '110000',
        fromOn: add(today, -400),
        reason: 'Pas vitit të parë',
      })
      .expect(201);
    await t
      .as(u.owner)
      .post(`/employee-profile/${person}/salaries`, {
        grossCents: 120_000,
        fromOn: add(today, -30),
        reason: 'Rritje vjetore',
      })
      .expect(201);
    const shown = await payOf(u.owner, true);
    expect(shown.current).toMatchObject({
      grossCents: 120_000,
      fromOn: add(today, -30),
      fromFinance: false,
    });
    expect(
      shown.changes.map(
        (c: { previousCents: number | null }) => c.previousCents,
      ),
    ).toEqual([110_000, null]);
    expect(shown.changes[1].annex?.kind).toBe('ANEKS');
    const finance = await t.prisma.employeeSalary.findUniqueOrThrow({
      where: { employeeId: person },
    });
    expect(Number(finance.monthlyEur)).toBe(1200);
    // The audit names the change, never the amount.
    const audit = await t.prisma.employeeProfileAudit.findMany({
      where: { employeeId: person, action: 'salary.create' },
    });
    expect(audit).toHaveLength(2);
    for (const row of audit) expect(row.detail).not.toMatch(/1[12]00|€/);
  });

  it('is hidden by default for every role that may see it (A-4)', async () => {
    for (const who of [u.owner, u.self, u.finance]) {
      const body = await payOf(who);
      expect(body.shown).toBe(false);
      expect(body.current.grossCents).toBeNull();
      for (const c of body.changes) {
        expect(c.grossCents).toBeNull();
        expect(c.previousCents).toBeNull();
      }
      // Nothing that looks like an amount anywhere in the first answer.
      expect(JSON.stringify(body)).not.toMatch(/120000|110000|100000/);
    }
    // The profile itself carries only the "Paga bruto € ••••" flag.
    const profile = (
      await t.as(u.owner).get(`/employee-profile/${person}`).expect(200)
    ).body;
    expect(profile.overview.payRow).toBe(true);
    expect(JSON.stringify(profile)).not.toMatch(/120000|grossCents/);
    expect(profile.can.tabs).toContain('paga');
  });

  it('keeps pay from colleagues entirely; only owners change it', async () => {
    await t.as(u.colleague).get(`/employee-profile/${person}/pay`).expect(403);
    await t
      .as(u.colleague)
      .get(`/employee-profile/${person}/pay?show=1`)
      .expect(403);
    const colleagueView = (
      await t.as(u.colleague).get(`/employee-profile/${person}`).expect(200)
    ).body;
    expect(colleagueView.can.tabs).not.toContain('paga');
    expect(colleagueView.overview).toBeNull();
    for (const who of [u.self, u.finance, u.colleague]) {
      await t
        .as(who)
        .post(`/employee-profile/${person}/bonuses`, {
          amountCents: 1,
          paidOn: today,
          reason: 'Jo',
        })
        .expect(403);
    }
    expect((await payOf(u.finance, true)).current.grossCents).toBe(120_000);
    expect((await payOf(u.self, true)).current.grossCents).toBe(120_000);
  });

  it('bonuses and pay details; a cancelled row stays readable (A-2)', async () => {
    const bonus = await t
      .as(u.owner)
      .post(`/employee-profile/${person}/bonuses`, {
        amountCents: 20_000,
        paidOn: add(today, -10),
        reason: 'Projekti u dorëzua në kohë',
      })
      .expect(201);
    await t
      .as(u.owner)
      .post(`/employee-profile/bonuses/${bonus.body.id}/cancel`, {
        note: 'Shuma e gabuar',
      })
      .expect(201);
    await t
      .as(u.owner)
      .put(`/employee-profile/${person}/pay/details`, {
        method: 'BANKE',
        bank: 'Banka',
        account: 'XK05 1212 0123 4567 4821',
        pensionEmployeeBp: 500,
        pensionEmployerBp: 500,
      })
      .expect(200);
    const shown = await payOf(u.owner, true);
    expect(shown.bonuses[0]).toMatchObject({
      amountCents: 20_000,
      cancelled: { note: 'Shuma e gabuar' },
    });
    expect(shown.details).toMatchObject({
      accountMasked: '•••• 4821',
      pensionText: '5% punonjësi + 5% ACE',
    });
    const stored = await t.prisma.payDetails.findUniqueOrThrow({
      where: { employeeId: person },
    });
    // The hidden part of the number, as typed and without the spaces: a
    // bare '4567' also turned up by chance inside a random file signature.
    for (const hidden of ['0123 4567', '01234567']) {
      expect(stored.accountEncrypted).not.toContain(hidden);
      expect(JSON.stringify(shown)).not.toContain(hidden);
    }
  });

  it('the employee adds a certificate, owners are told and confirm it', async () => {
    const res = await t
      .as(u.self)
      .upload(
        `/employee-profile/${person}/certificates`,
        'file',
        { buffer: PDF.buffer, name: 'patenta.pdf' },
        {
          name: 'Patentë shoferi · kategoria B',
          issuedOn: add(today, -3000),
          expiresOn: add(today, -3),
        },
      )
      .expect(201);
    expect(
      (await notesOf(u.owner)).some((n) => n.type === 'profile.certificate'),
    ).toBe(true);
    await t
      .as(u.self)
      .post(`/employee-profile/certificates/${res.body.id}/confirm`)
      .expect(403);
    await t
      .as(u.owner)
      .post(`/employee-profile/certificates/${res.body.id}/confirm`)
      .expect(201);
    const profile = (
      await t.as(u.self).get(`/employee-profile/${person}`).expect(200)
    ).body;
    const cert = profile.personal.certificates[0];
    expect(cert).toMatchObject({ state: 'SKADUAR', due: true });
    expect(cert.confirmed).not.toBeNull();
    expect(cert.document.kind).toBe('CERTIFIKATE');
    // Kërkon vëmendje shows it without anyone looking for it.
    expect(profile.overview.attention[0]).toMatchObject({
      kind: 'cert_expired',
      tab: 'personal',
    });
    // Financa sees no certificates (Profili personal is not theirs).
    const financeView = (
      await t.as(u.finance).get(`/employee-profile/${person}`).expect(200)
    ).body;
    expect(financeView.personal).toBeNull();
  });

  it('reminders: one notification per event, to the employee and owners', async () => {
    const reminders = t.app.get(ProfileRemindersService);
    const first = await reminders.run(new Date());
    expect(first.certificates.length).toBeGreaterThanOrEqual(1);
    const titles = (await notesOf(u.self))
      .filter((n) => n.type === 'profile.certificate_expiry')
      .map((n) => n.title);
    expect(titles).toHaveLength(1);
    expect(titles[0]).toContain('ka skaduar');
    expect(
      (await notesOf(u.owner)).filter(
        (n) => n.type === 'profile.certificate_expiry',
      ),
    ).toHaveLength(1);
    // A second pass the same day sends nothing.
    const second = await reminders.run(new Date());
    expect(second.certificates).toEqual([]);
    expect(
      (await notesOf(u.self)).filter(
        (n) => n.type === 'profile.certificate_expiry',
      ),
    ).toHaveLength(1);
  });

  it('a renewed certificate leaves Kërkon vëmendje', async () => {
    await t
      .as(u.owner)
      .post(`/employee-profile/${person}/certificates`, {
        name: 'patentë shoferi · kategoria b',
        expiresOn: add(today, 3650),
      })
      .expect(201);
    const profile = (
      await t.as(u.owner).get(`/employee-profile/${person}`).expect(200)
    ).body;
    expect(
      profile.overview.attention.some(
        (a: { kind: string }) => a.kind === 'cert_expired',
      ),
    ).toBe(false);
  });

  it('Pasqyra lists an ending contract and probation (owners only)', async () => {
    await t
      .as(u.owner)
      .post(`/employee-profile/${person}/contracts`, {
        kind: 'CONTRACT',
        type: 'ME_AFAT',
        startsOn: add(today, -300),
        endsOn: add(today, 40),
        probationEndsOn: add(today, 7),
      })
      .expect(201);
    const d = (
      await t.as(u.owner).get('/employee-profile/leave/decisions').expect(200)
    ).body;
    const mine = d.contracts.filter(
      (c: { employee: { id: number } }) => c.employee.id === person,
    );
    expect(mine.map((c: { kind: string }) => c.kind)).toEqual([
      'probation_ends',
      'contract_ends',
    ]);
    expect(mine[1].days).toBe(40);
    await t.as(u.finance).get('/employee-profile/leave/decisions').expect(403);
  });

  it('Financa gets the month per person, sick and unpaid apart', async () => {
    // A Monday–Friday week in a past month, unpaid on its Friday.
    let mon = add(today, -60);
    while (new Date(`${mon}T00:00:00Z`).getUTCDay() !== 1) mon = add(mon, 1);
    await t
      .as(u.owner)
      .post(`/employee-profile/${person}/absences`, {
        kind: 'VJETOR',
        fromOn: mon,
        toOn: add(mon, 3),
      })
      .expect(201);
    await t
      .as(u.owner)
      .post(`/employee-profile/${person}/absences`, {
        kind: 'PA_PAGESE',
        fromOn: add(mon, 4),
        toOn: add(mon, 4),
      })
      .expect(201);
    const month = mon.slice(0, 7);
    const holidays = await t.prisma.publicHoliday.findMany({
      where: { cancelledAt: null },
    });
    const off = new Set(
      holidays.map((h) => h.onDate.toISOString().slice(0, 10)),
    );
    const expectDays = [0, 1, 2, 3].filter(
      (i) => add(mon, i).startsWith(month) && !off.has(add(mon, i)),
    ).length;
    const res = (
      await t
        .as(u.finance)
        .get(`/employee-profile/finance/absences?month=${month}`)
        .expect(200)
    ).body;
    const row = res.people.find(
      (p: { employee: { id: number } }) => p.employee.id === person,
    );
    expect(row.annualDays).toBe(expectDays);
    if (add(mon, 4).startsWith(month) && !off.has(add(mon, 4)))
      expect(row.unpaidDays).toBe(1);
    expect(row.sickDays).toBe(0);
    await t
      .as(u.colleague)
      .get(`/employee-profile/finance/absences?month=${month}`)
      .expect(403);
    await t
      .as(u.finance)
      .get('/employee-profile/finance/absences?month=2026-13')
      .expect(400);
  });

  it('assistant tools answer within the caller’s rights (A-10)', async () => {
    const tools = (
      await t
        .as(u.colleague)
        .get('/employee-profile/assistant/tools')
        .expect(200)
    ).body;
    expect(tools.map((x: { name: string }) => x.name)).toEqual([
      'leave_left',
      'contract_end',
    ]);
    const asOwner = (
      await t
        .as(u.owner)
        .post('/employee-profile/assistant/tools/contract_end', {})
        .expect(201)
    ).body;
    expect(
      asOwner.find((r: { link: string }) => r.link.includes(`/${person}/`))
        ?.daysLeft,
    ).toBe(40);
    // A colleague asking about Agon gets nothing; about themself, their own.
    const asColleague = (
      await t
        .as(u.colleague)
        .post('/employee-profile/assistant/tools/leave_left', {})
        .expect(201)
    ).body;
    expect(asColleague).toHaveLength(1);
    expect(asColleague[0].link).toBe(`/company/${other}/pushimet`);
    await t
      .as(u.owner)
      .post('/employee-profile/assistant/tools/salary', {})
      .expect(400);
  });

  it('keeps salary, bonuses and pay details out of Zhbëj', async () => {
    const rows = await t.prisma.$queryRaw<{ relname: string }[]>`
      SELECT c.relname FROM pg_trigger g JOIN pg_class c ON c.oid = g.tgrelid
      WHERE g.tgname = 'zz_undo_record'
        AND c.relname IN ('SalaryRecord', 'Bonus', 'PayDetails')`;
    expect(rows).toEqual([]);
  });

  it('answers 404 with the flag off', async () => {
    process.env.EMPLOYEE_PROFILE = 'false';
    try {
      await t.as(u.owner).get(`/employee-profile/${person}/pay`).expect(404);
      await t
        .as(u.owner)
        .get('/employee-profile/finance/absences?month=2026-12')
        .expect(404);
      // Financa types the salary again, as before the profile.
      await t
        .as(u.owner)
        .put(`/finance/salaries/employees/${person}`, { monthlyEur: 1300 })
        .expect(200);
    } finally {
      process.env.EMPLOYEE_PROFILE = 'true';
    }
  });
});
