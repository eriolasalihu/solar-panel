import { StockRole } from '@prisma/client';
import {
  FIXTURES as fx,
  LoadedFixtures,
  loadFinanceFixtures,
} from '../support/finance-fixtures';
import { startTestApp } from './test-app';

type TestApp = Awaited<ReturnType<typeof startTestApp>>;

// Spec 14: "the demo dataset reproduces fixtures.json". The engine is
// already checked against the file to the cent (engine.fixtures.spec.ts);
// this loads the same dataset into a real database through the API and
// reads every number back from the screens' routes: the këste, the
// project money, the totals, the suppliers, the contested bill, the
// ledger's "Mbuluar" marks, the loan and the 13-week forecast.
// It runs first, on the empty test database (scripts/test-integration.sh),
// because the totals are whole-company.

describe('Financa v2 · the fixtures dataset (real database)', () => {
  let t: TestApp;
  let owner: number;
  let ids: LoadedFixtures;
  const flagBefore = process.env.FINANCA_V2;
  const F = '/finance/v2';

  const body = async (req: PromiseLike<{ status: number; body: any }>) => {
    const r = await req;
    if (r.status >= 300)
      throw new Error(`${r.status} ${JSON.stringify(r.body).slice(0, 300)}`);
    return r.body;
  };
  const get = (url: string) => body(t.as(owner).get(url));

  beforeAll(async () => {
    t = await startTestApp();
    process.env.FINANCA_V2 = 'true';
    owner = (await t.fixtures.user(StockRole.ADMIN)).id;
    const as = () => t.as(owner);
    ids = await loadFinanceFixtures(
      {
        get: (url) => body(as().get(url)),
        post: (url, b) => body(as().post(url, b)),
        patch: (url, b) => body(as().patch(url, b)),
        upload: (url, file, fields) =>
          body(as().upload(url, 'file', file, fields)),
      },
      t.prisma,
    );
  }, 120_000);

  afterAll(async () => {
    process.env.FINANCA_V2 = flagBefore;
    await t.app.close();
  });

  it('every këst has the status of the fixtures', async () => {
    for (const p of fx.projects) {
      const c = await get(`${F}/contracts/${ids.contractIds[p.id]}`);
      const got = [...c.installments]
        .sort((a: { no: number }, b: { no: number }) => a.no - b.no)
        .map((k: { status: string; leftCents: number }) => k.status);
      expect([p.id, got]).toEqual([
        p.id,
        p.installments.map((k) => k.expected_status),
      ]);
    }
  });

  it('each project: Paratë and the margin table give the fixture figures', async () => {
    const margins = await get(`${F}/projects/margins`);
    for (const p of fx.projects) {
      const m = await get(`${F}/projects/${ids.projectIds[p.id]}/money`);
      const E = p.expected;
      expect([
        p.id,
        {
          invoiced_gross_cents: m.invoicedGrossCents,
          collected_gross_cents: m.collectedGrossCents,
          left_gross_cents: m.leftGrossCents,
          cost_so_far_cents: m.costSoFarCents,
          collected_net_cents:
            m.collectedNetCents ?? m.costSoFarCents - m.financedByAceCents,
          invoiced_net_cents: m.invoicedNetCents,
          margin_so_far_cents: m.marginSoFarCents,
          expected_margin_cents: m.expectedMarginCents,
          financed_by_ace_cents: m.financedByAceCents,
        },
      ]).toEqual([p.id, E]);
      expect(m.contractNetCents).toBe(p.contract_net_cents);
      expect(m.contractGrossCents).toBe(p.contract_gross_cents);
      expect(m.budget?.totalCents).toBe(p.budget_cents);
      expect(m.materialCents).toBe(p.material_issued_cents);
      expect(m.workCents).toBe(p.bills_tagged_net_cents);
      expect(m.finished).toBe(p.finished);
      const row = margins.find(
        (r: { project: { id: number } }) =>
          r.project.id === ids.projectIds[p.id],
      );
      expect(row.expectedMarginCents).toBe(E.expected_margin_cents);
      expect(row.financedByAceCents).toBe(E.financed_by_ace_cents);
    }
  });

  it('the totals on Pasqyra and the tab cards', async () => {
    const E = fx.expected.totals;
    const o = await get(`${F}/overview`);
    const inv = (await get(`${F}/invoices/summary?year=2026`)).cards;
    const contracts = await get(`${F}/contracts?type=CLIENT`);
    expect({
      bank_cents: o.cards.bank.cents,
      invoiced_gross_cents: inv.invoicedCents,
      collected_gross_cents: inv.collectedCents,
      to_collect_cents: o.cards.toCollect.cents,
      ready_to_invoice_cents: o.cards.readyToInvoice.cents,
      invoice_requested_cents: o.cards.readyToInvoice.withErzaCents,
      not_invoiced_cents: contracts.reduce(
        (a: number, c: { notInvoicedCents: number }) => a + c.notInvoicedCents,
        0,
      ),
      supplier_debt_cents: o.cards.supplierDebt.cents,
      contested_cents: o.cards.supplierDebt.contestedCents,
      advance_given_cents: o.cards.supplierDebt.advanceCents,
      financed_by_ace_cents: o.grid.totals.financedByAceCents,
    }).toEqual(E);
    expect(inv.toCollectCents).toBe(E.to_collect_cents);
    expect(inv.notInvoicedCents).toBe(E.not_invoiced_cents);
    expect(o.cards.bank.dataUntil).toBe(fx.bank_data_until);
  });

  it('every supplier: bills, credit notes, payments, balance, state', async () => {
    const rows = await get(`${F}/suppliers`);
    for (const s of fx.suppliers) {
      const r = rows.find((x: { name: string }) => x.name === s.name);
      expect([
        s.name,
        {
          bills: r.money.billsCents,
          credit: r.money.creditNotesCents,
          payments: r.money.paymentsCents,
          contested: r.money.contestedCents,
          balance: r.money.balanceCents,
          state: r.money.state,
        },
      ]).toEqual([
        s.name,
        {
          bills: s.bills_gross_cents,
          credit: s.credit_notes_cents,
          payments: s.payments_cents,
          contested: s.contested_cents,
          balance: s.expected_balance_cents,
          state: s.expected_state,
        },
      ]);
    }
  });

  it('the contested bill: price over the last one, quantity short of the receipt', async () => {
    const E = fx.contested_bill.expected;
    const b = await get(`${F}/bills/${ids.contestedBillId}`);
    expect(b.status).toBe(E.status);
    expect([b.netCents, b.vatCents, b.grossCents]).toEqual([
      E.net_cents,
      E.vat_cents,
      E.gross_cents,
    ]);
    expect(b.match.differenceCents).toBe(E.difference_net_cents);
    // "price +7.1%, €300" and "quantity 100 short, €90"
    const over = b.checks.filter(
      (c: { result: string }) => c.result === 'over_tolerance',
    );
    expect(
      over.map(
        (c: {
          measure: string;
          comparedWith: string;
          differenceCents: number;
        }) => [c.measure, c.comparedWith, c.differenceCents],
      ),
    ).toEqual([
      ['unit_price', 'last_price', 30000],
      ['qty', 'stock_receipt', 9000],
    ]);
    // The rows that match say so: the cable's receipt and the MC4 price.
    expect(
      b.checks
        .filter((c: { result: string }) => c.result === 'ok')
        .map((c: { measure: string; differenceCents: number }) => [
          c.measure,
          c.differenceCents,
        ]),
    ).toEqual([
      ['qty', 0],
      ['unit_price', 0],
    ]);
    expect(Math.round(over[0].differenceBp / 10) / 10).toBe(7.1);
  });

  it('the kartela of Montimi Kappa: balances and "Mbuluar" marks', async () => {
    const L = fx.supplier_ledger_example;
    const card = await get(`${F}/suppliers/${ids.supplierIds[L.supplier]}`);
    const rows = card.ledger.filter(
      (r: { kind: string }) => r.kind === 'bill' || r.kind === 'payment',
    );
    const mark = (c?: { kind: string; cents?: number }) =>
      !c ? null : c.kind === 'part' ? `part:${(c.cents ?? 0) / 100}` : c.kind;
    expect(
      rows.map(
        (r: {
          date: string;
          kind: string;
          amountCents: number;
          balanceAfterCents: number;
          covered?: { kind: string; cents?: number };
        }) => ({
          date: r.date,
          kind: r.kind,
          amount_cents: r.amountCents,
          expected_balance_after_cents: r.balanceAfterCents,
          expected_covered: r.kind === 'bill' ? mark(r.covered) : null,
        }),
      ),
    ).toEqual(L.rows);
  });

  it('the loan: next payment, left to pay, interest paid this year', async () => {
    const E = fx.loan.expected;
    const l = await get(`${F}/loans/${ids.loanId}`);
    expect({
      monthly: l.monthlyCents,
      left: l.leftToPayCents,
      nextNo: l.next?.no,
      nextDue: l.next?.dueOn,
      paid: l.paidLines,
    }).toEqual({
      monthly: E.monthly_payment_cents,
      left: E.left_to_pay_cents,
      nextNo: E.next_no,
      nextDue: E.next_due_on,
      paid: fx.loan.paid_lines,
    });
    // "This year": all ten paid lines are in 2026.
    if (new Date().getFullYear() === 2026)
      expect(l.interestPaidInYearCents).toBe(E.interest_paid_cents);
  });

  it('the 13-week forecast', async () => {
    const E = fx.expected.forecast;
    const f = await get(`${F}/forecast`);
    expect([f.startOn, f.startBalanceCents]).toEqual([
      E.start_on,
      E.start_balance_cents,
    ]);
    expect(
      f.weeks.map(
        (w: {
          week: number;
          on: string;
          balanceCents: number;
          result: string;
        }) => ({
          week: w.week,
          ends_on: w.on,
          balance_cents: w.balanceCents,
          result: w.result,
        }),
      ),
    ).toEqual(E.weeks);
    expect(
      Object.fromEntries(
        f.onDates.map(
          (p: { on: string; balanceCents: number; result: string }) => [
            p.on,
            { balance_cents: p.balanceCents, result: p.result },
          ],
        ),
      ),
    ).toEqual(E.on_dates);
    expect({
      on: f.lowest.on,
      balance_cents: f.lowest.balanceCents,
      result: f.lowest.result,
    }).toEqual(E.lowest);
    expect(f.supplierDebt.debtCents).toBe(E.supplier_debt_not_subtracted_cents);
    expect(f.supplierDebt.plannedToDebtorsCents).toBe(
      E.planned_to_suppliers_with_debt_cents,
    );
    expect(f.noExpectedDateCents).toBe(E.invoiced_without_expected_date_cents);
  });
});
