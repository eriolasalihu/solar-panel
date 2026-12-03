import { ProjectStage, StockRole, TerreniRole } from '@prisma/client';
import { seedOfertatDemo } from '../../prisma/seeds/seed-ofertat-demo';
import { priceForMarginUp100 } from '../../src/modules/ofertat/shared/ofertat-engine';
import {
  evaluateDraft,
  OfferContext,
  OfferDraft,
} from '../../src/modules/ofertat/shared/ofertat-offer';
import { startTestApp } from './test-app';

type TestApp = Awaited<ReturnType<typeof startTestApp>>;

// Ofertat phase 2 (spec 8.1–8.5): opening an offer (three starts), the
// working page's data, autosave, A-12 for roles without cost access, the
// list, and the offer documents. Runs on the demo recipe and products.
describe('Ofertat · phase 2, the offer (real database)', () => {
  let t: TestApp;
  let flagBefore: string | undefined;
  const u: Record<string, number> = {};
  const year = new Date().getUTCFullYear();

  const open = (who: number, body: object) => t.as(who).post('/ofertat', body);
  const zero = (who = u.PRONAR, panelCount = 1386) =>
    open(who, {
      start: 'ZERO',
      projectType: 'KULM',
      roofType: 'panel_sandwich',
      panelCount,
    });
  const page = async (who: number, id: number) =>
    (await t.as(who).get(`/ofertat/${id}`).expect(200)).body as {
      version: { id: number };
      draft: OfferDraft;
      context: OfferContext;
      server: {
        summary: { route: string; pass: number; total: number };
        checks: { key: string; result: string; message: string }[];
      };
      can: { edit: boolean; price: boolean; seeCost: boolean };
      documents: { kind: string; url: string }[];
    };
  const save = (who: number, id: number, versionId: number, draft: object) =>
    t.as(who).put(`/ofertat/${id}`, { versionId, draft });

  beforeAll(async () => {
    flagBefore = process.env.OFERTAT_V1;
    process.env.OFERTAT_V1 = 'true';
    t = await startTestApp();
    const owner = await t.fixtures.employee();
    await t.prisma.employee.update({
      where: { id: owner.id },
      data: { role: 'Pronar' },
    });
    u.PRONAR = (await t.fixtures.user(StockRole.REQUESTER, owner.id)).id;
    u.INXHINIER = (await t.fixtures.user(StockRole.REQUESTER)).id;
    await t.prisma.user.update({
      where: { id: u.INXHINIER },
      data: { terreniRole: TerreniRole.INXHINIER_ASISTENT },
    });
    u.FINANCA = (await t.fixtures.user(StockRole.VIEWER)).id;
    await t.prisma.user.update({
      where: { id: u.FINANCA },
      data: { customsFinance: true },
    });
    u.LOGJISTIKA = (await t.fixtures.user(StockRole.MANAGER)).id;
    await seedOfertatDemo(t.prisma);
  });

  afterAll(async () => {
    if (flagBefore === undefined) delete process.env.OFERTAT_V1;
    else process.env.OFERTAT_V1 = flagBefore;
    // Offers cannot be deleted (no-delete triggers); the throwaway database
    // goes with them. The demo products stay referenced by those offers.
    await t.app.close();
  });

  it('is 404 with the flag off', async () => {
    process.env.OFERTAT_V1 = 'false';
    try {
      await t.as(u.PRONAR).get('/ofertat').expect(404);
      await t.as(u.PRONAR).get('/ofertat/e-re').expect(404);
    } finally {
      process.env.OFERTAT_V1 = 'true';
    }
  });

  it('opens "Nga zero" with a number, the recipe lines and today\'s costs', async () => {
    const res = await zero().expect(201);
    expect(res.body.number).toMatch(new RegExp(`^OF-${year}-\\d{3}$`));
    const next = await zero(u.PRONAR, 100).expect(201);
    const n = (x: string) => Number(x.slice(-3));
    expect(n(next.body.number)).toBe(n(res.body.number) + 1);

    const p = await page(u.PRONAR, res.body.id);
    expect(p.can).toEqual({
      edit: true,
      price: true,
      seeCost: true,
      temperatures: true,
    });
    expect(p.draft.lines).toHaveLength(10);
    expect(p.draft.lines.every((l) => l.unitCostCents !== null)).toBe(true);
    // Most panels per string − 1 (D-9), full strings only (D-10).
    const panels = p.draft.strings * p.draft.panelsPerString;
    expect(panels).toBeLessThanOrEqual(1386);
    expect(1386 - panels).toBeLessThan(p.draft.panelsPerString);
    expect(p.context.panel?.label).toContain('580');

    // The price is the standard margin's, up to €100, and stored.
    const e = evaluateDraft(p.draft, p.context);
    expect(e.price.priceCents).toBe(
      priceForMarginUp100(e.cost.costCents, 2300),
    );
    const v = await t.prisma.offerVersion.findUniqueOrThrow({
      where: { id: p.version.id },
    });
    expect(Number(v.priceCents)).toBe(e.price.priceCents);
    // The browser's engine and the server agree (4.3).
    expect(e.summary.route).toBe(p.server.summary.route);
    expect(e.summary.pass).toBe(p.server.summary.pass);
    const ev = await t.prisma.offerEvent.findMany({
      where: { offerId: res.body.id },
    });
    expect(ev.map((x) => x.kind)).toEqual(['created', 'roja']);
  });

  it('refuses to open without a confirmed recipe', async () => {
    // Other files (ofertat.int-spec) may leave a Tokë recipe active when they
    // run first, as in CI: this test sets its own starting point.
    await t.prisma.offerRecipe.updateMany({
      where: { projectType: 'TOKE' },
      data: { active: false },
    });
    const res = await open(u.PRONAR, {
      start: 'ZERO',
      projectType: 'TOKE',
      panelCount: 500,
    }).expect(400);
    expect(res.body.message).toContain('Nuk ka recetë për tokë');
  });

  it('opens "Nga një projekt" with the visit data', async () => {
    const project = await t.fixtures.project();
    await t.prisma.project.update({
      where: { id: project.id },
      data: {
        stage: ProjectStage.REQUEST,
        roofKind: 'panel_sandwich',
        visitPanelCount: 620,
        gridConsentKw: 500,
        location: 'Kaçanik',
      },
    });
    const opts = await t.as(u.PRONAR).get('/ofertat/e-re').expect(200);
    const row = opts.body.projects.find(
      (p: { id: number }) => p.id === project.id,
    );
    expect(row).toMatchObject({
      panelCount: 620,
      roofType: 'panel_sandwich',
      projectType: 'KULM',
    });
    const res = await open(u.PRONAR, {
      start: 'PROJECT',
      projectId: project.id,
    }).expect(201);
    const p = await page(u.PRONAR, res.body.id);
    expect(p.draft.siteName).toBe(project.title);
    expect(p.draft.municipality).toBe('Kaçanik');
    expect(p.draft.sketchPanelCount).toBe(620);
    expect(p.draft.gridConsentKw).toBe('500');
    expect(p.draft.gridConsentSource).toBe('projekti');
  });

  it('opens "Nga një ofertë e ngjashme": system and terms copied, costs today', async () => {
    const src = await zero(u.PRONAR, 900).expect(201);
    const s = await page(u.PRONAR, src.body.id);
    const res = await open(u.PRONAR, {
      start: 'SIMILAR',
      similarOfferId: src.body.id,
    }).expect(201);
    const p = await page(u.PRONAR, res.body.id);
    expect(p.draft.strings).toBe(s.draft.strings);
    expect(p.draft.panelsPerString).toBe(s.draft.panelsPerString);
    expect(p.draft.lines.map((l) => l.key)).toEqual(
      s.draft.lines.map((l) => l.key),
    );
    expect(p.draft.clientName).toBe('');
    const offer = await t.prisma.offer.findUniqueOrThrow({
      where: { id: res.body.id },
    });
    expect(offer.copiedFromOfferId).toBe(src.body.id);
    expect(offer.startKind).toBe('SIMILAR');
  });

  it('autosaves: system, a typed price, a hand line, an excluded line', async () => {
    const { body } = await zero().expect(201);
    const p = await page(u.PRONAR, body.id);
    const d = p.draft;
    const draft = {
      ...d,
      clientName: 'Klienti Demo SH.P.K.',
      panelsPerString: d.panelsPerString - 1,
      typedPriceCents: 40_000_000,
      lines: [
        ...d.lines.map((l) =>
          l.key === 'monitoring'
            ? { ...l, excluded: true, exclusionNote: 'E jep klienti' }
            : l,
        ),
        {
          key: 'hand-1',
          groupKey: 'vinc_siguri',
          label: 'Vinç për dy ditë',
          unit: 'ditë',
          qtyHand: '2',
          unitCostCents: 45_000,
          costSource: 'estimate',
          costDate: null,
          excluded: false,
          exclusionNote: null,
        },
      ],
    };
    const res = await save(u.PRONAR, body.id, p.version.id, draft).expect(200);
    expect(res.body.server.summary.total).toBe(20);

    const after = await page(u.PRONAR, body.id);
    expect(after.draft.clientName).toBe('Klienti Demo SH.P.K.');
    expect(after.draft.typedPriceCents).toBe(40_000_000);
    expect(after.draft.lines).toHaveLength(11);
    expect(after.draft.lines.find((l) => l.key === 'hand-1')).toMatchObject({
      qtySource: 'hand',
      qtyHand: '2',
      unitCostCents: 45_000,
    });
    expect(
      after.draft.lines.find((l) => l.key === 'monitoring')?.excluded,
    ).toBe(true);
    const v = await t.prisma.offerVersion.findUniqueOrThrow({
      where: { id: p.version.id },
    });
    expect(v.priceSource).toBe('TYPED');
    expect(Number(v.priceCents)).toBe(40_000_000);

    // A recipe line left out of the body is kept; a hand line goes.
    const fewer = {
      ...after.draft,
      lines: after.draft.lines.filter(
        (l) => l.key !== 'hand-1' && l.key !== 'design',
      ),
    };
    await save(u.PRONAR, body.id, p.version.id, fewer).expect(200);
    const keys = (await page(u.PRONAR, body.id)).draft.lines.map((l) => l.key);
    expect(keys).toContain('design');
    expect(keys).not.toContain('hand-1');
  });

  it('refuses nonsense: exclusion without a note, margin step, plan ≠ 100%', async () => {
    const { body } = await zero().expect(201);
    const p = await page(u.PRONAR, body.id);
    const d = p.draft;
    const bad = async (draft: object, text: string) => {
      const res = await save(u.PRONAR, body.id, p.version.id, draft).expect(
        400,
      );
      expect(res.body.message).toContain(text);
    };
    await bad(
      {
        ...d,
        lines: d.lines.map((l, i) => (i === 0 ? { ...l, excluded: true } : l)),
      },
      'shënimin e përjashtimit',
    );
    await bad({ ...d, targetMarginBp: 2325 }, 'hapa 0.5%');
    await bad(
      {
        ...d,
        paymentPlan: d.paymentPlan.map((s, i) =>
          i === 0 ? { ...s, shareBp: 1000 } : s,
        ),
      },
      '100%',
    );
    await bad({ ...d, panelsPerString: 40 }, 'Panele për varg');
    await save(u.PRONAR, body.id, p.version.id + 999, d).expect(409);
  });

  it('A-12: the engineer gets no cost, price or margin, and cannot set them', async () => {
    const { body } = await zero().expect(201);
    const owner = await page(u.PRONAR, body.id);
    const res = await t.as(u.INXHINIER).get(`/ofertat/${body.id}`).expect(200);
    const text = JSON.stringify(res.body);
    const p = res.body as Awaited<ReturnType<typeof page>>;
    expect(p.can).toMatchObject({ edit: true, price: false, seeCost: false });
    expect(p.draft.lines.every((l) => l.unitCostCents === null)).toBe(true);
    expect(text).not.toContain('"unitCostCents":6960');
    expect(text).not.toContain('"currentCosts":{"');
    for (const c of p.server.checks.filter((x) => x.key.startsWith('A'))) {
      expect(c.message).toBe('');
    }
    expect(p.context.limits.marginMinBp).toBeNull();

    // Prices and costs sent by the engineer are ignored; quantities stay.
    const draft = {
      ...p.draft,
      inverters: p.draft.inverters + 1,
      typedPriceCents: 100,
      targetMarginBp: 500,
      lines: p.draft.lines.map((l) => ({
        ...l,
        unitCostCents: 1,
        costSource: 'estimate',
      })),
    };
    await save(u.INXHINIER, body.id, p.version.id, draft).expect(200);
    const after = await page(u.PRONAR, body.id);
    expect(after.draft.inverters).toBe(owner.draft.inverters + 1);
    expect(after.draft.typedPriceCents).toBeNull();
    expect(after.draft.targetMarginBp).toBe(owner.draft.targetMarginBp);
    expect(after.draft.lines.map((l) => l.unitCostCents)).toEqual(
      owner.draft.lines.map((l) => l.unitCostCents),
    );

    const list = await t.as(u.INXHINIER).get('/ofertat').expect(200);
    expect(list.body.cards.inWork.valueText).toBeNull();
    expect(
      list.body.rows.every(
        (r: { priceText: unknown; marginText: unknown }) =>
          r.priceText === null && r.marginText === null,
      ),
    ).toBe(true);
  });

  it('Financa reads, logistics sees the list only', async () => {
    const { body } = await zero().expect(201);
    const p = await page(u.FINANCA, body.id);
    expect(p.can).toMatchObject({ edit: false, seeCost: true });
    await save(u.FINANCA, body.id, p.version.id, p.draft).expect(403);
    await t.as(u.FINANCA).post('/ofertat', { start: 'ZERO' }).expect(403);

    const list = await t.as(u.LOGJISTIKA).get('/ofertat').expect(200);
    expect(list.body.rows.length).toBeGreaterThan(0);
    expect(list.body.rows[0].priceText).toBeNull();
    await t.as(u.LOGJISTIKA).get(`/ofertat/${body.id}`).expect(403);
  });

  it('the list: newest first, derived status, Roja column', async () => {
    const res = await t.as(u.PRONAR).get('/ofertat').expect(200);
    const rows = res.body.rows as {
      number: string;
      status: string;
      roja: string;
      priceText: string;
    }[];
    expect(rows.length).toBeGreaterThanOrEqual(6);
    const numbers = rows.map((r) => r.number);
    expect([...numbers].sort().reverse()).toEqual(numbers);
    for (const r of rows) {
      // Other test files may leave offers in later statuses (phase 3).
      expect([
        'DRAFT',
        'GATI_PER_PDF',
        'E_BLLOKUAR',
        'PRET_MIRATIM',
        'E_KTHYER',
        'E_MIRATUAR',
        'E_DERGUAR',
        'E_PRANUAR',
        'E_REFUZUAR',
        'E_SKADUAR',
        'E_ANULUAR',
      ]).toContain(r.status);
      expect(r.roja).toBeTruthy();
      expect(r.priceText).toMatch(/^€[\d,]+\.\d{2}$/);
    }
    expect(res.body.yearTotal).toBe(rows.length);
  });

  it('a document clears B3 and is served through a signed link', async () => {
    const { body } = await zero().expect(201);
    const before = await page(u.PRONAR, body.id);
    const b3 = (x: typeof before) =>
      x.server.checks.find((c) => c.key === 'B3_documents')?.result;
    expect(b3(before)).toBe('mungon');
    const pdf = Buffer.from(
      '%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n',
    );
    const up = await t
      .as(u.PRONAR)
      .upload(
        `/ofertat/${body.id}/dokumentet`,
        'file',
        { buffer: pdf, name: 'raporti-statik.pdf' },
        { kind: 'STATICS_REPORT' },
      )
      .expect(201);
    expect(up.body.kind).toBe('STATICS_REPORT');
    // B3 also wants the grid consent: type it on the offer.
    await save(u.PRONAR, body.id, before.version.id, {
      ...before.draft,
      gridConsentKw: '900',
    }).expect(200);
    const after = await page(u.PRONAR, body.id);
    expect(b3(after)).toBe('kalon');
    const file = await t
      .as(u.PRONAR)
      .public(after.documents[0].url)
      .expect(200);
    expect(file.headers['content-type']).toBe('application/pdf');
    await t
      .as(u.PRONAR)
      .public(`/ofertat/dokumentet/${up.body.id}/content?exp=1&sig=x`)
      .expect(403);
  });

  it('a locked version refuses an autosave', async () => {
    const { body } = await zero().expect(201);
    const p = await page(u.PRONAR, body.id);
    await t.prisma.offerVersion.update({
      where: { id: p.version.id },
      data: { lockedAt: new Date() },
    });
    await save(u.PRONAR, body.id, p.version.id, p.draft).expect(409);
    expect((await page(u.PRONAR, body.id)).can.edit).toBe(false);
  });
});
