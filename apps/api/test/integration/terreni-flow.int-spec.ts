import { randomUUID } from 'crypto';
import {
  ChecklistState,
  DealOutcome,
  MountType,
  ProjectStage,
  StockRole,
  TerreniRole,
  UserKind,
} from '@prisma/client';
import { seedTerreniBlueprint } from '../../prisma/seeds/seed-terreni-blueprint';
import { STAGES } from '../../src/common/phases';
import { TerreniRemindersService } from '../../src/modules/terreni/terreni-reminders.service';
import { startTestApp } from './test-app';

type TestApp = Awaited<ReturnType<typeof startTestApp>>;

// A PNG by its first bytes (the storage checks the content, not the name).
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(64, 1),
]);
const QUANTITIES = {
  panele: 2080,
  tabela: 40,
  pila: 280,
  invertere: 10,
  kanale: 850,
  rrethoja: 620,
  senzore: 3,
  stringje: 80,
};
const BLOCKS = [
  { id: 'A', tables: 14 },
  { id: 'B', tables: 14 },
  { id: 'C', tables: 12 },
];

type Detail = {
  project: { stage: string };
  blueprint: { warnings?: string[] } | null;
  progress: { gateOpen: boolean; phasesApplicable: number } | null;
  phases: {
    code: string;
    status: string;
    steps: {
      code: string;
      kind: string;
      applicable: boolean;
      isDone: boolean;
      doneQty: number;
    }[];
    checks: { id: number; proposalStatus: string; isDone: boolean }[];
    progress: { doneQty: number; canMarkDone: boolean };
  }[];
};

// SPEC §9.2 on the API: what a reporter, the finance login, the assistant
// and the engineer may do, the blueprint on a ground vs a roof project, a
// review applied once, caps and order with overrides, the idempotent
// submit, the gate, an option off, and the phases moving the project stage.
describe('Terreni flow (real database)', () => {
  let t: TestApp;
  let admin: number;
  let engineer: number;
  let assistant: number;
  let finance: number;
  let reporterA: number;
  let reporterB: number;
  let projectA: number;
  let projectB: number;
  let roof: number;
  let today: string;
  let seq = 0;

  const clientId = () => `dev-a:${++seq}`;
  const detail = async (id: number): Promise<Detail> =>
    (await t.as(engineer).get(`/terreni/projects/${id}`).expect(200)).body;
  const phaseOf = (d: Detail, code: string) =>
    d.phases.find((p) => p.code === code)!;
  const stageOf = (id: number) =>
    t.prisma.project.findUniqueOrThrow({
      where: { id },
      select: { stage: true, outcome: true },
    });

  /** Ticks the check steps and the approved checks, then marks it done. */
  const closePhase = async (projectId: number, code: string) => {
    const phase = phaseOf(await detail(projectId), code);
    for (const s of phase.steps.filter(
      (s) => s.kind === 'check' && s.applicable && !s.isDone,
    )) {
      await t
        .as(engineer)
        .patch(`/terreni/projects/${projectId}/steps/${s.code}/done`, {
          isDone: true,
        })
        .expect(200);
    }
    for (const c of phase.checks.filter(
      (c) => c.proposalStatus === 'miratuar' && !c.isDone,
    )) {
      await t
        .as(engineer)
        .patch(`/terreni/checks/${c.id}`, { isDone: true })
        .expect(200);
    }
    const res = await t
      .as(engineer)
      .patch(`/terreni/projects/${projectId}/phases/${code}/status`, {
        status: 'KRYER',
      })
      .expect(200);
    expect(res.body.status).toBe('kryer');
    return res.body;
  };

  const f3Report = (lines: object[], extra: object = {}) => ({
    id: randomUUID(),
    clientId: clientId(),
    phaseCode: 'F3',
    reportDate: today,
    note: 'Test',
    lines,
    photos: [{ clientPhotoId: 'p1' }],
    ...extra,
  });

  beforeAll(async () => {
    t = await startTestApp();
    await seedTerreniBlueprint(t.prisma);
    admin = (await t.fixtures.user(StockRole.ADMIN)).id;
    finance = (await t.fixtures.user(StockRole.VIEWER)).id;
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
    for (const which of ['A', 'B'] as const) {
      const id = (await t.fixtures.user(StockRole.VIEWER)).id;
      await t.prisma.user.update({
        where: { id },
        data: { kind: UserKind.FIELD_WORKER, phone: `+3834433${id}` },
      });
      if (which === 'A') reporterA = id;
      else reporterB = id;
    }
    // Projects with the 5 stages' checklists, as the app creates them.
    const mk = async (mountType: MountType) => {
      const p = await t.fixtures.project();
      await t.prisma.project.update({
        where: { id: p.id },
        data: {
          mountType,
          checklistItems: {
            create: STAGES.flatMap((stage) =>
              stage.checklist.map((step, position) => ({
                stage: stage.key,
                code: step.code,
                label: step.label,
                position,
              })),
            ),
          },
        },
      });
      return p.id;
    };
    projectA = await mk(MountType.TOKE);
    projectB = await mk(MountType.TOKE);
    roof = await mk(MountType.KULM);
    today = (await t.as(engineer).get('/terreni/me').expect(200)).body.today;
  });
  afterAll(() => t.app.close());

  it('instantiates the blueprint on a ground project only', async () => {
    const refused = await t
      .as(engineer)
      .post(`/terreni/projects/${roof}/blueprint`, {})
      .expect(409);
    expect(refused.body.message).toBe(
      'Fazat e punës në tokë vlejnë vetëm për projekte në tokë. Ndryshoni llojin e montimit.',
    );
    const bad = await t
      .as(engineer)
      .post(`/terreni/projects/${projectA}/blueprint`, {
        quantities: { pila: -1 },
      })
      .expect(400);
    expect(bad.body.message).toBe(
      'Sasia "pila" duhet të jetë numër jo negativ.',
    );

    const res = await t
      .as(engineer)
      .post(`/terreni/projects/${projectA}/blueprint`, {
        quantities: QUANTITIES,
        blocks: BLOCKS,
        fieldStart: '2026-10-19',
        plannedEnd: '2027-01-09',
      })
      .expect(200);
    expect(res.body.phases).toHaveLength(19);
    expect(res.body.progress).toMatchObject({
      phasesApplicable: 19,
      phasesDone: 0,
      gateOpen: false,
    });
    expect(res.body.blueprint.derived).toEqual({
      pilesPerTable: 7,
      panelsPerTable: 52,
    });
    const where = { where: { projectId: projectA } };
    expect(await t.prisma.terreniPhase.count(where)).toBe(19);
    expect(
      await t.prisma.terreniStep.count({
        where: { projectPhase: { projectId: projectA } },
      }),
    ).toBe(51);
    expect(
      await t.prisma.terreniPhaseCheck.count({
        where: { projectPhase: { projectId: projectA } },
      }),
    ).toBe(51);
    expect(await t.prisma.terreniTable.count(where)).toBe(40);
    expect(await t.prisma.terreniTrenchSegment.count(where)).toBe(17);
    // Idempotent: the same blueprint comes back, nothing new is created.
    await t
      .as(engineer)
      .post(`/terreni/projects/${projectA}/blueprint`, { blocks: [] })
      .expect(200);
    expect(await t.prisma.terreniTable.count(where)).toBe(40);
    const audit = await t
      .as(admin)
      .get(`/terreni/projects/${projectA}/audit`)
      .expect(200);
    expect(audit.body.items[0]).toMatchObject({
      action: 'blueprint.instantiated',
      actor: { id: engineer },
    });
    // Roof projects answer without phases.
    const r = await t.as(engineer).get(`/terreni/projects/${roof}`).expect(200);
    expect(r.body).toMatchObject({
      blueprint: null,
      progress: null,
      phases: [],
    });
  });

  it('keeps the finance login out and the assistant away from quantities and proposals', async () => {
    await t.as(finance).get('/terreni/projects').expect(403);
    await t.as(finance).get(`/terreni/projects/${projectA}`).expect(403);
    await t
      .as(assistant)
      .put(`/terreni/projects/${projectA}/quantities`, {
        quantities: QUANTITIES,
      })
      .expect(403);
    await t
      .as(assistant)
      .post('/terreni/template/checks/2/decide', { status: 'MIRATUAR' })
      .expect(403);
    // An admin gives Terreni roles on "Përdoruesit".
    const user = await t
      .as(admin)
      .patch(`/users/${finance}`, { terreniRole: 'LEXUES' })
      .expect(200);
    expect(user.body.terreniRole).toBe('LEXUES');
    const me = await t.as(finance).get('/terreni/me').expect(200);
    expect(me.body.access).toBe('LEXUES');
    await t
      .as(admin)
      .patch(`/users/${finance}`, { terreniRole: 'NONE' })
      .expect(200);
    await t.as(finance).get('/terreni/me').expect(403);
  });

  it('gives each reporter one project and keeps him to it', async () => {
    // Only field workers may be reporters; a reporter belongs to one project.
    const staff = await t
      .as(engineer)
      .put(`/terreni/projects/${projectA}/members`, {
        members: [{ userId: engineer, role: 'RAPORTUES' }],
      })
      .expect(400);
    expect(staff.body.message).toBe(
      'Vetëm raportuesit e terrenit (telefon + PIN) mund të jenë raportues.',
    );
    await t
      .as(engineer)
      .put(`/terreni/projects/${projectA}/members`, {
        members: [
          { userId: reporterA, role: 'RAPORTUES' },
          { userId: assistant, role: 'MBIKEQYRES' },
        ],
      })
      .expect(200);
    const elsewhere = await t
      .as(engineer)
      .put(`/terreni/projects/${projectB}/members`, {
        members: [{ userId: reporterA, role: 'RAPORTUES' }],
      })
      .expect(409);
    expect(elsewhere.body.message).toMatch(
      /^Raportuesi është tashmë anëtar i projektit "/,
    );
    await t
      .as(engineer)
      .put(`/terreni/projects/${projectB}/members`, {
        members: [{ userId: reporterB, role: 'RAPORTUES' }],
      })
      .expect(200);

    const me = await t.as(reporterA).get('/terreni/me').expect(200);
    expect(me.body.projectId).toBe(projectA);
    const home = await t.as(reporterA).get('/terreni/my/context').expect(200);
    expect(home.body.project.id).toBe(projectA);
    expect(home.body.gateOpen).toBe(false);
    const mine = await t.as(reporterA).get('/terreni/my/project').expect(200);
    expect(mine.body.phases).toHaveLength(19);
    // Never the office routes, never another project.
    await t.as(reporterA).get(`/terreni/projects/${projectB}`).expect(403);
    await t
      .as(reporterA)
      .post(`/terreni/projects/${projectB}/reports`, f3Report([]))
      .expect(403);
  });

  it('refuses field reports while the gate is closed', async () => {
    const res = await t
      .as(reporterA)
      .post(
        '/terreni/my/reports',
        f3Report([{ stepCode: 'F3.1', qtyDelta: 14 }]),
      )
      .expect(409);
    expect(res.body.message).toBe(
      'Porta e terrenit është e mbyllur — puna në terren fillon pas porosisë (6) dhe piketimit (7).',
    );
    const office = await t
      .as(reporterA)
      .post(
        '/terreni/my/reports',
        f3Report([{ stepCode: 'P1.1', checkDone: true }], { phaseCode: 'P1' }),
      )
      .expect(400);
    expect(office.body.message).toBe('Fazat 1–7 nuk raportohen nga terreni.');
    expect(await t.prisma.terreniReport.count()).toBe(0);
  });

  it('moves the project stage as the office phases close', async () => {
    expect((await stageOf(projectA)).stage).toBe(ProjectStage.REQUEST);
    await closePhase(projectA, 'P1');
    expect((await stageOf(projectA)).stage).toBe(ProjectStage.REQUEST);
    await closePhase(projectA, 'P2');
    expect((await stageOf(projectA)).stage).toBe(ProjectStage.OFFER);
    for (const code of ['P3', 'P4', 'P5']) await closePhase(projectA, code);
    await closePhase(projectA, 'P6');
    expect((await stageOf(projectA)).stage).toBe(ProjectStage.MATERIAL);
    const ticked = await t.prisma.projectChecklistItem.findMany({
      where: {
        projectId: projectA,
        code: { in: ['1.1', '1.2', '2.1', '3.2', '3.3', '3.4'] },
      },
      select: { state: true },
    });
    expect(ticked.map((i) => i.state)).toEqual(
      Array(6).fill(ChecklistState.DONE),
    );
    await closePhase(projectA, 'P7');
    const d = await detail(projectA);
    expect(d.progress?.gateOpen).toBe(true);
    expect(d.progress).toMatchObject({ phasesDone: 7 });
    const list = await t.as(engineer).get('/terreni/projects').expect(200);
    const row = list.body.rows.find((r: { id: number }) => r.id === projectA);
    expect(row).toMatchObject({
      hasBlueprint: true,
      progress: { phasesDone: 7, phasesApplicable: 19, gateOpen: true },
      hasReportToday: false,
    });
  });

  let firstReport: string;

  it('submits once however often the phone resends', async () => {
    const body = f3Report([
      { stepCode: 'F3.1', qtyDelta: 14 },
      { stepCode: 'F3.2', qtyDelta: 2, tableLabel: 'B7' },
      { stepCode: 'F3.3', qtyDelta: 2 },
    ]);
    // The form's pre-check first.
    const check = await t
      .as(reporterA)
      .post('/terreni/my/reports/check', body)
      .expect(200);
    expect(check.body).toMatchObject({
      ok: true,
      errors: [],
      warnings: [],
      photosRequired: 1,
    });
    const first = await t
      .as(reporterA)
      .post('/terreni/my/reports', body)
      .expect(201);
    expect(first.body).toMatchObject({
      reportId: body.id,
      status: 'SENT',
      created: true,
      warnings: [],
      photosExpected: 1,
      photosUploaded: 0,
      photosRequired: 1,
    });
    firstReport = body.id;
    const again = await t
      .as(reporterA)
      .post('/terreni/my/reports', body)
      .expect(201);
    expect(again.body).toMatchObject({ reportId: body.id, created: false });
    expect(await t.prisma.terreniReport.count()).toBe(1);
    const clash = await t
      .as(reporterA)
      .post('/terreni/my/reports', { ...body, clientId: clientId() })
      .expect(409);
    expect(clash.body.message).toBe('Ky raport ekziston tashmë.');
    // The reporter is always the caller: the body carries no reporter.
    await t
      .as(reporterA)
      .post('/terreni/my/reports', { ...f3Report([]), reporterId: engineer })
      .expect(400);
    // There is no edit after submit.
    await t
      .as(reporterA)
      .patch(`/terreni/my/reports/${body.id}`, { note: 'x' })
      .expect(404);
    const stored = await t.prisma.terreniReport.findUniqueOrThrow({
      where: { id: body.id },
    });
    expect(stored.reporterId).toBe(reporterA);
    // The reviewers were told.
    const bell = await t.as(engineer).get('/notifications').expect(200);
    expect(bell.body.items[0]).toMatchObject({
      type: 'TERRENI_REPORT_SUBMITTED',
    });
    // Reporter B never sees it.
    const other = await t
      .as(reporterB)
      .get(`/terreni/my/reports/${body.id}`)
      .expect(403);
    expect(other.body.message).toBe(
      'Ky projekt nuk është i juaji: raportoni vetëm për projektin ku jeni anëtar.',
    );
  });

  it('approves once, after the photos, and moves F3.1 and the Harta', async () => {
    const noPhoto = await t
      .as(assistant)
      .post(`/terreni/reports/${firstReport}/review`, { decision: 'APPROVED' })
      .expect(409);
    expect(noPhoto.body.message).toBe(
      'Raporti ka 0 foto të ngarkuara; duhen të paktën 1.',
    );
    const up = await t
      .as(reporterA)
      .putUpload(`/terreni/my/reports/${firstReport}/photos/p1`, 'photo', {
        buffer: PNG,
        name: 'p1.png',
      })
      .expect(200);
    expect(up.body).toMatchObject({ photosUploaded: 1, photosExpected: 1 });
    expect(up.body.photo.uploaded).toBe(true);
    const upAgain = await t
      .as(reporterA)
      .putUpload(`/terreni/my/reports/${firstReport}/photos/p1`, 'photo', {
        buffer: PNG,
        name: 'p1.png',
      })
      .expect(200);
    expect(upAgain.body.photo.id).toBe(up.body.photo.id);
    // The signed link serves the bytes without a login.
    const content = await t.as(engineer).public(up.body.photo.url).expect(200);
    expect(content.headers['content-type']).toMatch(/^image\/png/);

    const queue = await t
      .as(assistant)
      .get('/terreni/review-queue')
      .expect(200);
    expect(queue.body.items).toHaveLength(1);
    expect(queue.body.items[0].lineLabels).toEqual([
      '+14 pila · 8.3.1',
      '+2 tabela · 8.3.2 (B7)',
      '+2 tabela · 8.3.3',
    ]);

    const approved = await t
      .as(assistant)
      .post(`/terreni/reports/${firstReport}/review`, { decision: 'APPROVED' })
      .expect(200);
    expect(approved.body.report.status).toBe('APPROVED');
    expect(approved.body.phase.status).toBe('ne_pune');
    const f31 = approved.body.phase.steps.find(
      (s: { code: string }) => s.code === 'F3.1',
    );
    expect(f31.doneQty).toBe(14);
    expect(approved.body.phase.progress.doneQty).toBe(0);

    // Reviewing twice applies once.
    const twice = await t
      .as(engineer)
      .post(`/terreni/reports/${firstReport}/review`, { decision: 'APPROVED' })
      .expect(409);
    expect(twice.body.message).toMatch(
      /^Raporti është shqyrtuar tashmë \(miratuar më /,
    );
    const step = await t.prisma.terreniStep.findFirstOrThrow({
      where: { code: 'F3.1', projectPhase: { projectId: projectA } },
    });
    expect(Number(step.doneQty)).toBe(14);

    // The Harta: B7 got its beams by name; 14 pila = 2 tables, 2 with
    // beams, 2 with purlins -> B7 and the first free table (A1) are at
    // step 3, nothing else was touched.
    const harta = await t
      .as(engineer)
      .get(`/terreni/projects/${projectA}/harta`)
      .expect(200);
    const table = (label: string) =>
      harta.body.tables.find((x: { label: string }) => x.label === label);
    expect(table('B7').structureStep).toBe(3);
    expect(table('A1').structureStep).toBe(3);
    expect(table('A2').structureStep).toBe(0);
    expect(
      harta.body.tables.filter(
        (x: { structureStep: number }) => x.structureStep > 0,
      ),
    ).toHaveLength(2);
    expect(harta.body.trench.segments).toHaveLength(17);

    // Photos are closed once reviewed.
    const late = await t
      .as(reporterA)
      .putUpload(`/terreni/my/reports/${firstReport}/photos/p2`, 'photo', {
        buffer: PNG,
        name: 'p2.png',
      })
      .expect(409);
    expect(late.body.message).toBe(
      'Fotot ngarkohen vetëm sa raporti është i dërguar (pa shqyrtim).',
    );
    const audit = await t
      .as(admin)
      .get(`/terreni/projects/${projectA}/audit`)
      .expect(200);
    expect(
      audit.body.items.some(
        (a: { action: string; rowId: string }) =>
          a.action === 'report.approved' && a.rowId === firstReport,
      ),
    ).toBe(true);
    const bell = await t.as(reporterA).get('/notifications').expect(200);
    expect(bell.body.items[0]).toMatchObject({
      type: 'TERRENI_REPORT_APPROVED',
    });
  });

  /** Submits as reporter A, uploads the photo, returns the report id and line ids. */
  const sendWithPhoto = async (lines: object[]) => {
    const body = f3Report(lines);
    const res = await t
      .as(reporterA)
      .post('/terreni/my/reports', body)
      .expect(201);
    await t
      .as(reporterA)
      .putUpload(`/terreni/my/reports/${body.id}/photos/p1`, 'photo', {
        buffer: PNG,
        name: 'p1.png',
      })
      .expect(200);
    const view = await t
      .as(engineer)
      .get(`/terreni/reports/${body.id}`)
      .expect(200);
    return { id: body.id, warnings: res.body.warnings, lines: view.body.lines };
  };

  it('warns on submit, refuses on approve and accepts an audited override (order)', async () => {
    const { id, warnings, lines } = await sendWithPhoto([
      { stepCode: 'F3.2', qtyDelta: 30 },
    ]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatchObject({
      code: 'ORDER',
      stepCode: 'F3.2',
      overridable: true,
    });
    expect(warnings[0].message).toMatch(
      /^Radha e detyrueshme: F3.2 32 tabela × 7 pila\/tabelë = 224 pila, por F3.1 ka vetëm 14 pila\./,
    );
    const refused = await t
      .as(assistant)
      .post(`/terreni/reports/${id}/review`, { decision: 'APPROVED' })
      .expect(409);
    expect(refused.body.message).toMatch(/^Radha e detyrueshme/);
    const ok = await t
      .as(engineer)
      .post(`/terreni/reports/${id}/review`, {
        decision: 'APPROVED',
        overrides: [
          { lineId: lines[0].id, reason: 'Pilat e bllokut B numërohen nesër' },
        ],
      })
      .expect(200);
    expect(ok.body.report.lines[0].overrideReason).toBe(
      'Pilat e bllokut B numërohen nesër',
    );
    expect(
      ok.body.phase.steps.find((s: { code: string }) => s.code === 'F3.2')
        .doneQty,
    ).toBe(32);
    const audit = await t
      .as(admin)
      .get(`/terreni/projects/${projectA}/audit`)
      .expect(200);
    expect(
      audit.body.items.find(
        (a: { action: string }) => a.action === 'report.override',
      ),
    ).toMatchObject({
      rowId: String(lines[0].id),
      after: { reason: 'Pilat e bllokut B numërohen nesër' },
    });
  });

  it('warns on submit, refuses on approve and accepts an audited override (cap)', async () => {
    const { id, warnings, lines } = await sendWithPhoto([
      { stepCode: 'F3.1', qtyDelta: 300 },
    ]);
    expect(warnings[0]).toMatchObject({ code: 'CAP', stepCode: 'F3.1' });
    expect(warnings[0].message).toBe(
      'F3.1: 314 pila e kalon objektivin 280 pila.',
    );
    const refused = await t
      .as(engineer)
      .post(`/terreni/reports/${id}/review`, { decision: 'APPROVED' })
      .expect(409);
    expect(refused.body.message).toBe(
      'F3.1: 314 pila e kalon objektivin 280 pila.',
    );
    await t
      .as(engineer)
      .post(`/terreni/reports/${id}/review`, {
        decision: 'APPROVED',
        overrides: [{ lineId: lines[0].id, reason: 'Pila rezervë' }],
      })
      .expect(200);
    const f31 = await t.prisma.terreniStep.findFirstOrThrow({
      where: { code: 'F3.1', projectPhase: { projectId: projectA } },
    });
    expect(Number(f31.doneQty)).toBe(314);
    // A target below what is done is refused.
    const lower = await t
      .as(engineer)
      .put(`/terreni/projects/${projectA}/quantities`, {
        quantities: { pila: 300 },
      })
      .expect(409);
    expect(lower.body.message).toBe(
      'Sasia e re për "pila" (300) është më e vogël se sa është kryer te 8.3.1 (314).',
    );
  });

  it('rejects with a note, keeps the report and tells the reporter', async () => {
    const { id } = await sendWithPhoto([{ stepCode: 'F3.4', qtyDelta: 1 }]);
    await t
      .as(assistant)
      .post(`/terreni/reports/${id}/review`, { decision: 'REJECTED' })
      .expect(400);
    const res = await t
      .as(assistant)
      .post(`/terreni/reports/${id}/review`, {
        decision: 'REJECTED',
        note: 'Mungon fotoja e X-ave',
      })
      .expect(200);
    expect(res.body.report).toMatchObject({
      status: 'REJECTED',
      reviewNote: 'Mungon fotoja e X-ave',
    });
    const mine = await t
      .as(reporterA)
      .get('/terreni/my/reports?limit=10')
      .expect(200);
    expect(mine.body[0]).toMatchObject({ id, status: 'REJECTED' });
    const page = await t
      .as(engineer)
      .get(`/terreni/projects/${projectA}/reports?phase=F3&limit=2`)
      .expect(200);
    expect(page.body.total).toBe(4);
    expect(page.body.items).toHaveLength(2);
    expect(page.body.nextCursor).toBe(page.body.items[1].id);
    const next = await t
      .as(engineer)
      .get(
        `/terreni/projects/${projectA}/reports?phase=F3&limit=2&cursor=${page.body.nextCursor}`,
      )
      .expect(200);
    expect(next.body.items).toHaveLength(2);
    expect(next.body.nextCursor).toBeNull();
  });

  it('turns an option off without losing data and leaves it out of the counts', async () => {
    const off = await t
      .as(engineer)
      .patch(`/terreni/projects/${projectA}/options/trafostacioni`, {
        value: false,
      })
      .expect(200);
    expect(phaseOf(off.body, 'F9').status).toBe('nuk_aplikohet');
    expect(off.body.progress.phasesApplicable).toBe(18);
    expect(off.body.blueprint.options.trafostacioni).toBe(false);
    const on = await t
      .as(engineer)
      .patch(`/terreni/projects/${projectA}/options/trafostacioni`, {
        value: true,
      })
      .expect(200);
    expect(phaseOf(on.body, 'F9').status).toBe('planifikuar');
    expect(on.body.progress.phasesApplicable).toBe(19);
    await t
      .as(engineer)
      .patch(`/terreni/projects/${projectA}/options/garazhi`, { value: true })
      .expect(400);
  });

  it('closes a phase only with its blockers answered, and 8.12 hands the project over', async () => {
    const blocked = await t
      .as(engineer)
      .patch(`/terreni/projects/${projectA}/phases/F3/status`, {
        status: 'KRYER',
      })
      .expect(409);
    expect(blocked.body.message).toMatch(
      /^Faza nuk mund të mbyllet: Sasia nuk është arritur: 0 nga 40 tabela\. .*Shkruani arsyen për ta mbyllur gjithsesi\.$/,
    );
    const forced = await t
      .as(engineer)
      .patch(`/terreni/projects/${projectA}/phases/F3/status`, {
        status: 'KRYER',
        reason: 'Pjesa tjetër e tabelave anulohet',
      })
      .expect(200);
    expect(forced.body).toMatchObject({
      status: 'kryer',
      doneReason: 'Pjesa tjetër e tabelave anulohet',
    });
    expect((await stageOf(projectA)).stage).toBe(ProjectStage.INSTALLATION);
    // A done phase takes no more reports.
    const done = await t
      .as(reporterA)
      .post(
        '/terreni/my/reports',
        f3Report([{ stepCode: 'F3.1', qtyDelta: 1 }]),
      )
      .expect(409);
    expect(done.body.message).toBe(
      'Faza 8.3 është e kryer dhe nuk pranon më raporte.',
    );
    // Reopen, then 8.12 Komisionimi: handover, the deal is won.
    const reopened = await t
      .as(engineer)
      .patch(`/terreni/projects/${projectA}/phases/F3/status`, {
        status: 'NE_PUNE',
      })
      .expect(200);
    expect(reopened.body).toMatchObject({
      status: 'ne_pune',
      doneReason: null,
    });
    await closePhase(projectA, 'F12');
    const after = await stageOf(projectA);
    expect(after).toEqual({
      stage: ProjectStage.HANDOVER,
      outcome: DealOutcome.WON,
    });
    const steps = await t.prisma.projectChecklistItem.findMany({
      where: { projectId: projectA, code: { in: ['4.6', '5.2', '5.3'] } },
      select: { state: true },
    });
    expect(steps.map((s) => s.state)).toEqual(
      Array(3).fill(ChecklistState.DONE),
    );
    const audit = await t
      .as(admin)
      .get(`/terreni/projects/${projectA}/audit?limit=200`)
      .expect(200);
    const actions = audit.body.items.map((a: { action: string }) => a.action);
    expect(actions).toEqual(
      expect.arrayContaining(['phase.status', 'phase.override', 'option.set']),
    );
  });

  it('keeps the plan, the blocks and the mount type honest', async () => {
    // Plan dates: the end after the start, per project and per phase.
    const bad = await t
      .as(engineer)
      .patch(`/terreni/projects/${projectA}/plan`, {
        fieldStart: '2026-11-20',
        plannedEnd: '2026-11-10',
      })
      .expect(409);
    expect(bad.body.message).toBe(
      'Mbarimi i planifikuar duhet të jetë pas fillimit.',
    );
    const plan = await t
      .as(engineer)
      .patch(`/terreni/projects/${projectA}/plan`, {
        workdays: [1, 2, 3, 4, 5],
        phases: [
          { code: 'F4', planStart: '2026-11-04', planEnd: '2026-12-19' },
        ],
      })
      .expect(200);
    expect(plan.body.blueprint.workdays).toEqual([1, 2, 3, 4, 5]);
    expect(phaseOf(plan.body, 'F4')).toMatchObject({
      planStart: '2026-11-04',
      planEnd: '2026-12-19',
    });
    // Blocks: a table with work cannot disappear; new ones are added.
    const busy = await t
      .as(engineer)
      .put(`/terreni/projects/${projectA}/blocks`, {
        blocks: [{ id: 'A', tables: 14 }],
      })
      .expect(409);
    // (314 pila fill every table's first step, so the first B table is named.)
    expect(busy.body.message).toMatch(
      /^Tabela B\d+ ka punë të raportuar; zvogëloni bllokun vetëm pasi të korrigjohet raporti\.$/,
    );
    const harta = await t
      .as(engineer)
      .put(`/terreni/projects/${projectA}/blocks`, {
        blocks: [...BLOCKS, { id: 'D', tables: 2 }],
      })
      .expect(200);
    expect(harta.body.tables).toHaveLength(42);
    const warned = await detail(projectA);
    expect(warned.blueprint?.warnings).toEqual([
      'Blloqet kanë 42 tabela, sasia e projektit thotë 40.',
    ]);
    // The mount type is locked once work is reported.
    const locked = await t
      .as(engineer)
      .patch(`/terreni/projects/${projectA}/mount-type`, { mountType: 'KULM' })
      .expect(409);
    expect(locked.body.message).toBe(
      'Projekti ka punë të raportuar në tokë: lloji i montimit nuk ndryshohet më.',
    );
    const roofToGround = await t
      .as(engineer)
      .patch(`/terreni/projects/${roof}/mount-type`, { mountType: 'TOKE' })
      .expect(200);
    expect(roofToGround.body.project.mountType).toBe('TOKE');
    expect(roofToGround.body.blueprint).toBeNull();
    // Only "Etj." slots are renamed; a unit step is not ticked by hand.
    const notSlot = await t
      .as(engineer)
      .patch(`/terreni/projects/${projectA}/steps/F3.1/title`, { title: 'X' })
      .expect(409);
    expect(notSlot.body.message).toBe(
      'Vetëm nënfazat "Etj." mund të riemërohen.',
    );
    const slot = await t
      .as(engineer)
      .patch(`/terreni/projects/${projectA}/steps/P6.4/title`, {
        title: 'Porosia e kabllove',
      })
      .expect(200);
    expect(slot.body).toMatchObject({
      title: 'Porosia e kabllove',
      templateTitle: 'Etj.',
    });
    const unit = await t
      .as(assistant)
      .patch(`/terreni/projects/${projectA}/steps/F3.1/done`, { isDone: true })
      .expect(409);
    expect(unit.body.message).toBe(
      'Nënfaza 8.3.1 raportohet me sasi, jo me ✓.',
    );
    // The responsible person named by hand turns the Propozim tag off.
    const named = await t
      .as(engineer)
      .patch(`/terreni/projects/${projectA}/phases/F4`, {
        responsibleText: 'Agoni',
      })
      .expect(200);
    expect(named.body.responsible).toMatchObject({
      text: 'Agoni',
      isProposal: false,
    });
  });

  it('opens and resolves problems, from a report and by hand', async () => {
    const body = {
      id: randomUUID(),
      clientId: clientId(),
      phaseCode: 'F6',
      reportDate: today,
      hasProblem: true,
      problemText: 'Traseja kalon mbi një gyp uji.',
      lines: [
        { stepCode: 'F6.1', checkDone: true },
        { stepCode: null, qtyDelta: 60, segmentIndex: 0 },
      ],
      photos: [{ clientPhotoId: 'p1' }],
    };
    await t.as(reporterA).post('/terreni/my/reports', body).expect(201);
    await t
      .as(reporterA)
      .putUpload(`/terreni/my/reports/${body.id}/photos/p1`, 'photo', {
        buffer: PNG,
        name: 'p1.png',
      })
      .expect(200);
    const approved = await t
      .as(engineer)
      .post(`/terreni/reports/${body.id}/review`, { decision: 'APPROVED' })
      .expect(200);
    expect(approved.body.phase).toMatchObject({
      status: 'ne_pune',
      openProblems: 1,
    });
    expect(approved.body.phase.progress.doneQty).toBe(60);
    const harta = await t
      .as(engineer)
      .get(`/terreni/projects/${projectA}/harta`)
      .expect(200);
    expect(harta.body.trench).toMatchObject({ openM: 60, totalM: 850 });
    expect(harta.body.trench.segments[0]).toMatchObject({
      isOpen: true,
      layersDone: 0,
    });
    expect(harta.body.trench.segments[1].isOpen).toBe(false);
    const open = await t
      .as(engineer)
      .get(`/terreni/projects/${projectA}/problems?status=HAPUR`)
      .expect(200);
    const fromReport = open.body.find(
      (p: { reportId: string }) => p.reportId === body.id,
    );
    expect(fromReport).toMatchObject({
      phaseCode: 'F6',
      text: 'Traseja kalon mbi një gyp uji.',
    });
    const byHand = await t
      .as(assistant)
      .post(`/terreni/projects/${projectA}/problems`, {
        phaseCode: 'F7',
        text: 'Mungon shiriti sinjalizues',
      })
      .expect(201);
    const resolved = await t
      .as(assistant)
      .post(`/terreni/problems/${byHand.body.id}/resolve`, {
        resolution: 'U soll sot',
      })
      .expect(200);
    expect(resolved.body).toMatchObject({
      status: 'ZGJIDHUR',
      resolution: 'U soll sot',
    });
    const twice = await t
      .as(assistant)
      .post(`/terreni/problems/${byHand.body.id}/resolve`, {
        resolution: 'Përsëri',
      })
      .expect(409);
    expect(twice.body.message).toBe('Problemi është zgjidhur tashmë.');
    const list = await t.as(engineer).get('/terreni/projects').expect(200);
    expect(list.body.summary.withProblems).toBeGreaterThanOrEqual(1);
  });

  it('reminds the reviewers at 17:05 once per project and day', async () => {
    await t
      .as(engineer)
      .post(`/terreni/projects/${projectB}/blueprint`, {
        quantities: QUANTITIES,
        blocks: BLOCKS,
      })
      .expect(200);
    for (const code of ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7']) {
      await t
        .as(engineer)
        .patch(`/terreni/projects/${projectB}/phases/${code}/status`, {
          status: 'KRYER',
          reason: 'Projekt i vjetër: kryer para Terrenit',
        })
        .expect(200);
    }
    await t
      .as(engineer)
      .patch(`/terreni/projects/${projectB}/steps/F1.2/done`, { isDone: true })
      .expect(200);
    expect(phaseOf(await detail(projectB), 'F1').status).toBe('ne_pune');
    const reminders = t.app.get(TerreniRemindersService);
    // Monday 16 Nov 2026, 17:10 in Kosovo.
    const at = new Date('2026-11-16T16:10:00Z');
    expect(await reminders.run(new Date('2026-11-16T15:00:00Z'))).toEqual([]);
    expect(await reminders.run(at)).toEqual([projectB]);
    expect(await reminders.run(at)).toEqual([]);
    const bell = await t.as(assistant).get('/notifications').expect(200);
    expect(bell.body.items[0]).toMatchObject({
      type: 'TERRENI_NO_REPORT_TODAY',
    });
    // Sunday: nothing.
    expect(await reminders.run(new Date('2026-11-15T16:10:00Z'))).toEqual([]);
  });

  it('creates a reporter with phone and PIN and attaches him to his project', async () => {
    const created = await t
      .as(engineer)
      .post('/terreni/reporters', {
        fullName: 'Blerim',
        phone: '044 777 888',
        pin: '2468',
        projectId: projectB,
      })
      .expect(201);
    expect(created.body).toMatchObject({
      fullName: 'Blerim',
      phone: '+38344777888',
      active: true,
      project: { id: projectB },
    });
    const dup = await t
      .as(engineer)
      .post('/terreni/reporters', {
        fullName: 'Tjetri',
        phone: '+383 44 777 888',
        pin: '1111',
      })
      .expect(409);
    expect(dup.body.message).toBe(
      'Ky numër telefoni përdoret tashmë nga një përdorues tjetër',
    );
    const pin = await t
      .as(engineer)
      .post('/auth/pin-login', { phone: '044 777 888', pin: '2468' })
      .expect(200);
    expect(pin.body.user.kind).toBe('FIELD_WORKER');
    const me = await t.as(created.body.id).get('/terreni/me').expect(200);
    expect(me.body).toMatchObject({ access: 'RAPORTUES', projectId: projectB });
    const list = await t.as(engineer).get('/terreni/reporters').expect(200);
    expect(
      list.body.some((r: { id: number }) => r.id === created.body.id),
    ).toBe(true);
    const staff = await t.as(engineer).get('/terreni/staff').expect(200);
    expect(
      staff.body.find((s: { id: number }) => s.id === engineer),
    ).toMatchObject({ access: 'INXHINIER' });
    // Moved to project A: one project at a time.
    const moved = await t
      .as(engineer)
      .patch(`/terreni/reporters/${created.body.id}`, { projectId: projectA })
      .expect(200);
    expect(moved.body.project.id).toBe(projectA);
    await t.as(assistant).get('/terreni/reporters').expect(403);
  });
});
