import { readFileSync } from 'fs';
import { join } from 'path';
import type { PrismaService } from '../../src/database/prisma.service';
import { makeXlsx } from './xlsx';

// The demo dataset of docs/financa/fixtures.json, loaded into a real
// database through the API (spec 14: "the demo dataset reproduces
// fixtures.json"). Everything a person enters goes through the routes, so
// every rule runs; only what other modules own (clients and projects, stock
// issues, a received shipment, the Kalkulo budget) is written with Prisma.
// Run it on an empty database: the totals it reproduces are whole-company.

export const FIXTURES = JSON.parse(
  readFileSync(
    join(__dirname, '../../../../docs/financa/fixtures.json'),
    'utf8',
  ),
) as Fixtures;

type Installment = {
  no: number;
  share_bp: number;
  amount_gross_cents: number;
  signal: 'signing' | 'phase' | 'manual';
  expected_on: string | null;
  invoiced_gross_cents: number;
  received_cents: number;
  expected_status: string;
};
type Project = {
  id: string;
  name: string;
  client: string;
  contract_net_cents: number;
  contract_gross_cents: number;
  budget_cents: number;
  material_issued_cents: number;
  bills_tagged_net_cents: number;
  terreni_pct: number;
  finished: boolean;
  installments: Installment[];
  expected: Record<string, number>;
};
export type Fixtures = {
  today: string;
  bank_data_until: string;
  settings: Record<string, number>;
  bank_accounts: { name: string; balance_cents: number }[];
  overdraft: { limit_cents: number; used_cents: number; ends_on: string };
  projects: Project[];
  invoices_without_installment: {
    prodata_no: string;
    client: string;
    net_cents: number;
    gross_cents: number;
    received_cents: number;
  }[];
  suppliers: {
    name: string;
    type: string;
    bills_gross_cents: number;
    credit_notes_cents: number;
    payments_cents: number;
    contested_cents: number;
    expected_balance_cents: number;
    expected_state: string;
  }[];
  expected: {
    totals: Record<string, number>;
    forecast: {
      start_on: string;
      start_balance_cents: number;
      weeks: {
        week: number;
        ends_on: string;
        balance_cents: number;
        result: string;
      }[];
      on_dates: Record<string, { balance_cents: number; result: string }>;
      lowest: { on: string; balance_cents: number; result: string };
      supplier_debt_not_subtracted_cents: number;
      planned_to_suppliers_with_debt_cents: number;
      invoiced_without_expected_date_cents: number;
    };
  };
  contested_bill: {
    supplier: string;
    supplier_no: string;
    lines: {
      item: string;
      unit: string;
      billed_qty: number;
      received_qty: number;
      unit_price_cents: number;
      last_price_cents: number;
    }[];
    expected: {
      net_cents: number;
      vat_cents: number;
      gross_cents: number;
      difference_net_cents: number;
      difference_gross_cents: number;
      status: string;
    };
  };
  supplier_ledger_example: {
    supplier: string;
    rows: {
      date: string;
      kind: 'bill' | 'payment';
      amount_cents: number;
      expected_balance_after_cents: number;
      expected_covered: string | null;
    }[];
  };
  loan: {
    principal_cents: number;
    rate_bp: number;
    months: number;
    paid_lines: number;
    schedule: {
      no: number;
      due_on: string;
      payment_cents: number;
      interest_cents: number;
      principal_cents: number;
      balance_cents: number;
    }[];
    expected: {
      monthly_payment_cents: number;
      left_to_pay_cents: number;
      interest_paid_cents: number;
      next_no: number;
      next_due_on: string;
    };
  };
  planned_payments: {
    planned_on: string;
    month_only: boolean;
    amount_cents: number;
    what_for: string;
    supplier: string | null;
  }[];
};

/** The calls the loader needs; each returns the body or throws. */
export interface FinanceApi {
  get(url: string): Promise<any>;
  post(url: string, body?: object): Promise<any>;
  patch(url: string, body?: object): Promise<any>;
  upload(
    url: string,
    file: { buffer: Buffer; name: string },
    fields: Record<string, string>,
  ): Promise<any>;
}

const SUPPLIER_TYPE: Record<string, string> = {
  'Prodhues jashtë vendit': 'PRODHUES_JASHTE',
  Nënkontraktor: 'NENKONTRAKTOR',
  'Furnitor vendor': 'FURNITOR_VENDOR',
  Shërbime: 'SHERBIME',
  'Transport & shpedicion': 'TRANSPORT',
  Institucion: 'INSTITUCION',
};

/** Net and VAT of a gross amount at 18% (net rounded, VAT the rest). */
const split = (gross: number) => {
  const net = Math.round(gross / 1.18);
  return { netCents: net, vatCents: gross - net, grossCents: gross };
};
const fromNet = (net: number) => {
  const vat = Math.round(net * 0.18);
  return { netCents: net, vatCents: vat, grossCents: net + vat };
};

// Dates the fixtures leave open. Everything before the bank's opening day
// (1 Nov) is entered by hand; the bank Excel covers 1-20 November.
const SIGNED: Record<string, string> = {
  P1: '2026-02-02',
  P2: '2026-07-01',
  P3: '2026-03-02',
  P4: '2026-09-01',
  P5: '2026-11-16',
  P6: '2026-04-01',
};
const INVOICED_ON: Record<string, string[]> = {
  P1: ['2026-02-05', '2026-08-28'],
  P2: ['2026-07-03'],
  P3: ['2026-03-04', '2026-07-15', '2026-11-05'],
  P4: ['2026-09-03'],
  P6: ['2026-04-03', '2026-06-10', '2026-09-15'],
};
const OPENING_ON = '2026-11-01';
/** Same-day transfers between the four accounts (sum 0), 20 November. */
const TRANSFER_CENTS = [-450_000, 250_000, 150_000, 50_000];
/** Montimi Kappa's six bills (ledger) go to these projects as their work. */
const MONTIMI_PROJECT = ['P1', 'P1', 'P3', 'P6', 'P1', 'P2'];

export interface LoadedFixtures {
  projectIds: Record<string, number>;
  contractIds: Record<string, number>;
  installmentIds: Record<string, number[]>;
  supplierIds: Record<string, number>;
  contestedBillId: number;
  loanId: number;
}

export async function loadFinanceFixtures(
  api: FinanceApi,
  prisma: PrismaService,
  fx: Fixtures = FIXTURES,
): Promise<LoadedFixtures> {
  const F = '/finance/v2';
  const S = fx.settings;

  // ---------- Settings ----------
  await api.patch(`${F}/settings`, {
    vat_bp: S.vat_bp,
    tolerance_bp: S.tolerance_bp,
    tolerance_min_cents: S.tolerance_min_cents,
    safety_cents: S.safety_cents,
    salary_pay_day: S.salary_pay_day,
    tax_pay_day: S.tax_pay_day,
    monthly_salaries_cents: S.monthly_salaries_cents,
    monthly_taxes_cents: S.monthly_taxes_cents,
    monthly_fees_cents: S.monthly_fees_cents,
    bank_plain_accounts: ['1090'],
  });

  // ---------- Suppliers ----------
  const supplierIds: Record<string, number> = {};
  for (const s of fx.suppliers) {
    const row = await api.post(`${F}/suppliers`, {
      name: s.name,
      supplierType: SUPPLIER_TYPE[s.type],
    });
    supplierIds[s.name] = row.id;
  }
  const sup = (name: string) => supplierIds[name];

  // ---------- Clients and projects (Projektet owns them) ----------
  const projectIds: Record<string, number> = {};
  const partnerIds: Record<string, number> = {};
  for (const p of fx.projects) {
    const partner = await prisma.partner.create({
      data: { name: p.client, type: 'BUSINESS' },
    });
    partnerIds[p.client] = partner.id;
    const project = await prisma.project.create({
      data: { code: `FX-${p.id}`, title: p.name, partnerId: partner.id },
    });
    projectIds[p.id] = project.id;
  }
  for (const i of fx.invoices_without_installment) {
    const partner = await prisma.partner.create({
      data: { name: i.client, type: 'BUSINESS' },
    });
    partnerIds[i.client] = partner.id;
  }

  // ---------- Material issued (Stoku) and the Kalkulo budget ----------
  for (const p of fx.projects) {
    if (p.material_issued_cents > 0) {
      const product = await prisma.product.create({
        data: {
          name: `Material i projektit ${p.id}`,
          sku: `FX-MAT-${p.id}`,
          category: 'OTHER',
          unitCost: p.material_issued_cents / 100,
          salePrice: p.material_issued_cents / 100,
          supplierId: sup('Omega PV Co.'),
          stockQuantity: 0,
        },
      });
      await prisma.stockMovement.create({
        data: {
          productId: product.id,
          type: 'OUT',
          quantity: -1,
          balanceAfter: 0,
          occurredAt: new Date('2026-10-01T00:00:00Z'),
          projectId: projectIds[p.id],
        },
      });
    }
    // Budget = panels + inverter + cable + mounting + labour (decision 6).
    const b = p.budget_cents;
    const part = (share: number) => Math.round((b * share) / 100) / 100;
    const panels = part(40);
    const inverter = part(20);
    const mounting = part(15);
    const cable = part(5);
    const labourEur = b / 100 - panels - inverter - mounting - cable;
    await prisma.solarCalculation.create({
      data: {
        projectId: projectIds[p.id],
        clientName: p.client,
        city: 'Prishtinë',
        roofType: 'FLAT',
        input: {},
        result: {
          materials: { panels, inverter, mounting, cable },
          labourEur: Math.round(labourEur * 100) / 100,
        },
      },
    });
  }

  // ---------- Client contracts, invoices, receipts ----------
  const SIGNAL = { signing: 'SIGNING', phase: 'PHASE', manual: 'MANUAL' };
  const contractIds: Record<string, number> = {};
  const installmentIds: Record<string, number[]> = {};
  let invoiceNo = 0;
  for (const p of fx.projects) {
    const c = await api.post(`${F}/contracts`, {
      type: 'CLIENT',
      projectId: projectIds[p.id],
      netCents: p.contract_net_cents,
      vatBp: S.vat_bp,
      signedOn: SIGNED[p.id],
      installments: p.installments.map((k) => ({
        label: `Kësti ${k.no}`,
        shareBp: k.share_bp,
        amountGrossCents: k.amount_gross_cents,
        signal: SIGNAL[k.signal],
        phaseRef: k.signal === 'phase' ? `terreni:F${k.no + 4}` : null,
        expectedOn: k.expected_on,
      })),
    });
    contractIds[p.id] = c.id;
    const ids = [...c.installments]
      .sort((a: { no: number }, b: { no: number }) => a.no - b.no)
      .map((k: { id: number }) => k.id);
    installmentIds[p.id] = ids;
    let n = 0;
    for (const [i, k] of p.installments.entries()) {
      if (k.invoiced_gross_cents > 0) {
        const issuedOn = INVOICED_ON[p.id][n++];
        const r = await api.post(`${F}/invoices`, {
          prodataNo: `FX-2026/${String(++invoiceNo).padStart(4, '0')}`,
          installmentId: ids[i],
          issuedOn,
          netCents: split(k.invoiced_gross_cents).netCents,
          grossCents: k.invoiced_gross_cents,
          vatBp: S.vat_bp,
        });
        if (k.received_cents > 0)
          await api.post(`${F}/invoices/${r.invoice.id}/receipts`, {
            paidOn:
              k.received_cents === k.invoiced_gross_cents
                ? addDays(issuedOn, 20)
                : '2026-10-20',
            amountCents: k.received_cents,
          });
      } else if (k.expected_status === 'gati' && k.signal !== 'signing') {
        await api.post(`${F}/installments/${ids[i]}/ready`);
      } else if (k.expected_status === 'per_faturim') {
        await api.post(`${F}/installments/${ids[i]}/ready`);
        await api.post(`${F}/installments/${ids[i]}/faturo`);
      }
    }
    if (p.finished)
      await api.patch(`${F}/contracts/${c.id}`, { status: 'FINISHED' });
  }
  for (const i of fx.invoices_without_installment) {
    const r = await api.post(`${F}/invoices`, {
      prodataNo: i.prodata_no,
      partnerId: partnerIds[i.client],
      issuedOn: '2026-10-08',
      netCents: i.net_cents,
      vatBp: S.vat_bp,
      grossCents: i.gross_cents,
    });
    if (i.received_cents > 0)
      await api.post(`${F}/invoices/${r.invoice.id}/receipts`, {
        paidOn: '2026-10-22',
        amountCents: i.received_cents,
      });
  }

  // ---------- Bills ----------
  let billNo = 0;
  const bill = (
    supplier: string,
    issuedOn: string,
    money: { netCents: number; vatCents: number; grossCents: number },
    extra: object = {},
  ) =>
    api.post(`${F}/bills`, {
      supplierId: sup(supplier),
      supplierNo: `FX-B-${String(++billNo).padStart(3, '0')}`,
      issuedOn,
      receivedOn: issuedOn,
      tag: 'COMPANY',
      lines: [],
      ...money,
      ...extra,
    });

  // Montimi Kappa: the six bills of the ledger example, each the work of a
  // project; Omega PV's bills tagged to a project make up the rest of it.
  const ledger = fx.supplier_ledger_example;
  const workLeft = Object.fromEntries(
    fx.projects.map((p) => [p.id, p.bills_tagged_net_cents]),
  );
  let m = 0;
  for (const row of ledger.rows) {
    if (row.kind !== 'bill') continue;
    const pid = MONTIMI_PROJECT[m++];
    const money = split(row.amount_cents);
    workLeft[pid] -= money.netCents;
    if (workLeft[pid] < 0) throw new Error(`Montimi bills exceed ${pid} work`);
    await bill(ledger.supplier, row.date, money, {
      tag: 'PROJECT',
      projectId: projectIds[pid],
      description: `Montimi · ${pid}`,
    });
  }
  const omega = fx.suppliers.find((s) => s.name === 'Omega PV Co.')!;
  let omegaLeft = omega.bills_gross_cents;
  for (const [pid, net] of Object.entries(workLeft)) {
    if (net <= 0) continue;
    const money = fromNet(net);
    omegaLeft -= money.grossCents;
    await bill(omega.name, '2026-09-10', money, {
      tag: 'PROJECT',
      projectId: projectIds[pid],
      description: `Panele direkt në vend · ${pid}`,
    });
  }
  await bill(omega.name, '2026-06-20', split(omegaLeft), { tag: 'STOCK' });

  // Lambda Kabllo: an earlier bill sets the last prices, the received
  // shipment sets the quantities, then the contested bill of the fixtures.
  const cb = fx.contested_bill;
  const lambda = fx.suppliers.find((s) => s.name === cb.supplier)!;
  const products: { id: number }[] = [];
  for (const [i, l] of cb.lines.entries()) {
    products.push(
      await prisma.product.create({
        data: {
          name: l.item,
          sku: `FX-LAMBDA-${i}`,
          category: i === 0 ? 'CABLE' : 'OTHER',
          unitCost: l.last_price_cents / 100,
          salePrice: l.last_price_cents / 100,
          supplierId: sup(lambda.name),
          stockQuantity: 0,
        },
      }),
    );
  }
  const earlierLines = cb.lines.map((l, i) => ({
    description: l.item,
    productId: products[i].id,
    qty: 1000,
    unit: l.unit,
    unitPriceCents: l.last_price_cents,
    netCents: 1000 * l.last_price_cents,
  }));
  const earlier = fromNet(earlierLines.reduce((a, l) => a + l.netCents, 0));
  await bill(lambda.name, '2026-08-20', earlier, {
    tag: 'STOCK',
    lines: earlierLines,
  });
  await bill(
    lambda.name,
    '2026-09-25',
    split(
      lambda.bills_gross_cents - earlier.grossCents - cb.expected.gross_cents,
    ),
    { tag: 'STOCK' },
  );
  const shipment = await prisma.shipment.create({
    data: {
      name: `Lambda Kabllo · ${cb.supplier_no}`,
      supplierId: sup(lambda.name),
      status: 'RECEIVED',
      expectedAt: new Date('2026-11-15T00:00:00Z'),
      receivedAt: new Date('2026-11-15T00:00:00Z'),
      lines: {
        create: cb.lines.map((l, i) => ({
          productId: products[i].id,
          quantity: l.billed_qty,
        })),
      },
    },
  });
  for (const [i, l] of cb.lines.entries())
    await prisma.stockMovement.create({
      data: {
        productId: products[i].id,
        type: 'IN',
        quantity: l.received_qty,
        balanceAfter: l.received_qty,
        occurredAt: new Date('2026-11-15T00:00:00Z'),
        shipmentId: shipment.id,
      },
    });
  const contested = await api.post(`${F}/bills`, {
    supplierId: sup(lambda.name),
    supplierNo: cb.supplier_no,
    issuedOn: '2026-11-18',
    receivedOn: '2026-11-18',
    netCents: cb.expected.net_cents,
    vatCents: cb.expected.vat_cents,
    grossCents: cb.expected.gross_cents,
    tag: 'STOCK',
    shipmentId: shipment.id,
    lines: cb.lines.map((l, i) => ({
      description: l.item,
      productId: products[i].id,
      qty: l.billed_qty,
      unit: l.unit,
      unitPriceCents: l.unit_price_cents,
      netCents: l.billed_qty * l.unit_price_cents,
    })),
  });

  // The other suppliers: their bills, a credit note, their payments.
  for (const s of fx.suppliers) {
    if ([ledger.supplier, omega.name, lambda.name].includes(s.name)) continue;
    const first = Math.round(s.bills_gross_cents * 0.6);
    const b1 = await bill(s.name, '2026-05-15', split(first));
    const b2 = await bill(
      s.name,
      '2026-08-15',
      split(s.bills_gross_cents - first),
    );
    if (s.credit_notes_cents > 0)
      await api.post(`${F}/bills/${b2.bill.id}/credit-notes`, {
        number: `FX-NK-${b2.bill.id}`,
        issuedOn: '2026-09-01',
        grossCents: s.credit_notes_cents,
        netCents: Math.round(s.credit_notes_cents / 1.18),
      });
    void b1;
  }
  for (const s of fx.suppliers) {
    if (s.name === ledger.supplier) continue;
    if (s.payments_cents > 0)
      await api.post(`${F}/suppliers/${sup(s.name)}/payments`, {
        paidOn: '2026-10-28',
        amountCents: s.payments_cents,
      });
  }
  for (const row of ledger.rows)
    if (row.kind === 'payment')
      await api.post(`${F}/suppliers/${sup(ledger.supplier)}/payments`, {
        paidOn: row.date,
        amountCents: row.amount_cents,
      });

  // ---------- Bank: opening balances, one statement each, overdraft ----------
  const accounts = (await api.get(`${F}/bank/accounts`)).accounts as {
    id: number;
  }[];
  for (const [i, a] of fx.bank_accounts.entries()) {
    const id = accounts[i].id;
    await api.patch(`${F}/bank/accounts/${id}`, {
      openingCents: a.balance_cents - TRANSFER_CENTS[i],
      openingOn: OPENING_ON,
    });
    const cents = TRANSFER_CENTS[i];
    const doc = await api.upload(
      `${F}/documents`,
      {
        buffer: makeXlsx([
          [
            'ID',
            'Lloji i transaksionit',
            'Data_Val',
            'Kontoja',
            'Emertimi Kontoja',
            'Subjekti',
            'Punetori',
            'Pershkrimi',
            'Referenca',
            'Hyrje',
            'Dalje',
            'Lokacioni',
          ],
          [
            `FX-BANK-${i + 1}`,
            cents > 0 ? 'Hyrje' : 'Dalje',
            fx.bank_data_until.split('-').reverse().join('.'),
            '1090',
            'Kalim mes llogarive',
            '',
            '',
            'Kalim mes llogarive të ACE',
            '',
            cents > 0 ? cents / 100 : 0,
            cents < 0 ? -cents / 100 : 0,
            'Prishtinë',
          ],
        ]),
        name: `ekstrakti-${i + 1}.xlsx`,
      },
      { type: 'BANK_STATEMENT' },
    );
    const proposal = await api.post(`${F}/bank/imports`, {
      documentId: doc.id,
      bankAccountId: id,
    });
    await api.post(`${F}/bank/imports/${proposal.id}/confirm`);
  }
  await api.post(`${F}/overdrafts`, {
    bankAccountId: accounts[0].id,
    limitCents: fx.overdraft.limit_cents,
    rateBp: 700,
    endsOn: fx.overdraft.ends_on,
  });

  // ---------- Loan: the 60-line plan, the first lines paid ----------
  const L = fx.loan;
  const loan = await api.post(`${F}/loans`, {
    bank: 'RBKO',
    bankSubject: 'RBKO Kredia',
    principalCents: L.principal_cents,
    rateBp: L.rate_bp,
    months: L.months,
    rows: L.schedule.map((l) => ({
      no: l.no,
      dueOn: l.due_on,
      paymentCents: l.payment_cents,
      interestCents: l.interest_cents,
      principalCents: l.principal_cents,
      balanceCents: l.balance_cents,
    })),
  });
  for (const line of loan.plan as { id: number; no: number; dueOn: string }[])
    if (line.no <= L.paid_lines)
      await api.post(`${F}/loan-lines/${line.id}/paid`, {
        paidOn: line.dueOn,
      });

  // ---------- Planned payments ----------
  for (const p of fx.planned_payments)
    await api.post(`${F}/planned-payments`, {
      plannedOn: p.planned_on,
      monthOnly: p.month_only,
      amountCents: p.amount_cents,
      whatFor: p.what_for,
      supplierId: p.supplier ? sup(p.supplier) : null,
    });

  return {
    projectIds,
    contractIds,
    installmentIds,
    supplierIds,
    contestedBillId: contested.bill.id,
    loanId: loan.id,
  };
}

const addDays = (iso: string, days: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
