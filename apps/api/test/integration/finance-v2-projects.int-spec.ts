import { StockRole } from '@prisma/client';
import { startTestApp } from './test-app';

type TestApp = Awaited<ReturnType<typeof startTestApp>>;

// Phase 4 (spec 6.5, 8.1, 8.12, 10): what a project costs, "Financuar nga
// ACE", the margin table, the bill check against a stock receipt,
// "Mungojnë" and the assistant's tools, on a real database.

describe('Financa v2 · project money (real database)', () => {
  let t: TestApp;
  let owner: number;
  let erza: number;
  let besi: number;
  let engineer: number; // Terreni member of the project
  let stranger: number; // engineer of another project
  let projectId: number;
  let contractId: number;
  let workSupplier: { id: number; name: string };
  const flagBefore = process.env.FINANCA_V2;
  const run = Date.now().toString().slice(-6);

  const bill = (
    supplierId: number,
    supplierNo: string,
    lines: { productId?: number; qty: number; unitPriceCents: number }[],
    extra: object = {},
  ) => {
    const net = lines.reduce((a, l) => a + l.qty * l.unitPriceCents, 0);
    const vat = Math.round(net * 0.18);
    return {
      supplierId,
      supplierNo,
      issuedOn: '2026-11-10',
      netCents: net,
      vatCents: vat,
      grossCents: net + vat,
      tag: 'STOCK',
      lines: lines.map((l) => ({
        description: 'Panel 550 W',
        unit: 'copë',
        netCents: l.qty * l.unitPriceCents,
        ...l,
      })),
      ...extra,
    };
  };

  beforeAll(async () => {
    t = await startTestApp();
    process.env.FINANCA_V2 = 'true';
    owner = (await t.fixtures.user(StockRole.ADMIN)).id;
    erza = (
      await t.prisma.user.update({
        where: { id: (await t.fixtures.user(StockRole.REQUESTER)).id },
        data: { customsFinance: true },
      })
    ).id;
    besi = (await t.fixtures.user(StockRole.MANAGER)).id;
    engineer = (await t.fixtures.user(StockRole.REQUESTER)).id;
    stranger = (await t.fixtures.user(StockRole.REQUESTER)).id;

    const project = await t.fixtures.project();
    projectId = project.id;
    await t.prisma.terreniMember.create({
      data: { projectId, userId: engineer, role: 'INXHINIER' },
    });

    // Client contract: €10,000 net + 18%, two këste of 50%.
    const contract = await t
      .as(erza)
      .post('/finance/v2/contracts', {
        type: 'CLIENT',
        projectId,
        netCents: 1_000_000,
        vatBp: 1800,
        installments: [
          {
            label: 'Avansi',
            shareBp: 5000,
            amountGrossCents: 590_000,
            signal: 'SIGNING',
          },
          {
            label: 'Në fund',
            shareBp: 5000,
            amountGrossCents: 590_000,
            signal: 'MANUAL',
          },
        ],
      })
      .expect(201);
    contractId = contract.body.id;
    await t
      .as(erza)
      .patch(`/finance/v2/contracts/${contractId}`, { signedOn: '2026-11-01' })
      .expect(200);

    // Invoiced €5,000 net (€5,900 gross); collected €1,180 (= €1,000 net).
    const inv = await t
      .as(erza)
      .post('/finance/v2/invoices', {
        prodataNo: `PD-${run}`,
        installmentId: contract.body.installments[0].id,
        projectId,
        issuedOn: '2026-11-03',
        netCents: 500_000,
        vatBp: 1800,
        grossCents: 590_000,
      })
      .expect(201);
    await t
      .as(erza)
      .post(`/finance/v2/invoices/${inv.body.invoice.id}/receipts`, {
        paidOn: '2026-11-10',
        amountCents: 118_000,
      })
      .expect(201);

    // Material: a panel bought at €90 (the stock bill sets the unit cost;
    // the catalogue says €100). 4 issued, 1 returned, 2 sent to the site.
    const panel = await t.fixtures.product();
    const stockSupplier = panel.supplierId;
    await t
      .as(erza)
      .post(
        '/finance/v2/bills',
        bill(stockSupplier, `S-${run}`, [
          { productId: panel.id, qty: 10, unitPriceCents: 9_000 },
        ]),
      )
      .expect(201);
    const move = (quantity: number, type: 'OUT' | 'IN') =>
      t.prisma.stockMovement.create({
        data: {
          productId: panel.id,
          type,
          quantity,
          balanceAfter: 0,
          occurredAt: new Date('2026-11-12T00:00:00Z'),
          projectId,
        },
      });
    await move(-4, 'OUT');
    await move(1, 'IN');
    await t.prisma.shipment.create({
      data: {
        name: `Direkt në vend ${run}`,
        projectId,
        status: 'RECEIVED',
        expectedAt: new Date('2026-11-14T00:00:00Z'),
        receivedAt: new Date('2026-11-14T00:00:00Z'),
        lines: { create: { productId: panel.id, quantity: 2 } },
      },
    });

    // Work: a subcontractor bill tagged to the project, €1,000 net, less a
    // €100 net credit note.
    workSupplier = (
      await t
        .as(erza)
        .post('/finance/v2/suppliers', { name: `Nënkontraktori ${run}` })
        .expect(201)
    ).body;
    const work = await t
      .as(erza)
      .post(
        '/finance/v2/bills',
        bill(workSupplier.id, `W-${run}`, [], {
          tag: 'PROJECT',
          projectId,
          netCents: 100_000,
          vatCents: 18_000,
          grossCents: 118_000,
          lines: [],
        }),
      )
      .expect(201);
    await t
      .as(erza)
      .post(`/finance/v2/bills/${work.body.bill.id}/credit-notes`, {
        number: `NK-${run}`,
        issuedOn: '2026-11-20',
        netCents: 10_000,
        grossCents: 11_800,
      })
      .expect(201);

    // Kalkulo budget: €1,100 material + €400 labour = €1,500.
    await t.prisma.solarCalculation.create({
      data: {
        projectId,
        clientName: 'Test',
        city: 'Prishtinë',
        roofType: 'FLAT',
        input: {},
        result: {
          materials: {
            panels: 500,
            inverter: 300,
            cable: 100,
            mounting: 200,
            total: 1100,
          },
          labourEur: 400,
        },
      },
    });
  });

  afterAll(async () => {
    process.env.FINANCA_V2 = flagBefore;
    await t.app.close();
  });

  it('works out cost, margins and "Financuar nga ACE" to the cent', async () => {
    const m = (
      await t
        .as(erza)
        .get(`/finance/v2/projects/${projectId}/money`)
        .expect(200)
    ).body;
    // 5 panels × €90 (from the bill, not the €100 catalogue price).
    expect(m.materialCents).toBe(45_000);
    expect(m.material.rows[0]).toMatchObject({
      qty: 5,
      unitCostCents: 9_000,
      costFrom: 'fatura',
    });
    expect(m.workCents).toBe(90_000);
    expect(m.costSoFarCents).toBe(135_000);
    expect(m.invoicedNetCents).toBe(500_000);
    expect(m.marginSoFarCents).toBe(365_000);
    // Not finished: contract net − max(budget €1,500, cost €1,350).
    expect(m.expectedMarginCents).toBe(850_000);
    // Cost €1,350 − collected net €1,000.
    expect(m.financedByAceCents).toBe(35_000);
    expect(m.overBudget).toBe(false);
    expect(m.budget).toMatchObject({
      totalCents: 150_000,
      labourCents: 40_000,
    });
    expect(
      m.material.byBudget.find((b: { key: string }) => b.key === 'panels'),
    ).toMatchObject({
      budgetCents: 50_000,
      issuedCents: 45_000,
      leftCents: 5_000,
    });
    expect(m.work).toEqual([
      expect.objectContaining({ name: workSupplier.name, cents: 90_000 }),
    ]);
    expect(m.installments).toHaveLength(2);
    // No "paid" column anywhere in the project's costs (8.12).
    expect(JSON.stringify(m.work)).not.toMatch(/paid|paguar/i);

    // The same figure on Pasqyra's grid and in the margin table.
    const o = (await t.as(owner).get('/finance/v2/overview').expect(200)).body;
    const row = o.grid.rows.find(
      (r: { contractId: number }) => r.contractId === contractId,
    );
    expect(row.financedByAceCents).toBe(35_000);
    const margins = (
      await t.as(owner).get('/finance/v2/projects/margins').expect(200)
    ).body;
    expect(
      margins.find(
        (r: { project: { id: number } }) => r.project.id === projectId,
      ),
    ).toMatchObject({
      costSoFarCents: 135_000,
      expectedMarginCents: 850_000,
      financedByAceCents: 35_000,
      overBudget: false,
    });
  });

  it('shows Paratë to an engineer of the project only (decision 10)', async () => {
    await t
      .as(engineer)
      .get(`/finance/v2/projects/${projectId}/money`)
      .expect(200);
    await t
      .as(stranger)
      .get(`/finance/v2/projects/${projectId}/money`)
      .expect(403);
    await t.as(besi).get(`/finance/v2/projects/${projectId}/money`).expect(403);
    // An engineer still sees none of the other tabs.
    await t.as(engineer).get('/finance/v2/overview').expect(403);
    await t.as(engineer).get('/finance/v2/projects/margins').expect(403);
    // The project's manager sees it too.
    const employee = await t.fixtures.employee();
    const manager = (await t.fixtures.user(StockRole.REQUESTER, employee.id))
      .id;
    const managed = await t.fixtures.project(employee.id);
    await t
      .as(manager)
      .get(`/finance/v2/projects/${managed.id}/money`)
      .expect(200);
    await t
      .as(manager)
      .get(`/finance/v2/projects/${projectId}/money`)
      .expect(403);
  });

  it('checks a bill against the stock receipt of the same supplier', async () => {
    const item = await t.fixtures.product();
    const supplierId = item.supplierId;
    const received = async (name: string) =>
      t.prisma.shipment.create({
        data: {
          name,
          supplierId,
          status: 'RECEIVED',
          expectedAt: new Date('2026-11-05T00:00:00Z'),
          receivedAt: new Date('2026-11-08T00:00:00Z'),
          lines: { create: { productId: item.id, quantity: 12 } },
          movements: {
            create: {
              productId: item.id,
              type: 'IN',
              quantity: 10,
              balanceAfter: 10,
              occurredAt: new Date('2026-11-08T00:00:00Z'),
            },
          },
        },
      });
    await received(`Kontejner ${run}`);
    // 12 billed, 10 received (not the 12 ordered): €200 over, contested.
    const r = await t
      .as(erza)
      .post(
        '/finance/v2/bills',
        bill(supplierId, `R-${run}`, [
          { productId: item.id, qty: 12, unitPriceCents: 10_000 },
        ]),
      )
      .expect(201);
    expect(r.body.bill.status).toBe('kontestuar');
    expect(r.body.bill.checks).toEqual([
      expect.objectContaining({
        comparedWith: 'stock_receipt',
        ref: `Pranimi · Kontejner ${run}`,
        expected: 10,
        found: 12,
        result: 'over_tolerance',
      }),
    ]);
    // Two receipts of the item from this supplier: no guess, only the
    // last price (same price, so in order).
    await received(`Kontejner 2 ${run}`);
    const r2 = await t
      .as(erza)
      .post(
        '/finance/v2/bills',
        bill(supplierId, `R2-${run}`, [
          { productId: item.id, qty: 12, unitPriceCents: 10_000 },
        ]),
      )
      .expect(201);
    expect(r2.body.bill.status).toBe('ne_rregull');
    expect(
      r2.body.bill.checks.map((c: { comparedWith: string }) => c.comparedWith),
    ).toEqual(['last_price']);
  });

  it('lists a bill without a file and a loan without a plan in "Mungojnë"', async () => {
    const loan = await t
      .as(erza)
      .post('/finance/v2/loans', {
        bank: `Banka ${run}`,
        principalCents: 10_000,
        rateBp: 0,
        months: 1,
        rows: [
          {
            no: 1,
            dueOn: '2026-12-15',
            paymentCents: 10_000,
            interestCents: 0,
            principalCents: 10_000,
            balanceCents: 0,
          },
        ],
      })
      .expect(201);
    const missing = (
      await t.as(erza).get('/finance/v2/documents/missing').expect(200)
    ).body as { kind: string; recordId: number; title: string }[];
    expect(
      missing.find((m) => m.kind === 'bill' && m.title.includes(`W-${run}`)),
    ).toBeTruthy();
    expect(
      missing.find((m) => m.kind === 'loan' && m.recordId === loan.body.id),
    ).toBeTruthy();
  });

  it('gives the assistant only the tools and projects the person may see', async () => {
    const names = async (u: number) =>
      (await t.as(u).get('/finance/v2/assistant/tools').expect(200)).body.map(
        (x: { name: string }) => x.name,
      );
    expect(await names(erza)).toEqual([
      'debt_per_supplier',
      'open_invoices_per_client',
      'project_installment',
      'financed_by_ace',
    ]);
    expect(await names(engineer)).toEqual([
      'project_installment',
      'financed_by_ace',
    ]);
    await t.as(besi).get('/finance/v2/assistant/tools').expect(403);

    const debt = (
      await t
        .as(erza)
        .post('/finance/v2/assistant/tools/debt_per_supplier', {
          supplier: workSupplier.name,
        })
        .expect(200)
    ).body;
    // €1,180 gross bill − €118 credit note.
    expect(debt).toEqual([
      expect.objectContaining({
        supplier: workSupplier.name,
        debtCents: 106_200,
        link: `/finance/furnitoret/${workSupplier.id}`,
      }),
    ]);
    await t
      .as(engineer)
      .post('/finance/v2/assistant/tools/debt_per_supplier', {})
      .expect(403);

    const mine = (
      await t
        .as(engineer)
        .post('/finance/v2/assistant/tools/financed_by_ace', {})
        .expect(200)
    ).body;
    expect(mine).toEqual([
      expect.objectContaining({
        financedByAceCents: 35_000,
        covered: false,
        link: `/projects/${projectId}?tab=money`,
      }),
    ]);
    const none = (
      await t
        .as(stranger)
        .post('/finance/v2/assistant/tools/financed_by_ace', {})
        .expect(200)
    ).body;
    expect(none).toEqual([]);
    const k = (
      await t
        .as(engineer)
        .post('/finance/v2/assistant/tools/project_installment', {})
        .expect(200)
    ).body;
    expect(k).toEqual([
      expect.objectContaining({
        installment: expect.objectContaining({ no: 1 }),
        link: `/finance/kontratat/${contractId}`,
      }),
    ]);
    await t
      .as(erza)
      .post('/finance/v2/assistant/tools/salaries', {})
      .expect(400);
  });
});
