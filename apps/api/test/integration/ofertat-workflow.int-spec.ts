import { createHash } from 'crypto';
import { ProjectStage, StockRole, TerreniRole } from '@prisma/client';
import { seedOfertatDemo } from '../../prisma/seeds/seed-ofertat-demo';
import { OfertatWorkflowService } from '../../src/modules/ofertat/ofertat-workflow.service';
import { pdfText } from '../../src/modules/ofertat/ofertat-pdf';
import { startTestApp } from './test-app';

type TestApp = Awaited<ReturnType<typeof startTestApp>>;

interface Page {
  offer: { id: number; status: string };
  version: {
    id: number;
    versionNo: number;
    updatedAt: string;
    lockedAt: string | null;
  };
  draft: Record<string, unknown> & {
    typedPriceCents: number | null;
    panelsPerString: number;
  };
  server: {
    summary: { route: string; pass: number; total: number };
    checks: { key: string; result: string }[];
  };
  can: { edit: boolean };
  workflow: {
    pdf: { id: number; url: string } | null;
    versions: { versionNo: number; state: string; priceText: string | null }[];
    events: { kind: string; actor: string; text: string }[];
    can: Record<string, boolean>;
    returned: { versionNo: number | null; comment: string | null } | null;
  };
}

// Ofertat phase 3 (spec 7, 8.6–8.9, 13.5–13.11): versions and locking,
// stored runs, sending for approval, the owners' decision, the PDF, the
// client's answer, expiry and the trail. Ends with scenario 13.10.
describe('Ofertat · phase 3, approval and PDF (real database)', () => {
  let t: TestApp;
  let flagBefore: string | undefined;
  const u: Record<string, number> = {};

  const page = async (who: number, id: number) =>
    (await t.as(who).get(`/ofertat/${id}`).expect(200)).body as Page;
  const save = (who: number, id: number, p: Page, change: object) =>
    t.as(who).put(`/ofertat/${id}`, {
      versionId: p.version.id,
      draft: { ...p.draft, ...change },
    });
  /**
   * "Nga zero", 1,386 panels, kulm, panel sandwich, with what the visit
   * gives in scenario 13.10: grid consent and PVGIS typed. Only the statics
   * report is missing.
   */
  const zero = async (who: number, panelCount = 1386) => {
    const res = await t
      .as(who)
      .post('/ofertat', {
        start: 'ZERO',
        projectType: 'KULM',
        roofType: 'panel_sandwich',
        panelCount,
      })
      .expect(201);
    const { id } = res.body as { id: number; number: string };
    const p = await page(who, id);
    await save(who, id, p, {
      gridConsentKw: '900',
      pvgisKwhKwp: '1290',
      promisedKwhKwp: '1290',
    }).expect(200);
    return res.body as { id: number; number: string };
  };
  const send = (
    who: number,
    id: number,
    versionId: number,
    extra: object = {},
  ) =>
    t.as(who).post(`/ofertat/${id}/dergo`, {
      versionId,
      reason: 'Klienti ka edhe dy depo të tjera për 2027.',
      acceptCondition: true,
      ...extra,
    });
  const decide = (
    who: number,
    id: number,
    versionId: number,
    decision: string,
    extra: object = {},
  ) =>
    t.as(who).post(`/ofertat/${id}/vendimi`, {
      versionId,
      decision,
      reason: 'E pranoj për këtë ofertë.',
      ...extra,
    });

  /** The bytes behind a signed document link. */
  const bytesOf = async (url: string) =>
    (
      await t
        .as(u.RRONI)
        .public(url)
        .buffer(true)
        .parse((res, cb) => {
          const chunks: Buffer[] = [];
          res.on('data', (c: Buffer) => chunks.push(c));
          res.on('end', () => cb(null, Buffer.concat(chunks)));
        })
        .expect(200)
    ).body as Buffer;

  beforeAll(async () => {
    flagBefore = process.env.OFERTAT_V1;
    process.env.OFERTAT_V1 = 'true';
    t = await startTestApp();
    for (const key of ['EDON', 'VIGAN']) {
      const emp = await t.fixtures.employee();
      await t.prisma.employee.update({
        where: { id: emp.id },
        data: { role: 'Pronar' },
      });
      u[key] = (await t.fixtures.user(StockRole.REQUESTER, emp.id)).id;
    }
    u.RRONI = (await t.fixtures.user(StockRole.REQUESTER)).id;
    await t.prisma.user.update({
      where: { id: u.RRONI },
      data: { terreniRole: TerreniRole.INXHINIER },
    });
    u.AGONI = (await t.fixtures.user(StockRole.REQUESTER)).id;
    await t.prisma.user.update({
      where: { id: u.AGONI },
      data: { terreniRole: TerreniRole.INXHINIER_ASISTENT },
    });
    u.ERZA = (await t.fixtures.user(StockRole.VIEWER)).id;
    await t.prisma.user.update({
      where: { id: u.ERZA },
      data: { customsFinance: true },
    });
    u.BESI = (await t.fixtures.user(StockRole.MANAGER)).id;
    await seedOfertatDemo(t.prisma);
    // Rroni's mount table: the clamp fits the panel sandwich roof (C8).
    await t.prisma.mountRoofMatrix.upsert({
      where: {
        mountType_roofType: {
          mountType: 'kapese_panel_sandwich',
          roofType: 'panel_sandwich',
        },
      },
      create: {
        mountType: 'kapese_panel_sandwich',
        roofType: 'panel_sandwich',
        allowed: true,
      },
      update: { allowed: true },
    });
    // Earlier test files may leave other owners active: only these two decide.
    await t.prisma.user.updateMany({
      where: { id: { notIn: Object.values(u) }, employee: { role: 'Pronar' } },
      data: { active: false },
    });
  });

  afterAll(async () => {
    if (flagBefore === undefined) delete process.env.OFERTAT_V1;
    else process.env.OFERTAT_V1 = flagBefore;
    await t.app.close();
  });

  it('13.10 · Nga zero → approval → PDF → sent → accepted, with the trail', async () => {
    const project = await t.fixtures.project();
    await t.prisma.project.update({
      where: { id: project.id },
      data: { stage: ProjectStage.REQUEST },
    });

    const { id } = await zero(u.RRONI);
    const p = await page(u.RRONI, id);
    expect(p.server.summary).toMatchObject({
      route: 'shkalla_1',
      pass: 19,
      total: 20,
    });
    expect(p.server.checks.find((c) => c.key === 'B3_documents')?.result).toBe(
      'mungon',
    );
    expect(p.workflow.can).toMatchObject({
      send: true,
      createPdf: false,
      decide: false,
    });

    // The reason is required; so is the written condition for the document.
    await send(u.RRONI, id, p.version.id, { reason: '  ' }).expect(400);
    await send(u.RRONI, id, p.version.id, { acceptCondition: false }).expect(
      400,
    );
    await send(u.RRONI, id, p.version.id, {
      clientExpectsBy: '2026-12-20',
    }).expect(201);

    const sent = await page(u.RRONI, id);
    expect(sent.offer.status).toBe('PRET_MIRATIM');
    expect(sent.version.lockedAt).not.toBeNull();
    expect(sent.can.edit).toBe(false);
    // A locked version never changes (7.2).
    await save(u.RRONI, id, sent, { validityDays: 20 }).expect(409);
    const v = await t.prisma.offerVersion.findUniqueOrThrow({
      where: { id: p.version.id },
    });
    expect(v.conditions.join(' ')).toContain('raporti statik');
    const notes = await t.prisma.notification.findMany({
      where: { type: 'OFERTA_PER_MIRATIM', link: `/ofertat/${id}/vendimi` },
    });
    expect(notes.map((n) => n.userId).sort()).toEqual([u.EDON, u.VIGAN].sort());

    // Vigan sees it in Sot › Pret nga ti.
    const today = await t.as(u.VIGAN).get('/engineer/today').expect(200);
    const item = (
      today.body.waiting as { action: string; offerId: number }[]
    ).find((w) => w.action === 'DECIDE_OFFER' && w.offerId === id);
    expect(item).toBeDefined();

    // The author and the engineer cannot decide; Vigan can.
    await decide(u.RRONI, id, p.version.id, 'APPROVED_EXCEPTION').expect(403);
    const view = await t.as(u.VIGAN).get(`/ofertat/${id}/vendimi`).expect(200);
    expect(view.body.can.decide).toBe(true);
    expect(view.body.checks.map((c: { key: string }) => c.key)).toContain(
      'B3_documents',
    );
    expect(view.body.passing.count).toBe(19);
    // "Oferta të ngjashme": same type, never this offer, at most four.
    expect(view.body.similar.length).toBeLessThanOrEqual(4);
    expect(view.body.similar.map((r: { id: number }) => r.id)).not.toContain(
      id,
    );
    await decide(u.VIGAN, id, p.version.id, 'APPROVED_EXCEPTION').expect(201);
    // A second click returns the first decision; Edon is told, not asked.
    const again = await decide(u.VIGAN, id, p.version.id, 'RETURNED').expect(
      201,
    );
    expect(again.body).toMatchObject({
      decision: 'APPROVED_EXCEPTION',
      repeated: true,
    });
    await decide(u.EDON, id, p.version.id, 'APPROVED_EXCEPTION').expect(409);
    expect(
      await t.prisma.notification.count({
        where: { userId: u.EDON, type: 'OFERTA_VENDIMI' },
      }),
    ).toBeGreaterThan(0);

    // The PDF: the engineer may not create it; Rroni does, once.
    await t
      .as(u.AGONI)
      .post(`/ofertat/${id}/pdf`, { versionId: p.version.id })
      .expect(403);
    const made = await t
      .as(u.RRONI)
      .post(`/ofertat/${id}/pdf`, { versionId: p.version.id })
      .expect(201);
    const twice = await t
      .as(u.RRONI)
      .post(`/ofertat/${id}/pdf`, { versionId: p.version.id })
      .expect(201);
    expect(twice.body).toMatchObject({
      documentId: made.body.documentId,
      repeated: true,
    });

    const approved = await page(u.RRONI, id);
    expect(approved.offer.status).toBe('E_MIRATUAR');
    expect(approved.workflow.pdf?.id).toBe(made.body.documentId);
    expect(approved.workflow.can).toMatchObject({
      markSent: true,
      createPdf: false,
    });
    const bytes = await bytesOf(approved.workflow.pdf!.url);
    const doc = await t.prisma.offerDocument.findUniqueOrThrow({
      where: { id: made.body.documentId },
    });
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(doc.sha256);
    // 13.9: never cost, margin, profit, the guard, limits or notes.
    const words = pdfText(bytes);
    expect(words).toContain('raporti statik');
    for (const banned of [
      'Kosto',
      'kosto',
      'Marzh',
      'marzh',
      'Fitim',
      'fitim',
      'Roja',
      'Kërkohet',
      'Klienti ka edhe dy depo',
    ]) {
      expect(words).not.toContain(banned);
    }

    await t
      .as(u.RRONI)
      .post(`/ofertat/${id}/derguar`, { sentTo: 'klienti@example.com' })
      .expect(201);
    expect((await page(u.RRONI, id)).offer.status).toBe('E_DERGUAR');

    // Accepted: the offer is linked to the project, which moves to phase 2.
    const acc = await t
      .as(u.RRONI)
      .post(`/ofertat/${id}/pergjigjja`, {
        answer: 'ACCEPTED',
        projectId: project.id,
      })
      .expect(201);
    expect(acc.body).toMatchObject({
      status: 'E_PRANUAR',
      projectId: project.id,
    });
    const moved = await t.prisma.project.findUniqueOrThrow({
      where: { id: project.id },
    });
    expect(moved.stage).toBe(ProjectStage.OFFER);

    // The budget by cost group adds up to the cost (section 10).
    await t.as(u.AGONI).get(`/ofertat/${id}/buxheti`).expect(403);
    const budget = await t.as(u.ERZA).get(`/ofertat/${id}/buxheti`).expect(200);
    const sum = (budget.body.groups as { cents: number }[]).reduce(
      (a, g) => a + g.cents,
      0,
    );
    expect(sum).toBe(budget.body.costCents);
    expect(budget.body.paymentPlan).toHaveLength(3);

    // Every step is in the trail.
    const kinds = (await page(u.RRONI, id)).workflow.events.map((e) => e.kind);
    for (const k of [
      'created',
      'roja',
      'sent',
      'decided',
      'pdf',
      'sent_client',
      'answer',
      'project',
    ]) {
      expect(kinds).toContain(k);
    }
    const runs = await t.prisma.guardRun.findMany({
      where: { versionId: p.version.id },
    });
    expect(runs.map((r) => r.trigger)).toEqual(
      expect.arrayContaining(['SAVE', 'SEND', 'APPROVE', 'PDF']),
    );
  });

  it('an owner never decides their own offer; level 2 needs both (7.3, D-6)', async () => {
    // Edon writes: one owner left, Vigan.
    const own = await zero(u.EDON);
    const p1 = await page(u.EDON, own.id);
    await send(u.EDON, own.id, p1.version.id).expect(201);
    await decide(u.EDON, own.id, p1.version.id, 'APPROVED_EXCEPTION').expect(
      403,
    );
    const v = await t.as(u.EDON).get(`/ofertat/${own.id}/vendimi`).expect(200);
    expect(v.body.whyNot).toBe('Nuk mund ta miratosh ofertën tënde.');

    // Rroni writes under the floor: both owners.
    const two = await zero(u.RRONI);
    const p2 = await page(u.RRONI, two.id);
    const res = await save(u.RRONI, two.id, p2, {
      targetMarginBp: 800,
      typedPriceCents: null,
    }).expect(200);
    expect(res.body.server.summary.route).toBe('shkalla_2');
    await send(u.RRONI, two.id, p2.version.id).expect(201);
    expect(
      await t.prisma.offerApproval.count({
        where: { versionId: p2.version.id },
      }),
    ).toBe(2);
    await decide(u.EDON, two.id, p2.version.id, 'APPROVED_EXCEPTION').expect(
      201,
    );
    expect((await page(u.RRONI, two.id)).offer.status).toBe('PRET_MIRATIM');
    await decide(u.VIGAN, two.id, p2.version.id, 'APPROVED_CONDITION', {
      condition: 'avansi së paku 20%',
    }).expect(201);
    expect((await page(u.RRONI, two.id)).offer.status).toBe('E_MIRATUAR');

    // Edon writes under the floor: Vigan decides alone, marked in the trail.
    const solo = await zero(u.EDON);
    const p3 = await page(u.EDON, solo.id);
    await save(u.EDON, solo.id, p3, {
      targetMarginBp: 800,
      typedPriceCents: null,
    }).expect(200);
    await send(u.EDON, solo.id, p3.version.id).expect(201);
    expect(
      await t.prisma.offerApproval.count({
        where: { versionId: p3.version.id },
      }),
    ).toBe(1);
    const trail = (await page(u.EDON, solo.id)).workflow.events.map(
      (e) => e.text,
    );
    expect(trail).toContain('shkalla 2 · një miratues i pavarur');
  });

  it('a returned offer is editable as the next version; the old approval does not carry (13.5, 13.6)', async () => {
    const { id } = await zero(u.RRONI);
    const p = await page(u.RRONI, id);
    await send(u.RRONI, id, p.version.id).expect(201);
    await decide(u.VIGAN, id, p.version.id, 'RETURNED', {
      reason: 'Ule koston e montimit.',
    }).expect(201);
    const back = await page(u.RRONI, id);
    expect(back.offer.status).toBe('E_KTHYER');
    expect(back.version.versionNo).toBe(2);
    expect(back.can.edit).toBe(true);
    // The owner's comment reaches the author on the page (8.3, E kthyer).
    expect(back.workflow.returned).toMatchObject({
      versionNo: 1,
      comment: 'Ule koston e montimit.',
    });
    // An engineer without cost access who did not write it: no free text (A-12).
    const other = await t.as(u.AGONI).get(`/ofertat/${id}`).expect(200);
    expect(other.body.workflow.returned.comment).toBeNull();
    // The copy is still the author's: Rroni cannot become a decider by it.
    const v2 = await t.prisma.offerVersion.findUniqueOrThrow({
      where: { id: back.version.id },
    });
    expect(v2.createdById).toBe(u.RRONI);
    await save(u.RRONI, id, back, { validityDays: 25 }).expect(200);
    // v2 still needs an approval: no PDF.
    await t
      .as(u.RRONI)
      .post(`/ofertat/${id}/pdf`, { versionId: back.version.id })
      .expect(400);
    const rows = (await page(u.RRONI, id)).workflow.versions;
    expect(rows.map((r) => r.state)).toEqual(['E zëvendësuar', 'E kthyer']);
  });

  it('a blocking check cannot be sent or approved by anyone (A-6, 13.7)', async () => {
    const { id } = await zero(u.RRONI);
    const p = await page(u.RRONI, id);
    const res = await save(u.RRONI, id, p, {
      panelsPerString: 24,
      strings: 2,
    }).expect(200);
    expect(res.body.server.summary.route).toBe('bllokuar');
    const r = await send(u.RRONI, id, p.version.id).expect(400);
    expect(r.body.message).toContain('bllokuar');
    await decide(u.VIGAN, id, p.version.id, 'APPROVED_EXCEPTION').expect(409);
  });

  it('shkalla 0 makes the PDF without approval; the PDF never changes (D-5, 13.5)', async () => {
    const { id } = await zero(u.RRONI);
    const p = await page(u.RRONI, id);
    // Upload the statics report: every check passes.
    await t
      .as(u.RRONI)
      .upload(
        `/ofertat/${id}/dokumentet`,
        'file',
        {
          buffer: Buffer.from('%PDF-1.4\n%âãÏÓ\n1 0 obj\n<<>>\nendobj\n'),
          name: 'statika.pdf',
        },
        { kind: 'STATICS_REPORT' },
      )
      .expect(201);
    const ready = await page(u.RRONI, id);
    expect(ready.server.summary.route).toBe('shkalla_0');
    await send(u.RRONI, id, p.version.id).expect(400);
    const made = await t
      .as(u.RRONI)
      .post(`/ofertat/${id}/pdf`, { versionId: p.version.id })
      .expect(201);
    const after = await page(u.RRONI, id);
    expect(after.offer.status).toBe('E_MIRATUAR');
    expect(after.version.lockedAt).not.toBeNull();
    const before = await t.prisma.offerDocument.findUniqueOrThrow({
      where: { id: made.body.documentId },
    });

    // Costs and limits move; the stored PDF stays byte for byte.
    await t.prisma.guardRule.create({
      data: {
        checkKey: 'A1_margin_min',
        scope: 'KULM',
        limitMin: 0.3,
        unit: 'share',
        effect: 'APPROVE',
        changeReason: 'test',
      },
    });
    const bytes = await bytesOf(after.workflow.pdf!.url);
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(
      before.sha256,
    );
    const again = await t
      .as(u.RRONI)
      .post(`/ofertat/${id}/pdf`, { versionId: p.version.id })
      .expect(201);
    expect(again.body.repeated).toBe(true);
  });

  it('an offer past its end date expires; "Dërgo përsëri" opens a new version (7.5, 13.11)', async () => {
    const { id } = await zero(u.RRONI);
    const p = await page(u.RRONI, id);
    await send(u.RRONI, id, p.version.id).expect(201);
    await decide(u.VIGAN, id, p.version.id, 'APPROVED_EXCEPTION').expect(201);
    await t.prisma.offer.update({
      where: { id },
      data: { validUntil: new Date('2020-01-01T00:00:00Z') },
    });
    const n = await t.app.get(OfertatWorkflowService).expire(new Date());
    expect(n).toBeGreaterThanOrEqual(1);
    const gone = await page(u.RRONI, id);
    expect(gone.offer.status).toBe('E_SKADUAR');
    expect(gone.workflow.can.newVersion).toBe(true);
    await t
      .as(u.RRONI)
      .post(`/ofertat/${id}/version-i-ri`, { versionId: p.version.id })
      .expect(201);
    const next = await page(u.RRONI, id);
    expect(next.offer.status).toBe('DRAFT');
    expect(next.version.versionNo).toBe(2);
    const run = await t.prisma.guardRun.findFirst({
      where: { versionId: next.version.id },
    });
    expect(run?.trigger).toBe('RESEND');
  });

  it('two tabs on one draft do not overwrite each other silently (13.12)', async () => {
    const { id } = await zero(u.RRONI);
    const p = await page(u.RRONI, id);
    const first = await t
      .as(u.RRONI)
      .put(`/ofertat/${id}`, {
        versionId: p.version.id,
        draft: { ...p.draft, validityDays: 20 },
        baseUpdatedAt: p.version.updatedAt,
      })
      .expect(200);
    expect(first.body.version.updatedAt).not.toBe(p.version.updatedAt);
    const stale = await t
      .as(u.RRONI)
      .put(`/ofertat/${id}`, {
        versionId: p.version.id,
        draft: { ...p.draft, validityDays: 25 },
        baseUpdatedAt: p.version.updatedAt,
      })
      .expect(409);
    expect(stale.body.message).toContain('dritare tjetër');
  });

  it('roles without cost access get no cost from the new endpoints (A-12, 13.8)', async () => {
    const { id } = await zero(u.RRONI);
    const p = await page(u.RRONI, id);
    await send(u.RRONI, id, p.version.id).expect(201);
    await t.as(u.AGONI).get(`/ofertat/${id}/vendimi`).expect(403);
    const eng = await t.as(u.AGONI).get(`/ofertat/${id}`).expect(200);
    const json = JSON.stringify(eng.body.workflow);
    expect(json).not.toMatch(/€/);
    for (const r of eng.body.workflow.versions) {
      expect(r).toMatchObject({
        priceText: null,
        perWpText: null,
        marginText: null,
      });
    }
    await t.as(u.BESI).get(`/ofertat/${id}`).expect(403);
    await t
      .as(u.ERZA)
      .post(`/ofertat/${id}/vendimi`, {
        versionId: p.version.id,
        decision: 'APPROVED_EXCEPTION',
        reason: 'x',
      })
      .expect(403);
  });

  it('cancels with a note, never deletes (A-14)', async () => {
    const { id } = await zero(u.RRONI);
    await t.as(u.RRONI).post(`/ofertat/${id}/anulo`, { note: ' ' }).expect(400);
    await t
      .as(u.RRONI)
      .post(`/ofertat/${id}/anulo`, { note: 'Klienti hoqi dorë.' })
      .expect(201);
    const o = await t.prisma.offer.findUniqueOrThrow({ where: { id } });
    expect(o).toMatchObject({
      status: 'E_ANULUAR',
      cancelNote: 'Klienti hoqi dorë.',
    });
  });

  it('the new routes are 404 with the flag off', async () => {
    process.env.OFERTAT_V1 = 'false';
    try {
      await t.as(u.EDON).get('/ofertat/pret-nga-ti').expect(404);
      await t.as(u.EDON).post('/ofertat/1/dergo', {}).expect(404);
      const today = await t.as(u.VIGAN).get('/engineer/today').expect(200);
      expect(
        (today.body.waiting as { action: string }[]).some(
          (w) => w.action === 'DECIDE_OFFER',
        ),
      ).toBe(false);
    } finally {
      process.env.OFERTAT_V1 = 'true';
    }
  });
});
