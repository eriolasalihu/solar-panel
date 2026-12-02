import { readFileSync } from 'fs';
import { join } from 'path';
import { randomUUID } from 'crypto';
import {
  MountType,
  Prisma,
  StockRole,
  TerreniRole,
  UserKind,
} from '@prisma/client';
import { seedTerreniBlueprint } from '../../prisma/seeds/seed-terreni-blueprint';
import { startTestApp } from './test-app';

type TestApp = Awaited<ReturnType<typeof startTestApp>>;

const MIGRATION = join(
  __dirname,
  '../../prisma/migrations/20261201170000_terreni_raporti_v2/migration.sql',
);

/** The backfill part of the migration, to run it again (spec §8 test 2). */
const backfillSql = () => {
  const sql = readFileSync(MIGRATION, 'utf8');
  const start = sql.indexOf('-- 2. Backfill');
  const end = sql.indexOf('-- 3. Constraints');
  return sql
    .slice(start, end)
    .split(/;\s*\n/)
    .map((s) =>
      s
        .split('\n')
        .filter((l) => !l.trim().startsWith('--'))
        .join('\n')
        .trim(),
    )
    .filter(Boolean);
};

// Raporti nga terreni v2 (docs/terreni-raporti/SPEC.md §8).
// Step 1: the migration. Report numbers are permanent per project, given
// by a trigger whatever creates the report, never reused or changed; the
// backfill can run again without changing anything; the problem level
// follows the old "Ka problem".
describe('Terreni raporti v2 · migration (real database)', () => {
  let t: TestApp;
  let engineer: number;
  let reporter: number;
  let projectA: number;
  let projectB: number;
  let phaseA: number;
  let phaseB: number;

  const insertReport = (
    projectId: number,
    projectPhaseId: number,
    extra: Record<string, unknown> = {},
  ) =>
    t.prisma.terreniReport.create({
      data: {
        id: randomUUID(),
        clientId: `it:${randomUUID()}`,
        projectId,
        projectPhaseId,
        reporterId: reporter,
        reportDate: new Date('2026-11-20T00:00:00Z'),
        ...extra,
      },
    });

  beforeAll(async () => {
    t = await startTestApp();
    await seedTerreniBlueprint(t.prisma);
    engineer = (await t.fixtures.user(StockRole.REQUESTER)).id;
    await t.prisma.user.update({
      where: { id: engineer },
      data: { terreniRole: TerreniRole.INXHINIER },
    });
    reporter = (await t.fixtures.user(StockRole.VIEWER)).id;
    await t.prisma.user.update({
      where: { id: reporter },
      data: { kind: UserKind.FIELD_WORKER, phone: `+38344770${reporter}` },
    });
    const mk = async () => {
      const p = await t.fixtures.project();
      await t.prisma.project.update({
        where: { id: p.id },
        data: { mountType: MountType.TOKE },
      });
      await t
        .as(engineer)
        .post(`/terreni/projects/${p.id}/blueprint`, {
          quantities: { tabela: 4, pila: 28, panele: 208, invertere: 13 },
          blocks: [{ id: 'A', tables: 4 }],
        })
        .expect(200);
      const phase = await t.prisma.terreniPhase.findUniqueOrThrow({
        where: { projectId_code: { projectId: p.id, code: 'F10' } },
      });
      return { projectId: p.id, phaseId: phase.id };
    };
    ({ projectId: projectA, phaseId: phaseA } = await mk());
    ({ projectId: projectB, phaseId: phaseB } = await mk());
  });
  // The other Terreni files read whole-company lists (the review queue),
  // so the projects of this file go, with their reports, when it ends.
  afterAll(async () => {
    await t.prisma.project.deleteMany({
      where: { id: { in: [projectA, projectB] } },
    });
    await t.app.close();
  });

  it('numbers reports per project from 1, with no gaps, even sent at once', async () => {
    const first = await insertReport(projectA, phaseA);
    const second = await insertReport(projectA, phaseA);
    const otherProject = await insertReport(projectB, phaseB);
    expect([first.reportNo, second.reportNo]).toEqual([1, 2]);
    expect(otherProject.reportNo).toBe(1);

    // Ten at once on the same project: ten different numbers, 3…12.
    const many = await Promise.all(
      Array.from({ length: 10 }, () => insertReport(projectA, phaseA)),
    );
    expect(many.map((r) => r.reportNo).sort((a, b) => a - b)).toEqual(
      Array.from({ length: 10 }, (_, i) => i + 3),
    );
    const bp = await t.prisma.terreniBlueprint.findUniqueOrThrow({
      where: { projectId: projectA },
    });
    expect(bp.reportSeq).toBe(12);
  });

  it('never changes a number and never gives one twice', async () => {
    const r = await insertReport(projectB, phaseB);
    await expect(
      t.prisma.terreniReport.update({
        where: { id: r.id },
        data: { reportNo: 99 },
      }),
    ).rejects.toThrow(/Numri i raportit nuk ndryshohet/);

    // Even a report removed for good leaves its number behind.
    await t.prisma.terreniReport.delete({ where: { id: r.id } });
    const next = await insertReport(projectB, phaseB);
    expect(next.reportNo).toBe(r.reportNo + 1);
  });

  it('keeps the counter out of undo, so undoing a report does not reuse its number', async () => {
    const set = await t.prisma.changeSet.create({
      data: { userId: engineer, method: 'POST', path: '/it' },
    });
    const created = await t.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.change_set', ${String(set.id)}, true)`;
      const row = await tx.terreniReport.create({
        data: {
          id: randomUUID(),
          clientId: `it:${randomUUID()}`,
          projectId: projectA,
          projectPhaseId: phaseA,
          reporterId: reporter,
          reportDate: new Date('2026-11-21T00:00:00Z'),
        },
      });
      // The tag is back for whatever the action writes next.
      const [{ tag }] = await tx.$queryRaw<{ tag: string }[]>`
        SELECT current_setting('app.change_set', true) AS tag`;
      expect(tag).toBe(String(set.id));
      return row;
    });
    const rows = await t.prisma.changeRow.findMany({
      where: { changeSetId: set.id },
      select: { table: true, op: true },
    });
    expect(rows).toEqual([{ table: 'TerreniReport', op: 'I' }]);
    expect(created.reportNo).toBe(13);
  });

  it('can run the backfill again without changing anything', async () => {
    const before = await t.prisma.terreniReport.findMany({
      select: { id: true, reportNo: true, problemLevel: true },
      orderBy: { id: 'asc' },
    });
    const seqBefore = await t.prisma.terreniBlueprint.findMany({
      select: { projectId: true, reportSeq: true },
      orderBy: { projectId: 'asc' },
    });
    for (const statement of backfillSql()) {
      await t.prisma.$executeRawUnsafe(statement);
    }
    expect(
      await t.prisma.terreniReport.findMany({
        select: { id: true, reportNo: true, problemLevel: true },
        orderBy: { id: 'asc' },
      }),
    ).toEqual(before);
    expect(
      await t.prisma.terreniBlueprint.findMany({
        select: { projectId: true, reportSeq: true },
        orderBy: { projectId: 'asc' },
      }),
    ).toEqual(seqBefore);
  });

  it('gives an old "Ka problem" report the level NOTE, and leaves the rest NONE', async () => {
    const withProblem = await insertReport(projectA, phaseA, {
      hasProblem: true,
      problemText: 'Mungon kapaku',
    });
    const without = await insertReport(projectA, phaseA);
    // As a report from before the migration: the level was not written.
    expect(withProblem.problemLevel).toBe('NONE');
    for (const statement of backfillSql()) {
      await t.prisma.$executeRawUnsafe(statement);
    }
    const levels = await t.prisma.terreniReport.findMany({
      where: { id: { in: [withProblem.id, without.id] } },
      select: { id: true, problemLevel: true },
    });
    expect(
      Object.fromEntries(levels.map((r) => [r.id, r.problemLevel])),
    ).toEqual({ [withProblem.id]: 'NOTE', [without.id]: 'NONE' });
  });

  it('refuses a negative accepted quantity and a no-work day without a reason', async () => {
    await expect(
      insertReport(projectA, phaseA, { isNoWork: true }),
    ).rejects.toThrow(/TerreniReport_noWork_check/);
    const r = await insertReport(projectA, phaseA, {
      lines: { create: [{ qtyDelta: 3 }] },
    });
    const line = await t.prisma.terreniReportLine.findFirstOrThrow({
      where: { reportId: r.id },
    });
    await expect(
      t.prisma.terreniReportLine.update({
        where: { id: line.id },
        data: { qtyAccepted: -1 },
      }),
    ).rejects.toThrow(/TerreniReportLine_qtyAccepted_check/);
  });
});

// Step 2: the report sheet (SPEC §6.2) on a ground project, 8.10 with 13
// inverters, as on the canvas: what was done before comes from the
// approved reports, before → after from the approval's audit (decided) or
// the engine (waiting), the status as people read it.
describe('Terreni raporti v2 · the report sheet (real database)', () => {
  let t: TestApp;
  let engineer: number;
  let assistant: number;
  let reporter: number;
  let otherReporter: number;
  let project: number;
  let phaseId: number;
  let step: Record<string, number>;
  const flagBefore = process.env.TERRENI_RAPORTI_V2;

  /** A report as the phone would have sent it (lines named by unit). */
  const report = async (
    lines: { step: string; qty?: number; units?: string[]; check?: boolean }[],
    extra: Record<string, unknown> = {},
  ) =>
    t.prisma.terreniReport.create({
      data: {
        id: randomUUID(),
        clientId: `it:${randomUUID()}`,
        projectId: project,
        projectPhaseId: phaseId,
        reporterId: reporter,
        reportDate: new Date('2026-11-24T00:00:00Z'),
        // 15:42 in Kosovo (UTC+1 in November).
        submittedAt: new Date('2026-11-24T14:42:00Z'),
        lines: {
          create: lines.map((l) => ({
            projectStepId: step[l.step],
            qtyDelta: l.qty ?? 0,
            checkDone: l.check === true,
            unitLabels: l.units ?? [],
          })),
        },
        photos: {
          create: [
            {
              clientPhotoId: 'p1',
              storagePath: `it/${randomUUID()}.jpg`,
              projectStepId: step[lines[0]!.step],
              unitLabel: lines[0]!.units?.[0] ?? null,
            },
          ],
        },
        ...extra,
      },
    });
  const sheet = async (id: string, as = engineer) =>
    (await t.as(as).get(`/terreni/reports/${id}/sheet`).expect(200)).body;

  beforeAll(async () => {
    process.env.TERRENI_RAPORTI_V2 = 'true';
    t = await startTestApp();
    await seedTerreniBlueprint(t.prisma);
    engineer = (await t.fixtures.user(StockRole.REQUESTER)).id;
    assistant = (await t.fixtures.user(StockRole.REQUESTER)).id;
    await t.prisma.user.update({
      where: { id: engineer },
      data: { terreniRole: TerreniRole.INXHINIER },
    });
    await t.prisma.user.update({
      where: { id: assistant },
      data: { terreniRole: TerreniRole.INXHINIER_ASISTENT },
    });
    const p = await t.fixtures.project();
    project = p.id;
    await t.prisma.project.update({
      where: { id: project },
      data: { mountType: MountType.TOKE },
    });
    await t
      .as(engineer)
      .post(`/terreni/projects/${project}/blueprint`, {
        quantities: { tabela: 4, pila: 28, panele: 208, invertere: 13 },
        blocks: [{ id: 'A', tables: 4 }],
      })
      .expect(200);
    // The field gate (6 and 7) is open, as on a project in the field.
    await t.prisma.terreniPhase.updateMany({
      where: { projectId: project, code: { in: ['P6', 'P7'] } },
      data: { status: 'KRYER' },
    });
    const phase = await t.prisma.terreniPhase.findUniqueOrThrow({
      where: { projectId_code: { projectId: project, code: 'F10' } },
      include: { steps: true },
    });
    phaseId = phase.id;
    step = Object.fromEntries(phase.steps.map((s) => [s.code, s.id]));
    const mkReporter = async () => {
      const id = (await t.fixtures.user(StockRole.VIEWER)).id;
      await t.prisma.user.update({
        where: { id },
        data: { kind: UserKind.FIELD_WORKER, phone: `+38345${id}000` },
      });
      await t.prisma.terreniMember.create({
        data: { projectId: project, userId: id, role: 'RAPORTUES' },
      });
      return id;
    };
    reporter = await mkReporter();
    otherReporter = await mkReporter();
  });
  afterAll(async () => {
    await t.prisma.project.delete({ where: { id: project } });
    if (flagBefore === undefined) delete process.env.TERRENI_RAPORTI_V2;
    else process.env.TERRENI_RAPORTI_V2 = flagBefore;
    await t.app.close();
  });

  it('shows a decided report as the approval left it, and a waiting one as it would leave it', async () => {
    // nr. 1: AC on INV-01…03, DC on INV-01…02; approved.
    const first = await report([
      { step: 'F10.1', qty: 3, units: ['INV-01', 'INV-02', 'INV-03'] },
      { step: 'F10.2', qty: 2, units: ['INV-01', 'INV-02'] },
    ]);
    await t
      .as(engineer)
      .post(`/terreni/reports/${first.id}/review`, { decision: 'APPROVED' })
      .expect(200);
    // nr. 2: AC on INV-04…06, waiting.
    const second = await report([
      { step: 'F10.1', qty: 3, units: ['INV-04', 'INV-05', 'INV-06'] },
    ]);

    const s1 = await sheet(first.id);
    expect(s1).toMatchObject({
      reportNo: 1,
      statusLabel: 'miratuar',
      submittedTime: '15:42',
      onTime: true,
      deadline: '17:00',
      problemLevel: 'none',
      crewCount: null,
      checks: null,
    });
    const s1Steps = Object.fromEntries(
      s1.steps.map((s: { code: string }) => [s.code, s]),
    );
    expect(s1Steps['F10.1']).toMatchObject({
      inReport: true,
      reported: 3,
      accepted: null,
      before: 0,
      after: 3,
      target: 13,
      units: ['INV-01', 'INV-02', 'INV-03'],
      unitKind: 'inverter',
    });
    expect(s1Steps['F10.2']).toMatchObject({ before: 0, after: 2 });
    expect(s1Steps['F10.3']).toMatchObject({ inReport: false, kind: 'check' });

    const s2 = await sheet(second.id);
    expect(s2).toMatchObject({ reportNo: 2, statusLabel: 'per_shqyrtim' });
    const s2Steps = Object.fromEntries(
      s2.steps.map((s: { code: string }) => [s.code, s]),
    );
    expect(s2Steps['F10.1']).toMatchObject({ before: 3, after: 6, target: 13 });
    expect(s2Steps['F10.2']).toMatchObject({
      inReport: false,
      before: 2,
      after: 2,
    });
    // "Ku u punua": both sub-phases before = full, only AC = partial.
    const cells = Object.fromEntries(
      s2.grid.cells.map((c: { label: string; state: string }) => [
        c.label,
        c.state,
      ]),
    );
    expect(s2.grid).toMatchObject({ kind: 'inverter', unplacedBefore: 0 });
    expect(s2.grid.cells).toHaveLength(13);
    expect([
      cells['INV-01'],
      cells['INV-03'],
      cells['INV-04'],
      cells['INV-07'],
    ]).toEqual(['full', 'partial', 'this', 'none']);
    expect(s2.grid.cells[3]).toMatchObject({ label: 'INV-04', short: '04' });
    // The phase moves only on paper until approved.
    expect(s2.phaseProgress.pctAfter).toBeGreaterThanOrEqual(
      s2.phaseProgress.pctBefore,
    );
    expect(s2.report.photos[0]).toMatchObject({
      stepCode: 'F10.1',
      unitLabel: 'INV-04',
    });
  });

  it('marks a sent-late report, a returned one and the one that replaces it', async () => {
    const late = await report([{ step: 'F10.1', qty: 1, units: ['INV-08'] }], {
      submittedAt: new Date('2026-11-24T17:30:00Z'), // 18:30 in Kosovo
    });
    expect(await sheet(late.id)).toMatchObject({
      onTime: false,
      submittedTime: '18:30',
    });
    await t
      .as(engineer)
      .post(`/terreni/reports/${late.id}/review`, {
        decision: 'REJECTED',
        note: 'Mungon fotoja',
      })
      .expect(200);
    expect((await sheet(late.id)).statusLabel).toBe('kthyer');
    const fix = await report([{ step: 'F10.1', qty: 1, units: ['INV-08'] }], {
      supersedesReportId: late.id,
    });
    const old = await sheet(late.id);
    expect(old).toMatchObject({
      statusLabel: 'zevendesuar',
      supersededBy: { id: fix.id, reportNo: fix.reportNo },
    });
    expect((await sheet(fix.id)).supersedes).toEqual({
      id: late.id,
      reportNo: late.reportNo,
    });
    // A returned report moved nothing.
    expect(old.phaseProgress).toBeNull();
  });

  it('writes down the first reviewer who opens a waiting report', async () => {
    const r = await report([{ step: 'F10.1', qty: 1, units: ['INV-09'] }]);
    await t.as(assistant).post(`/terreni/reports/${r.id}/open`).expect(200);
    await t.as(engineer).post(`/terreni/reports/${r.id}/open`).expect(200);
    const s = await sheet(r.id);
    expect(s.flow).toEqual([
      expect.objectContaining({ key: 'sent', by: expect.any(String) }),
      expect.objectContaining({ key: 'opened', at: expect.any(String) }),
      { key: 'decided', at: null, by: null },
    ]);
    const row = await t.prisma.terreniReport.findUniqueOrThrow({
      where: { id: r.id },
    });
    expect(row.openedById).toBe(assistant);
    // Only reviewers open for review.
    await t.as(reporter).post(`/terreni/reports/${r.id}/open`).expect(403);
  });

  it('lets a reporter open only his own reports while the flag is on', async () => {
    const mine = await report([{ step: 'F10.1', qty: 1, units: ['INV-10'] }]);
    await t.as(reporter).get(`/terreni/my/reports/${mine.id}`).expect(200);
    const refused = await t
      .as(otherReporter)
      .get(`/terreni/my/reports/${mine.id}`)
      .expect(403);
    expect(refused.body.message).toBe('Mund të shihni vetëm raportet tuaja.');
    // Flag off: as before, the project's members see its reports.
    process.env.TERRENI_RAPORTI_V2 = 'false';
    try {
      await t
        .as(otherReporter)
        .get(`/terreni/my/reports/${mine.id}`)
        .expect(200);
      await t.as(engineer).get(`/terreni/reports/${mine.id}/sheet`).expect(404);
      const me = await t.as(engineer).get('/terreni/me').expect(200);
      expect(me.body.raportiV2).toBe(false);
    } finally {
      process.env.TERRENI_RAPORTI_V2 = 'true';
    }
    expect(
      (await t.as(engineer).get('/terreni/me').expect(200)).body.raportiV2,
    ).toBe(true);
  });
});

// Step 3: the six checks and the three decisions (SPEC §5, §8 tests 4–14),
// through the real endpoints: the reporter sends from the phone API and
// uploads the photos, the engineer opens and decides.
describe('Terreni raporti v2 · checks and decisions (real database)', () => {
  let t: TestApp;
  let engineer: number;
  let assistant: number;
  let reporter: number;
  let project: number;
  let phaseId: number;
  let stepId: Record<string, number>;
  const flagBefore = process.env.TERRENI_RAPORTI_V2;
  const PNG = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.alloc(64, 1),
  ]);
  const dayIn = (offset: number) => {
    const d = new Date(Date.now() + offset * 86_400_000);
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Belgrade',
    }).format(d);
  };
  const today = () => dayIn(0);

  type Line = { step: string; qty: number; units?: string[] };
  type Photo = { step?: string; unit?: string; takenAt?: string };

  /** The reporter sends a report and uploads its photos. */
  const send = async (
    lines: Line[],
    opts: {
      photos?: Photo[];
      note?: string;
      date?: string;
      supersedes?: string;
      expect?: number;
      phase?: string;
    } = {},
  ) => {
    const id = randomUUID();
    const photos: Photo[] =
      opts.photos ?? lines.map((l) => ({ step: l.step, unit: l.units?.[0] }));
    const res = await t
      .as(reporter)
      .post('/terreni/my/reports', {
        id,
        clientId: `it:${id}`,
        phaseCode: opts.phase ?? 'F10',
        reportDate: opts.date ?? today(),
        note: opts.note ?? null,
        supersedesReportId: opts.supersedes ?? null,
        lines: lines.map((l) => ({
          stepCode: l.step,
          qtyDelta: l.qty,
          unitLabels: l.units ?? [],
        })),
        photos: photos.map((p, i) => ({
          clientPhotoId: `p${i + 1}`,
          stepCode: p.step ?? null,
          unitLabel: p.unit ?? null,
          takenAt: p.takenAt ?? new Date().toISOString(),
        })),
      })
      .expect(opts.expect ?? 201);
    if ((opts.expect ?? 201) !== 201) return { id, res, lines: [] };
    for (let i = 0; i < photos.length; i++) {
      await t
        .as(reporter)
        .putUpload(`/terreni/my/reports/${id}/photos/p${i + 1}`, 'photo', {
          buffer: PNG,
          name: `p${i + 1}.png`,
        })
        .expect(200);
    }
    const stored = await t.prisma.terreniReportLine.findMany({
      where: { reportId: id },
      orderBy: { id: 'asc' },
    });
    return { id, res, lines: stored };
  };
  const checksOf = async (id: string) => {
    const row = await t.prisma.terreniReport.findUniqueOrThrow({
      where: { id },
    });
    return row.autoChecks as {
      code: string;
      level: string;
      message: string;
      detail?: Record<string, unknown>;
    }[];
  };
  const check = async (id: string, code: string) =>
    (await checksOf(id)).find((c) => c.code === code)!;
  const review = (id: string, body: object, as = engineer) =>
    t.as(as).post(`/terreni/reports/${id}/review`, body);
  const done = async (code: string) =>
    Number(
      (
        await t.prisma.terreniStep.findUniqueOrThrow({
          where: { id: stepId[code]! },
        })
      ).doneQty,
    );
  const reportNo = async (id: string) =>
    (await t.prisma.terreniReport.findUniqueOrThrow({ where: { id } }))
      .reportNo;

  beforeAll(async () => {
    process.env.TERRENI_RAPORTI_V2 = 'true';
    t = await startTestApp();
    await seedTerreniBlueprint(t.prisma);
    engineer = (await t.fixtures.user(StockRole.REQUESTER)).id;
    assistant = (await t.fixtures.user(StockRole.REQUESTER)).id;
    await t.prisma.user.update({
      where: { id: engineer },
      data: { terreniRole: TerreniRole.INXHINIER },
    });
    await t.prisma.user.update({
      where: { id: assistant },
      data: { terreniRole: TerreniRole.INXHINIER_ASISTENT },
    });
    project = (await t.fixtures.project()).id;
    await t.prisma.project.update({
      where: { id: project },
      data: { mountType: MountType.TOKE },
    });
    await t
      .as(engineer)
      .post(`/terreni/projects/${project}/blueprint`, {
        quantities: { tabela: 4, pila: 28, panele: 208, invertere: 13 },
        blocks: [{ id: 'A', tables: 4 }],
      })
      .expect(200);
    await t.prisma.terreniPhase.updateMany({
      where: { projectId: project, code: { in: ['P6', 'P7'] } },
      data: { status: 'KRYER' },
    });
    const phase = await t.prisma.terreniPhase.findUniqueOrThrow({
      where: { projectId_code: { projectId: project, code: 'F10' } },
      include: { steps: true },
    });
    phaseId = phase.id;
    stepId = Object.fromEntries(phase.steps.map((s) => [s.code, s.id]));
    reporter = (await t.fixtures.user(StockRole.VIEWER)).id;
    await t.prisma.user.update({
      where: { id: reporter },
      data: { kind: UserKind.FIELD_WORKER, phone: `+38346${reporter}000` },
    });
    await t.prisma.terreniMember.create({
      data: { projectId: project, userId: reporter, role: 'RAPORTUES' },
    });
  });
  afterAll(async () => {
    await t.prisma.project.delete({ where: { id: project } });
    if (flagBefore === undefined) delete process.env.TERRENI_RAPORTI_V2;
    else process.env.TERRENI_RAPORTI_V2 = flagBefore;
    await t.app.close();
  });

  it('stores the six checks with a new report', async () => {
    const r = await send([{ step: 'F10.1', qty: 1, units: ['INV-13'] }]);
    const checks = await checksOf(r.id);
    expect(checks.map((c) => c.code)).toEqual([
      'vendi',
      'sasia',
      'radha',
      'fotot',
      'ritmi',
      'koha',
    ]);
    expect(checks.find((c) => c.code === 'vendi')!.level).toBe('ok');
    await review(r.id, { decision: 'REJECTED', note: 'Provë' }).expect(200);
  });

  it('4 · sasia and radha refuse approval; only an engineer overrides, with a reason, audited', async () => {
    // 8.5 is in order: the inverters mounted (8.5.2) before the bases (8.5.1).
    const dc = await send(
      [{ step: 'F5.2', qty: 2, units: ['INV-01', 'INV-02'] }],
      { phase: 'F5' },
    );
    expect(await check(dc.id, 'radha')).toMatchObject({ level: 'block' });
    await review(dc.id, { decision: 'APPROVED' }).expect(409);
    const overrides = [
      { lineId: dc.lines[0]!.id, reason: 'Bazat u bënë nga nënkontraktori' },
    ];
    const refused = await review(
      dc.id,
      { decision: 'APPROVED', overrides },
      assistant,
    ).expect(403);
    expect(refused.body.message).toContain('Vetëm inxhinieri');
    await review(dc.id, { decision: 'APPROVED', overrides }).expect(200);
    const f52 = await t.prisma.terreniStep.findFirstOrThrow({
      where: { projectPhase: { projectId: project, code: 'F5' }, code: 'F5.2' },
    });
    expect(Number(f52.doneQty)).toBe(2);
    const audited = await t.prisma.terreniAudit.findFirst({
      where: { action: 'report.override', projectId: project },
    });
    expect(audited?.after).toMatchObject({
      reason: 'Bazat u bënë nga nënkontraktori',
    });
    // The record shows the rule let pass, with its reason.
    expect(await check(dc.id, 'radha')).toMatchObject({
      level: 'warn',
      message: expect.stringContaining('Bazat u bënë nga nënkontraktori'),
    });

    // Above the target of 13.
    const big = await send([{ step: 'F10.1', qty: 14 }]);
    expect(await check(big.id, 'sasia')).toMatchObject({ level: 'block' });
    expect((await check(big.id, 'sasia')).message).toContain(
      'Sasia kalon objektivin e fazës.',
    );
    await review(big.id, { decision: 'APPROVED' }).expect(409);
    await review(big.id, { decision: 'REJECTED', note: 'Gabim' }).expect(200);
  });

  it('5 · vendi names an accepted unit and its report, not a returned one', async () => {
    const a = await send([
      { step: 'F10.1', qty: 3, units: ['INV-01', 'INV-02', 'INV-03'] },
    ]);
    await review(a.id, { decision: 'APPROVED' }).expect(200);
    const b = await send([
      { step: 'F10.1', qty: 2, units: ['INV-03', 'INV-04'] },
    ]);
    const vendi = await check(b.id, 'vendi');
    expect(vendi).toMatchObject({
      level: 'warn',
      message: `INV-03 (8.10.1) është pranuar më parë te raporti nr. ${await reportNo(a.id)}.`,
    });
    expect(vendi.detail).toMatchObject({
      proposals: [
        { lineId: b.lines[0]!.id, qtyAccepted: 1, units: ['INV-04'] },
      ],
    });
    const sheet = (await t.as(engineer).get(`/terreni/reports/${b.id}/sheet`))
      .body;
    const step = sheet.steps.find((s: { code: string }) => s.code === 'F10.1');
    expect(step).toMatchObject({
      repeatedUnits: ['INV-03'],
      proposal: { accepted: 1 },
    });
    await review(b.id, { decision: 'REJECTED', note: 'INV-03 ishte' }).expect(
      200,
    );
    // B was returned: INV-04 is not accepted, a new report on it is clean.
    const c = await send([{ step: 'F10.1', qty: 1, units: ['INV-04'] }]);
    expect(await check(c.id, 'vendi')).toMatchObject({ level: 'ok' });
    await review(c.id, { decision: 'REJECTED', note: 'Provë' }).expect(200);
  });

  it('6 · fotot on a missing sub-phase photo and a photo from another day', async () => {
    const missing = await send(
      [
        { step: 'F10.1', qty: 1, units: ['INV-05'] },
        { step: 'F10.2', qty: 1, units: ['INV-03'] },
      ],
      { photos: [{ step: 'F10.1', unit: 'INV-05' }] },
    );
    expect(await check(missing.id, 'fotot')).toMatchObject({
      level: 'warn',
      message: 'Mungon fotoja për 8.10.2.',
    });
    const old = await send([{ step: 'F10.1', qty: 1, units: ['INV-05'] }], {
      photos: [
        {
          step: 'F10.1',
          unit: 'INV-05',
          takenAt: `${dayIn(-2)}T09:00:00.000Z`,
        },
      ],
    });
    expect(await check(old.id, 'fotot')).toMatchObject({
      level: 'warn',
      message: 'Fotoja nuk është bërë në ditën e punës.',
    });
    for (const id of [missing.id, old.id]) {
      await review(id, { decision: 'REJECTED', note: 'Provë' }).expect(200);
    }
  });

  it('7 · ritmi above twice the 7-day average, and on an identical repeat', async () => {
    // Accepted history: 1 inverter (AC) on each of the two days before.
    for (const offset of [-1, -2]) {
      await t.prisma.terreniReport.create({
        data: {
          id: randomUUID(),
          clientId: `it:${randomUUID()}`,
          projectId: project,
          projectPhaseId: phaseId,
          reporterId: engineer,
          reportDate: new Date(`${dayIn(offset)}T00:00:00Z`),
          status: 'APPROVED',
          reviewedAt: new Date(),
          lines: { create: [{ projectStepId: stepId['F10.1']!, qtyDelta: 1 }] },
        },
      });
    }
    const fast = await send([{ step: 'F10.1', qty: 3 }]);
    expect(await check(fast.id, 'ritmi')).toMatchObject({
      level: 'warn',
      message: '8.10.1: sasia është 3× mesatarja e 7 ditëve.',
    });
    const first = await send([{ step: 'F10.1', qty: 1, units: ['INV-11'] }], {
      note: 'Njësoj',
    });
    const again = await send([{ step: 'F10.1', qty: 1, units: ['INV-11'] }], {
      note: 'Njësoj',
    });
    expect(await check(again.id, 'ritmi')).toMatchObject({
      level: 'warn',
      message: `I njëjtë me raportin nr. ${await reportNo(first.id)}.`,
    });
    for (const id of [fast.id, first.id, again.id]) {
      await review(id, { decision: 'REJECTED', note: 'Provë' }).expect(200);
    }
  });

  it('8 · koha after the deadline and for an earlier day', async () => {
    const late = await send([{ step: 'F10.1', qty: 1, units: ['INV-12'] }]);
    await t.prisma.terreniReport.update({
      where: { id: late.id },
      // 18:30 in Kosovo, the work day itself.
      data: { submittedAt: new Date(`${today()}T17:30:00Z`) },
    });
    await t.as(engineer).post(`/terreni/reports/${late.id}/open`).expect(200);
    expect(await check(late.id, 'koha')).toMatchObject({
      level: 'warn',
      message: 'Dërguar pas afatit 17:00 (18:30).',
    });
    const row = await t.prisma.terreniReport.findUniqueOrThrow({
      where: { id: late.id },
    });
    expect(row.submittedLate).toBe(true);
    const earlier = await send([{ step: 'F10.1', qty: 1, units: ['INV-12'] }], {
      date: dayIn(-1),
    });
    expect((await check(earlier.id, 'koha')).message).toMatch(/^Për ditën /);
    for (const id of [late.id, earlier.id]) {
      await review(id, { decision: 'REJECTED', note: 'Provë' }).expect(200);
    }
  });

  it('9 · opening again judges again: a clean report becomes vendi-flagged after another approval', async () => {
    const waiting = await send([{ step: 'F10.1', qty: 1, units: ['INV-06'] }]);
    expect(await check(waiting.id, 'vendi')).toMatchObject({ level: 'ok' });
    const other = await send([{ step: 'F10.1', qty: 1, units: ['INV-06'] }]);
    await review(other.id, { decision: 'APPROVED' }).expect(200);
    await t
      .as(assistant)
      .post(`/terreni/reports/${waiting.id}/open`)
      .expect(200);
    expect(await check(waiting.id, 'vendi')).toMatchObject({
      level: 'warn',
      message: `INV-06 (8.10.1) është pranuar më parë te raporti nr. ${await reportNo(other.id)}.`,
    });
    await review(waiting.id, {
      decision: 'REJECTED',
      note: 'E dyfishtë',
    }).expect(200);
  });

  it('10 · accepted 2 of 3 moves the phase by 2, keeps both numbers and the reason', async () => {
    const r = await send([
      { step: 'F10.1', qty: 3, units: ['INV-07', 'INV-08', 'INV-09'] },
    ]);
    const before = await done('F10.1');
    await review(r.id, {
      decision: 'APPROVED',
      corrections: [
        {
          lineId: r.lines[0]!.id,
          qtyAccepted: 2,
          units: ['INV-08', 'INV-09'],
          reason: 'INV-07 nuk ishte lidhur.',
        },
      ],
    }).expect(200);
    expect(await done('F10.1')).toBe(before + 2);
    const line = await t.prisma.terreniReportLine.findUniqueOrThrow({
      where: { id: r.lines[0]!.id },
    });
    expect(Number(line.qtyDelta)).toBe(3);
    expect(Number(line.qtyAccepted)).toBe(2);
    expect(line.correctionReason).toBe('INV-07 nuk ishte lidhur.');
    expect(line.acceptedUnitLabels).toEqual(['INV-08', 'INV-09']);
    const audited = await t.prisma.terreniAudit.findFirst({
      where: { action: 'report.corrected', rowId: String(r.lines[0]!.id) },
    });
    expect(audited).toMatchObject({
      before: expect.objectContaining({ qtyDelta: 3 }),
      after: expect.objectContaining({
        qtyAccepted: 2,
        reason: 'INV-07 nuk ishte lidhur.',
      }),
    });
    const sheet = (await t.as(engineer).get(`/terreni/reports/${r.id}/sheet`))
      .body;
    expect(sheet.statusLabel).toBe('miratuar_me_korrigjim');
    expect(
      sheet.steps.find((s: { code: string }) => s.code === 'F10.1'),
    ).toMatchObject({
      reported: 3,
      accepted: 2,
      correctionReason: 'INV-07 nuk ishte lidhur.',
    });
    // INV-07 was not accepted; INV-08 was.
    const next = await send([
      { step: 'F10.1', qty: 2, units: ['INV-07', 'INV-08'] },
    ]);
    expect((await check(next.id, 'vendi')).detail).toMatchObject({
      repeated: [{ stepCode: 'F10.1', units: ['INV-08'] }],
    });
    await review(next.id, { decision: 'REJECTED', note: 'Provë' }).expect(200);
  });

  it('11 · refuses an accepted quantity above the reported one or below zero', async () => {
    const r = await send([
      { step: 'F10.1', qty: 2, units: ['INV-10', 'INV-11'] },
    ]);
    const lineId = r.lines[0]!.id;
    const correction = (extra: object) => ({
      decision: 'APPROVED',
      corrections: [{ lineId, qtyAccepted: 1, reason: 'Arsye', ...extra }],
    });
    const above = await review(r.id, correction({ qtyAccepted: 3 })).expect(
      400,
    );
    expect(above.body.message).toContain('nuk mund të jetë më e madhe');
    await review(r.id, correction({ qtyAccepted: -1 })).expect(400);
    await review(r.id, correction({ reason: '' })).expect(400);
    await review(r.id, correction({ units: ['INV-01'] })).expect(400);
    await review(r.id, {
      ...correction({}),
      decision: 'REJECTED',
      note: 'x',
    }).expect(400);
    const row = await t.prisma.terreniReport.findUniqueOrThrow({
      where: { id: r.id },
      include: { lines: true },
    });
    expect(row.status).toBe('SENT');
    expect(row.lines[0]!.qtyAccepted).toBeNull();
    await review(r.id, { decision: 'REJECTED', note: 'Provë' }).expect(200);
  });

  it('12 · a return applies nothing and notifies; the correction supersedes it and the old one still opens', async () => {
    const r = await send([{ step: 'F10.1', qty: 1, units: ['INV-12'] }]);
    const before = await done('F10.1');
    await review(r.id, {
      decision: 'REJECTED',
      note: 'Mungon fotoja e INV-12.',
    }).expect(200);
    expect(await done('F10.1')).toBe(before);
    const bell = await t.as(reporter).get('/notifications').expect(200);
    expect(bell.body.items[0]).toMatchObject({
      type: 'TERRENI_REPORT_REJECTED',
      title: expect.stringContaining('u kthye për korrigjim'),
      body: 'Mungon fotoja e INV-12.',
    });
    const fix = await send([{ step: 'F10.1', qty: 1, units: ['INV-12'] }], {
      supersedes: r.id,
    });
    // Only once, and only a returned report.
    await send([{ step: 'F10.1', qty: 1, units: ['INV-12'] }], {
      supersedes: r.id,
      expect: 409,
    });
    const approved = await send([{ step: 'F10.1', qty: 1, units: ['INV-13'] }]);
    await review(approved.id, { decision: 'APPROVED' }).expect(200);
    await send([{ step: 'F10.1', qty: 1, units: ['INV-13'] }], {
      supersedes: approved.id,
      expect: 400,
    });
    const old = (await t.as(engineer).get(`/terreni/reports/${r.id}/sheet`))
      .body;
    expect(old).toMatchObject({
      statusLabel: 'zevendesuar',
      supersededBy: { id: fix.id },
    });
    await review(fix.id, { decision: 'REJECTED', note: 'Provë' }).expect(200);
  });

  it('13 · deciding twice applies once and returns the first decision', async () => {
    const r = await send([{ step: 'F10.1', qty: 1, units: ['INV-10'] }]);
    const before = await done('F10.1');
    const first = await review(r.id, { decision: 'APPROVED' }).expect(200);
    const second = await review(r.id, { decision: 'APPROVED' }).expect(200);
    const third = await review(r.id, {
      decision: 'REJECTED',
      note: 'Vonë',
    }).expect(200);
    expect(await done('F10.1')).toBe(before + 1);
    expect(second.body.report.status).toBe('APPROVED');
    expect(third.body.report.status).toBe('APPROVED');
    expect(third.body.report.reviewedAt).toBe(first.body.report.reviewedAt);
    expect(
      await t.prisma.terreniAudit.count({
        where: { action: 'report.approved', rowId: r.id },
      }),
    ).toBe(1);
    // Flag off: as before, a second decision is refused.
    process.env.TERRENI_RAPORTI_V2 = 'false';
    try {
      await review(r.id, { decision: 'APPROVED' }).expect(409);
    } finally {
      process.env.TERRENI_RAPORTI_V2 = 'true';
    }
  });

  it('14 · a decided report cannot be changed by anyone', async () => {
    const r = await send([{ step: 'F10.1', qty: 1, units: ['INV-11'] }]);
    await review(r.id, { decision: 'APPROVED' }).expect(200);
    const snapshot = await t.prisma.terreniReport.findUniqueOrThrow({
      where: { id: r.id },
      include: { lines: true, photos: true },
    });
    // A later correction, a photo, another decision: nothing moves.
    await review(r.id, {
      decision: 'APPROVED',
      corrections: [
        { lineId: r.lines[0]!.id, qtyAccepted: 0, reason: 'Ndryshim' },
      ],
    }).expect(200);
    await review(r.id, { decision: 'REJECTED', note: 'x' }, assistant).expect(
      200,
    );
    const upload = await t
      .as(reporter)
      .putUpload(`/terreni/my/reports/${r.id}/photos/p1`, 'photo', {
        buffer: PNG,
        name: 'p1.png',
      });
    expect(upload.status).toBeGreaterThanOrEqual(400);
    const after = await t.prisma.terreniReport.findUniqueOrThrow({
      where: { id: r.id },
      include: { lines: true, photos: true },
    });
    expect(after.status).toBe('APPROVED');
    expect(after.reviewedAt).toEqual(snapshot.reviewedAt);
    expect(after.lines).toEqual(snapshot.lines);
    expect(after.photos).toEqual(snapshot.photos);
  });

  it('refuses corrections while the flag is off', async () => {
    const r = await send([{ step: 'F10.1', qty: 1, units: ['INV-12'] }]);
    process.env.TERRENI_RAPORTI_V2 = 'false';
    try {
      const res = await review(r.id, {
        decision: 'APPROVED',
        corrections: [{ lineId: r.lines[0]!.id, qtyAccepted: 0, reason: 'x' }],
      }).expect(400);
      expect(res.body.message).toBe(
        'Korrigjimi i sasive nuk është i hapur ende.',
      );
    } finally {
      process.env.TERRENI_RAPORTI_V2 = 'true';
    }
    await review(r.id, { decision: 'REJECTED', note: 'Provë' }).expect(200);
  });
  it('step 4 · the queue: three headings, the oldest first in each, a reason per row', async () => {
    // At 09:00 and 10:00 of the work day, so "koha" is on time whatever
    // hour the test runs.
    const at = (hhmm: string) => new Date(`${today()}T${hhmm}:00+01:00`);
    const ready2 = await send([{ step: 'F10.1', qty: 1, units: ['INV-04'] }]);
    const ready1 = await send([{ step: 'F10.1', qty: 1, units: ['INV-05'] }]);
    const big = await send([{ step: 'F10.1', qty: 20 }]);
    const stops = await send([{ step: 'F10.1', qty: 1, units: ['INV-07'] }]);
    const times: [string, string][] = [
      [ready2.id, '10:00'],
      [ready1.id, '09:00'],
      [big.id, '09:30'],
      [stops.id, '10:30'],
    ];
    for (const [id, hhmm] of times) {
      await t.prisma.terreniReport.update({
        where: { id },
        data: {
          submittedAt: at(hhmm),
          ...(id === stops.id
            ? { problemLevel: 'BLOCKING', hasProblem: true }
            : {}),
        },
      });
      await t.as(engineer).post(`/terreni/reports/${id}/open`).expect(200);
    }
    const mine = new Set(times.map(([id]) => id));
    const queue = (
      await t.as(engineer).get('/terreni/review-queue').expect(200)
    ).body as {
      items: {
        report: { id: string };
        group: string;
        reason: string;
        reasonTone: string;
      }[];
    };
    const rows = queue.items.filter((i) => mine.has(i.report.id));
    expect(
      rows.map((r) => [r.report.id, r.group, r.reason, r.reasonTone]),
    ).toEqual([
      [stops.id, 'ndalon', 'Problem që ndalon punën', 'bad'],
      [big.id, 'shiko', '1 pikë ndalon miratimin', 'warn'],
      [ready1.id, 'gati', 'Të 6 kontrollet në rregull', 'good'],
      [ready2.id, 'gati', 'Të 6 kontrollet në rregull', 'good'],
    ]);
    // Flag off: the queue as before, newest first, without headings.
    process.env.TERRENI_RAPORTI_V2 = 'false';
    try {
      const old = (
        await t.as(engineer).get('/terreni/review-queue').expect(200)
      ).body as { items: { report: { id: string }; group?: string }[] };
      const oldRows = old.items.filter((i) => mine.has(i.report.id));
      expect(oldRows.map((r) => r.report.id)).toEqual([
        stops.id,
        ready2.id,
        big.id,
        ready1.id,
      ]);
      expect(oldRows.every((r) => r.group === undefined)).toBe(true);
    } finally {
      process.env.TERRENI_RAPORTI_V2 = 'true';
    }
    for (const [id] of times) {
      await review(id, { decision: 'REJECTED', note: 'Provë' }).expect(200);
    }
  });
});

// Step 5: "Arkivi i raporteve" (SPEC §6.3, §8 tests 15–17) on a fixed past
// work day no other test uses.
describe('Terreni raporti v2 · archive (real database)', () => {
  let t: TestApp;
  let engineer: number;
  let logistics: number;
  let finance: number;
  let reporter: number;
  const projects: number[] = [];
  const flagBefore = process.env.TERRENI_RAPORTI_V2;
  const DAY = '2026-03-10';
  const NEXT = '2026-03-11';
  const ids: Record<string, string> = {};
  const numbers: Record<string, number> = {};

  const groundProject = async () => {
    const id = (await t.fixtures.project()).id;
    projects.push(id);
    await t.prisma.project.update({
      where: { id },
      data: { mountType: MountType.TOKE },
    });
    await t
      .as(engineer)
      .post(`/terreni/projects/${id}/blueprint`, {
        quantities: { tabela: 4, pila: 28, panele: 208, invertere: 13 },
        blocks: [{ id: 'A', tables: 4 }],
      })
      .expect(200);
    const phase = await t.prisma.terreniPhase.findUniqueOrThrow({
      where: { projectId_code: { projectId: id, code: 'F10' } },
      include: { steps: true },
    });
    return { id, phase };
  };

  beforeAll(async () => {
    process.env.TERRENI_RAPORTI_V2 = 'true';
    t = await startTestApp();
    await seedTerreniBlueprint(t.prisma);
    engineer = (await t.fixtures.user(StockRole.REQUESTER)).id;
    await t.prisma.user.update({
      where: { id: engineer },
      data: { terreniRole: TerreniRole.INXHINIER },
    });
    logistics = (await t.fixtures.user(StockRole.MANAGER)).id;
    finance = (await t.fixtures.user(StockRole.VIEWER)).id;
    reporter = (await t.fixtures.user(StockRole.VIEWER)).id;
    await t.prisma.user.update({
      where: { id: reporter },
      data: { kind: UserKind.FIELD_WORKER, phone: `+38349${reporter}000` },
    });

    const a = await groundProject();
    const b = await groundProject();
    const c = (await t.fixtures.project()).id;
    projects.push(c);
    await t.prisma.terreniMember.create({
      data: { projectId: a.id, userId: reporter, role: 'RAPORTUES' },
    });
    const ac = a.phase.steps.find((s) => s.code === 'F10.1')!.id;
    const mk = async (
      key: string,
      projectId: number,
      phaseId: number,
      date: string,
      at: string,
      data: Partial<Prisma.TerreniReportUncheckedCreateInput>,
      lines: { stepId: number; qty: number; accepted?: number }[] = [],
    ) => {
      const id = randomUUID();
      await t.prisma.terreniReport.create({
        data: {
          id,
          clientId: `it:${id}`,
          projectId,
          projectPhaseId: phaseId,
          reporterId: reporter,
          reportDate: new Date(`${date}T00:00:00Z`),
          submittedAt: new Date(`${date}T${at}:00+01:00`),
          ...data,
          lines: {
            create: lines.map((l) => ({
              projectStepId: l.stepId,
              qtyDelta: l.qty,
              qtyAccepted: l.accepted ?? null,
            })),
          },
        },
      });
      ids[key] = id;
      numbers[key] = (
        await t.prisma.terreniReport.findUniqueOrThrow({ where: { id } })
      ).reportNo!;
    };
    // Project A on DAY: approved, approved with a correction, returned,
    // waiting with a problem; one approved on NEXT.
    await mk(
      'approved',
      a.id,
      a.phase.id,
      DAY,
      '09:10',
      {
        status: 'APPROVED',
        reviewedAt: new Date(),
        reviewedById: engineer,
        note: 'U lidhën kabllot AC.',
      },
      [{ stepId: ac, qty: 2 }],
    );
    await mk(
      'corrected',
      a.id,
      a.phase.id,
      DAY,
      '11:30',
      {
        status: 'APPROVED',
        reviewedAt: new Date(),
        reviewedById: engineer,
        note: 'Te INV-09 mungon një kapak i kanalit.',
      },
      [{ stepId: ac, qty: 3, accepted: 2 }],
    );
    await mk(
      'returned',
      a.id,
      a.phase.id,
      DAY,
      '13:00',
      {
        status: 'REJECTED',
        reviewedAt: new Date(),
        reviewedById: engineer,
        reviewNote: 'Mungon fotoja.',
        note: 'Kapak i ri në kanal.',
      },
      [{ stepId: ac, qty: 1 }],
    );
    await mk(
      'waiting',
      a.id,
      a.phase.id,
      DAY,
      '16:20',
      {
        problemLevel: 'BLOCKING',
        hasProblem: true,
        problemText: 'Kablli AC i dëmtuar.',
      },
      [{ stepId: ac, qty: 1 }],
    );
    await mk(
      'nextDay',
      a.id,
      a.phase.id,
      NEXT,
      '10:00',
      {
        status: 'APPROVED',
        reviewedAt: new Date(),
        reviewedById: engineer,
      },
      [{ stepId: ac, qty: 1 }],
    );
    // Project B on DAY: a day without work.
    await mk('noWork', b.id, b.phase.id, DAY, '08:10', {
      isNoWork: true,
      noWorkReason: 'SHI',
      note: 'Shi gjithë ditën.',
    });
    // Project C on DAY: the 17:00 reminder went out, nothing was sent.
    await t.prisma.terreniAudit.create({
      data: {
        projectId: c,
        tableName: 'Project',
        rowId: `${c}:${DAY}`,
        action: 'reminder.sent',
        after: { day: DAY, recipients: [], phases: ['8.3'] },
      },
    });
  });
  afterAll(async () => {
    for (const id of projects) {
      await t.prisma.project.delete({ where: { id } });
    }
    if (flagBefore === undefined) delete process.env.TERRENI_RAPORTI_V2;
    else process.env.TERRENI_RAPORTI_V2 = flagBefore;
    await t.app.close();
  });

  it('15 · a day: reports grouped by project, then the two that did not report, one as a day without work', async () => {
    const day = (
      await t.as(engineer).get(`/terreni/archive/day?date=${DAY}`).expect(200)
    ).body;
    expect(day.counters).toEqual({
      reports: 4,
      projects: 1,
      approved: 2,
      returned: 1,
      waiting: 1,
      missing: 2,
    });
    expect(day.projects).toHaveLength(1);
    const [a] = day.projects;
    expect(a.id).toBe(projects[0]);
    // Newest sent first, each with how it was decided.
    expect(
      a.reports.map((r: { id: string; statusLabel: string }) => [
        r.id,
        r.statusLabel,
      ]),
    ).toEqual([
      [ids.waiting, 'per_shqyrtim'],
      [ids.returned, 'kthyer'],
      [ids.corrected, 'miratuar_me_korrigjim'],
      [ids.approved, 'miratuar'],
    ]);
    expect(
      a.reports.find((r: { id: string }) => r.id === ids.corrected),
    ).toMatchObject({ correction: 'pranoi 2 nga 3 inverterë' });
    expect(day.missing).toEqual([
      expect.objectContaining({
        projectId: projects[1],
        kind: 'pa_pune',
        report: expect.objectContaining({
          id: ids.noWork,
          noWorkReason: 'shi',
          note: 'Shi gjithë ditën.',
        }),
      }),
      expect.objectContaining({
        projectId: projects[2],
        kind: 'pa_raport',
        report: null,
        phases: ['8.3'],
      }),
    ]);
  });

  it('16 · the month: a count per day and a dot where something was returned or had a problem', async () => {
    const month = (
      await t
        .as(engineer)
        .get('/terreni/archive/month?month=2026-03')
        .expect(200)
    ).body;
    expect(month.days).toEqual([
      { date: DAY, reports: 4, flagged: true },
      { date: NEXT, reports: 1, flagged: false },
    ]);
    await t
      .as(engineer)
      .get('/terreni/archive/month?month=2026-13')
      .expect(400);
  });

  it('17 · search by number and by words of the note', async () => {
    const byNo = (
      await t
        .as(engineer)
        .get(
          `/terreni/archive/search?q=${encodeURIComponent(`nr. ${numbers.corrected}`)}`,
        )
        .expect(200)
    ).body;
    expect(byNo.rows.map((r: { id: string }) => r.id)).toContain(ids.corrected);
    expect(
      byNo.rows.every(
        (r: { reportNo: number }) => r.reportNo === numbers.corrected,
      ),
    ).toBe(true);
    const byWords = (
      await t
        .as(engineer)
        .get(`/terreni/archive/search?q=${encodeURIComponent('KAPAK kanalit')}`)
        .expect(200)
    ).body;
    const mine = byWords.rows
      .map((r: { id: string }) => r.id)
      .filter((id: string) => Object.values(ids).includes(id));
    // Both words: "Te INV-09 mungon një kapak i kanalit" — not "Kapak i ri".
    expect(mine).toEqual([ids.corrected]);
    await t.as(engineer).get('/terreni/archive/search?q=a').expect(400);
  });

  it('opens to reviewers and logistics, not to a reporter or finance; 404 with the flag off', async () => {
    const path = `/terreni/archive/day?date=${DAY}`;
    await t.as(logistics).get(path).expect(200);
    await t.as(reporter).get(path).expect(403);
    await t.as(finance).get(path).expect(403);
    await t
      .as(engineer)
      .get('/terreni/archive/day?date=2026-02-30')
      .expect(400);
    process.env.TERRENI_RAPORTI_V2 = 'false';
    try {
      await t.as(engineer).get(path).expect(404);
    } finally {
      process.env.TERRENI_RAPORTI_V2 = 'true';
    }
  });
});

describe('Terreni raporti v2 · step 6 · the form (real database)', () => {
  let t: TestApp;
  let engineer: number;
  let reporter: number;
  let project: number;
  const flagBefore = process.env.TERRENI_RAPORTI_V2;
  const PNG = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.alloc(64, 1),
  ]);
  const today = () =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Belgrade' }).format(
      new Date(),
    );

  /** What the v2 form posts. */
  const body = (over: Record<string, unknown> = {}) => {
    const id = randomUUID();
    return {
      id,
      clientId: `form:${id}`,
      phaseCode: 'F10',
      reportDate: today(),
      note: null,
      crewCount: 6,
      problemLevel: 'none',
      lines: [] as object[],
      photos: [] as object[],
      ...over,
    };
  };
  const post = (b: object, expect: number) =>
    t.as(reporter).post('/terreni/my/reports', b).expect(expect);
  const upload = async (id: string, n: number) => {
    for (let i = 1; i <= n; i++) {
      await t
        .as(reporter)
        .putUpload(`/terreni/my/reports/${id}/photos/p${i}`, 'photo', {
          buffer: PNG,
          name: `p${i}.png`,
        })
        .expect(200);
    }
  };
  const doneQty = async (code: string) =>
    Number(
      (
        await t.prisma.terreniStep.findFirstOrThrow({
          where: { projectPhase: { projectId: project }, code },
        })
      ).doneQty,
    );

  beforeAll(async () => {
    process.env.TERRENI_RAPORTI_V2 = 'true';
    t = await startTestApp();
    await seedTerreniBlueprint(t.prisma);
    engineer = (await t.fixtures.user(StockRole.REQUESTER)).id;
    await t.prisma.user.update({
      where: { id: engineer },
      data: { terreniRole: TerreniRole.INXHINIER },
    });
    project = (await t.fixtures.project()).id;
    await t.prisma.project.update({
      where: { id: project },
      data: { mountType: MountType.TOKE },
    });
    await t
      .as(engineer)
      .post(`/terreni/projects/${project}/blueprint`, {
        quantities: { tabela: 4, pila: 28, panele: 208, invertere: 13 },
        blocks: [{ id: 'A', tables: 4 }],
      })
      .expect(200);
    await t.prisma.terreniPhase.updateMany({
      where: { projectId: project, code: { in: ['P6', 'P7'] } },
      data: { status: 'KRYER' },
    });
    reporter = (await t.fixtures.user(StockRole.VIEWER)).id;
    await t.prisma.user.update({
      where: { id: reporter },
      data: { kind: UserKind.FIELD_WORKER, phone: `+38345${reporter}000` },
    });
    await t.prisma.terreniMember.create({
      data: { projectId: project, userId: reporter, role: 'RAPORTUES' },
    });
  });
  afterAll(async () => {
    await t.prisma.project.delete({ where: { id: project } });
    if (flagBefore === undefined) delete process.env.TERRENI_RAPORTI_V2;
    else process.env.TERRENI_RAPORTI_V2 = flagBefore;
    await t.app.close();
  });

  it('the phone gets the unit grids with the phase cards (offline too)', async () => {
    const ctx = (await t.as(reporter).get('/terreni/my/context').expect(200))
      .body;
    const f10 = ctx.reportablePhases.find(
      (c: { phase: { code: string } }) => c.phase.code === 'F10',
    );
    expect(f10.units['F10.1']).toMatchObject({
      kind: 'inverter',
      noun: 'inverterë',
      accepted: [],
    });
    expect(f10.units['F10.1'].labels).toHaveLength(13);
    // the office form reads the same grids
    const grids = (
      await t
        .as(engineer)
        .get(`/terreni/projects/${project}/form-units`)
        .expect(200)
    ).body;
    expect(grids.F10['F10.2'].labels[0]).toBe('INV-01');
  });

  it('18 · an accepted unit cannot be sent again; the quantity is the taps', async () => {
    const first = body({
      lines: [
        { stepCode: 'F10.1', qtyDelta: 2, unitLabels: ['INV-01', 'INV-02'] },
      ],
      photos: [{ clientPhotoId: 'p1', stepCode: 'F10.1' }],
    });
    await post(first, 201);
    await upload(first.id, 1);
    await t
      .as(engineer)
      .post(`/terreni/reports/${first.id}/review`, { decision: 'APPROVED' })
      .expect(200);
    expect(await doneQty('F10.1')).toBe(2);

    // the grid now shows them done
    const ctx = (await t.as(reporter).get('/terreni/my/context').expect(200))
      .body;
    const f10 = ctx.reportablePhases.find(
      (c: { phase: { code: string } }) => c.phase.code === 'F10',
    );
    expect(f10.units['F10.1'].accepted).toEqual(['INV-01', 'INV-02']);

    // INV-02 named again (an offline phone with an older grid) is taken,
    // and check "vendi" names the report that accepted it
    const again = body({
      lines: [
        { stepCode: 'F10.1', qtyDelta: 2, unitLabels: ['INV-02', 'INV-03'] },
      ],
      photos: [{ clientPhotoId: 'p1', stepCode: 'F10.1' }],
    });
    await post(again, 201);
    const checks = (
      await t.prisma.terreniReport.findUniqueOrThrow({
        where: { id: again.id },
      })
    ).autoChecks as { code: string; level: string; message: string }[];
    expect(checks.find((c) => c.code === 'vendi')).toMatchObject({
      level: 'warn',
    });
    expect(checks.find((c) => c.code === 'vendi')!.message).toContain('INV-02');
    await t
      .as(engineer)
      .post(`/terreni/reports/${again.id}/review`, {
        decision: 'REJECTED',
        note: 'Provë',
      })
      .expect(200);
    // a quantity that is not the taps is refused
    const wrong = await post(
      body({
        lines: [{ stepCode: 'F10.1', qtyDelta: 5, unitLabels: ['INV-03'] }],
        photos: [{ clientPhotoId: 'p1', stepCode: 'F10.1' }],
      }),
      400,
    );
    expect(wrong.body.message).toContain('numërohet nga njësitë e prekura (1)');
    // an unknown unit is refused
    await post(
      body({
        lines: [{ stepCode: 'F10.1', qtyDelta: 1, unitLabels: ['INV-14'] }],
        photos: [{ clientPhotoId: 'p1', stepCode: 'F10.1' }],
      }),
      400,
    );
    expect(await doneQty('F10.1')).toBe(2);
  });

  it('19 · the same report sent twice (offline retry) is stored once', async () => {
    const b = body({
      lines: [{ stepCode: 'F10.2', qtyDelta: 1, unitLabels: ['INV-05'] }],
      photos: [{ clientPhotoId: 'p1', stepCode: 'F10.2' }],
    });
    const one = (await post(b, 201)).body;
    const two = (await post(b, 201)).body;
    expect(one.created).toBe(true);
    expect(two).toMatchObject({ created: false, reportId: one.reportId });
    expect(
      await t.prisma.terreniReport.count({
        where: { reporterId: reporter, clientId: b.clientId },
      }),
    ).toBe(1);
    await t
      .as(engineer)
      .post(`/terreni/reports/${b.id}/review`, {
        decision: 'REJECTED',
        note: 'Provë',
      })
      .expect(200);
  });

  it('20 · a day without work: no lines, leaves the "Pa raport" list, moves nothing', async () => {
    const before = await doneQty('F10.1');
    // lines or photos with a no-work day, or no reason, are refused
    await post(
      body({
        isNoWork: true,
        noWorkReason: 'shi',
        lines: [{ stepCode: 'F10.1', qtyDelta: 1, unitLabels: ['INV-09'] }],
      }),
      400,
    );
    await post(body({ isNoWork: true }), 400);

    const day = body({
      isNoWork: true,
      noWorkReason: 'shi',
      note: 'Shi gjithë ditën.',
      crewCount: 0,
    });
    await post(day, 201);
    const row = await t.prisma.terreniReport.findUniqueOrThrow({
      where: { id: day.id },
      include: { lines: true },
    });
    expect(row).toMatchObject({
      isNoWork: true,
      noWorkReason: 'SHI',
      crewCount: 0,
    });
    expect(row.lines).toHaveLength(0);

    // the archive keeps it as a day without work; the project is not "Pa raport"
    const archive = (
      await t
        .as(engineer)
        .get(`/terreni/archive/day?date=${today()}`)
        .expect(200)
    ).body;
    const rows = [
      ...archive.projects.flatMap((p: { reports: object[] }) => p.reports),
      ...archive.missing.map((m: { report: object | null }) => m.report),
    ].filter(Boolean) as { id: string; isNoWork: boolean }[];
    expect(rows.find((r) => r.id === day.id)).toMatchObject({ isNoWork: true });
    expect(
      archive.missing.some(
        (m: { projectId: number; kind: string }) =>
          m.projectId === project && m.kind === 'pa_raport',
      ),
    ).toBe(false);

    // approved, it moves no progress
    await t
      .as(engineer)
      .post(`/terreni/reports/${day.id}/review`, { decision: 'APPROVED' })
      .expect((r) => {
        if (r.status !== 200) throw new Error(JSON.stringify(r.body));
      });
    expect(await doneQty('F10.1')).toBe(before);
  });

  it('three problem levels; "Ndalon punën" needs text and a photo and warns at once', async () => {
    const line = [{ stepCode: 'F10.2', qtyDelta: 1, unitLabels: ['INV-06'] }];
    const noText = await post(
      body({
        problemLevel: 'blocking',
        lines: line,
        photos: [{ clientPhotoId: 'p1', stepCode: 'F10.2' }],
      }),
      400,
    );
    expect(noText.body.message).toBe('Shkruani çfarë e ndalon punën.');
    const noPhoto = await post(
      body({
        problemLevel: 'blocking',
        problemText: 'Mungon kablli',
        lines: line,
      }),
      400,
    );
    expect(noPhoto.body.message).toBe(
      'Shtoni një foto të problemit që ndalon punën.',
    );

    const blocking = body({
      problemLevel: 'blocking',
      problemText: 'Mungon kablli AC për INV-06.',
      lines: line,
      photos: [{ clientPhotoId: 'p1', stepCode: 'F10.2' }],
    });
    await post(blocking, 201);
    const row = await t.prisma.terreniReport.findUniqueOrThrow({
      where: { id: blocking.id },
    });
    expect(row).toMatchObject({
      problemLevel: 'BLOCKING',
      hasProblem: true,
      crewCount: 6,
    });
    const told = await t.prisma.notification.findFirst({
      where: { userId: engineer, type: 'TERRENI_PROBLEM_BLOCKING' },
      orderBy: { id: 'desc' },
    });
    expect(told?.link).toBe(`/terreni/shqyrtim/${blocking.id}`);

    const note = body({
      problemLevel: 'note',
      problemText: 'Kapaku i kanalit mungon.',
      lines: [{ stepCode: 'F10.2', qtyDelta: 1, unitLabels: ['INV-07'] }],
      photos: [{ clientPhotoId: 'p1', stepCode: 'F10.2' }],
    });
    await post(note, 201);
    expect(
      await t.prisma.terreniReport.findUniqueOrThrow({
        where: { id: note.id },
      }),
    ).toMatchObject({ problemLevel: 'NOTE', hasProblem: true });

    // leave nothing waiting
    for (const id of [blocking.id, note.id]) {
      await t
        .as(engineer)
        .post(`/terreni/reports/${id}/review`, {
          decision: 'REJECTED',
          note: 'Provë',
        })
        .expect(200);
    }
  });

  it('with the flag off the new fields are ignored and the endpoint is hidden', async () => {
    process.env.TERRENI_RAPORTI_V2 = 'false';
    try {
      await t
        .as(engineer)
        .get(`/terreni/projects/${project}/form-units`)
        .expect(404);
      const old = body({
        crewCount: 9,
        problemLevel: 'blocking',
        isNoWork: true,
        lines: [{ stepCode: 'F10.2', qtyDelta: 1 }],
        photos: [{ clientPhotoId: 'p1', stepCode: 'F10.2' }],
      });
      await post(old, 201);
      const row = await t.prisma.terreniReport.findUniqueOrThrow({
        where: { id: old.id },
      });
      expect(row).toMatchObject({
        crewCount: null,
        isNoWork: false,
        problemLevel: 'NONE',
      });
      await t
        .as(engineer)
        .post(`/terreni/reports/${old.id}/review`, {
          decision: 'REJECTED',
          note: 'Provë',
        })
        .expect(200);
    } finally {
      process.env.TERRENI_RAPORTI_V2 = 'true';
    }
  });
});

describe('Terreni raporti v2 · step 7 · reporter home and PDF (real database)', () => {
  let t: TestApp;
  let engineer: number;
  let reporter: number;
  let other: number;
  let project: number;
  const flagBefore = process.env.TERRENI_RAPORTI_V2;
  const PNG = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.alloc(64, 1),
  ]);
  const today = () =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Belgrade' }).format(
      new Date(),
    );
  const body = (over: Record<string, unknown> = {}) => {
    const id = randomUUID();
    return {
      id,
      clientId: `home:${id}`,
      phaseCode: 'F10',
      reportDate: today(),
      note: null,
      crewCount: 4,
      problemLevel: 'none',
      lines: [] as object[],
      photos: [{ clientPhotoId: 'p1', takenAt: null, stepCode: 'F10.1' }],
      ...over,
    };
  };
  const send = async (as: number, over: Record<string, unknown> = {}) => {
    const b = body({
      lines: [
        {
          stepCode: 'F10.1',
          qtyDelta: 1,
          checkDone: false,
          unitLabels: ['INV-05'],
        },
      ],
      ...over,
    });
    await t.as(as).post('/terreni/my/reports', b).expect(201);
    await t
      .as(as)
      .putUpload(`/terreni/my/reports/${b.id}/photos/p1`, 'photo', {
        buffer: PNG,
        name: 'p1.png',
      })
      .expect(200);
    return b.id;
  };
  const reject = (id: string) =>
    t
      .as(engineer)
      .post(`/terreni/reports/${id}/review`, {
        decision: 'REJECTED',
        note: 'Dërgo një foto nga afër.',
      })
      .expect(200);
  const context = async (as = reporter) =>
    (await t.as(as).get('/terreni/my/context').expect(200)).body;

  beforeAll(async () => {
    process.env.TERRENI_RAPORTI_V2 = 'true';
    t = await startTestApp();
    await seedTerreniBlueprint(t.prisma);
    engineer = (await t.fixtures.user(StockRole.REQUESTER)).id;
    await t.prisma.user.update({
      where: { id: engineer },
      data: { terreniRole: TerreniRole.INXHINIER },
    });
    project = (await t.fixtures.project()).id;
    await t.prisma.project.update({
      where: { id: project },
      data: { mountType: MountType.TOKE },
    });
    await t
      .as(engineer)
      .post(`/terreni/projects/${project}/blueprint`, {
        quantities: { tabela: 4, pila: 28, panele: 208, invertere: 13 },
        blocks: [{ id: 'A', tables: 4 }],
      })
      .expect(200);
    await t.prisma.terreniPhase.updateMany({
      where: { projectId: project, code: { in: ['P6', 'P7'] } },
      data: { status: 'KRYER' },
    });
    for (const n of [0, 1]) {
      const id = (await t.fixtures.user(StockRole.VIEWER)).id;
      await t.prisma.user.update({
        where: { id },
        data: { kind: UserKind.FIELD_WORKER, phone: `+38346${id}00${n}` },
      });
      await t.prisma.terreniMember.create({
        data: { projectId: project, userId: id, role: 'RAPORTUES' },
      });
      if (n === 0) reporter = id;
      else other = id;
    }
  });
  afterAll(async () => {
    await t.prisma.terreniReport.deleteMany({
      where: { projectId: project, supersedesReportId: { not: null } },
    });
    await t.prisma.project.delete({ where: { id: project } });
    if (flagBefore === undefined) delete process.env.TERRENI_RAPORTI_V2;
    else process.env.TERRENI_RAPORTI_V2 = flagBefore;
    await t.app.close();
  });

  it('"Duhet korrigjuar": my returned reports until a correction replaces them', async () => {
    expect((await context()).raportiV2).toBe(true);
    expect((await context()).toCorrect).toEqual([]);
    const first = await send(reporter);
    await reject(first);
    const ctx = await context();
    expect(ctx.toCorrect.map((r: { id: string }) => r.id)).toEqual([first]);
    expect(ctx.toCorrect[0].reviewNote).toBe('Dërgo një foto nga afër.');
    // another reporter does not see it
    expect((await context(other)).toCorrect).toEqual([]);
    // nor may he correct it
    await t
      .as(other)
      .post('/terreni/my/reports', body({ supersedesReportId: first }))
      .expect(403);
    // my correction replaces it, and it leaves the list
    const second = await send(reporter, { supersedesReportId: first });
    const row = await t.prisma.terreniReport.findUniqueOrThrow({
      where: { id: second },
    });
    expect(row.supersedesReportId).toBe(first);
    expect((await context()).toCorrect).toEqual([]);
  });

  it('PDF: one report and one day, for reviewers only', async () => {
    const id = await send(reporter);
    const res = await t
      .as(engineer)
      .get(`/terreni/reports/${id}/pdf`)
      .buffer(true)
      .expect(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['content-disposition']).toMatch(
      /^attachment; filename="raporti-\d+-.+\.pdf"$/,
    );
    expect(Number(res.headers['content-length'])).toBeGreaterThan(1000);
    // a field reporter never reaches the office routes
    await t.as(reporter).get(`/terreni/reports/${id}/pdf`).expect(403);
    await t
      .as(engineer)
      .get(`/terreni/reports/${randomUUID()}/pdf`)
      .expect(404);

    const day = await t
      .as(engineer)
      .get(`/terreni/archive/day/pdf?date=${today()}`)
      .buffer(true)
      .expect(200);
    expect(day.headers['content-disposition']).toBe(
      `attachment; filename="raportet-${today()}.pdf"`,
    );
    await t.as(engineer).get('/terreni/archive/day/pdf?date=nope').expect(400);
    await t
      .as(reporter)
      .get(`/terreni/archive/day/pdf?date=${today()}`)
      .expect(403);
    // SPEC §7: logistics opens the archive, read only, and exports nothing
    const logistics = (await t.fixtures.user(StockRole.VIEWER)).id;
    await t.prisma.user.update({
      where: { id: logistics },
      data: { terreniRole: TerreniRole.LEXUES },
    });
    await t
      .as(logistics)
      .get(`/terreni/archive/day?date=${today()}`)
      .expect(200);
    await t
      .as(logistics)
      .get(`/terreni/archive/day/pdf?date=${today()}`)
      .expect(403);
    await t.as(logistics).get(`/terreni/reports/${id}/pdf`).expect(403);
  });

  it('an archive day survives a reminder of a project deleted since', async () => {
    const DAY = '2026-03-12';
    await t.prisma.terreniAudit.create({
      data: {
        projectId: 2_000_000_000,
        tableName: 'Project',
        rowId: `2000000000:${DAY}`,
        action: 'reminder.sent',
        after: { phases: ['8.10'] },
      },
    });
    try {
      const res = await t
        .as(engineer)
        .get(`/terreni/archive/day?date=${DAY}`)
        .expect(200);
      expect(
        res.body.missing.some(
          (m: { projectId: number }) => m.projectId === 2_000_000_000,
        ),
      ).toBe(false);
      await t
        .as(engineer)
        .get(`/terreni/archive/day/pdf?date=${DAY}`)
        .expect(200);
    } finally {
      await t.prisma.terreniAudit.deleteMany({
        where: { rowId: `2000000000:${DAY}` },
      });
    }
  });

  it('flag off: no PDF, no "Duhet korrigjuar"', async () => {
    process.env.TERRENI_RAPORTI_V2 = 'false';
    try {
      const ctx = await context();
      expect(ctx.raportiV2).toBeUndefined();
      expect(ctx.toCorrect).toBeUndefined();
      await t
        .as(engineer)
        .get(`/terreni/archive/day/pdf?date=${today()}`)
        .expect(404);
    } finally {
      process.env.TERRENI_RAPORTI_V2 = 'true';
    }
  });
});
