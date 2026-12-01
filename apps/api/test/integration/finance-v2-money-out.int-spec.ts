import { StockRole } from '@prisma/client';
import { startTestApp } from './test-app';

type TestApp = Awaited<ReturnType<typeof startTestApp>>;

type Bill = {
  id: number;
  status: string;
  supplier: { id: number; name: string } | null;
  match: { compared: string[]; result: string; differenceCents: number };
  checks: { comparedWith: string; result: string; measure: string | null }[];
};

// FINANCA-SPEC phase 2 on the API (section 13, test 4): bills with the
// three tags and the check, the contested flow with Erza's note and the
// owners' decision, credit notes, manual supplier payments and the debt
// per supplier with the "Mbuluar" marks of the card.
describe('Financa v2 · money out (real database)', () => {
  let t: TestApp;
  let owner: number;
  let erza: number;
  let besi: number;
  const flagBefore = process.env.FINANCA_V2;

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

  let supplierSeq = 0;
  const newSupplier = async () =>
    (
      await t
        .as(erza)
        .post('/finance/v2/suppliers', {
          name: `Furnitori IT ${Date.now()}-${++supplierSeq}`,
          supplierType: 'FURNITOR_VENDOR',
        })
        .expect(201)
    ).body as { id: number; name: string };

  /** €1,000 net + 18% on one line: 10 × €100. */
  const billBody = (
    supplierId: number,
    supplierNo: string,
    unitPriceCents = 10_000,
    extra: object = {},
  ) => {
    const net = 10 * unitPriceCents;
    const vat = Math.round(net * 0.18);
    return {
      supplierId,
      supplierNo,
      issuedOn: '2026-11-10',
      netCents: net,
      vatCents: vat,
      grossCents: net + vat,
      tag: 'COMPANY',
      lines: [
        {
          description: 'Kabllo DC 6mm',
          qty: 10,
          unit: 'm',
          unitPriceCents,
          netCents: net,
        },
      ],
      ...extra,
    };
  };

  it('saves a bill, checks it at once and refuses the same supplier and number twice', async () => {
    const s = await newSupplier();
    const res = await t
      .as(erza)
      .post('/finance/v2/bills', {
        ...billBody(s.id, 'F-1'),
        readFields: ['supplierNo', 'net'],
      })
      .expect(201);
    const bill = res.body.bill as Bill;
    // The "lexuar" marks stay on the bill for its check page.
    expect(res.body.bill.extraction).toEqual({
      readFields: ['supplierNo', 'net'],
    });
    // Nothing to compare with on a first bill: in order, no owner needed.
    expect(bill.status).toBe('ne_rregull');
    expect(bill.match.result).toBe('none');
    expect(bill.checks).toEqual([
      expect.objectContaining({ comparedWith: 'none', result: 'ok' }),
    ]);
    const again = await t
      .as(erza)
      .post('/finance/v2/bills', billBody(s.id, 'F-1'))
      .expect(409);
    expect(again.body.message).toMatch(/ruajtur më parë/);
  });

  it('needs the project for a bill tagged to a project', async () => {
    const s = await newSupplier();
    await t
      .as(erza)
      .post(
        '/finance/v2/bills',
        billBody(s.id, 'P-1', 10_000, { tag: 'PROJECT' }),
      )
      .expect(400);
    const project = await t.fixtures.project();
    const ok = await t
      .as(erza)
      .post(
        '/finance/v2/bills',
        billBody(s.id, 'P-2', 10_000, {
          tag: 'PROJECT',
          projectId: project.id,
        }),
      )
      .expect(201);
    expect(ok.body.bill.project.id).toBe(project.id);
  });

  it('compares with the last price on both thresholds (2% and €50)', async () => {
    const s = await newSupplier();
    await t
      .as(erza)
      .post('/finance/v2/bills', billBody(s.id, 'L-1', 10_000))
      .expect(201);
    // +4% but only €40 on the line: under €50, still in order.
    const small = await t
      .as(erza)
      .post('/finance/v2/bills', billBody(s.id, 'L-2', 10_400))
      .expect(201);
    expect(small.body.bill.status).toBe('ne_rregull');
    expect(small.body.bill.match).toMatchObject({
      compared: ['last_price'],
      result: 'ok',
    });
    // +10% = €104 over L-2's price: above both, contested.
    const big = await t
      .as(erza)
      .post('/finance/v2/bills', billBody(s.id, 'L-3', 11_440))
      .expect(201);
    expect(big.body.bill.status).toBe('kontestuar');
    expect(big.body.bill.match.result).toBe('over');
    expect(big.body.bill.match.differenceCents).toBe(10_400);
    expect(big.body.bill.checks[0]).toMatchObject({
      comparedWith: 'last_price',
      measure: 'unit_price',
      result: 'over_tolerance',
    });
  });

  it('runs the contested flow: note notifies the owners, only an owner decides, a credit note closes it', async () => {
    const s = await newSupplier();
    await t
      .as(erza)
      .post('/finance/v2/bills', billBody(s.id, 'C-1', 10_000))
      .expect(201);
    const created = await t
      .as(erza)
      .post('/finance/v2/bills', billBody(s.id, 'C-2', 12_000))
      .expect(201);
    const id = created.body.bill.id as number;
    expect(created.body.bill.status).toBe('kontestuar');

    // Becoming contested already told the owners.
    const contested = await t.prisma.notification.findMany({
      where: { userId: owner, type: 'FINANCE_BILL_CONTESTED' },
    });
    expect(contested.length).toBeGreaterThan(0);

    await t
      .as(erza)
      .post(`/finance/v2/bills/${id}/note`, {
        note: 'Çmimi 20% më i lartë se herën e kaluar',
      })
      .expect(200);
    const afterNote = await t.prisma.notification.count({
      where: {
        userId: owner,
        type: 'FINANCE_BILL_CONTESTED',
        body: { contains: '20%' },
      },
    });
    expect(afterNote).toBe(1);

    // Erza and Besi cannot decide; an owner can.
    await t
      .as(erza)
      .post(`/finance/v2/bills/${id}/decision`, {
        decision: 'REQUEST_CREDIT_NOTE',
      })
      .expect(403);
    await t
      .as(besi)
      .post(`/finance/v2/bills/${id}/decision`, {
        decision: 'REQUEST_CREDIT_NOTE',
      })
      .expect(403);
    const decided = await t
      .as(owner)
      .post(`/finance/v2/bills/${id}/decision`, {
        decision: 'REQUEST_CREDIT_NOTE',
      })
      .expect(200);
    expect(decided.body.status).toBe('pritet_note');
    // A second decision is refused.
    await t
      .as(owner)
      .post(`/finance/v2/bills/${id}/decision`, {
        decision: 'ACCEPT_DIFFERENCE',
      })
      .expect(409);

    const closed = await t
      .as(erza)
      .post(`/finance/v2/bills/${id}/credit-notes`, {
        number: 'NK-7',
        issuedOn: '2026-11-20',
        grossCents: 23_600,
      })
      .expect(201);
    expect(closed.body.status).toBe('mbyllur_me_note');
    expect(closed.body.creditNotesCents).toBe(23_600);

    const history = await t
      .as(owner)
      .get(`/finance/v2/bills/${id}/history`)
      .expect(200);
    expect(history.body.map((h: { action: string }) => h.action)).toEqual(
      expect.arrayContaining([
        'bill.created',
        'bill.contested',
        'bill.note',
        'bill.request_credit_note',
        'credit_note.created',
      ]),
    );
  });

  it('accepts the difference in one owner step', async () => {
    const s = await newSupplier();
    await t
      .as(erza)
      .post('/finance/v2/bills', billBody(s.id, 'A-1', 10_000))
      .expect(201);
    const c = await t
      .as(erza)
      .post('/finance/v2/bills', billBody(s.id, 'A-2', 15_000))
      .expect(201);
    const res = await t
      .as(owner)
      .post(`/finance/v2/bills/${c.body.bill.id}/decision`, {
        decision: 'ACCEPT_DIFFERENCE',
        note: 'Rritje e çmimit e dakorduar me telefon',
      })
      .expect(200);
    expect(res.body.status).toBe('pranuar_me_diference');
    expect(res.body.decidedAt).toBeTruthy();
  });

  it('keeps the debt per supplier: bills − credit notes − payments, with "Mbuluar" only on the card', async () => {
    const s = await newSupplier();
    // Two bills of €1,180 each, the second one contested.
    await t
      .as(erza)
      .post('/finance/v2/bills', billBody(s.id, 'D-1', 10_000))
      .expect(201);
    await t
      .as(erza)
      .post('/finance/v2/bills', billBody(s.id, 'D-2', 10_000))
      .expect(201);
    const third = await t
      .as(erza)
      .post(
        '/finance/v2/bills',
        billBody(s.id, 'D-3', 13_000, { issuedOn: '2026-11-12' }),
      )
      .expect(201);
    expect(third.body.bill.status).toBe('kontestuar');

    // A payment of €1,500: covers D-1 and €320 of D-2; D-3 is contested.
    const card = await t
      .as(erza)
      .post(`/finance/v2/suppliers/${s.id}/payments`, {
        paidOn: '2026-11-15',
        amountCents: 150_000,
        note: 'transfer RBKO',
      })
      .expect(201);
    expect(card.body.money).toMatchObject({
      billsCents: 118_000 + 118_000 + 153_400,
      paymentsCents: 150_000,
      balanceCents: 118_000 + 118_000 + 153_400 - 150_000,
      contestedCents: 153_400,
      state: 'borxh',
    });
    const bills = card.body.ledger.filter(
      (r: { kind: string }) => r.kind === 'bill',
    );
    expect(
      bills.map((r: { ref: string; covered: { kind: string } }) => [
        r.ref,
        r.covered.kind,
      ]),
    ).toEqual([
      ['D-1', 'full'],
      ['D-2', 'part'],
      ['D-3', 'contested'],
    ]);
    const last = card.body.ledger.at(-1);
    expect(last.balanceAfterCents).toBe(card.body.money.balanceCents);

    // A payment from the supplier list's point of view.
    const list = await t.as(owner).get('/finance/v2/suppliers').expect(200);
    const row = list.body.find((x: { id: number }) => x.id === s.id);
    expect(row.money.lastPaymentCents).toBe(150_000);

    // Pasqyra shows the same debt.
    const overview = await t.as(owner).get('/finance/v2/overview').expect(200);
    expect(overview.body.cards.supplierDebt.cents).toBeGreaterThanOrEqual(
      card.body.money.balanceCents,
    );
    expect(
      overview.body.decisions.some(
        (d: { kind: string; supplierNo?: string }) =>
          d.kind === 'contested_bill' && d.supplierNo === 'D-3',
      ),
    ).toBe(true);
  });

  it('shows an advance when more was paid than billed', async () => {
    const s = await newSupplier();
    const card = await t
      .as(erza)
      .post(`/finance/v2/suppliers/${s.id}/payments`, {
        paidOn: '2026-11-01',
        amountCents: 50_000,
      })
      .expect(201);
    expect(card.body.money).toMatchObject({
      balanceCents: -50_000,
      state: 'avans_i_dhene',
    });
  });

  it('verifies a supplier bank account without an owner, and warns on a different IBAN on a bill', async () => {
    const s = await newSupplier();
    const added = await t
      .as(erza)
      .post(`/finance/v2/suppliers/${s.id}/bank-accounts`, {
        iban: 'XK05 1212 0123 4567 8906',
        bank: 'RBKO',
      })
      .expect(201);
    const account = added.body.bankAccounts[0];
    expect(account.verifiedAt).toBeNull();
    const verified = await t
      .as(erza)
      .post(`/finance/v2/supplier-bank-accounts/${account.id}/verify`, {
        note: 'Telefonova Arbenin në 044 123 456',
      })
      .expect(200);
    expect(verified.body.bankAccounts[0].verifiedBy.id).toBe(erza);

    const bill = await t
      .as(erza)
      .post(
        '/finance/v2/bills',
        billBody(s.id, 'I-1', 10_000, {
          ibanOnBill: 'XK05 9999 0000 0000 0000',
        }),
      )
      .expect(201);
    const detail = await t
      .as(owner)
      .get(`/finance/v2/bills/${bill.body.bill.id}`)
      .expect(200);
    expect(detail.body.ibanWarning).toMatch(/nuk është te llogaritë/);
  });

  it('adds a new supplier from the bill and lowers a client invoice by a credit note', async () => {
    const res = await t
      .as(erza)
      .post('/finance/v2/bills', {
        ...billBody(0, 'N-1'),
        supplierId: null,
        newSupplierName: `I ri ${Date.now()}`,
        newSupplierNui: '811234567',
      })
      .expect(201);
    expect(res.body.bill.supplier.name).toMatch(/^I ri/);

    const project = await t.fixtures.project();
    const invoice = await t
      .as(erza)
      .post('/finance/v2/invoices', {
        prodataNo: `NK-${Date.now()}`,
        projectId: project.id,
        issuedOn: '2026-11-10',
        netCents: 100_000,
        vatBp: 1800,
        grossCents: 118_000,
      })
      .expect(201);
    const id = invoice.body.invoice.id as number;
    const after = await t
      .as(erza)
      .post(`/finance/v2/invoices/${id}/credit-notes`, {
        number: 'NK-1',
        issuedOn: '2026-11-11',
        grossCents: 18_000,
      })
      .expect(201);
    expect(after.body.leftCents).toBe(100_000);
    await t
      .as(erza)
      .post(`/finance/v2/invoices/${id}/credit-notes`, {
        number: 'NK-2',
        issuedOn: '2026-11-11',
        grossCents: 200_000,
      })
      .expect(400);
  });

  it('keeps money-out writes for Financa and the owners', async () => {
    const s = await newSupplier();
    await t
      .as(besi)
      .post('/finance/v2/bills', billBody(s.id, 'R-1'))
      .expect(403);
    await t
      .as(besi)
      .post(`/finance/v2/suppliers/${s.id}/payments`, {
        paidOn: '2026-11-01',
        amountCents: 100,
      })
      .expect(403);
    await t.as(besi).get('/finance/v2/suppliers').expect(403);
  });
});
