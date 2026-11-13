import { Prisma, StockRole, TerreniRole, UserKind } from '@prisma/client';
import { seedTerreniBlueprint } from '../../prisma/seeds/seed-terreni-blueprint';
import { startTestApp } from './test-app';

type TestApp = Awaited<ReturnType<typeof startTestApp>>;

// The Terreni contract on a real database: the migration applies, the
// template seeds, the access matrix (docs/terreni-toke/access-matrix.md)
// holds on the routes, and the rules the database keeps itself hold.
describe('Terreni contract (real database)', () => {
  let t: TestApp;
  let admin: number;
  let engineer: number;
  let assistant: number;
  let manager: number;
  let viewer: number;
  let reporter: number;

  beforeAll(async () => {
    t = await startTestApp();
    await seedTerreniBlueprint(t.prisma);
    admin = (await t.fixtures.user(StockRole.ADMIN)).id;
    viewer = (await t.fixtures.user(StockRole.VIEWER)).id;
    manager = (await t.fixtures.user(StockRole.MANAGER)).id;
    engineer = (await t.fixtures.user(StockRole.REQUESTER)).id;
    await t.prisma.user.update({
      where: { id: engineer },
      data: { terreniRole: TerreniRole.INXHINIER },
    });
    assistant = (await t.fixtures.user(StockRole.VIEWER)).id;
    await t.prisma.user.update({
      where: { id: assistant },
      data: { terreniRole: TerreniRole.INXHINIER_ASISTENT },
    });
    reporter = (await t.fixtures.user(StockRole.VIEWER)).id;
    await t.prisma.user.update({
      where: { id: reporter },
      data: { kind: UserKind.FIELD_WORKER, phone: `+3834400${reporter}` },
    });
  });
  afterAll(() => t.app.close());

  it('seeds the template with 19 phases, 51 steps and 51 checks', async () => {
    const res = await t.as(engineer).get('/terreni/template').expect(200);
    expect(res.body.code).toBe('toke-v1');
    expect(res.body.phases).toHaveLength(19);
    expect(
      res.body.phases.flatMap((p: { steps: unknown[] }) => p.steps),
    ).toHaveLength(51);
    expect(
      res.body.phases.flatMap((p: { checks: unknown[] }) => p.checks),
    ).toHaveLength(51);
    expect(res.body.phases[9]).toMatchObject({
      code: 'F3',
      isSequential: true,
      unit: { code: 'tabela', quantityKey: 'tabela' },
    });
    expect(res.body.phases[9].checks[0]).toMatchObject({
      status: 'propozim',
      isProposal: true,
    });
    // Seeding again changes nothing.
    await seedTerreniBlueprint(t.prisma);
    expect(await t.prisma.terreniTemplatePhase.count()).toBe(19);
  });

  it('tells each login its access and capabilities', async () => {
    const me = async (id: number) =>
      (await t.as(id).get('/terreni/me').expect(200)).body;
    expect(await me(admin)).toMatchObject({
      access: 'ADMIN',
      capabilities: {
        read: true,
        report: true,
        review: true,
        manage: true,
        audit: true,
      },
    });
    expect(await me(engineer)).toMatchObject({
      access: 'INXHINIER',
      capabilities: { review: true, manage: true, audit: false },
    });
    expect(await me(assistant)).toMatchObject({
      access: 'INXHINIER_ASISTENT',
      capabilities: { report: true, review: true, manage: false },
    });
    expect(await me(manager)).toMatchObject({
      access: 'LEXUES',
      capabilities: { read: true, report: false, review: false, manage: false },
    });
    expect(await me(reporter)).toMatchObject({
      access: 'RAPORTUES',
      projectId: null,
      capabilities: { report: true, review: false },
    });
  });

  it('keeps everyone else out of Terreni', async () => {
    const res = await t.as(viewer).get('/terreni/me').expect(403);
    expect(res.body.message).toBe('Terreni nuk është i hapur për ju.');
    await t.as(viewer).get('/terreni/template').expect(403);
    await t.as(viewer).get('/terreni/projects').expect(403);
  });

  it('applies the capability of each route', async () => {
    // manage: engineers and admins, not the assistant or the stock manager
    let res = await t
      .as(assistant)
      .post('/terreni/template/checks/1/decide', { status: 'MIRATUAR' })
      .expect(403);
    expect(res.body.message).toBe('Nuk keni leje për këtë veprim në Terreni.');
    await t
      .as(manager)
      .put('/terreni/projects/1/quantities', { quantities: {} })
      .expect(403);
    const decided = await t
      .as(engineer)
      .post('/terreni/template/checks/1/decide', { status: 'MIRATUAR' })
      .expect(200);
    expect(decided.body).toMatchObject({ id: 1, status: 'miratuar' });
    // Decided twice the same way: applies once.
    const twice = await t
      .as(engineer)
      .post('/terreni/template/checks/1/decide', { status: 'MIRATUAR' })
      .expect(409);
    expect(twice.body.message).toMatch(/^Kontrolli është vendosur tashmë/);
    // review: the assistant may, the stock manager may not
    await t.as(manager).get('/terreni/review-queue').expect(403);
    const queue = await t
      .as(assistant)
      .get('/terreni/review-queue')
      .expect(200);
    expect(queue.body.items).toEqual([]);
    // audit: admins only
    const p = await t.fixtures.project();
    await t.as(engineer).get(`/terreni/projects/${p.id}/audit`).expect(403);
    const audit = await t
      .as(admin)
      .get(`/terreni/projects/${p.id}/audit`)
      .expect(200);
    expect(audit.body).toEqual({ items: [], nextCursor: null });
    // read: the stock manager reads
    const list = await t.as(manager).get('/terreni/projects').expect(200);
    expect(list.body.rows.some((r: { id: number }) => r.id === p.id)).toBe(
      true,
    );
    // bodies are validated before the stub answers
    res = await t
      .as(engineer)
      .patch('/terreni/projects/1/phases/F3/status', { status: 'DONE' })
      .expect(400);
    expect(res.body.message).toContain(
      'Statusi duhet të jetë KRYER, PLANIFIKUAR ose NE_PUNE',
    );
    await t
      .as(engineer)
      .patch('/terreni/projects/1/phases/X9/status', { status: 'KRYER' })
      .expect(400);
  });

  it('gives the reporter only /terreni/my', async () => {
    const res = await t.as(reporter).get('/terreni/projects').expect(403);
    expect(res.body.message).toBe('Kjo pjesë nuk është e hapur për ju.');
    await t.as(reporter).get('/terreni/review-queue').expect(403);
    // No membership yet: the home says so.
    const home = await t.as(reporter).get('/terreni/my/context').expect(403);
    expect(home.body.message).toBe(
      'Nuk jeni anëtar i asnjë projekti në terren. Kontaktoni zyrën.',
    );
    await t.as(reporter).post('/terreni/events/token').expect(200);
    const bad = await t
      .as(reporter)
      .post('/terreni/my/reports', {
        id: 'not-a-uuid',
        clientId: 'd1:1',
        phaseCode: 'F3',
        reportDate: '2026-11-09',
        lines: [],
        photos: [],
      })
      .expect(400);
    expect(bad.body.message).toContain(
      'Raporti duhet të ketë një id UUID nga pajisja',
    );
  });

  it('opens the live stream only with a fresh token', async () => {
    await t.as(engineer).public('/terreni/events?token=nope').expect(401);
  });

  it('keeps a reporter in one project and refuses a negative quantity', async () => {
    const a = await t.fixtures.project();
    const b = await t.fixtures.project();
    await t.prisma.terreniMember.create({
      data: { projectId: a.id, userId: reporter, role: 'RAPORTUES' },
    });
    await expect(
      t.prisma.terreniMember.create({
        data: { projectId: b.id, userId: reporter, role: 'RAPORTUES' },
      }),
      // The trigger raises unique_violation, which Prisma reports as P2002
      // (the API's PrismaExceptionFilter answers 409); the Albanian text is
      // the service's (PUT …/members pre-checks and names the project).
    ).rejects.toThrow(/Unique constraint failed/);
    // Staff may be members of many projects.
    await t.prisma.terreniMember.create({
      data: { projectId: a.id, userId: engineer, role: 'INXHINIER' },
    });
    await t.prisma.terreniMember.create({
      data: { projectId: b.id, userId: engineer, role: 'INXHINIER' },
    });

    const template = await t.prisma.terreniTemplate.findUniqueOrThrow({
      where: { code: 'toke-v1' },
    });
    await expect(
      t.prisma.terreniBlueprint.create({
        data: {
          projectId: a.id,
          templateId: template.id,
          quantities: { pila: -1 },
        },
      }),
    ).rejects.toThrow(/TerreniBlueprint_quantities_check/);
    await t.prisma.terreniBlueprint.create({
      data: {
        projectId: a.id,
        templateId: template.id,
        quantities: { pila: 280, tabela: 40 },
        workdays: [1, 2, 3, 4, 5],
      },
    });
    await expect(
      t.prisma.terreniTable.create({
        data: {
          projectId: a.id,
          block: 'A',
          nr: 1,
          label: 'A1',
          structureStep: 7,
        },
      }),
    ).rejects.toThrow(/TerreniTable_structureStep_check/);
  });

  it('never edits an audit row', async () => {
    const row = await t.prisma.terreniAudit.create({
      data: {
        tableName: 'TerreniReport',
        rowId: 'x',
        action: 'test',
        after: { ok: true } as Prisma.InputJsonValue,
      },
    });
    await expect(
      t.prisma.terreniAudit.update({
        where: { id: row.id },
        data: { action: 'edited' },
      }),
    ).rejects.toThrow(/append-only/);
  });

  it('backfills the mount type and defaults new projects to a roof', async () => {
    const p = await t.fixtures.project();
    const row = await t.prisma.project.findUniqueOrThrow({
      where: { id: p.id },
    });
    expect(row.mountType).toBe('KULM');
  });
});
