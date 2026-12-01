import { ProjectStage, StockRole } from '@prisma/client';
import { startTestApp } from './test-app';

type TestApp = Awaited<ReturnType<typeof startTestApp>>;

// A PDF by its first bytes (the storage checks the content, not the name).
const PDF = Buffer.concat([
  Buffer.from('%PDF-1.4\n'),
  Buffer.alloc(64, 0x20),
  Buffer.from('\n%%EOF\n'),
]);

type Installment = {
  id: number;
  no: number;
  label: string;
  status: string;
  readySource: string | null;
  invoiceRequestedAt: string | null;
  amountGrossCents: number;
};
type Contract = {
  id: number;
  number: string;
  grossCents: number;
  installments: Installment[];
  planOk: boolean;
};

// FINANCA-SPEC phase 1 on the API: the flag, the rights of section 9, the
// plan check, the signals that make a këst "gati", "Faturo", an invoice
// from Pro-Data closing the Sot task, "Shëno të paguar", documents.
describe('Financa v2 (real database)', () => {
  let t: TestApp;
  let owner: number;
  let erza: number;
  let besi: number;
  let engineer: number;
  const flagBefore = process.env.FINANCA_V2;
  const flag = (on: boolean) => {
    process.env.FINANCA_V2 = on ? 'true' : 'false';
  };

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
    engineer = (await t.fixtures.user(StockRole.REQUESTER)).id;
    flag(true);
  });

  afterAll(async () => {
    process.env.FINANCA_V2 = flagBefore;
    await t.app.close();
  });

  /** €100,000 net + 18% = €118,000 gross, in three këste 30/60/10. */
  const plan = (gross = 11_800_000) => [
    {
      label: 'Avansi',
      shareBp: 3000,
      amountGrossCents: gross * 0.3,
      signal: 'SIGNING',
    },
    {
      label: 'Pas montimit',
      shareBp: 6000,
      amountGrossCents: gross * 0.6,
      signal: 'PHASE',
      phaseRef: 'checklist:4.3',
    },
    {
      label: 'Pas dorëzimit',
      shareBp: 1000,
      amountGrossCents: gross * 0.1,
      signal: 'MANUAL',
    },
  ];

  const newContract = async (extra: object = {}) => {
    const project = await t.fixtures.project();
    const res = await t
      .as(erza)
      .post('/finance/v2/contracts', {
        type: 'CLIENT',
        projectId: project.id,
        netCents: 10_000_000,
        vatBp: 1800,
        installments: plan(),
        ...extra,
      })
      .expect(201);
    return { project, contract: res.body as Contract };
  };

  it('answers 404 on every route while FINANCA_V2 is off, and says so on /status', async () => {
    flag(false);
    try {
      await t.as(owner).get('/finance/v2/overview').expect(404);
      await t.as(erza).get('/finance/v2/contracts').expect(404);
      const s = await t.as(owner).get('/finance/v2/status').expect(200);
      expect(s.body).toEqual({ enabled: false });
      // The live Financa is untouched.
      await t.as(owner).get('/finance/summary').expect(200);
    } finally {
      flag(true);
    }
  });

  it('gives each role the rights of section 9', async () => {
    const status = async (u: number) =>
      (await t.as(u).get('/finance/v2/status').expect(200)).body;
    expect((await status(owner)).can).toMatchObject({
      view: true,
      faturo: true,
      changeSettings: true,
    });
    expect((await status(erza)).can).toMatchObject({
      view: true,
      writeInvoices: true,
      faturo: false,
      markReady: false,
      changeSettings: false,
    });
    expect((await status(besi)).can.view).toBe(false);
    expect((await status(engineer)).can.view).toBe(false);

    await t.as(engineer).get('/finance/v2/overview').expect(403);
    await t.as(besi).get('/finance/v2/invoices').expect(403);
    await t
      .as(erza)
      .patch('/finance/v2/settings', { tolerance_bp: 300 })
      .expect(403);
    await t
      .as(owner)
      .patch('/finance/v2/settings', { no_such_key: 1 })
      .expect(400);
  });

  it('refuses a plan whose shares are not 100% or whose amounts do not add up', async () => {
    const project = await t.fixtures.project();
    const bad = plan();
    bad[2].shareBp = 500;
    const res = await t
      .as(erza)
      .post('/finance/v2/contracts', {
        type: 'CLIENT',
        projectId: project.id,
        netCents: 10_000_000,
        installments: bad,
      })
      .expect(400);
    expect(JSON.stringify(res.body)).toMatch(/100/);
    expect(
      await t.prisma.financeContract.count({
        where: { projectId: project.id },
      }),
    ).toBe(0);
  });

  it('makes the signing këst gati on signing, and the phase këst gati when its step is ticked', async () => {
    const { project, contract } = await newContract({ signedOn: '2026-11-01' });
    expect(contract.planOk).toBe(true);
    expect(contract.number).toMatch(/^KT-\d{4}-\d{3}$/);
    const [avans, montim, dorezim] = contract.installments;
    expect(avans.status).toBe('gati');
    expect(avans.readySource).toBe('signing');
    expect(montim.status).toBe('planifikuar');

    // 4.3 Panelet ticked by hand on the project page.
    const step = await t.prisma.projectChecklistItem.create({
      data: {
        projectId: project.id,
        stage: ProjectStage.INSTALLATION,
        code: '4.3',
        label: 'Panelet',
        position: 0,
      },
    });
    await t
      .as(owner)
      .patch(`/projects/checklist/${step.id}`, { state: 'DONE' })
      .expect(200);
    const after = (
      await t.as(erza).get(`/finance/v2/contracts/${contract.id}`).expect(200)
    ).body as Contract;
    const k2 = after.installments.find((k) => k.id === montim.id)!;
    expect(k2.status).toBe('gati');
    expect(k2.readySource).toBe('checklist:4.3');

    // A MANUAL këst: only an owner marks it.
    await t
      .as(erza)
      .post(`/finance/v2/installments/${dorezim.id}/ready`)
      .expect(403);
    await t
      .as(owner)
      .post(`/finance/v2/installments/${dorezim.id}/ready`)
      .expect(201);
  });

  it('lets only an owner Faturo; the Sot task stays until the Pro-Data invoice is saved', async () => {
    const { project, contract } = await newContract({ signedOn: '2026-11-02' });
    const avans = contract.installments[0];
    await t
      .as(erza)
      .post(`/finance/v2/installments/${avans.id}/faturo`)
      .expect(403);
    await t
      .as(owner)
      .post(`/finance/v2/installments/${avans.id}/faturo`)
      .expect(201);

    const sot = async () =>
      (
        (await t.as(erza).get('/finance/v2/sot').expect(200)).body as {
          installmentId: number;
        }[]
      ).filter((s) => s.installmentId === avans.id);
    expect(await sot()).toHaveLength(1);
    const k = (await t.as(erza).get(`/finance/v2/contracts/${contract.id}`))
      .body.installments[0] as Installment;
    expect(k.status).toBe('per_faturim');

    // Erza uploads the PDF and saves the invoice from Pro-Data.
    const doc = await t
      .as(erza)
      .upload(
        '/finance/v2/documents',
        'file',
        { buffer: PDF, name: 'fatura.pdf' },
        { type: 'CLIENT_INVOICE' },
      )
      .expect(201);
    const prodataNo = `IT-${contract.id}-1`;
    const saved = await t
      .as(erza)
      .post('/finance/v2/invoices', {
        prodataNo,
        installmentId: avans.id,
        projectId: project.id,
        issuedOn: '2026-11-03',
        netCents: 3_000_000,
        vatBp: 1800,
        grossCents: 3_540_000,
        documentId: doc.body.id,
      })
      .expect(201);
    expect(saved.body.warnings).toEqual([]);
    expect(await sot()).toHaveLength(0);
    const k1 = (await t.as(erza).get(`/finance/v2/contracts/${contract.id}`))
      .body.installments[0] as Installment;
    expect(k1.status).toBe('faturuar');

    // The same Pro-Data number twice is refused.
    await t
      .as(erza)
      .post('/finance/v2/invoices', {
        prodataNo,
        projectId: project.id,
        issuedOn: '2026-11-03',
        netCents: 100,
        vatBp: 0,
        grossCents: 100,
      })
      .expect(409);

    // "Shëno të paguar": part, then the rest; never more than is left.
    const invoiceId = saved.body.invoice.id as number;
    await t
      .as(erza)
      .post(`/finance/v2/invoices/${invoiceId}/receipts`, {
        paidOn: '2026-11-10',
        amountCents: 1_000_000,
      })
      .expect(201);
    const part = (await t.as(erza).get(`/finance/v2/contracts/${contract.id}`))
      .body.installments[0];
    expect(part.status).toBe('pjeserisht');
    await t
      .as(erza)
      .post(`/finance/v2/invoices/${invoiceId}/receipts`, {
        paidOn: '2026-11-11',
        amountCents: 9_999_999,
      })
      .expect(400);
    await t
      .as(erza)
      .post(`/finance/v2/invoices/${invoiceId}/receipts`, {
        paidOn: '2026-11-11',
        amountCents: 2_540_000,
      })
      .expect(201);
    const paid = (await t.as(erza).get(`/finance/v2/contracts/${contract.id}`))
      .body.installments[0];
    expect(paid.status).toBe('paguar');

    // An invoice with payments cannot be cancelled.
    await t
      .as(erza)
      .post(`/finance/v2/invoices/${invoiceId}/cancel`, { note: 'gabim' })
      .expect(409);

    // The PDF is linked, served only through its signed link.
    const docs = (
      await t
        .as(erza)
        .get(`/finance/v2/documents/for/Invoice/${invoiceId}`)
        .expect(200)
    ).body;
    expect(docs).toHaveLength(1);
    const file = await t.as(erza).public(docs[0].url).expect(200);
    expect(file.headers['content-type']).toMatch(/application\/pdf/);
    await t
      .as(erza)
      .public(`/finance/v2/documents/${docs[0].id}/content?exp=1&sig=x`)
      .expect(403);
  });

  it('warns, but saves, an invoice over what is left on its këst', async () => {
    const { project, contract } = await newContract({ signedOn: '2026-11-04' });
    const avans = contract.installments[0];
    const res = await t
      .as(erza)
      .post('/finance/v2/invoices', {
        prodataNo: `IT-${contract.id}-over`,
        installmentId: avans.id,
        projectId: project.id,
        issuedOn: '2026-11-05',
        netCents: 4_000_000,
        vatBp: 1800,
        grossCents: 4_720_000,
      })
      .expect(201);
    expect(res.body.warnings.map((w: { kind: string }) => w.kind)).toContain(
      'over_installment',
    );
  });

  it('keeps every write in the append-only audit', async () => {
    const { contract } = await newContract();
    const rows = await t.prisma.financeAudit.findMany({
      where: { tableName: 'FinanceContract', rowId: String(contract.id) },
    });
    expect(rows.length).toBeGreaterThan(0);
    await expect(
      t.prisma.financeAudit.deleteMany({ where: { id: rows[0].id } }),
    ).rejects.toThrow();
  });

  it('shows Pasqyra and the client invoices summary', async () => {
    const o = (await t.as(owner).get('/finance/v2/overview').expect(200)).body;
    // The bank spec shares this database: the card is empty until a bank
    // import exists, then it carries the balance and "deri më".
    if (o.cards.bank !== null)
      expect(o.cards.bank).toMatchObject({
        cents: expect.any(Number),
        dataUntil: expect.any(String),
      });
    expect(Array.isArray(o.grid.rows)).toBe(true);
    expect(
      o.decisions.every((d: { kind: string }) =>
        ['faturo', 'contested_bill'].includes(d.kind),
      ),
    ).toBe(true);
    const s = (await t.as(erza).get('/finance/v2/invoices/summary').expect(200))
      .body;
    expect(s.months).toHaveLength(12);
    expect(Object.keys(s.waiting)).toEqual([
      '0_30',
      '31_60',
      '61_90',
      'over_90',
    ]);
  });
});
