import { randomUUID } from 'crypto';
import {
  MountType,
  ProjectStage,
  StockRole,
  TerreniRole,
  UserKind,
} from '@prisma/client';
import { seedTerreniBlueprint } from '../../prisma/seeds/seed-terreni-blueprint';
import { seedTerreniKulm } from '../../prisma/seeds/seed-terreni-kulm';
import { STAGES } from '../../src/common/phases';
import { KULM_COUNTS } from '../../src/modules/terreni/shared/terreni-kulm';
import { TerreniTemplateService } from '../../src/modules/terreni/terreni-template.service';
import { startTestApp } from './test-app';

type TestApp = Awaited<ReturnType<typeof startTestApp>>;

// A PNG by its first bytes (the storage checks the content, not the name).
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(64, 1),
]);

/** The demo of the pack: 3 fields × 19 strings × 18 panels, 5 inverters. */
const ROOF = {
  stringsPerField: [19, 19, 19],
  inverters: 5,
  panelsPerString: 18,
};
const QUANTITIES = { uprofila: 2052, kanale_metalike: 240 };

type Phase = {
  code: string;
  status: string;
  guide?: { isChecklist: boolean } | null;
  steps: {
    code: string;
    kind: string;
    isGuide?: boolean;
    isDone: boolean;
    doneQty: number;
    target: number | null;
  }[];
  checks: { id: number; proposalStatus: string; isDone: boolean }[];
  progress: {
    doneQty: number;
    target: number | null;
    pct: number;
    canMarkDone: boolean;
    blockers: string[];
  };
};
type Detail = {
  project: {
    stage: string;
    phasesAvailable: boolean;
    notice: string | null;
    templateCode: string | null;
  };
  blueprint: {
    templateCode: string;
    quantities: Record<string, number>;
  } | null;
  progress: {
    gateOpen: boolean;
    phasesApplicable: number;
    phasesDone: number;
  } | null;
  phases: Phase[];
  permit?: { current: number; steps: { code: string; status: string }[] };
  roof?: {
    fields: {
      label: string;
      uprofilaDone: number;
      uprofilaTarget: number;
      boltsInspected: boolean;
      roofInspected: boolean;
    }[];
    strings: { name: string; fieldLabel: string; dcLaid: boolean }[];
  };
};

// SPEC-terreni-kulm §7 on the API: the seed, the template per mount type
// behind TERRENI_KULM_V1, fields and strings, the roof's order rules (warn
// on submit, enforced on approval, an audited override), the Harta after
// an approval, the same access rules as ground on the new routes.
describe('Terreni roof projects (real database)', () => {
  let t: TestApp;
  let engineer: number;
  let finance: number;
  let reader: number;
  let reporter: number;
  let outsider: number;
  let factory: number;
  let roofB: number;
  let house: number;
  let ground: number;
  let today: string;
  let seq = 0;
  const flagBefore = process.env.TERRENI_KULM_V1;

  const flag = (on: boolean) => {
    process.env.TERRENI_KULM_V1 = on ? 'true' : 'false';
    t.app.get(TerreniTemplateService).invalidate();
  };
  const detail = async (id: number): Promise<Detail> => {
    const res = await t.as(engineer).get(`/terreni/projects/${id}`);
    // The body says why, when it is not the project.
    expect([res.status, res.status === 200 ? '' : res.body.message]).toEqual([
      200,
      '',
    ]);
    return res.body;
  };
  const phaseOf = (d: Detail, code: string) =>
    d.phases.find((p) => p.code === code)!;

  /** Ticks every check step (guide steps too) and marks the phase done. */
  const closePhase = async (projectId: number, code: string) => {
    const phase = phaseOf(await detail(projectId), code);
    for (const s of phase.steps.filter(
      (s) => s.kind === 'check' && !s.isDone,
    )) {
      await t
        .as(engineer)
        .patch(`/terreni/projects/${projectId}/steps/${s.code}/done`, {
          isDone: true,
        })
        .expect(200);
    }
    await t
      .as(engineer)
      .patch(`/terreni/projects/${projectId}/phases/${code}/status`, {
        status: 'KRYER',
      })
      .expect(200);
  };

  const report = (phaseCode: string, lines: object[]) => ({
    id: randomUUID(),
    clientId: `dev-kulm:${++seq}`,
    phaseCode,
    reportDate: today,
    note: 'Test',
    lines,
    photos: [{ clientPhotoId: 'p1' }],
  });

  /** Submits as the reporter, uploads the photo; returns the report id. */
  const send = async (phaseCode: string, lines: object[]) => {
    const body = report(phaseCode, lines);
    const res = await t.as(reporter).post('/terreni/my/reports', body);
    expect(res.status).toBe(201);
    await t
      .as(reporter)
      .putUpload(`/terreni/my/reports/${body.id}/photos/p1`, 'photo', {
        buffer: PNG,
        name: 'p1.png',
      })
      .expect(200);
    return { id: body.id, warnings: res.body.warnings as { code: string }[] };
  };
  const approve = (reportId: string, overrides?: object[]) =>
    t.as(engineer).post(`/terreni/reports/${reportId}/review`, {
      decision: 'APPROVED',
      ...(overrides && { overrides }),
    });

  beforeAll(async () => {
    t = await startTestApp();
    await seedTerreniBlueprint(t.prisma);
    engineer = (await t.fixtures.user(StockRole.REQUESTER)).id;
    await t.prisma.user.update({
      where: { id: engineer },
      data: { terreniRole: TerreniRole.INXHINIER },
    });
    finance = (await t.fixtures.user(StockRole.VIEWER)).id;
    reader = (await t.fixtures.user(StockRole.VIEWER)).id;
    await t.prisma.user.update({
      where: { id: reader },
      data: { terreniRole: TerreniRole.LEXUES },
    });
    for (const which of ['in', 'out'] as const) {
      const id = (await t.fixtures.user(StockRole.VIEWER)).id;
      await t.prisma.user.update({
        where: { id },
        data: { kind: UserKind.FIELD_WORKER, phone: `+3834455${id}` },
      });
      if (which === 'in') reporter = id;
      else outsider = id;
    }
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
    factory = await mk(MountType.FABRIKE);
    roofB = await mk(MountType.KULM);
    house = await mk(MountType.SHTEPI);
    ground = await mk(MountType.TOKE);
    today = (await t.as(engineer).get('/terreni/me').expect(200)).body.today;
  });
  afterAll(async () => {
    // The test files share one throwaway database and the ground tests
    // count every template row and every report: leave it as it was found
    // (the roof projects with all they own, then the roof template).
    await t.prisma.project.deleteMany({
      where: { id: { in: [factory, roofB, house, ground] } },
    });
    await t.prisma.terreniTemplate.deleteMany({ where: { code: 'kulm-v1' } });
    if (flagBefore === undefined) delete process.env.TERRENI_KULM_V1;
    else process.env.TERRENI_KULM_V1 = flagBefore;
    t.app.get(TerreniTemplateService).invalidate();
    await t.app.close();
  });

  it('seeds kulm-v1 with the counts of the pack; twice changes nothing', async () => {
    const first = await seedTerreniKulm(t.prisma);
    expect(first).toMatchObject({
      phases: KULM_COUNTS.phases,
      steps: KULM_COUNTS.steps,
      checks: KULM_COUNTS.checks,
      guideSteps: KULM_COUNTS.guideSteps,
      permitSteps: KULM_COUNTS.permitSteps,
    });
    const count = async () => ({
      templates: await t.prisma.terreniTemplate.count(),
      phases: await t.prisma.terreniTemplatePhase.count(),
      steps: await t.prisma.terreniTemplateStep.count(),
      checks: await t.prisma.terreniTemplateCheck.count(),
    });
    const before = await count();
    const stamp = await t.prisma.terreniTemplateStep.findFirstOrThrow({
      where: { code: 'F2.1', templatePhase: { templateId: first.templateId } },
    });
    const second = await seedTerreniKulm(t.prisma);
    expect(second.templateId).toBe(first.templateId);
    expect(await count()).toEqual(before);
    expect(before.templates).toBe(2);
    const again = await t.prisma.terreniTemplateStep.findUniqueOrThrow({
      where: { id: stamp.id },
    });
    expect(again.title).toBe(stamp.title);

    const where = { templatePhase: { templateId: first.templateId } };
    expect(
      await t.prisma.terreniTemplateStep.count({
        where: { ...where, isGuide: false },
      }),
    ).toBe(KULM_COUNTS.steps);
    // The 19 steps of the two checklist guides (7.1: 9, 7.7: 10) are ticked
    // like sub-phases; the 14 of 6 and 7.4 are guidance on the phase.
    expect(
      await t.prisma.terreniTemplateStep.count({
        where: { ...where, isGuide: true },
      }),
    ).toBe(19);
    expect(await t.prisma.terreniTemplateCheck.count({ where })).toBe(
      KULM_COUNTS.checks,
    );
    // The ground template is untouched by the roof seed.
    const toke = await t.prisma.terreniTemplate.findUniqueOrThrow({
      where: { code: 'toke-v1' },
      include: { phases: { include: { steps: true } } },
    });
    expect(toke.phases).toHaveLength(19);
    expect(toke.phases.flatMap((p) => p.steps)).toHaveLength(51);
  });

  it('keeps roofs behind the flag: off means the notice, as before', async () => {
    flag(false);
    const refused = await t
      .as(engineer)
      .post(`/terreni/projects/${factory}/blueprint`, { roof: ROOF })
      .expect(409);
    expect(refused.body.message).toBe(
      'Fazat e punës në tokë vlejnë vetëm për projekte në tokë. Ndryshoni llojin e montimit.',
    );
    const list = (await t.as(engineer).get('/terreni/projects').expect(200))
      .body;
    expect(list.kulmEnabled).toBe(false);
    const row = list.rows.find((r: { id: number }) => r.id === factory);
    expect(row).toMatchObject({
      phasesAvailable: false,
      notice: 'Fazat për kulme: në përgatitje',
      progress: null,
    });
    const groundRow = list.rows.find((r: { id: number }) => r.id === ground);
    expect(groundRow).toMatchObject({ phasesAvailable: true, notice: null });
  });

  it('gives kulm and fabrike the roof phases, toke the ground ones, shtepi the notice', async () => {
    flag(true);
    // No roof configuration: nothing to build the fields from.
    await t
      .as(engineer)
      .post(`/terreni/projects/${factory}/blueprint`, {})
      .expect(400);
    const res = await t
      .as(engineer)
      .post(`/terreni/projects/${factory}/blueprint`, {
        roof: ROOF,
        quantities: QUANTITIES,
        fieldStart: '2026-10-26',
        plannedEnd: '2026-12-18',
      })
      .expect(200);
    const d = res.body as Detail;
    expect(d.blueprint?.templateCode).toBe('kulm-v1');
    expect(d.phases).toHaveLength(13);
    expect(d.progress).toMatchObject({
      phasesApplicable: 13,
      phasesDone: 0,
      gateOpen: false,
    });
    expect(d.blueprint?.quantities).toEqual({
      panele: 1026,
      stringje: 57,
      fusha: 3,
      invertere: 5,
      uprofila: 2052,
      kanale_metalike: 240,
    });
    const where = { where: { projectId: factory } };
    expect(await t.prisma.terreniRoofField.count(where)).toBe(3);
    expect(await t.prisma.terreniString.count(where)).toBe(57);
    expect(await t.prisma.terreniPermitStep.count(where)).toBe(7);
    expect(await t.prisma.terreniTable.count(where)).toBe(0);
    expect(d.roof?.fields.map((f) => f.uprofilaTarget)).toEqual([
      684, 684, 684,
    ]);
    expect(d.roof?.strings[0]).toMatchObject({
      name: 'INV1-S01',
      fieldLabel: 'A',
    });
    expect(d.roof?.strings[56]).toMatchObject({
      name: 'INV5-S11',
      fieldLabel: 'C',
    });
    expect(d.permit?.current).toBe(1);
    // 41 sub-phases + the 19 steps of the two checklist guides.
    expect(
      await t.prisma.terreniStep.count({
        where: { projectPhase: { projectId: factory } },
      }),
    ).toBe(60);
    // Idempotent.
    await t
      .as(engineer)
      .post(`/terreni/projects/${factory}/blueprint`, { roof: ROOF })
      .expect(200);
    expect(await t.prisma.terreniString.count(where)).toBe(57);

    // A plain roof (KULM) gets the same template.
    const kulm = await t
      .as(engineer)
      .post(`/terreni/projects/${roofB}/blueprint`, {
        roof: { stringsPerField: [4, 3], inverters: 2, panelsPerString: 10 },
        quantities: { uprofila: 140 },
      })
      .expect(200);
    expect(kulm.body.blueprint.templateCode).toBe('kulm-v1');
    expect(
      kulm.body.roof.fields.map(
        (f: { uprofilaTarget: number }) => f.uprofilaTarget,
      ),
    ).toEqual([80, 60]);

    // A ground project still gets the ground phases.
    const toke = await t
      .as(engineer)
      .post(`/terreni/projects/${ground}/blueprint`, {
        quantities: { tabela: 2, pila: 14, panele: 104 },
        blocks: [{ id: 'A', tables: 2 }],
      })
      .expect(200);
    expect(toke.body.blueprint.templateCode).toBe('toke-v1');
    expect(toke.body.phases).toHaveLength(19);
    expect(toke.body.roof).toBeUndefined();
    expect(toke.body.permit).toBeUndefined();

    // A house roof waits for its own template.
    const refused = await t
      .as(engineer)
      .post(`/terreni/projects/${house}/blueprint`, { roof: ROOF })
      .expect(409);
    expect(refused.body.message).toBe('Fazat për shtëpi: në përgatitje.');
    const h = await detail(house);
    expect(h.project).toMatchObject({
      phasesAvailable: false,
      notice: 'Fazat për shtëpi: në përgatitje',
      templateCode: null,
    });
    expect(h.blueprint).toBeNull();
  });

  it('opens the gate after phases 5 and 6, and ticks the 9 proposed steps of 7.1', async () => {
    await t
      .as(engineer)
      .put(`/terreni/projects/${factory}/members`, {
        members: [{ userId: reporter, role: 'RAPORTUES' }],
      })
      .expect(200);
    const early = await t
      .as(reporter)
      .post(
        '/terreni/my/reports',
        report('F2', [{ stepCode: 'F2.1', qtyDelta: 10 }]),
      )
      .expect(409);
    expect(early.body.message).toContain('Porta e terrenit e mbyllur');

    for (const code of ['P1', 'P2', 'P3', 'P4', 'P5']) {
      await closePhase(factory, code);
    }
    expect((await detail(factory)).progress?.gateOpen).toBe(false);
    await closePhase(factory, 'P6');
    const open = await detail(factory);
    expect(open.progress).toMatchObject({ gateOpen: true, phasesDone: 6 });

    const f1 = phaseOf(open, 'F1');
    expect(f1.guide?.isChecklist).toBe(true);
    expect(f1.steps.filter((s) => s.isGuide)).toHaveLength(9);
    expect(f1.progress.canMarkDone).toBe(false);
    await closePhase(factory, 'F1');
    expect((await detail(factory)).progress?.phasesDone).toBe(7);
    // 7.1 done moves the project to the installation stage (roof links).
    const project = await t.prisma.project.findUniqueOrThrow({
      where: { id: factory },
      select: { stage: true },
    });
    expect(project.stage).toBe(ProjectStage.INSTALLATION);
  });

  it('approves "+114 U-profila · Fusha B": 7.2 shows 1.368 / 2.052, the Harta follows, the audit has it', async () => {
    // Fusha A complete and half of B: 1.254 before today's report.
    const a = await send('F2', [
      { stepCode: 'F2.1', qtyDelta: 684, fieldLabel: 'A' },
      { stepCode: 'F2.1', qtyDelta: 570, fieldLabel: 'B' },
    ]);
    expect(a.warnings).toEqual([]);
    await approve(a.id).expect(200);
    expect(phaseOf(await detail(factory), 'F2').progress.doneQty).toBe(1254);

    const b = await send('F2', [
      { stepCode: 'F2.1', qtyDelta: 114, fieldLabel: 'B' },
    ]);
    const res = await approve(b.id).expect(200);
    expect(res.body.report.status).toBe('APPROVED');
    expect(res.body.report.lines[0].label).toBe(
      '+114 U-profila · 7.2.1 · Fusha B',
    );
    expect(res.body.phase.progress).toMatchObject({
      doneQty: 1368,
      target: 2052,
    });
    expect(Math.round(res.body.phase.progress.pct * 100)).toBe(67);

    const harta = (
      await t.as(engineer).get(`/terreni/projects/${factory}/harta`).expect(200)
    ).body;
    expect(
      harta.roof.fields.map((f: { uprofilaDone: number }) => f.uprofilaDone),
    ).toEqual([684, 684, 0]);
    expect(harta.tables).toEqual([]);

    const audit = await t.prisma.terreniAudit.findFirst({
      where: { tableName: 'TerreniReport', rowId: b.id },
    });
    expect(audit?.action).toBe('report.approved');
    // A second approval of the same report is refused: applied once.
    await approve(b.id).expect(409);
    expect(phaseOf(await detail(factory), 'F2').progress.doneQty).toBe(1368);
  });

  it('7.2: clamps and inspections of a field only after its U-profiles (warn, enforce, override)', async () => {
    const early = await send('F2', [
      { stepCode: 'F2.2', qtyDelta: 1, fieldLabel: 'C' },
    ]);
    expect(early.warnings.map((w) => w.code)).toEqual(['ORDER']);
    const refused = await approve(early.id).expect(409);
    expect(refused.body.message).toContain('Fusha C');
    const line = await t.prisma.terreniReportLine.findFirstOrThrow({
      where: { reportId: early.id },
    });
    const ok = await approve(early.id, [
      { lineId: line.id, reason: 'Profilat e fushës C u montuan sot' },
    ]).expect(200);
    expect(ok.body.report.lines[0].overrideReason).toBe(
      'Profilat e fushës C u montuan sot',
    );
    const override = await t.prisma.terreniAudit.findFirst({
      where: { tableName: 'TerreniReportLine', rowId: String(line.id) },
    });
    expect(override?.action).toBe('report.override');

    // Fusha A: clamps and both inspections, in order, no warning.
    const a = await send('F2', [
      { stepCode: 'F2.2', qtyDelta: 1, fieldLabel: 'A' },
      { stepCode: 'F2.3', qtyDelta: 1, fieldLabel: 'A' },
      { stepCode: 'F2.4', qtyDelta: 1, fieldLabel: 'A' },
      { stepCode: 'F2.5', qtyDelta: 1, fieldLabel: 'A' },
    ]);
    expect(a.warnings).toEqual([]);
    await approve(a.id).expect(200);
    const d = await detail(factory);
    const fieldA = d.roof!.fields.find((f) => f.label === 'A')!;
    expect([fieldA.boltsInspected, fieldA.roofInspected]).toEqual([true, true]);
    const f2 = phaseOf(d, 'F2');
    expect(f2.steps.find((s) => s.code === 'F2.4')).toMatchObject({
      doneQty: 1,
      target: 3,
    });
  });

  it('7.3: strings for Fusha B (not inspected) give the order warning; Fusha A passes', async () => {
    const b = await send('F3', [
      { stepCode: 'F3.1', qtyDelta: 4, fieldLabel: 'B' },
    ]);
    expect(b.warnings.map((w) => w.code)).toEqual(['ORDER']);
    await approve(b.id).expect(409);
    await t
      .as(engineer)
      .post(`/terreni/reports/${b.id}/review`, {
        decision: 'REJECTED',
        note: 'Prit inspektimin e fushës B.',
      })
      .expect(200);

    const a = await send('F3', [
      { stepCode: 'F3.1', qtyDelta: 19, fieldLabel: 'A' },
    ]);
    expect(a.warnings).toEqual([]);
    const res = await approve(a.id).expect(200);
    expect(res.body.phase.progress).toMatchObject({ doneQty: 19, target: 57 });
    const d = await detail(factory);
    expect(d.roof!.strings.filter((s) => s.dcLaid)).toHaveLength(19);
    expect(
      d
        .roof!.strings.filter((s) => s.dcLaid)
        .every((s) => s.fieldLabel === 'A'),
    ).toBe(true);
    // A quantity on the phase itself is refused: 7.3 counts on 7.3.1.
    await t
      .as(reporter)
      .post(
        '/terreni/my/reports',
        report('F3', [{ stepCode: null, qtyDelta: 1 }]),
      )
      .expect(400);
  });

  it('7.4 and 7.5.5: panels after the DC cable, Voc on a full string, connection after Voc', async () => {
    const noCable = await send('F4', [
      { stepCode: null, qtyDelta: 18, stringLabels: ['INV2-S08'] },
    ]);
    expect(noCable.warnings.map((w) => w.code)).toEqual(['ORDER']);
    await approve(noCable.id).expect(409);

    const panels = await send('F4', [
      {
        stepCode: null,
        qtyDelta: 36,
        fieldLabel: 'A',
        vocLabels: ['INV1-S01', 'INV1-S02'],
      },
    ]);
    expect(panels.warnings).toEqual([]);
    const res = await approve(panels.id).expect(200);
    expect(res.body.phase.progress).toMatchObject({
      doneQty: 36,
      target: 1026,
    });
    expect(res.body.report.lines[0].label).toBe(
      '+36 panele · Fusha A · Voc: INV1-S01, S02',
    );
    const rows = await t.prisma.terreniString.findMany({
      where: { projectId: factory, vocMeasured: true },
      orderBy: { sort: 'asc' },
    });
    expect(rows.map((s) => [s.name, s.panelsMounted])).toEqual([
      ['INV1-S01', 18],
      ['INV1-S02', 18],
    ]);

    // 7.5.5: a string without Voc warns; the two measured ones connect.
    const early = await send('F5', [
      { stepCode: 'F5.5', qtyDelta: 1, stringLabels: ['INV1-S03'] },
    ]);
    expect(early.warnings.map((w) => w.code)).toEqual(['ORDER']);
    const ok = await send('F5', [{ stepCode: 'F5.5', qtyDelta: 2 }]);
    expect(ok.warnings).toEqual([]);
    await approve(ok.id).expect(200);
    expect(
      await t.prisma.terreniString.count({
        where: { projectId: factory, connected: true },
      }),
    ).toBe(2);
    // An unknown field or string is refused on submit.
    await t
      .as(reporter)
      .post(
        '/terreni/my/reports',
        report('F2', [{ stepCode: 'F2.1', qtyDelta: 1, fieldLabel: 'Z' }]),
      )
      .expect(400);
  });

  it('a report sent twice (offline resend) is saved once', async () => {
    const body = report('F4', [
      { stepCode: null, qtyDelta: 18, fieldLabel: 'A' },
    ]);
    const first = await t.as(reporter).post('/terreni/my/reports', body);
    expect(first.status).toBe(201);
    expect(first.body.created).toBe(true);
    const again = await t.as(reporter).post('/terreni/my/reports', body);
    expect(again.body).toMatchObject({ reportId: body.id, created: false });
    expect(await t.prisma.terreniReport.count({ where: { id: body.id } })).toBe(
      1,
    );
  });

  it('7.2 cannot be closed before 7.2.4 and 7.2.5 are done for every field', async () => {
    const f2 = phaseOf(await detail(factory), 'F2');
    expect(f2.progress.canMarkDone).toBe(false);
    const refused = await t
      .as(engineer)
      .patch(`/terreni/projects/${factory}/phases/F2/status`, {
        status: 'KRYER',
      })
      .expect(409);
    expect(refused.body.message).toContain('7.2.4');
  });

  it('keeps the permit track out of the progress, and the roof quantities guarded', async () => {
    const before = (await detail(factory)).progress;
    const res = await t
      .as(engineer)
      .patch(`/terreni/projects/${factory}/permit/K1`, { status: 'kryer' })
      .expect(200);
    expect(res.body.permit.current).toBe(2);
    expect(res.body.permit.steps[0]).toMatchObject({
      code: 'K1',
      status: 'kryer',
      doneDate: today,
    });
    expect(res.body.progress).toEqual(before);
    expect(
      await t.prisma.terreniAudit.count({
        where: { projectId: factory, action: 'permit.set' },
      }),
    ).toBe(1);
    await t
      .as(engineer)
      .patch(`/terreni/projects/${factory}/permit/K9`, { status: 'kryer' })
      .expect(404);
    // A ground project has no permit track.
    await t
      .as(engineer)
      .patch(`/terreni/projects/${ground}/permit/K1`, { status: 'kryer' })
      .expect(409);

    // panele / stringje / fusha follow from the fields: not edited here.
    await t
      .as(engineer)
      .put(`/terreni/projects/${factory}/quantities`, {
        quantities: { panele: 900 },
      })
      .expect(409);
    // Never below what is already mounted.
    await t
      .as(engineer)
      .put(`/terreni/projects/${factory}/quantities`, {
        quantities: { uprofila: 1000 },
      })
      .expect(409);
    const more = await t
      .as(engineer)
      .put(`/terreni/projects/${factory}/quantities`, {
        quantities: { kanale_metalike: 260 },
      })
      .expect(200);
    expect(more.body.blueprint.quantities.kanale_metalike).toBe(260);
  });

  it('applies the same access rules as ground to the roof project and its new routes', async () => {
    // Finance: no Terreni at all.
    await t.as(finance).get(`/terreni/projects/${factory}`).expect(403);
    await t.as(finance).get(`/terreni/projects/${factory}/harta`).expect(403);
    await t
      .as(finance)
      .patch(`/terreni/projects/${factory}/permit/K2`, { status: 'kryer' })
      .expect(403);
    // A reader reads, and changes nothing.
    await t.as(reader).get(`/terreni/projects/${factory}`).expect(200);
    await t.as(reader).get(`/terreni/projects/${factory}/harta`).expect(200);
    await t.as(reader).get('/terreni/template?code=kulm-v1').expect(200);
    await t
      .as(reader)
      .patch(`/terreni/projects/${factory}/permit/K2`, { status: 'kryer' })
      .expect(403);
    await t
      .as(reader)
      .post(`/terreni/projects/${roofB}/blueprint`, { roof: ROOF })
      .expect(403);
    // A reporter: only /terreni/my, only his own project.
    await t.as(reporter).get(`/terreni/projects/${factory}`).expect(403);
    await t
      .as(reporter)
      .patch(`/terreni/projects/${factory}/permit/K2`, { status: 'kryer' })
      .expect(403);
    const mine = (await t.as(reporter).get('/terreni/my/context').expect(200))
      .body;
    expect(mine.project.id).toBe(factory);
    const card = mine.reportablePhases.find(
      (p: { phase: { code: string } }) => p.phase.code === 'F2',
    );
    expect(card.templateCode).toBe('kulm-v1');
    expect(card.roof.fields).toHaveLength(3);
    expect(card.photosRequired).toBe(1);
    // A reporter of no project cannot report on the roof.
    await t
      .as(outsider)
      .post(
        '/terreni/my/reports',
        report('F2', [{ stepCode: 'F2.1', qtyDelta: 1 }]),
      )
      .expect(403);
  });

  it('leaves the ground project as it was', async () => {
    const d = await detail(ground);
    expect(d.blueprint?.templateCode).toBe('toke-v1');
    expect(d.phases).toHaveLength(19);
    expect(d.progress?.phasesApplicable).toBe(19);
    const list = (await t.as(engineer).get('/terreni/projects').expect(200))
      .body;
    expect(list.kulmEnabled).toBe(true);
    const row = list.rows.find((r: { id: number }) => r.id === factory);
    expect(row.progress.phasesApplicable).toBe(13);
    expect(row.phasesAvailable).toBe(true);
  });
});
