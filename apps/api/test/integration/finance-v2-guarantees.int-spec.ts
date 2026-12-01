import { StockRole } from '@prisma/client';
import { startTestApp } from './test-app';

type TestApp = Awaited<ReturnType<typeof startTestApp>>;

type Guarantee = {
  id: number;
  kind: string;
  bankName: string;
  amountCents: number;
  expiresOn: string | null;
  daysLeft: number | null;
  state: 'active' | 'expiring' | 'expired';
  contract: { id: number; number: string };
};

type Alarm = {
  kind: 'contract_ends' | 'guarantee_expires';
  on: string;
  contractId: number;
  guaranteeId: number | null;
};

// Spec 8.7 / D-8: bank guarantees on a contract (recorded, listed, cancelled
// with a note, audited, documents linkable) and "Alarmet e kontratave": one
// alarm per contract end or guarantee expiry within contract_reminder_days.
describe('Financa v2 · bank guarantees and contract alarms (real database)', () => {
  let t: TestApp;
  let owner: number;
  let erza: number;
  let besi: number;
  const flagBefore = process.env.FINANCA_V2;
  const F = '/finance/v2';

  const day = (offset: number) =>
    new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

  let seq = 0;
  const newContract = async (endsOn: string | null) =>
    (
      await t
        .as(owner)
        .post(`${F}/contracts`, {
          type: 'SERVICE',
          number: `KT-GAR-${Date.now()}-${++seq}`,
          netCents: 100_000,
          signedOn: day(-30),
          endsOn,
        })
        .expect(201)
    ).body as { id: number; number: string };

  beforeAll(async () => {
    t = await startTestApp();
    owner = (await t.fixtures.user(StockRole.ADMIN)).id;
    const e = await t.fixtures.user(StockRole.REQUESTER);
    erza = (
      await t.prisma.user.update({
        where: { id: e.id },
        data: { customsFinance: true },
      })
    ).id;
    besi = (await t.fixtures.user(StockRole.MANAGER)).id;
    process.env.FINANCA_V2 = 'true';
  });

  afterAll(async () => {
    process.env.FINANCA_V2 = flagBefore;
    await t.app.close();
  });

  it('records, lists and cancels a guarantee, with the audit and the rights', async () => {
    const c = await newContract(null);
    const body = {
      bankName: 'Banka Test',
      kind: 'Kryerja e punëve',
      amountCents: 7_500_000,
      issuedOn: day(-10),
      expiresOn: day(200),
    };
    await t
      .as(besi)
      .post(`${F}/contracts/${c.id}/guarantees`, body)
      .expect(403);
    const list = (
      await t
        .as(erza)
        .post(`${F}/contracts/${c.id}/guarantees`, body)
        .expect(201)
    ).body as Guarantee[];
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({
      kind: 'Kryerja e punëve',
      bankName: 'Banka Test',
      amountCents: 7_500_000,
      expiresOn: day(200),
      state: 'active',
      contract: { id: c.id, number: c.number },
    });
    const g = list[0];

    // A bad pair of dates and an unknown contract are refused.
    await t
      .as(erza)
      .post(`${F}/contracts/${c.id}/guarantees`, {
        ...body,
        issuedOn: day(10),
        expiresOn: day(5),
      })
      .expect(400);
    await t.as(erza).post(`${F}/contracts/999999/guarantees`, body).expect(404);

    const all = (await t.as(owner).get(`${F}/guarantees`).expect(200))
      .body as Guarantee[];
    expect(all.map((x) => x.id)).toContain(g.id);

    // Documents can be linked to it.
    await t
      .as(owner)
      .get(`${F}/documents/for/FinanceGuarantee/${g.id}`)
      .expect(200);

    // Cancel needs a note; it stays in the table, out of the lists.
    await t
      .as(erza)
      .post(`${F}/guarantees/${g.id}/cancel`, { note: '' })
      .expect(400);
    const after = (
      await t
        .as(erza)
        .post(`${F}/guarantees/${g.id}/cancel`, { note: 'E regjistruar gabim' })
        .expect(201)
    ).body as Guarantee[];
    expect(after).toEqual([]);
    const row = await t.prisma.financeGuarantee.findUnique({
      where: { id: g.id },
    });
    expect(row?.cancelledAt).not.toBeNull();
    expect(row?.cancelNote).toBe('E regjistruar gabim');
    await t
      .as(erza)
      .post(`${F}/guarantees/${g.id}/cancel`, { note: 'sërish' })
      .expect(404);

    const audit = await t.prisma.financeAudit.findMany({
      where: { tableName: 'FinanceGuarantee', rowId: String(g.id) },
      orderBy: { id: 'asc' },
    });
    expect(audit.map((a) => a.action)).toEqual([
      'guarantee.created',
      'guarantee.cancelled',
    ]);
    const history = (
      await t.as(owner).get(`${F}/contracts/${c.id}/history`).expect(200)
    ).body as { action: string }[];
    expect(history.map((h) => h.action)).toContain('guarantee.created');
  });

  it('one alarm per contract end or guarantee expiry within the reminder days', async () => {
    const soon = await newContract(day(12));
    const far = await newContract(day(90));
    const g = (
      (
        await t
          .as(erza)
          .post(`${F}/contracts/${far.id}/guarantees`, {
            bankName: 'Banka Test',
            kind: 'Kthimi i avansit',
            amountCents: 8_640_000,
            expiresOn: day(20),
          })
          .expect(201)
      ).body as Guarantee[]
    )[0];
    expect(g.state).toBe('expiring');
    expect(g.daysLeft).toBe(20);
    // Outside the window: not an alarm.
    await t
      .as(erza)
      .post(`${F}/contracts/${far.id}/guarantees`, {
        bankName: 'Banka Test',
        kind: 'Kryerja e punëve',
        amountCents: 100_000,
        expiresOn: day(45),
      })
      .expect(201);

    const alarms = (await t.as(owner).get(`${F}/contracts/alarms`).expect(200))
      .body as Alarm[];
    const mine = alarms.filter((a) => [soon.id, far.id].includes(a.contractId));
    expect(mine).toEqual([
      expect.objectContaining({
        kind: 'contract_ends',
        contractId: soon.id,
        on: day(12),
        guaranteeId: null,
      }),
      expect.objectContaining({
        kind: 'guarantee_expires',
        contractId: far.id,
        on: day(20),
        guaranteeId: g.id,
      }),
    ]);

    // The window follows the setting.
    await t
      .as(owner)
      .patch(`${F}/settings`, { contract_reminder_days: 10 })
      .expect(200);
    const narrow = (await t.as(owner).get(`${F}/contracts/alarms`).expect(200))
      .body as Alarm[];
    expect(
      narrow.filter((a) => [soon.id, far.id].includes(a.contractId)),
    ).toEqual([]);
    await t
      .as(owner)
      .patch(`${F}/settings`, { contract_reminder_days: 30 })
      .expect(200);
  });
});
