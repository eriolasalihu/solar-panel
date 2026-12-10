import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  TerreniMemberRole,
  TerreniNoWorkReason,
  TerreniProblemLevel,
  TerreniProblemStatus,
  TerreniReportStatus,
  UserKind,
} from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { UrlSigner } from '../../integrations/storage/url-signer';
import {
  fmtQty,
  minPhotosFor,
  panelsPerTable,
  pilesPerTable,
  progressStep,
  projectProgress,
  tablesFromBlocks,
  warnings as softViolations,
  applyLines,
  type ApprovedDelta,
  type EngineTemplate,
  type LineInput,
  type ProjectProgress,
  type ProjectState,
  type Violation,
} from './shared/terreni-progress';
import { PROJECT_TIMEZONE } from './shared/terreni-blueprint';
import {
  applyRoofLines,
  fieldName,
  isFieldCountStep,
  isRoofTemplate,
  stringListLabel,
  type KulmParallelTrack,
  type RoofState,
} from './shared/terreni-kulm';
import type {
  FormUnitSet,
  HartaView,
  NoWorkReasonCode,
  PhotoView,
  ProblemLevelCode,
  ProjectDetail,
  ReportLineView,
  ReportView,
} from './shared/terreni-types';
import {
  acceptedUnits,
  lineUnits,
  unitSetFor,
  type UnitContext,
} from './shared/terreni-units';
import { TERRENI_NOT_MEMBER, TERRENI_OTHER_PROJECT } from './terreni-access';
import {
  blocksOf,
  blueprintSelect,
  blueprintView,
  BlueprintRow,
  iso,
  isoDay,
  memberInclude,
  memberView,
  num,
  person,
  phaseInclude,
  PhaseRow,
  phaseRef,
  phaseView,
  permitView,
  problemInclude,
  problemView,
  projectHeader,
  ProjectRow,
  projectSelect,
  projectStateOf,
  quantitiesOf,
  roofFieldInclude,
  roofStateOf,
  roofView,
  sortedPhases,
  toDbDay,
} from './terreni-state';
import {
  noticeFor,
  TEMPLATE_CODE,
  TerreniTemplateService,
} from './terreni-template.service';
import type { TerreniContext } from './terreni.guard';

export type Db = Prisma.TransactionClient | PrismaService;

export const PROJECT_NOT_FOUND = 'Projekti nuk u gjet';
export const BLUEPRINT_NOT_STARTED =
  'Projekti nuk i ka ende fazat e punës në tokë. Filloni fazat e punës më parë.';
export const PHASE_NOT_FOUND = 'Faza nuk u gjet';

/** Signed photo links are valid one hour (SPEC C-5). */
const PHOTO_URL_TTL_SECONDS = 60 * 60;
export const PHOTO_URL_PURPOSE = 'terreni-photo';

/** Today as an ISO day in the project timezone (Europe/Belgrade). */
export const todayIso = (at = new Date()) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: PROJECT_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at);

/** "2026-11-09" minus 6 days, for the 7-day rate window. */
const daysBefore = (isoDate: string, n: number) => {
  const d = toDbDay(isoDate);
  d.setUTCDate(d.getUTCDate() - n);
  return d;
};

/** A project with its blueprint, phases and the engine's view of them. */
export interface Loaded {
  project: ProjectRow;
  blueprint: BlueprintRow | null;
  /** Sorted by the template's order; empty without a blueprint. */
  phases: PhaseRow[];
  template: EngineTemplate;
  /** The template's code: the blueprint's, else the mount type's, else ground. */
  templateCode: string;
  /** null without a blueprint. */
  state: ProjectState | null;
  /** The fields and strings of a roof project; null on ground projects. */
  roof: RoofState | null;
  today: string;
}

export const reportInclude = {
  project: { select: { title: true } },
  projectPhase: {
    select: {
      id: true,
      code: true,
      templatePhase: {
        select: {
          code: true,
          nr: true,
          shortTitle: true,
          section: true,
          unitCode: true,
          template: { select: { code: true } },
        },
      },
    },
  },
  reporter: {
    select: {
      id: true,
      fullName: true,
      kind: true,
      contractor: { select: { name: true } },
    },
  },
  reviewedBy: person,
  lines: {
    orderBy: { id: 'asc' },
    include: {
      projectStep: {
        select: {
          code: true,
          titleOverride: true,
          templateStep: {
            select: {
              nr: true,
              title: true,
              unitCode: true,
              unitLabel: true,
              kind: true,
            },
          },
        },
      },
    },
  },
  photos: {
    orderBy: { id: 'asc' },
    include: { projectStep: { select: { code: true } } },
  },
  openedBy: person,
} satisfies Prisma.TerreniReportInclude;

export const PROBLEM_LEVEL_CODE: Record<TerreniProblemLevel, ProblemLevelCode> =
  {
    NONE: 'none',
    NOTE: 'note',
    BLOCKING: 'blocking',
  };

export const NO_WORK_REASON_CODE: Record<
  TerreniNoWorkReason,
  NoWorkReasonCode
> = {
  SHI: 'shi',
  MATERIAL: 'material',
  EKIPI: 'ekipi',
  VENDIM: 'vendim',
  TJETER: 'tjeter',
};

export type ReportRow = Prisma.TerreniReportGetPayload<{
  include: typeof reportInclude;
}>;

// Reads the Terreni tables into the engine's state and the contract's
// views. Shared by the projects and the reports services (each write
// re-reads through here inside its own transaction).
@Injectable()
export class TerreniStateService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly template: TerreniTemplateService,
    private readonly signer: UrlSigner,
  ) {}

  // ---------- Loading ----------

  async project(db: Db, projectId: number): Promise<ProjectRow> {
    const project = await db.project.findUnique({
      where: { id: projectId },
      select: projectSelect,
    });
    if (!project) throw new NotFoundException(PROJECT_NOT_FOUND);
    return project;
  }

  async load(db: Db, projectId: number): Promise<Loaded> {
    const [project, blueprint, phases] = await Promise.all([
      this.project(db, projectId),
      db.terreniBlueprint.findUnique({
        where: { projectId },
        select: blueprintSelect,
      }),
      db.terreniPhase.findMany({
        // The owner's own phases (Fazat) stay outside the engine.
        where: { projectId, custom: false },
        include: phaseInclude,
      }),
    ]);
    // The blueprint's own template; before it exists, the mount type's.
    const templateCode =
      blueprint?.template.code ??
      (await this.template.codeFor(project.mountType)) ??
      TEMPLATE_CODE;
    const [template, roofRows] = await Promise.all([
      this.template.engineTemplate(templateCode),
      blueprint && isRoofTemplate(templateCode)
        ? db.terreniRoofField.findMany({
            where: { projectId },
            include: roofFieldInclude,
          })
        : null,
    ]);
    const sorted = blueprint ? sortedPhases(phases) : [];
    return {
      project,
      blueprint,
      phases: sorted,
      template,
      templateCode,
      state: blueprint ? projectStateOf(blueprint, sorted) : null,
      roof: roofRows ? roofStateOf(roofRows) : null,
      today: todayIso(),
    };
  }

  /** The header with what the mount type gets: phases, or a notice. */
  async header(project: ProjectRow) {
    const code = await this.template.codeFor(project.mountType);
    return {
      ...projectHeader(project),
      phasesAvailable: code !== null,
      notice: code === null ? noticeFor(project.mountType) : null,
      templateCode: code,
    };
  }

  /** "Leja dhe kyçja" of a roof project (null: the template has no track). */
  async permit(db: Db, loaded: Loaded) {
    if (!loaded.blueprint || !isRoofTemplate(loaded.templateCode)) return null;
    const [template, rows] = await Promise.all([
      db.terreniTemplate.findUnique({
        where: { id: loaded.blueprint.templateId },
        select: { parallelTrack: true },
      }),
      db.terreniPermitStep.findMany({
        where: { projectId: loaded.project.id },
      }),
    ]);
    const track = (template?.parallelTrack ?? null) as KulmParallelTrack | null;
    return track ? permitView(track, rows) : null;
  }

  /** Like load(), but a project without a blueprint is refused (404). */
  async loadWithBlueprint(db: Db, projectId: number) {
    const loaded = await this.load(db, projectId);
    if (!loaded.blueprint || !loaded.state) {
      throw new NotFoundException(BLUEPRINT_NOT_STARTED);
    }
    return loaded as Loaded & {
      blueprint: BlueprintRow;
      state: ProjectState;
    };
  }

  phaseOf(loaded: Loaded, code: string): PhaseRow {
    const phase = loaded.phases.find((p) => p.code === code);
    if (!phase) throw new NotFoundException(PHASE_NOT_FOUND);
    return phase;
  }

  /**
   * The reporter's one project (RAPORTUES), or the project a staff member
   * belongs to; 403 TERRENI_NOT_MEMBER without a membership.
   */
  async memberProjectId(actor: TerreniContext): Promise<number> {
    const membership = await this.prisma.terreniMember.findFirst({
      where: {
        userId: actor.user.id,
        ...(actor.access === 'RAPORTUES' && {
          role: TerreniMemberRole.RAPORTUES,
        }),
      },
      orderBy: { createdAt: 'asc' },
      select: { projectId: true },
    });
    if (!membership) throw new ForbiddenException(TERRENI_NOT_MEMBER);
    return membership.projectId;
  }

  /** A reporter reads and writes only the project he is a member of. */
  async assertOwnProject(projectId: number, actor: TerreniContext) {
    if (actor.access !== 'RAPORTUES') return;
    const member = await this.prisma.terreniMember.findFirst({
      where: {
        userId: actor.user.id,
        projectId,
        role: TerreniMemberRole.RAPORTUES,
      },
      select: { id: true },
    });
    if (!member) throw new ForbiddenException(TERRENI_OTHER_PROJECT);
  }

  // ---------- Progress ----------

  /**
   * Approved quantities on each phase's progress unit in the rate window
   * (sequential phases: the last unit step; others: the phase-level lines).
   */
  async deltas(
    db: Db,
    loaded: Loaded,
  ): Promise<Record<string, ApprovedDelta[]>> {
    if (!loaded.blueprint) return {};
    const lines = await db.terreniReportLine.findMany({
      where: {
        report: {
          projectId: loaded.project.id,
          status: TerreniReportStatus.APPROVED,
          deletedAt: null,
          reportDate: { gte: daysBefore(loaded.today, 6) },
        },
        qtyDelta: { gt: 0 },
      },
      select: {
        qtyDelta: true,
        qtyAccepted: true,
        projectStep: { select: { code: true } },
        report: { select: { reportDate: true, projectPhaseId: true } },
      },
    });
    const phaseById = new Map(loaded.phases.map((p) => [p.id, p]));
    const result: Record<string, ApprovedDelta[]> = {};
    for (const line of lines) {
      const phase = phaseById.get(line.report.projectPhaseId);
      if (!phase) continue;
      const enginePhase = loaded.template.phases.find(
        (p) => p.code === phase.code,
      );
      if (!enginePhase?.unitQuantityKey) continue;
      const unitStep = progressStep(enginePhase);
      const counts = unitStep
        ? line.projectStep?.code === unitStep.code
        : line.projectStep === null;
      if (!counts) continue;
      // What the engineer accepted (Raporti v2), else what was reported.
      const qty = num(line.qtyAccepted ?? line.qtyDelta);
      if (qty <= 0) continue;
      (result[phase.code] ??= []).push({
        date: isoDay(line.report.reportDate)!,
        qty,
      });
    }
    return result;
  }

  async progress(
    db: Db,
    loaded: Loaded,
    withRate = true,
  ): Promise<ProjectProgress | null> {
    if (!loaded.state) return null;
    const deltasByPhase = withRate ? await this.deltas(db, loaded) : {};
    return projectProgress(loaded.template, loaded.state, {
      today: loaded.today,
      deltasByPhase,
    });
  }

  /** The engine on a state already in hand (no rate: lists, reminders). */
  progressFromState(
    template: EngineTemplate,
    state: ProjectState,
    today: string,
  ): ProjectProgress {
    return projectProgress(template, state, { today });
  }

  // ---------- Views ----------

  async detail(db: Db, projectId: number): Promise<ProjectDetail> {
    const loaded = await this.load(db, projectId);
    const { project, blueprint, phases, today } = loaded;
    const [progress, problems, members, reportsCount, todayCount, permit] =
      await Promise.all([
        this.progress(db, loaded),
        db.terreniProblem.findMany({
          where: { projectId, deletedAt: null },
          orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
          take: 100,
          include: problemInclude,
        }),
        db.terreniMember.findMany({
          where: { projectId },
          orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
          include: memberInclude,
        }),
        db.terreniReport.count({ where: { projectId, deletedAt: null } }),
        db.terreniReport.count({
          where: { projectId, deletedAt: null, reportDate: toDbDay(today) },
        }),
        this.permit(db, loaded),
      ]);
    const header = await this.header(project);
    if (!blueprint || !progress || !loaded.state) {
      return {
        today,
        project: header,
        blueprint: null,
        progress: null,
        phases: [],
        problems: problems.map(problemView),
        members: members.map(memberView),
        reportsCount,
        hasReportToday: null,
      };
    }

    const [openByPhase, reportsByPhase] = await Promise.all([
      db.terreniProblem.groupBy({
        by: ['projectPhaseId'],
        where: {
          projectId,
          deletedAt: null,
          status: TerreniProblemStatus.HAPUR,
        },
        _count: { _all: true },
      }),
      db.terreniReport.groupBy({
        by: ['projectPhaseId'],
        where: { projectId, deletedAt: null },
        _count: { _all: true },
        _max: { submittedAt: true },
      }),
    ]);
    const openCount = new Map(
      openByPhase.map((g) => [g.projectPhaseId, g._count._all]),
    );
    const reportStats = new Map(
      reportsByPhase.map((g) => [
        g.projectPhaseId,
        { count: g._count._all, last: g._max.submittedAt },
      ]),
    );
    const progressByCode = new Map(progress.phases.map((p) => [p.code, p]));
    const quantities = quantitiesOf(blueprint);
    const tablesWanted = tablesFromBlocks(blocksOf(blueprint)).length;
    const tablesTarget = Math.floor(quantities.tabela ?? 0);
    const bpWarnings: string[] = [];
    if (!loaded.roof && tablesWanted !== tablesTarget) {
      bpWarnings.push(
        `Blloqet kanë ${fmtQty(tablesWanted)} tabela, sasia e projektit thotë ${fmtQty(tablesTarget)}.`,
      );
    }
    return {
      today,
      project: header,
      blueprint: blueprintView(
        blueprint,
        {
          pilesPerTable: pilesPerTable(quantities),
          panelsPerTable: panelsPerTable(quantities),
        },
        bpWarnings,
      ),
      progress,
      phases: phases.map((phase) =>
        phaseView(phase, progressByCode.get(phase.code)!, {
          openProblems: openCount.get(phase.id) ?? 0,
          reportsCount: reportStats.get(phase.id)?.count ?? 0,
          lastReportAt: reportStats.get(phase.id)?.last ?? null,
        }),
      ),
      problems: problems.map(problemView),
      members: members.map(memberView),
      reportsCount,
      hasReportToday: progress.gateOpen ? todayCount > 0 : null,
      ...(loaded.roof && {
        permit,
        roof: roofView(blueprint, loaded.roof),
      }),
    };
  }

  async harta(db: Db, loaded: Loaded): Promise<HartaView> {
    const { project, blueprint, state } = loaded;
    const [tables, segments] = await Promise.all([
      db.terreniTable.findMany({
        where: { projectId: project.id },
        orderBy: [{ block: 'asc' }, { nr: 'asc' }],
      }),
      db.terreniTrenchSegment.findMany({
        where: { projectId: project.id },
        orderBy: { segIndex: 'asc' },
      }),
    ]);
    const quantities = blueprint ? quantitiesOf(blueprint) : {};
    const f7 = state?.phases.find((p) => p.code === 'F7');
    const f7Steps =
      loaded.template.phases
        .find((p) => p.code === 'F7')
        ?.steps.filter((s) => s.kind === 'unit') ?? [];
    return {
      blocks: blueprint ? blocksOf(blueprint) : [],
      panelsPerTable: panelsPerTable(quantities),
      pilesPerTable: pilesPerTable(quantities),
      tables: tables.map((t) => ({
        id: t.id,
        block: t.block,
        nr: t.nr,
        label: t.label,
        structureStep: t.structureStep,
        panelsMounted: t.panelsMounted,
        clampsChecked: t.clampsChecked,
      })),
      trench: {
        totalM: quantities.kanale ?? 0,
        segmentLength: 50,
        openM: state?.phases.find((p) => p.code === 'F6')?.doneQty ?? 0,
        layersM: f7Steps.map(
          (s) => f7?.steps.find((x) => x.code === s.code)?.doneQty ?? 0,
        ),
        segments: segments.map((s) => ({
          id: s.id,
          segIndex: s.segIndex,
          fromM: num(s.fromM),
          toM: num(s.toM),
          isOpen: s.isOpen,
          layersDone: s.layersDone,
        })),
      },
      ...(blueprint &&
        loaded.roof && { roof: roofView(blueprint, loaded.roof) }),
    };
  }

  // ---------- Reports ----------

  /** "/terreni/photos/12/content?exp=…&sig=…", valid one hour. */
  photoUrl(photoId: number) {
    const exp = this.signer.expiry(PHOTO_URL_TTL_SECONDS);
    return `/terreni/photos/${photoId}/content?${this.signer.query(PHOTO_URL_PURPOSE, photoId, exp)}`;
  }

  photoView(p: ReportRow['photos'][number]): PhotoView {
    return {
      id: p.id,
      clientPhotoId: p.clientPhotoId,
      uploaded: p.storagePath !== null,
      url: p.storagePath ? this.photoUrl(p.id) : null,
      takenAt: iso(p.takenAt),
      caption: p.caption,
      width: p.width,
      height: p.height,
      stepCode: p.projectStep?.code ?? null,
      unitLabel: p.unitLabel,
    };
  }

  /** "+14 pila · 8.3.1 (B7)", "+52 panele (A7)", "✓ 8.6.1". */
  lineLabel(line: ReportRow['lines'][number], phaseUnit: string | null) {
    const step = line.projectStep;
    // Roof lines name a field or strings: "+114 U-profila · 7.2.1 · Fusha B".
    const roofPlace = line.stringLabels.length
      ? ` · ${stringListLabel(line.stringLabels)}`
      : line.fieldLabel
        ? ` · ${fieldName(line.fieldLabel)}`
        : '';
    const voc = line.vocLabels.length
      ? ` · Voc: ${stringListLabel(line.vocLabels)}`
      : '';
    const where =
      (line.tableLabel
        ? ` (${line.tableLabel})`
        : line.segmentIndex !== null
          ? ` (seg. ${line.segmentIndex + 1})`
          : '') +
      roofPlace +
      voc;
    if (step && step.templateStep.kind === 'CHECK') {
      return `✓ ${step.templateStep.nr}${where}`;
    }
    // A sub-phase counted in fields, with its field named: "7.2.4 · Fusha A".
    if (step && line.fieldLabel && isFieldCountStep(step.code)) {
      return `${step.templateStep.nr}${where}`;
    }
    const qty = num(line.qtyDelta);
    const unit = step
      ? (step.templateStep.unitLabel ?? step.templateStep.unitCode)
      : phaseUnit;
    const base = `+${fmtQty(qty)}${unit ? ` ${unit}` : ''}`;
    return step
      ? `${base} · ${step.templateStep.nr}${where}`
      : `${base}${where}`;
  }

  reporterLabel(r: ReportRow['reporter']) {
    const who =
      r.kind === UserKind.FIELD_WORKER
        ? (r.contractor?.name ?? 'raportues i terrenit')
        : 'zyra';
    return `${r.fullName} · ${who}`;
  }

  /** The lines as the engine takes them (stored override reasons kept). */
  lineInputs(row: ReportRow): LineInput[] {
    return row.lines.map((l) => ({
      stepCode: l.projectStep?.code ?? null,
      qtyDelta: num(l.qtyDelta),
      checkDone: l.checkDone,
      tableLabel: l.tableLabel,
      segmentIndex: l.segmentIndex,
      fieldLabel: l.fieldLabel,
      stringLabels: l.stringLabels,
      vocLabels: l.vocLabels,
      overrideReason: l.overrideReason,
    }));
  }

  /**
   * The lines as they enter the phase (SPEC §5.4): what the engineer
   * accepted — qtyAccepted, and only the units he kept — else what was
   * reported. `corrections` are the ones being decided now. A line
   * accepted at 0 drops out; the place columns follow the kept units.
   */
  acceptedLineInputs(
    row: ReportRow,
    corrections?: Map<number, { qty: number; units: string[] }>,
    overrides?: Map<number, string>,
  ): LineInput[] {
    const inputs = this.lineInputs(row);
    const result: LineInput[] = [];
    row.lines.forEach((l, i) => {
      const input = {
        ...inputs[i]!,
        overrideReason: overrides?.get(l.id) ?? inputs[i]!.overrideReason,
      };
      const c =
        corrections?.get(l.id) ??
        (l.qtyAccepted !== null
          ? { qty: num(l.qtyAccepted), units: l.acceptedUnitLabels }
          : null);
      if (!c) {
        result.push(input);
        return;
      }
      if (c.qty <= 0 && !l.checkDone) return;
      const named = lineUnits(l);
      const keep = (u: string) => c.units.includes(u) || !named.includes(u);
      result.push({
        ...input,
        qtyDelta: c.qty,
        tableLabel: l.tableLabel && keep(l.tableLabel) ? l.tableLabel : null,
        segmentIndex:
          l.segmentIndex !== null && keep(String(l.segmentIndex))
            ? l.segmentIndex
            : null,
        fieldLabel: l.fieldLabel && keep(l.fieldLabel) ? l.fieldLabel : null,
        stringLabels: l.stringLabels.filter(keep),
      });
    });
    return result;
  }

  /** What the units of a project are (inverters, tables, segments, fields, strings). */
  async unitContext(db: Db, loaded: Loaded): Promise<UnitContext> {
    const projectId = loaded.project.id;
    const [tables, segments] = loaded.roof
      ? [[], 0]
      : await Promise.all([
          db.terreniTable.findMany({
            where: { projectId },
            orderBy: [{ block: 'asc' }, { nr: 'asc' }],
            select: { label: true },
          }),
          db.terreniTrenchSegment.count({ where: { projectId } }),
        ]);
    return {
      templateCode: loaded.templateCode,
      quantities: loaded.state?.quantities ?? {},
      tables: tables.map((t) => t.label),
      segments,
      fields: loaded.roof?.fields.map((f) => f.label) ?? [],
      strings: loaded.roof?.strings.map((s) => s.name) ?? [],
    };
  }

  /**
   * Raporti v2 form: per phase, the unit grid of every quantity sub-phase
   * ('' = the phase itself) with the units approved reports already
   * accepted — those are shown done and cannot be tapped again.
   */
  async formUnits(
    db: Db,
    loaded: Loaded,
  ): Promise<Record<string, Record<string, FormUnitSet>>> {
    const ctx = await this.unitContext(db, loaded);
    const approved = await db.terreniReport.findMany({
      where: {
        projectId: loaded.project.id,
        status: TerreniReportStatus.APPROVED,
        deletedAt: null,
      },
      select: {
        projectPhase: { select: { code: true } },
        lines: {
          select: {
            qtyAccepted: true,
            unitLabels: true,
            acceptedUnitLabels: true,
            tableLabel: true,
            segmentIndex: true,
            fieldLabel: true,
            stringLabels: true,
            projectStep: { select: { code: true } },
          },
        },
      },
    });
    const done = new Map<string, Set<string>>();
    for (const r of approved) {
      for (const l of r.lines) {
        const key = `${r.projectPhase.code}|${l.projectStep?.code ?? ''}`;
        const set = done.get(key) ?? new Set<string>();
        for (const u of acceptedUnits(l)) set.add(u);
        done.set(key, set);
      }
    }
    const out: Record<string, Record<string, FormUnitSet>> = {};
    for (const phase of loaded.template.phases) {
      if (phase.section !== 'terren') continue;
      const grids: Record<string, FormUnitSet> = {};
      const add = (
        stepCode: string | null,
        kind: 'unit' | 'check',
        key: string | null,
      ) => {
        const set = unitSetFor(ctx, {
          phaseCode: phase.code,
          stepCode,
          kind,
          unitQuantityKey: key,
        });
        if (!set) return;
        const accepted = done.get(`${phase.code}|${stepCode ?? ''}`);
        grids[stepCode ?? ''] = {
          ...set,
          accepted: set.labels.filter((u) => accepted?.has(u)),
        };
      };
      if (phase.unitQuantityKey) add(null, 'unit', phase.unitQuantityKey);
      for (const step of phase.steps) {
        if (step.kind === 'unit') add(step.code, 'unit', step.unitQuantityKey);
      }
      if (Object.keys(grids).length) out[phase.code] = grids;
    }
    return out;
  }

  /** The cap/order warnings of a SENT report against the state as it is now. */
  warningsOf(row: ReportRow, loaded: Loaded | null): Violation[] {
    if (row.status !== TerreniReportStatus.SENT || !loaded?.state) return [];
    const result = applyLines(
      loaded.template,
      loaded.state,
      row.projectPhase.code,
      this.lineInputs(row),
      isoDay(row.reportDate)!,
    );
    const soft = softViolations(result);
    if (!loaded.roof) return soft;
    // The roof's own order rules (fields and strings) on the same lines.
    const roof = applyRoofLines(
      loaded.roof,
      row.projectPhase.code,
      this.lineInputs(row),
    );
    return [...soft, ...roof.violations];
  }

  reportView(row: ReportRow, loaded: Loaded | null): ReportView {
    const phase = row.projectPhase.templatePhase;
    // A roof report keeps its unit word once reviewed too ("+36 panele");
    // ground labels stay exactly as they were.
    const phaseUnit =
      loaded?.template.phases.find((p) => p.code === phase.code)?.unitCode ??
      (isRoofTemplate(phase.template.code) ? phase.unitCode : null);
    const lines: ReportLineView[] = row.lines.map((l) => ({
      id: l.id,
      stepCode: l.projectStep?.code ?? null,
      stepTitle: l.projectStep
        ? (l.projectStep.titleOverride ?? l.projectStep.templateStep.title)
        : null,
      unitCode: l.projectStep ? l.projectStep.templateStep.unitCode : phaseUnit,
      qtyDelta: num(l.qtyDelta),
      checkDone: l.checkDone,
      tableLabel: l.tableLabel,
      segmentIndex: l.segmentIndex,
      fieldLabel: l.fieldLabel,
      stringLabels: l.stringLabels,
      vocLabels: l.vocLabels,
      overrideReason: l.overrideReason,
      label: this.lineLabel(l, phaseUnit),
      qtyAccepted: l.qtyAccepted === null ? null : num(l.qtyAccepted),
      correctionReason: l.correctionReason,
      unitLabels: l.unitLabels,
      acceptedUnitLabels: l.acceptedUnitLabels,
    }));
    const photos = row.photos.map((p) => this.photoView(p));
    return {
      id: row.id,
      clientId: row.clientId,
      projectId: row.projectId,
      projectTitle: row.project.title,
      phase: phaseRef(phase),
      reporter: {
        id: row.reporter.id,
        fullName: row.reporter.fullName,
        roleLabel: this.reporterLabel(row.reporter).split(' · ')[1] ?? '',
      },
      reportDate: isoDay(row.reportDate)!,
      submittedAt: row.submittedAt.toISOString(),
      status: row.status,
      note: row.note,
      hasProblem: row.hasProblem,
      problemText: row.problemText,
      supersedesReportId: row.supersedesReportId,
      reviewedBy: row.reviewedBy,
      reviewedAt: iso(row.reviewedAt),
      reviewNote: row.reviewNote,
      lines,
      photos,
      photosExpected: photos.length,
      photosUploaded: photos.filter((p) => p.uploaded).length,
      photosRequired: row.isNoWork
        ? 0
        : minPhotosFor(phase.code, phase.template.code),
      warnings: this.warningsOf(row, loaded),
      reportNo: row.reportNo,
      problemLevel: PROBLEM_LEVEL_CODE[row.problemLevel],
      crewCount: row.crewCount,
      isNoWork: row.isNoWork,
      noWorkReason: row.noWorkReason
        ? NO_WORK_REASON_CODE[row.noWorkReason]
        : null,
      submittedLate: row.submittedLate,
      openedAt: iso(row.openedAt),
    };
  }

  /** Views of several reports; the project state is loaded once per project. */
  async reportViews(db: Db, rows: ReportRow[]): Promise<ReportView[]> {
    const cache = new Map<number, Promise<Loaded | null>>();
    const loadedFor = (projectId: number) => {
      if (!cache.has(projectId)) {
        cache.set(
          projectId,
          this.load(db, projectId).catch(() => null),
        );
      }
      return cache.get(projectId)!;
    };
    return Promise.all(
      rows.map(async (row) =>
        this.reportView(
          row,
          row.status === TerreniReportStatus.SENT
            ? await loadedFor(row.projectId)
            : null,
        ),
      ),
    );
  }
}
