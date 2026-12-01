import { readFileSync } from 'fs';
import { join } from 'path';
import {
  billArithmeticOk,
  buildForecast,
  checkBill,
  checkLoanPlan,
  grossFromNet,
  installmentLeft,
  InstallmentMoney,
  installmentStatus,
  InstallmentWorkflow,
  InvoiceMoney,
  loanSummary,
  overdraft,
  projectMoney,
  supplierDebtBeside,
  supplierLedger,
  supplierMoney,
  SupplierBillIn,
  totals,
} from './index';

// Spec section 13, test 1: the engine against docs/financa/fixtures.json, to the cent.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const fx: any = JSON.parse(
  readFileSync(
    join(__dirname, '../../../../../../../docs/financa/fixtures.json'),
    'utf8',
  ),
);
const S = fx.settings;

const WORKFLOW: readonly string[] = ['planifikuar', 'gati', 'per_faturim'];

/** The fixture gives the expected status; the workflow step is the stored
 *  part of it (an invoiced këst has necessarily passed `per_faturim`). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toInstallment = (k: any): InstallmentMoney => ({
  amountGrossCents: k.amount_gross_cents,
  workflow: (WORKFLOW.includes(k.expected_status)
    ? k.expected_status
    : 'per_faturim') as InstallmentWorkflow,
  invoicedGrossCents: k.invoiced_gross_cents,
  receivedCents: k.received_cents,
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const projects: any[] = fx.projects;

const projectResult = (p) =>
  projectMoney({
    contractNetCents: p.contract_net_cents,
    contractGrossCents: p.contract_gross_cents,
    vatBp: S.vat_bp,
    budgetCents: p.budget_cents,
    materialCents: p.material_issued_cents,
    workCents: p.bills_tagged_net_cents,
    invoicedGrossCents: p.installments.reduce(
      (a, k) => a + k.invoiced_gross_cents,
      0,
    ),
    collectedGrossCents: p.installments.reduce(
      (a, k) => a + k.received_cents,
      0,
    ),
    finished: p.finished,
  });

// Suppliers: one live bill, plus one contested bill for the contested part.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const supplierRows = (s: any) => {
  const bills: SupplierBillIn[] = [
    {
      id: 1,
      issuedOn: '2026-06-01',
      grossCents: s.bills_gross_cents - s.contested_cents,
      status: 'ne_rregull',
    },
  ];
  if (s.contested_cents > 0)
    bills.push({
      id: 2,
      issuedOn: '2026-11-01',
      grossCents: s.contested_cents,
      status: 'kontestuar',
    });
  const notes = s.credit_notes_cents
    ? [
        {
          issuedOn: '2026-07-01',
          grossCents: s.credit_notes_cents,
          billId: null,
        },
      ]
    : [];
  const pays = s.payments_cents
    ? [{ paidOn: '2026-08-01', amountCents: s.payments_cents }]
    : [];
  return supplierMoney(bills, notes, pays);
};

describe('Financa engine · fixtures.json', () => {
  describe('këste', () => {
    for (const p of projects)
      for (const k of p.installments)
        it(`${p.id} kësti ${k.no} → ${k.expected_status}`, () => {
          expect(installmentStatus(toInstallment(k))).toBe(k.expected_status);
        });
  });

  describe('projects: cost, margins, financed by ACE', () => {
    for (const p of projects)
      it(p.id, () => {
        const r = projectResult(p);
        const e = p.expected;
        expect({
          invoiced_gross_cents: r.invoicedGrossCents,
          collected_gross_cents: r.collectedGrossCents,
          left_gross_cents: r.leftGrossCents,
          cost_so_far_cents: r.costSoFarCents,
          collected_net_cents: r.collectedNetCents,
          invoiced_net_cents: r.invoicedNetCents,
          margin_so_far_cents: r.marginSoFarCents,
          expected_margin_cents: r.expectedMarginCents,
          financed_by_ace_cents: r.financedByAceCents,
        }).toEqual(e);
      });
  });

  describe('suppliers', () => {
    for (const s of fx.suppliers)
      it(s.name, () => {
        const m = supplierRows(s);
        expect(m.balanceCents).toBe(s.expected_balance_cents);
        expect(m.state).toBe(s.expected_state);
        expect(m.contestedCents).toBe(s.contested_cents);
      });
  });

  it('ledger card: running balance and "Mbuluar" marks', () => {
    const rows = fx.supplier_ledger_example.rows;
    const bills: SupplierBillIn[] = rows
      .map((r, i) => ({ r, i }))
      .filter(({ r }) => r.kind === 'bill')
      .map(({ r, i }) => ({
        id: i,
        issuedOn: r.date,
        grossCents: r.amount_cents,
        status: 'ne_rregull' as const,
      }));
    const payments = rows
      .filter((r) => r.kind === 'payment')
      .map((r) => ({ paidOn: r.date, amountCents: r.amount_cents }));
    const ledger = supplierLedger(bills, [], payments);
    expect(ledger.map((l) => l.balanceAfterCents)).toEqual(
      rows.map((r) => r.expected_balance_after_cents),
    );
    const marks = ledger.map((l) => {
      if (l.kind !== 'bill') return null;
      const c = l.covered;
      return c.kind === 'part' ? `part:${c.cents / 100}` : c.kind;
    });
    expect(marks).toEqual(rows.map((r) => r.expected_covered));
  });

  it('contested bill', () => {
    const b = fx.contested_bill;
    const check = checkBill(
      b.lines.map((l, i) => ({
        qty: l.billed_qty,
        unitPriceCents: l.unit_price_cents,
        references: {
          received: { ref: `FP-${i}`, qty: l.received_qty },
          lastPrice: { ref: 'last', unitPriceCents: l.last_price_cents },
        },
      })),
      { toleranceBp: S.tolerance_bp, toleranceMinCents: S.tolerance_min_cents },
    );
    const net = b.lines.reduce(
      (a, l) => a + l.billed_qty * l.unit_price_cents,
      0,
    );
    const vat = Math.round((net * S.vat_bp) / 10_000);
    expect({ net, vat, gross: net + vat }).toEqual({
      net: b.expected.net_cents,
      vat: b.expected.vat_cents,
      gross: b.expected.gross_cents,
    });
    expect(
      billArithmeticOk({
        netCents: net,
        vatCents: vat,
        grossCents: b.expected.gross_cents,
      }),
    ).toEqual({
      totals: true,
      lines: true,
    });
    expect(check.status).toBe(b.expected.status);
    expect(check.differenceNetCents).toBe(b.expected.difference_net_cents);
    expect(grossFromNet(check.differenceNetCents, S.vat_bp)).toBe(
      b.expected.difference_gross_cents,
    );
    // "price +7.1%, €300" and "quantity 100 short, €90"
    expect(check.lines.map((l) => [l.result, l.differenceCents])).toEqual([
      ['over_tolerance', 30000],
      ['over_tolerance', 9000],
    ]);
    expect(Math.round(check.lines[0].differenceBp / 10) / 10).toBe(7.1);
  });

  describe('loan', () => {
    const L = fx.loan;
    const lines = L.schedule.map((l) => ({
      no: l.no,
      dueOn: l.due_on,
      paymentCents: l.payment_cents,
      interestCents: l.interest_cents,
      principalCents: l.principal_cents,
      balanceCents: l.balance_cents,
      paidOn: l.no <= L.paid_lines ? l.due_on : null,
    }));

    it('the 60-line plan is valid', () => {
      expect(checkLoanPlan(L.principal_cents, L.months, lines)).toEqual([]);
    });

    it('next payment, left to pay, interest paid this year', () => {
      const s = loanSummary(L.principal_cents, lines, 2026);
      expect(s.next?.no).toBe(L.expected.next_no);
      expect(s.next?.dueOn).toBe(L.expected.next_due_on);
      expect(s.next?.paymentCents).toBe(L.expected.monthly_payment_cents);
      expect(s.leftToPayCents).toBe(L.expected.left_to_pay_cents);
      expect(s.interestPaidInYearCents).toBe(L.expected.interest_paid_cents);
    });
  });

  describe('forecast', () => {
    const E = fx.expected.forecast;
    const startBalance = fx.bank_accounts.reduce(
      (a, b) => a + b.balance_cents,
      0,
    );
    const od = overdraft(fx.overdraft.limit_cents, -fx.overdraft.used_cents);
    const loanLines = fx.loan.schedule
      .filter((l) => l.no > fx.loan.paid_lines)
      .map((l) => ({ dueOn: l.due_on, paymentCents: l.payment_cents }));
    const installments = projects.flatMap((p) =>
      p.installments
        .map(toInstallment)
        .map((k, i) => ({ k, expectedOn: p.installments[i].expected_on }))
        .filter(({ k, expectedOn }) => expectedOn && installmentLeft(k) > 0)
        .map(({ k, expectedOn }) => ({
          expectedOn,
          leftCents: installmentLeft(k),
        })),
    );
    const f = buildForecast({
      startOn: fx.bank_data_until,
      startBalanceCents: startBalance,
      installments,
      loanLines,
      monthlySalariesCents: S.monthly_salaries_cents,
      salaryPayDay: S.salary_pay_day,
      monthlyTaxesCents: S.monthly_taxes_cents,
      taxPayDay: S.tax_pay_day,
      monthlyFeesCents: S.monthly_fees_cents,
      planned: fx.planned_payments.map((p) => ({
        plannedOn: p.planned_on,
        amountCents: p.amount_cents,
      })),
      safetyCents: S.safety_cents,
      overdraftFreeCents: od.freeCents,
    });

    it('start', () => {
      expect([f.startOn, startBalance]).toEqual([
        E.start_on,
        E.start_balance_cents,
      ]);
    });

    it('13 weeks', () => {
      expect(
        f.weeks.map((w) => ({
          week: w.week,
          ends_on: w.on,
          balance_cents: w.balanceCents,
          result: w.result,
        })),
      ).toEqual(E.weeks);
    });

    it('month ends and the horizon end', () => {
      const got = Object.fromEntries(
        f.onDates.map((p) => [
          p.on,
          { balance_cents: p.balanceCents, result: p.result },
        ]),
      );
      expect(got).toEqual(E.on_dates);
    });

    it('lowest point', () => {
      expect({
        on: f.lowest.on,
        balance_cents: f.lowest.balanceCents,
        result: f.lowest.result,
      }).toEqual(E.lowest);
    });

    it('supplier debt beside the chart', () => {
      const debts = fx.suppliers.map((s) => ({
        partnerId: s.name,
        balanceCents: s.expected_balance_cents,
      }));
      const planned = fx.planned_payments
        .filter((p) => p.planned_on <= f.endOn)
        .map((p) => ({ partnerId: p.supplier, amountCents: p.amount_cents }));
      const beside = supplierDebtBeside(f.lowest.balanceCents, debts, planned);
      expect(beside.debtCents).toBe(E.supplier_debt_not_subtracted_cents);
      expect(beside.plannedToDebtorsCents).toBe(
        E.planned_to_suppliers_with_debt_cents,
      );
    });

    it('invoiced këste with no expected date', () => {
      const cents = projects
        .flatMap((p) => p.installments)
        .filter((k) => !k.expected_on && k.invoiced_gross_cents > 0)
        .reduce((a, k) => a + installmentLeft(toInstallment(k)), 0);
      expect(cents).toBe(E.invoiced_without_expected_date_cents);
    });
  });

  it('totals on Pasqyra and the tab cards', () => {
    const invoices: InvoiceMoney[] = [
      ...projects
        .flatMap((p) => p.installments)
        .filter((k) => k.invoiced_gross_cents > 0)
        .map((k) => ({
          grossCents: k.invoiced_gross_cents,
          creditNotesCents: 0,
          receivedCents: k.received_cents,
          cancelled: false,
        })),
      ...fx.invoices_without_installment.map((i) => ({
        grossCents: i.gross_cents,
        creditNotesCents: 0,
        receivedCents: i.received_cents,
        cancelled: false,
      })),
    ];
    const t = totals({
      accountBalancesCents: fx.bank_accounts.map((a) => a.balance_cents),
      invoices,
      contracts: projects.map((p) => ({
        grossWithAnnexesCents: p.contract_gross_cents,
        installments: p.installments.map(toInstallment),
      })),
      suppliers: fx.suppliers.map(supplierRows),
      financedByAceCents: projects.map(
        (p) => projectResult(p).financedByAceCents,
      ),
    });
    const E = fx.expected.totals;
    expect({
      bank_cents: t.bankCents,
      invoiced_gross_cents: t.invoicedGrossCents,
      collected_gross_cents: t.collectedGrossCents,
      to_collect_cents: t.toCollectCents,
      ready_to_invoice_cents: t.readyToInvoiceCents,
      invoice_requested_cents: t.invoiceRequestedCents,
      not_invoiced_cents: t.notInvoicedCents,
      supplier_debt_cents: t.supplierDebtCents,
      contested_cents: t.contestedCents,
      advance_given_cents: t.advanceGivenCents,
      financed_by_ace_cents: t.financedByAceCents,
    }).toEqual(E);
  });
});
