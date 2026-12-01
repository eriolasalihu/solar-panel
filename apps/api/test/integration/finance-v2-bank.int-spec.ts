import { StockRole } from '@prisma/client';
import { makeXlsx } from '../support/xlsx';
import { startTestApp } from './test-app';

type TestApp = Awaited<ReturnType<typeof startTestApp>>;

const HEADER = [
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
];

type ProposalLine = {
  prodataId: string;
  kind: string;
  state: string;
  invoices: { id: number; cents: number }[];
};

// FINANCA-SPEC phase 3 on the API: one weekly bank Excel from Pro-Data
// updates receipts, supplier payments and the loan; unknown lines wait for
// "Lidh" and are remembered; the forecast, planned payments, the tax
// calendar and "Krahaso me Pro-Data" run on the same data.
describe('Financa v2 · bank, loan, forecast (real database)', () => {
  let t: TestApp;
  let erza: number;
  let besi: number;
  const flagBefore = process.env.FINANCA_V2;
  const run = `${Date.now()}`.slice(-6);

  let accountId: number;
  let clientId: number;
  let supplierId: number;
  let invoiceId: number;
  let loanId: number;
  const prodataNo = `IT-B-${run}`;
  const clientName = `Klienti IT ${run}`;
  const supplierName = `Furnitori IT ${run}`;
  const loanSubject = `IT Kredia ${run}`;

  const line = (
    id: string,
    day: string,
    subject: string,
    inEur: number,
    outEur: number,
    extra: { code?: string; account?: string; text?: string } = {},
  ) => [
    `${run}-${id}`,
    'Banka',
    day,
    extra.code ?? '',
    extra.account ?? '',
    subject,
    '',
    extra.text ?? '',
    '',
    inEur,
    outEur,
    'Prishtinë',
  ];

  const upload = async (rows: (string | number | null)[][], name: string) =>
    (
      await t
        .as(erza)
        .upload(
          '/finance/v2/documents',
          'file',
          { buffer: makeXlsx(rows), name },
          { type: 'BANK_STATEMENT' },
        )
        .expect(201)
    ).body.id as number;

  beforeAll(async () => {
    t = await startTestApp();
    const e = await t.fixtures.user(StockRole.REQUESTER);
    erza = (
      await t.prisma.user.update({
        where: { id: e.id },
        data: { customsFinance: true },
      })
    ).id;
    besi = (await t.fixtures.user(StockRole.MANAGER)).id;
    process.env.FINANCA_V2 = 'true';

    accountId = (
      await t.prisma.financeBankAccount.create({
        data: {
          name: `IT-${run}`,
          bank: 'OTHER',
          openingBalanceEur: '1000.00',
          openingOn: new Date('2026-11-01T00:00:00Z'),
        },
      })
    ).id;
    const project = await t.fixtures.project();
    clientId = project.partnerId as number;
    await t.prisma.partner.update({
      where: { id: clientId },
      data: { prodataName: clientName },
    });
    const inv = await t
      .as(erza)
      .post('/finance/v2/invoices', {
        prodataNo,
        projectId: project.id,
        issuedOn: '2026-11-03',
        netCents: 100_000,
        vatBp: 1800,
        grossCents: 118_000,
      })
      .expect(201);
    invoiceId = inv.body.invoice.id;
    const s = await t
      .as(erza)
      .post('/finance/v2/suppliers', { name: supplierName })
      .expect(201);
    supplierId = s.body.id;
    await t
      .as(erza)
      .patch(`/finance/v2/suppliers/${supplierId}`, {
        prodataName: supplierName,
      })
      .expect(200);
    const loan = await t
      .as(erza)
      .post('/finance/v2/loans', {
        bank: 'RBKO',
        bankSubject: loanSubject,
        principalCents: 30_000,
        rateBp: 0,
        months: 3,
        rows: [
          ['2026-11-15', 20_000],
          ['2026-12-15', 10_000],
          ['2027-01-15', 0],
        ].map(([dueOn, balance], i) => ({
          no: i + 1,
          dueOn,
          paymentCents: 10_000,
          interestCents: 0,
          principalCents: 10_000,
          balanceCents: balance,
        })),
      })
      .expect(201);
    loanId = loan.body.id;
  });

  afterAll(async () => {
    process.env.FINANCA_V2 = flagBefore;
    await t.app.close();
  });

  it('proposes, then one "Konfirmo" writes receipts, supplier payments and the loan line', async () => {
    const docId = await upload(
      [
        ['Regjistrimi i ekstraktit', null],
        HEADER,
        line('1', '05.11.2026', clientName, 1180, 0, {
          text: `Pagesë për faturën ${prodataNo}`,
        }),
        line('2', '06.11.2026', supplierName, 0, 500),
        line('3', '16.11.2026', loanSubject, 0, 100),
        line('4', '17.11.2026', `ATK ${run}`, 0, 20, {
          code: `4420-${run}`,
          account: 'Tatimet',
        }),
        line('5', '18.11.2026', '', 0, 5),
        [null, null, null, null, null, null, null, 'Totali', null, 1180, 625],
      ],
      'ekstrakti.xlsx',
    );
    const p = await t
      .as(erza)
      .post('/finance/v2/bank/imports', {
        documentId: docId,
        bankAccountId: accountId,
      })
      .expect(201);
    expect(p.body).toMatchObject({
      status: 'proposed',
      total: 5,
      skipped: 0,
      linked: 3,
      unlinked: 2,
    });
    const kinds = Object.fromEntries(
      (p.body.lines as ProposalLine[]).map((l) => [
        l.prodataId.split('-')[1],
        l.kind,
      ]),
    );
    expect(kinds).toEqual({
      '1': 'receipt',
      '2': 'supplier_payment',
      '3': 'loan',
      '4': 'unlinked',
      '5': 'unlinked',
    });
    const receipt = (p.body.lines as ProposalLine[])[0];
    expect(receipt.invoices).toEqual([
      expect.objectContaining({ id: invoiceId, cents: 118_000 }),
    ]);
    // Only the confirmation writes.
    expect(
      await t.prisma.financeBankLine.count({
        where: { bankAccountId: accountId },
      }),
    ).toBe(0);

    await t
      .as(erza)
      .post(`/finance/v2/bank/imports/${p.body.id}/confirm`)
      .expect(200);
    await t
      .as(erza)
      .post(`/finance/v2/bank/imports/${p.body.id}/confirm`)
      .expect(409);

    const inv = await t
      .as(erza)
      .get(`/finance/v2/invoices/${invoiceId}`)
      .expect(200);
    expect(inv.body.status).toBe('e_paguar');

    const card = await t
      .as(erza)
      .get(`/finance/v2/suppliers/${supplierId}`)
      .expect(200);
    expect(card.body.money.paymentsCents).toBe(50_000);
    expect(
      card.body.ledger.find((r: { kind: string }) => r.kind === 'payment'),
    ).toMatchObject({ source: 'banka' });

    const loan = await t
      .as(erza)
      .get(`/finance/v2/loans/${loanId}`)
      .expect(200);
    expect(loan.body.plan[0]).toMatchObject({
      no: 1,
      status: 'paguar',
      paidOn: '2026-11-16',
      fromBank: true,
    });
    expect(loan.body.next.no).toBe(2);
    expect(loan.body.leftToPayCents).toBe(20_000);

    const accounts = await t
      .as(erza)
      .get('/finance/v2/bank/accounts')
      .expect(200);
    const a = accounts.body.accounts.find(
      (x: { id: number }) => x.id === accountId,
    );
    // €1,000 + 1,180 − 500 − 100 − 20 − 5
    expect(a).toMatchObject({
      balanceCents: 155_500,
      dataUntil: '2026-11-18',
      unlinked: 2,
    });
  });

  it('skips lines already imported and remembers a line linked by hand', async () => {
    const unlinked = await t
      .as(erza)
      .get(`/finance/v2/bank/lines?accountId=${accountId}&unlinked=true`)
      .expect(200);
    const atk = unlinked.body.find((l: { subject: string | null }) =>
      l.subject?.startsWith('ATK'),
    );
    const fee = unlinked.body.find(
      (l: { subject: string | null }) => !l.subject,
    );

    // A receipt must be money in.
    await t
      .as(erza)
      .post(`/finance/v2/bank/lines/${fee.id}/link`, {
        kind: 'RECEIPT',
        partnerId: clientId,
      })
      .expect(400);
    await t
      .as(erza)
      .post(`/finance/v2/bank/lines/${atk.id}/link`, {
        kind: 'PLAIN',
        remember: true,
      })
      .expect(200);
    await t
      .as(erza)
      .post(`/finance/v2/bank/lines/${atk.id}/link`, { kind: 'PLAIN' })
      .expect(409);

    // Next week's file repeats line 1 and has a new ATK line.
    const docId = await upload(
      [
        HEADER,
        line('1', '05.11.2026', clientName, 1180, 0),
        line('6', '24.11.2026', `ATK ${run}`, 0, 30, {
          code: `4420-${run}`,
          account: 'Tatimet',
        }),
      ],
      'ekstrakti-2.xlsx',
    );
    const p = await t
      .as(erza)
      .post('/finance/v2/bank/imports', {
        documentId: docId,
        bankAccountId: accountId,
      })
      .expect(201);
    expect(p.body).toMatchObject({ total: 2, skipped: 1, linked: 1 });
    expect(p.body.lines[0]).toMatchObject({ kind: 'plain', via: 'learned' });
  });

  it('refuses a file that is not the Pro-Data bank Excel', async () => {
    const docId = await upload(
      [
        ['Emri', 'Shuma'],
        ['x', 1],
      ],
      'tjeter.xlsx',
    );
    const r = await t
      .as(erza)
      .post('/finance/v2/bank/imports', {
        documentId: docId,
        bankAccountId: accountId,
      })
      .expect(400);
    expect(r.body.message).toMatch(/Nuk gjenden kolonat/);
  });

  it('refuses a loan plan whose rows do not add up', async () => {
    const r = await t
      .as(erza)
      .post('/finance/v2/loans', {
        bank: 'NLB',
        principalCents: 20_000,
        rateBp: 500,
        months: 2,
        rows: [
          {
            no: 1,
            dueOn: '2026-12-01',
            paymentCents: 10_500,
            interestCents: 100,
            principalCents: 10_000,
            balanceCents: 10_000,
          },
          {
            no: 2,
            dueOn: '2027-01-01',
            paymentCents: 10_050,
            interestCents: 50,
            principalCents: 10_000,
            balanceCents: 0,
          },
        ],
      })
      .expect(400);
    expect(r.body.message).toMatch(/Rreshti 1/);
  });

  it('plans payments, keeps the tax calendar and runs the forecast', async () => {
    const planned = await t
      .as(erza)
      .post('/finance/v2/planned-payments', {
        plannedOn: '2026-12-10',
        amountCents: 20_000,
        whatFor: 'Panele, pjesa e dytë',
        supplierId,
      })
      .expect(201);
    const row = planned.body.rows.find(
      (p: { whatFor: string }) => p.whatFor === 'Panele, pjesa e dytë',
    );
    expect(row).toMatchObject({ done: false, amountCents: 20_000 });
    await t
      .as(erza)
      .post(`/finance/v2/planned-payments/${row.id}/done`)
      .expect(200);

    const taxes = await t.as(erza).get('/finance/v2/taxes').expect(200);
    const kinds = new Set(taxes.body.map((x: { kind: string }) => x.kind));
    expect(kinds.has('payroll')).toBe(true);
    expect(kinds.has('vat')).toBe(true);
    // Seeding twice adds nothing.
    const again = await t.as(erza).get('/finance/v2/taxes').expect(200);
    expect(again.body).toHaveLength(taxes.body.length);
    const done = await t
      .as(erza)
      .post(`/finance/v2/taxes/${taxes.body[0].id}/done`)
      .expect(200);
    expect(
      done.body.find((x: { id: number }) => x.id === taxes.body[0].id).done,
    ).toBe(true);

    const f = await t.as(erza).get('/finance/v2/forecast').expect(200);
    expect(f.body.weeks).toHaveLength(13);
    expect(f.body.bankKnown).toBe(true);
    expect(f.body.supplierDebt).toHaveProperty('debtCents');
  });

  it('compares a supplier with its Pro-Data kartela, writing nothing', async () => {
    const docId = (
      await t
        .as(erza)
        .upload(
          '/finance/v2/documents',
          'file',
          {
            buffer: makeXlsx([
              ['Data', 'Dokumenti', 'Përshkrimi', 'Debi', 'Kredi', 'Saldo'],
              ['01.11.2026', 'F-1', 'Fatura', 0, 800, 800],
              ['06.11.2026', 'B-1', 'Pagesë', 500, 0, 300],
            ]),
            name: 'kartela.xlsx',
          },
          { type: 'KARTELA' },
        )
        .expect(201)
    ).body.id;
    const before = await t.prisma.financeSupplierPayment.count();
    const r = await t
      .as(erza)
      .post(`/finance/v2/suppliers/${supplierId}/kartela`, {
        documentId: docId,
      })
      .expect(200);
    expect(r.body.prodata).toMatchObject({
      balanceCents: 30_000,
      lastBalanceCents: 30_000,
    });
    // The app has the €500 payment and no bill: an advance of €500.
    expect(r.body.app.balanceCents).toBe(-50_000);
    expect(r.body.differenceCents).toBe(-80_000);
    expect(await t.prisma.financeSupplierPayment.count()).toBe(before);
    // The supplier card and the Kredia page list their documents.
    const docs = await t
      .as(erza)
      .get(`/finance/v2/documents/for/Supplier/${supplierId}`)
      .expect(200);
    expect(docs.body.map((d: { id: number }) => d.id)).toContain(docId);
    await t
      .as(erza)
      .get(`/finance/v2/documents/for/FinanceLoan/${loanId}`)
      .expect(200);
  });

  it('keeps the bank from Besi', async () => {
    await t.as(besi).get('/finance/v2/bank/accounts').expect(403);
    await t
      .as(besi)
      .post('/finance/v2/bank/imports', {
        documentId: 1,
        bankAccountId: accountId,
      })
      .expect(403);
  });
});
