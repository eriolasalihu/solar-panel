import {
  DEMO_BLUEPRINT,
  DEMO_PROJECTS,
  DEMO_TODAY,
  DEMO_USERS,
  demoMember,
  type DemoProject,
  type DemoUser,
  type DemoUserKey,
} from '../../fixtures/demo';
import {
  applyLines,
  type ApprovedDelta,
  type AuditPage,
  type BlueprintPhase,
  type BlueprintStep,
  type CheckInput,
  type CheckReportResult,
  type CheckView,
  type DecideCheckInput,
  emptyPhaseState,
  type EnginePhase,
  type EngineTemplate,
  type ExplicitHartaLine,
  hardViolations,
  hartaTotals,
  type HartaView,
  type InstantiateInput,
  type LineInput,
  type MembersInput,
  type MemberView,
  minPhotosFor,
  MOUNT_TYPE_LABELS,
  type MountTypeInput,
  type OpenProblemInput,
  panelsPerTable,
  type PhasePatchInput,
  phaseProgress,
  type PhaseRef,
  type PhaseState,
  type PhaseStatusInput,
  type PhaseView,
  type PhotoUploadResult,
  type PhotoView,
  pilesPerTable,
  type PlanInput,
  type ProblemStatusCode,
  type ProblemView,
  PROJECT_TIMEZONE,
  type ProjectDetail,
  type ProjectHeader,
  type ProjectList,
  projectProgress,
  type ProjectRow,
  type ProjectState,
  type ProposalStatus,
  type ReporterContext,
  type ReporterPhaseCard,
  type ReportLineView,
  type ReportPage,
  type ReportsQuery,
  type ReportStatusCode,
  type ReportSheet,
  type ArchiveDay,
  type ArchiveMonth,
  type ArchiveSearch,
  type FormUnits,
  type ReportView,
  type ResolveProblemInput,
  type ReviewInput,
  type ReviewQueue,
  type ReviewResult,
  segmentsFromLength,
  type SegmentState,
  type SetBlocksInput,
  type SetQuantitiesInput,
  type StepDoneInput,
  type StepTitleInput,
  type StepView,
  type StreamToken,
  type SubmitReportInput,
  type SubmitReportResult,
  syncSegments,
  syncTables,
  syntheticCheckId,
  tablesFromBlocks,
  type TableState,
  type TemplateCheckView,
  templateFromBlueprint,
  type TemplatePhaseView,
  type TemplateStepView,
  type TemplateView,
  type TerreniAccessLevel,
  type TerreniCapabilities,
  type TerreniMe,
  type Violation,
  warnings as warningsOf,
} from '@/features/terreni/shared';
import type { PhotoMeta, TerreniApi } from '@/features/terreni/api';

// The prototype's demo data behind the TerreniApi interface, with the
// shared engine doing the numbers (the same functions the server runs), so
// screens built on the mock show exactly what the API will show. State
// lives for the session: approving a report moves the phase, toggling an
// option changes the ring, like the real thing.

type Stage = 'kryer' | 'ne_pune' | 'planifikuar' | 'nuk_aplikohet';

interface MockLine {
  id: number;
  stepCode: string | null;
  qtyDelta: number;
  checkDone: boolean;
  tableLabel: string | null;
  segmentIndex: number | null;
  overrideReason: string | null;
}

interface MockPhoto {
  id: number;
  clientPhotoId: string;
  uploaded: boolean;
  takenAt: string | null;
  caption: string | null;
}

interface MockReport {
  id: string;
  clientId: string;
  projectId: number;
  phaseCode: string;
  reporter: DemoUser;
  reportDate: string;
  submittedAt: string;
  status: ReportStatusCode;
  note: string | null;
  hasProblem: boolean;
  problemText: string | null;
  supersedesReportId: string | null;
  reviewedBy: DemoUser | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  lines: MockLine[];
  photos: MockPhoto[];
  warnings: Violation[];
}

interface MockProblem {
  id: number;
  projectId: number;
  phaseCode: string | null;
  reportId: string | null;
  text: string;
  status: ProblemStatusCode;
  openedAt: string;
  openedBy: DemoUser | null;
  resolvedAt: string | null;
  resolvedBy: DemoUser | null;
  resolution: string | null;
}

interface PhaseMeta {
  responsibleText: string | null;
  responsibleUser: DemoUser | null;
  notes: string | null;
  doneBy: DemoUser | null;
  doneAt: string | null;
  doneReason: string | null;
  titles: Record<string, string>;
  stepDone: Record<string, { at: string; by: DemoUser } | undefined>;
  checks: Record<
    number,
    { note: string | null; at: string | null; by: DemoUser | null } | undefined
  >;
}

interface MockBlueprint {
  options: Record<string, boolean>;
  quantities: Record<string, number>;
  quantitiesNote: string | null;
  blocks: { id: string; tables: number }[];
  workdays: number[];
  fieldStart: string | null;
  plannedEnd: string | null;
  createdAt: string;
}

interface MockProject {
  header: ProjectHeader;
  blueprint: MockBlueprint | null;
  state: ProjectState | null;
  meta: Record<string, PhaseMeta | undefined>;
  tables: TableState[];
  segments: SegmentState[];
  explicit: ExplicitHartaLine[];
  reports: MockReport[];
  problems: MockProblem[];
  members: MemberView[];
}

export interface TerreniMockOptions {
  /** Who is using the app (default: Vigan, an admin). */
  actor?: DemoUserKey;
  access?: TerreniAccessLevel;
  today?: string;
  /** A small delay per call, to see the loading states. */
  delayMs?: number;
}

const CAPABILITIES: Record<keyof TerreniCapabilities, TerreniAccessLevel[]> = {
  read: ['ADMIN', 'INXHINIER', 'INXHINIER_ASISTENT', 'LEXUES', 'RAPORTUES'],
  report: ['ADMIN', 'INXHINIER', 'INXHINIER_ASISTENT', 'RAPORTUES'],
  review: ['ADMIN', 'INXHINIER', 'INXHINIER_ASISTENT'],
  manage: ['ADMIN', 'INXHINIER'],
  audit: ['ADMIN'],
  archive: ['ADMIN', 'INXHINIER', 'INXHINIER_ASISTENT', 'LEXUES'],
};

const ACCESS_OF: Record<DemoUserKey, TerreniAccessLevel> = {
  vigan: 'ADMIN',
  rroni: 'INXHINIER',
  agoni: 'INXHINIER_ASISTENT',
  besi: 'LEXUES',
  fatos: 'RAPORTUES',
  arben: 'RAPORTUES',
};

const PHOTO_PLACEHOLDER =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120"><rect width="160" height="120" fill="#12143A"/><circle cx="130" cy="26" r="10" fill="#F6B73C"/><rect y="86" width="160" height="34" fill="#DCC9A4"/></svg>',
  );

const person = (u: DemoUser | null) =>
  u ? { id: u.id, fullName: u.fullName } : null;
const userById = (id: number | null | undefined): DemoUser | null =>
  (Object.values(DEMO_USERS) as DemoUser[]).find((u) => u.id === id) ?? null;
const upper = (s: Stage): PhaseView['status'] => s;
const capitalizeStatus = (s: ReportStatusCode) => s;
const isoAt = (day: string, time: string) => `${day}T${time}:00.000+01:00`;
const lineLabel = (
  step: BlueprintStep | null,
  phase: BlueprintPhase,
  qty: number,
  check: boolean,
  tableLabel: string | null,
) => {
  const unit = step?.unit?.code ?? phase.unit?.code ?? '';
  const where = tableLabel ? ` (${tableLabel})` : '';
  if (check) return `✓ ${step?.nr ?? phase.nr}${where}`;
  const what = step ? ` ${step.shortTitle ?? step.title.toLowerCase()}` : '';
  return `+${qty} ${unit}${step && step.unit?.code !== phase.unit?.code ? '' : what}${where}`.replace(
    /\s+/g,
    ' ',
  );
};

export class TerreniMockApi implements TerreniApi {
  private readonly engine: EngineTemplate;
  private readonly checkStatus = new Map<
    number,
    { status: ProposalStatus; by: DemoUser | null; at: string | null }
  >();
  private readonly projects: MockProject[];
  private actor: DemoUser;
  private access: TerreniAccessLevel;
  private readonly today: string;
  private readonly delayMs: number;
  private nextId = 5000;

  constructor(options: TerreniMockOptions = {}) {
    this.today = options.today ?? DEMO_TODAY;
    this.delayMs = options.delayMs ?? 0;
    const key = options.actor ?? 'vigan';
    this.actor = DEMO_USERS[key];
    this.access = options.access ?? ACCESS_OF[key];
    this.engine = templateFromBlueprint(
      DEMO_BLUEPRINT,
      undefined,
      (code, sort) => {
        const phase = DEMO_BLUEPRINT.phases.find((p) => p.code === code);
        const status = this.checkStatus.get(
          syntheticCheckId(phase?.sort ?? 0, sort),
        );
        return status?.status ?? 'propozim';
      },
    );
    this.projects = DEMO_PROJECTS.map((p) => this.load(p));
  }

  /** Change who is using the app (the mock has no login). */
  actAs(key: DemoUserKey, access?: TerreniAccessLevel) {
    this.actor = DEMO_USERS[key];
    this.access = access ?? ACCESS_OF[key];
  }

  // ---------- Loading the fixtures ----------

  private load(demo: DemoProject): MockProject {
    const project: MockProject = {
      header: { ...demo.header },
      blueprint: null,
      state: null,
      meta: {},
      tables: [],
      segments: [],
      explicit: [],
      reports: [],
      problems: [],
      members: [],
    };
    const bp = demo.blueprint;
    if (!bp) return project;
    project.blueprint = {
      options: { ...bp.options },
      quantities: { ...bp.quantities },
      quantitiesNote: bp.quantitiesNote,
      blocks: bp.blocks.map((b) => ({ ...b })),
      workdays: [...bp.workdays],
      fieldStart: bp.fieldStart,
      plannedEnd: bp.plannedEnd,
      createdAt: `${bp.fieldStart}T08:00:00.000Z`,
    };
    project.state = {
      options: project.blueprint.options,
      quantities: project.blueprint.quantities,
      workdays: project.blueprint.workdays,
      phases: this.engine.phases.map((tp) => {
        const d = bp.phases[tp.code] ?? { status: 'planifikuar' as Stage };
        const base = emptyPhaseState(tp);
        const steps = base.steps.map((s) => {
          const v = d.steps?.[s.code];
          return {
            ...s,
            doneQty: typeof v === 'number' ? v : 0,
            isDone: typeof v === 'boolean' ? v : false,
          };
        });
        const lastUnit = [...tp.steps].reverse().find((s) => s.kind === 'unit');
        const doneQty =
          tp.isSequential && lastUnit
            ? (steps.find((s) => s.code === lastUnit.code)?.doneQty ?? 0)
            : (d.doneQty ?? 0);
        const started = d.status === 'kryer' || d.status === 'ne_pune';
        const phase: PhaseState = {
          ...base,
          status: d.status,
          doneQty,
          planStart: d.plan?.[0] ?? null,
          planEnd: d.plan?.[1] ?? null,
          actualStart: started ? (d.plan?.[0] ?? d.done ?? null) : null,
          actualEnd:
            d.status === 'kryer' ? (d.done ?? d.plan?.[1] ?? null) : null,
          steps,
          checks: base.checks.map((c) => ({
            ...c,
            isDone: d.status === 'kryer',
          })),
        };
        project.meta[tp.code] = {
          responsibleText: null,
          responsibleUser: null,
          notes: null,
          doneBy: d.status === 'kryer' ? DEMO_USERS.rroni : null,
          doneAt: phase.actualEnd ? `${phase.actualEnd}T16:00:00.000Z` : null,
          doneReason: null,
          titles: {},
          stepDone: {},
          checks: {},
        };
        return phase;
      }),
    };
    project.members = bp.members.map((m, i) =>
      demoMember(demo.header.id * 10 + i, DEMO_USERS[m.user], m.role),
    );
    project.reports = bp.reports.map((r) => ({
      id: r.id,
      clientId: `demo-${r.reporter}:${r.id.slice(-2)}`,
      projectId: demo.header.id,
      phaseCode: r.phaseCode,
      reporter: DEMO_USERS[r.reporter],
      reportDate: r.reportDate,
      submittedAt: isoAt(r.reportDate, r.time),
      status: r.status,
      note: r.note,
      hasProblem: !!r.problemText,
      problemText: r.problemText ?? null,
      supersedesReportId: null,
      reviewedBy: r.status === 'APPROVED' ? DEMO_USERS.rroni : null,
      reviewedAt: r.status === 'APPROVED' ? isoAt(r.reportDate, '18:30') : null,
      reviewNote: null,
      lines: r.lines.map((l) => ({
        id: this.id(),
        stepCode: l.stepCode,
        qtyDelta: l.qtyDelta ?? 0,
        checkDone: l.checkDone ?? false,
        tableLabel: l.tableLabel ?? null,
        segmentIndex: l.segmentIndex ?? null,
        overrideReason: null,
      })),
      photos: Array.from({ length: r.photos }, (_, i) => ({
        id: this.id(),
        clientPhotoId: `demo-${r.id}-${i + 1}`,
        uploaded: true,
        takenAt: isoAt(r.reportDate, r.time),
        caption: null,
      })),
      warnings: [],
    }));
    project.problems = bp.problems.map((p) => ({
      id: this.id(),
      projectId: demo.header.id,
      phaseCode: p.phaseCode,
      reportId: p.reportId ?? null,
      text: p.text,
      status: 'HAPUR',
      openedAt: `${p.date}T16:45:00.000+01:00`,
      openedBy: DEMO_USERS.fatos,
      resolvedAt: null,
      resolvedBy: null,
      resolution: null,
    }));
    this.rebuildHarta(project);
    return project;
  }

  // ---------- Small helpers ----------

  private id() {
    this.nextId += 1;
    return this.nextId;
  }

  private async wait<T>(value: T): Promise<T> {
    if (this.delayMs > 0) await new Promise((r) => setTimeout(r, this.delayMs));
    return value;
  }

  private need(capability: keyof TerreniCapabilities) {
    if (!CAPABILITIES[capability].includes(this.access)) {
      throw new Error(
        this.access === 'NONE'
          ? 'Terreni nuk është i hapur për ju.'
          : 'Nuk keni leje për këtë veprim në Terreni.',
      );
    }
  }

  private projectOf(projectId: number): MockProject {
    const project = this.projects.find((p) => p.header.id === projectId);
    if (!project) throw new Error(`Projekti ${projectId} nuk u gjet`);
    return project;
  }

  private withBlueprint(projectId: number) {
    const project = this.projectOf(projectId);
    if (!project.blueprint || !project.state) {
      throw new Error('Ky projekt nuk ka ende fazat e punës në tokë.');
    }
    return { project, blueprint: project.blueprint, state: project.state };
  }

  private jsonPhase(code: string): BlueprintPhase {
    const phase = DEMO_BLUEPRINT.phases.find((p) => p.code === code);
    if (!phase) throw new Error(`Faza ${code} nuk ekziston.`);
    return phase;
  }

  private enginePhase(code: string): EnginePhase {
    const phase = this.engine.phases.find((p) => p.code === code);
    if (!phase) throw new Error(`Faza ${code} nuk ekziston.`);
    return phase;
  }

  private phaseState(state: ProjectState, code: string): PhaseState {
    return (
      state.phases.find((p) => p.code === code) ??
      emptyPhaseState(this.enginePhase(code))
    );
  }

  private meta(project: MockProject, code: string): PhaseMeta {
    const existing = project.meta[code];
    if (existing) return existing;
    const fresh: PhaseMeta = {
      responsibleText: null,
      responsibleUser: null,
      notes: null,
      doneBy: null,
      doneAt: null,
      doneReason: null,
      titles: {},
      stepDone: {},
      checks: {},
    };
    project.meta[code] = fresh;
    return fresh;
  }

  /** Approved deltas on the phase's progress unit, for the 7-day rate. */
  private deltas(project: MockProject, code: string): ApprovedDelta[] {
    const phase = this.enginePhase(code);
    const last = phase.isSequential
      ? [...phase.steps].reverse().find((s) => s.kind === 'unit')
      : null;
    return project.reports
      .filter((r) => r.status === 'APPROVED' && r.phaseCode === code)
      .flatMap((r) =>
        r.lines
          .filter(
            (l) =>
              (last ? l.stepCode === last.code : l.stepCode === null) &&
              l.qtyDelta > 0,
          )
          .map((l) => ({ date: r.reportDate, qty: l.qtyDelta })),
      );
  }

  private deltasByPhase(project: MockProject) {
    return Object.fromEntries(
      this.engine.phases.map((p) => [p.code, this.deltas(project, p.code)]),
    );
  }

  private rebuildHarta(project: MockProject) {
    if (!project.blueprint || !project.state) return;
    const totals = hartaTotals(this.engine, project.state);
    const fresh = tablesFromBlocks(project.blueprint.blocks);
    project.tables = syncTables(fresh, totals, project.explicit);
    project.segments = syncSegments(
      segmentsFromLength(project.blueprint.quantities.kanale ?? 0),
      totals,
      project.explicit,
    );
  }

  private phaseRef(code: string): PhaseRef {
    const p = this.jsonPhase(code);
    return {
      code: p.code,
      nr: p.nr,
      shortTitle: p.shortTitle,
      section: p.section,
    };
  }

  // ---------- Views ----------

  private templateStepView(
    phase: BlueprintPhase,
    step: BlueprintStep,
  ): TemplateStepView {
    return {
      id: phase.sort * 100 + step.sort,
      code: step.code,
      nr: step.nr,
      ref: step.ref,
      sort: step.sort,
      title: step.title,
      shortTitle: step.shortTitle,
      description: step.description,
      descriptionIsProposal: step.descriptionIsProposal,
      kind: step.kind,
      unit: step.unit
        ? { code: step.unit.code, quantityKey: step.unit.quantityKey }
        : null,
      isEngineerCheck: step.isEngineerCheck,
      isEditableSlot: step.isEditableSlot,
      documentNote: step.documentNote,
      optionKey: step.optionKey,
    };
  }

  private templateCheckView(
    phase: BlueprintPhase,
    sort: number,
  ): TemplateCheckView {
    const check = phase.engineerChecks.find((c) => c.sort === sort)!;
    const id = syntheticCheckId(phase.sort, sort);
    const decided = this.checkStatus.get(id);
    return {
      id,
      sort,
      text: check.text,
      isProposal: check.isProposal,
      status: decided?.status ?? 'propozim',
      decidedBy: person(decided?.by ?? null),
      decidedAt: decided?.at ?? null,
    };
  }

  private templatePhaseView(phase: BlueprintPhase): TemplatePhaseView {
    return {
      id: phase.sort,
      code: phase.code,
      section: phase.section,
      nr: phase.nr,
      ref: phase.ref,
      sort: phase.sort,
      title: phase.title,
      shortTitle: phase.shortTitle,
      subtitle: phase.subtitle,
      documentNote: phase.documentNote,
      optionKey: phase.optionKey,
      responsibleDefault: phase.responsibleDefault,
      responsibleIsProposal: phase.responsibleIsProposal,
      unit: phase.unit
        ? {
            code: phase.unit.code,
            label: phase.unit.label ?? null,
            quantityKey: phase.unit.quantityKey,
          }
        : null,
      isSequential: phase.sequential,
      isGate: phase.isGate,
      risks: [...phase.risks],
      results: phase.results.map((r) => ({ ...r })),
      dependsOn: [...phase.dependsOn],
      enables: [...phase.enables],
      documentRemark: phase.documentRemark,
      steps: phase.steps.map((s) => this.templateStepView(phase, s)),
      checks: phase.engineerChecks.map((c) =>
        this.templateCheckView(phase, c.sort),
      ),
    };
  }

  private stepView(
    project: MockProject,
    phase: BlueprintPhase,
    step: BlueprintStep,
  ): StepView {
    const state = project.state!;
    const progress = phaseProgress(
      this.enginePhase(phase.code),
      this.phaseState(state, phase.code),
      state,
      {
        today: this.today,
      },
    );
    const sp = progress.steps.find((s) => s.code === step.code)!;
    const meta = this.meta(project, phase.code);
    const done = meta.stepDone[step.code];
    const base = this.templateStepView(phase, step);
    return {
      ...base,
      projectStepId: project.header.id * 10000 + base.id,
      title: meta.titles[step.code] ?? step.title,
      templateTitle: step.title,
      applicable: sp.applicable,
      target: sp.target,
      doneQty: sp.doneQty,
      pct: sp.pct,
      isDone: sp.isDone,
      doneAt: done?.at ?? (sp.isDone && meta.doneAt ? meta.doneAt : null),
      doneBy: person(done?.by ?? (sp.isDone ? meta.doneBy : null)),
    };
  }

  private checkView(
    project: MockProject,
    phase: BlueprintPhase,
    sort: number,
  ): CheckView {
    const tc = this.templateCheckView(phase, sort);
    const ps = this.phaseState(project.state!, phase.code);
    const st = ps.checks.find((c) => c.templateCheckId === tc.id);
    const meta = this.meta(project, phase.code).checks[tc.id];
    return {
      id: project.header.id * 10000 + tc.id,
      templateCheckId: tc.id,
      sort,
      text: tc.text,
      isProposal: tc.isProposal,
      proposalStatus: tc.status,
      isDone: st?.isDone ?? false,
      doneAt:
        meta?.at ?? (st?.isDone ? this.meta(project, phase.code).doneAt : null),
      doneBy: person(
        meta?.by ?? (st?.isDone ? this.meta(project, phase.code).doneBy : null),
      ),
      note: meta?.note ?? null,
    };
  }

  private phaseView(project: MockProject, code: string): PhaseView {
    const phase = this.jsonPhase(code);
    const state = project.state!;
    const ps = this.phaseState(state, code);
    const meta = this.meta(project, code);
    const progress = phaseProgress(this.enginePhase(code), ps, state, {
      today: this.today,
      deltas: this.deltas(project, code),
    });
    // steps and checks are replaced by the project's own below.
    const template = this.templatePhaseView(phase);
    const reports = project.reports.filter((r) => r.phaseCode === code);
    return {
      ...template,
      projectPhaseId: project.header.id * 100 + phase.sort,
      status: upper(progress.status),
      planStart: ps.planStart,
      planEnd: ps.planEnd,
      actualStart: ps.actualStart,
      actualEnd: ps.actualEnd,
      responsible: {
        text: meta.responsibleText ?? phase.responsibleDefault,
        isProposal:
          meta.responsibleText === null && phase.responsibleIsProposal,
        user: person(meta.responsibleUser),
        helper: null,
      },
      notes: meta.notes,
      doneBy: person(meta.doneBy),
      doneAt: meta.doneAt,
      doneReason: meta.doneReason,
      progress,
      steps: phase.steps.map((s) => this.stepView(project, phase, s)),
      checks: phase.engineerChecks
        .filter(
          (c) => this.templateCheckView(phase, c.sort).status !== 'fshire',
        )
        .map((c) => this.checkView(project, phase, c.sort)),
      openProblems: project.problems.filter(
        (p) => p.phaseCode === code && p.status === 'HAPUR',
      ).length,
      reportsCount: reports.length,
      lastReportAt:
        reports
          .map((r) => r.submittedAt)
          .sort()
          .reverse()[0] ?? null,
    };
  }

  private problemView(p: MockProblem): ProblemView {
    return {
      id: p.id,
      projectId: p.projectId,
      phaseCode: p.phaseCode,
      reportId: p.reportId,
      text: p.text,
      status: p.status,
      openedAt: p.openedAt,
      openedBy: person(p.openedBy),
      resolvedAt: p.resolvedAt,
      resolvedBy: person(p.resolvedBy),
      resolution: p.resolution,
    };
  }

  private hasReportToday(project: MockProject) {
    return project.reports.some((r) => r.reportDate === this.today);
  }

  private detail(project: MockProject): ProjectDetail {
    const state = project.state;
    const bp = project.blueprint;
    const progress = state
      ? projectProgress(this.engine, state, {
          today: this.today,
          deltasByPhase: this.deltasByPhase(project),
        })
      : null;
    return {
      today: this.today,
      project: { ...project.header },
      blueprint: bp
        ? {
            templateCode: DEMO_BLUEPRINT.template.code,
            options: { ...bp.options },
            quantities: { ...bp.quantities },
            quantitiesNote: bp.quantitiesNote,
            blocks: bp.blocks.map((b) => ({ ...b })),
            workdays: [...bp.workdays],
            timezone: PROJECT_TIMEZONE,
            fieldStart: bp.fieldStart,
            plannedEnd: bp.plannedEnd,
            derived: {
              pilesPerTable: pilesPerTable(bp.quantities),
              panelsPerTable: panelsPerTable(bp.quantities),
            },
            createdAt: bp.createdAt,
          }
        : null,
      progress,
      phases: state
        ? this.engine.phases.map((p) => this.phaseView(project, p.code))
        : [],
      problems: project.problems.map((p) => this.problemView(p)),
      members: project.members.map((m) => ({ ...m, user: { ...m.user } })),
      reportsCount: project.reports.length,
      hasReportToday:
        progress && progress.gateOpen ? this.hasReportToday(project) : null,
    };
  }

  private row(project: MockProject): ProjectRow {
    const state = project.state;
    const progress = state
      ? projectProgress(this.engine, state, { today: this.today })
      : null;
    const last = [...project.reports].sort((a, b) =>
      a.submittedAt < b.submittedAt ? 1 : -1,
    )[0];
    return {
      id: project.header.id,
      code: project.header.code,
      title: project.header.title,
      location: project.header.location,
      client: project.header.client,
      contractor: project.header.contractor,
      capacityKw: project.header.capacityKw,
      capacityLabel: project.header.capacityLabel,
      mountType: project.header.mountType,
      mountTypeLabel: project.header.mountTypeLabel,
      hasBlueprint: !!state,
      progress: progress
        ? {
            pct: progress.pct,
            phasesDone: progress.phasesDone,
            phasesApplicable: progress.phasesApplicable,
            phasesInProgress: progress.phasesInProgress.map((c) =>
              this.phaseRef(c),
            ),
            nextPhase: progress.nextPhase
              ? this.phaseRef(progress.nextPhase)
              : null,
            gateOpen: progress.gateOpen,
          }
        : null,
      openProblems: project.problems.filter((p) => p.status === 'HAPUR').length,
      lastReport: last
        ? {
            id: last.id,
            reportDate: last.reportDate,
            submittedAt: last.submittedAt,
            status: last.status,
          }
        : null,
      hasReportToday:
        progress && progress.gateOpen ? this.hasReportToday(project) : null,
      isLive: project.header.isLive,
    };
  }

  private reportView(project: MockProject, r: MockReport): ReportView {
    const phase = this.jsonPhase(r.phaseCode);
    return {
      id: r.id,
      clientId: r.clientId,
      projectId: project.header.id,
      projectTitle: project.header.title,
      phase: this.phaseRef(r.phaseCode),
      reporter: {
        id: r.reporter.id,
        fullName: r.reporter.fullName,
        roleLabel: r.reporter.roleLabel,
      },
      reportDate: r.reportDate,
      submittedAt: r.submittedAt,
      status: capitalizeStatus(r.status),
      note: r.note,
      hasProblem: r.hasProblem,
      problemText: r.problemText,
      supersedesReportId: r.supersedesReportId,
      reviewedBy: person(r.reviewedBy),
      reviewedAt: r.reviewedAt,
      reviewNote: r.reviewNote,
      lines: r.lines.map((l): ReportLineView => {
        const step = l.stepCode
          ? (phase.steps.find((s) => s.code === l.stepCode) ?? null)
          : null;
        return {
          id: l.id,
          stepCode: l.stepCode,
          stepTitle: step?.title ?? null,
          unitCode: step
            ? (step.unit?.code ?? null)
            : (phase.unit?.code ?? null),
          qtyDelta: l.qtyDelta,
          checkDone: l.checkDone,
          tableLabel: l.tableLabel,
          segmentIndex: l.segmentIndex,
          overrideReason: l.overrideReason,
          label: lineLabel(step, phase, l.qtyDelta, l.checkDone, l.tableLabel),
        };
      }),
      photos: r.photos.map((p): PhotoView => ({
        id: p.id,
        clientPhotoId: p.clientPhotoId,
        uploaded: p.uploaded,
        url: p.uploaded ? PHOTO_PLACEHOLDER : null,
        takenAt: p.takenAt,
        caption: p.caption,
        width: p.uploaded ? 160 : null,
        height: p.uploaded ? 120 : null,
      })),
      photosExpected: r.photos.length,
      photosUploaded: r.photos.filter((p) => p.uploaded).length,
      photosRequired: minPhotosFor(r.phaseCode),
      warnings: r.status === 'SENT' ? r.warnings : [],
    };
  }

  private findReport(reportId: string) {
    for (const project of this.projects) {
      const report = project.reports.find((r) => r.id === reportId);
      if (report) return { project, report };
    }
    throw new Error('Raporti nuk u gjet');
  }

  private linesOf(input: SubmitReportInput): LineInput[] {
    return input.lines.map((l) => ({
      stepCode: l.stepCode,
      qtyDelta: Number(l.qtyDelta) || 0,
      checkDone: !!l.checkDone,
      tableLabel: l.tableLabel ?? null,
      segmentIndex: l.segmentIndex ?? null,
      overrideReason: l.overrideReason ?? null,
    }));
  }

  // ---------- Me, template ----------

  me(): Promise<TerreniMe> {
    const member = this.projects.find((p) =>
      p.members.some(
        (m) => m.user.id === this.actor.id && m.role === 'RAPORTUES',
      ),
    );
    return this.wait({
      user: person(this.actor)!,
      access: this.access,
      capabilities: {
        read: CAPABILITIES.read.includes(this.access),
        report: CAPABILITIES.report.includes(this.access),
        review: CAPABILITIES.review.includes(this.access),
        manage: CAPABILITIES.manage.includes(this.access),
        audit: CAPABILITIES.audit.includes(this.access),
        archive: CAPABILITIES.archive.includes(this.access),
      },
      projectId:
        this.access === 'RAPORTUES' ? (member?.header.id ?? null) : null,
      today: this.today,
    });
  }

  template(): Promise<TemplateView> {
    this.need('read');
    return this.wait({
      code: DEMO_BLUEPRINT.template.code,
      projectType: 'TOKE',
      name: DEMO_BLUEPRINT.template.name,
      source: DEMO_BLUEPRINT.template.source,
      createdFrom: DEMO_BLUEPRINT.template.createdFrom,
      version: DEMO_BLUEPRINT.schemaVersion,
      quantityKeys: [...DEMO_BLUEPRINT.quantityKeys],
      options: DEMO_BLUEPRINT.options.map((o) => ({
        ...o,
        affects: DEMO_BLUEPRINT.phases.flatMap((p) => [
          ...(p.optionKey === o.key ? [`${p.nr} ${p.shortTitle}`] : []),
          ...p.steps.filter((s) => s.optionKey === o.key).map((s) => s.nr),
        ]),
      })),
      sections: DEMO_BLUEPRINT.sections.map((s) => ({ ...s })),
      phases: DEMO_BLUEPRINT.phases.map((p) => this.templatePhaseView(p)),
    });
  }

  decideCheck(
    checkId: number,
    input: DecideCheckInput,
  ): Promise<TemplateCheckView> {
    this.need('manage');
    const phase = DEMO_BLUEPRINT.phases.find((p) =>
      p.engineerChecks.some(
        (c) => syntheticCheckId(p.sort, c.sort) === checkId,
      ),
    );
    if (!phase) throw new Error('Kontrolli nuk u gjet');
    const sort = checkId - phase.sort * 100;
    this.checkStatus.set(checkId, {
      status: input.status === 'MIRATUAR' ? 'miratuar' : 'fshire',
      by: this.actor,
      at: new Date().toISOString(),
    });
    const enginePhase = this.enginePhase(phase.code);
    const check = enginePhase.checks.find((c) => c.id === checkId);
    if (check)
      check.status = input.status === 'MIRATUAR' ? 'miratuar' : 'fshire';
    return this.wait(this.templateCheckView(phase, sort));
  }

  // ---------- Lists ----------

  listProjects(): Promise<ProjectList> {
    this.need('read');
    const rows = this.projects.map((p) => this.row(p));
    return this.wait({
      today: this.today,
      rows,
      summary: {
        total: rows.length,
        toke: rows.filter((r) => r.mountType === 'TOKE').length,
        kulm: rows.filter((r) => r.mountType !== 'TOKE').length,
        withProblems: rows.filter((r) => r.openProblems > 0).length,
        withoutReportToday: rows
          .filter((r) => r.hasReportToday === false)
          .map((r) => ({ id: r.id, title: r.title })),
        reviewQueue: this.projects
          .flatMap((p) => p.reports)
          .filter((r) => r.status === 'SENT').length,
      },
    });
  }

  reviewQueue(): Promise<ReviewQueue> {
    this.need('review');
    const items = this.projects
      .flatMap((project) =>
        project.reports
          .filter((r) => r.status === 'SENT')
          .map((r) => this.reportView(project, r)),
      )
      .sort((a, b) => (a.submittedAt < b.submittedAt ? 1 : -1))
      .map((report) => ({
        report,
        reporterLabel: report.reporter.roleLabel,
        lineLabels: report.lines.map((l) => l.label),
      }));
    return this.wait({ today: this.today, items });
  }

  // ---------- One project ----------

  project(projectId: number): Promise<ProjectDetail> {
    this.need('read');
    return this.wait(this.detail(this.projectOf(projectId)));
  }

  harta(projectId: number): Promise<HartaView> {
    this.need('read');
    const { project, blueprint, state } = this.withBlueprint(projectId);
    const totals = hartaTotals(this.engine, state);
    return this.wait({
      blocks: blueprint.blocks.map((b) => ({ ...b })),
      panelsPerTable: totals.panelsPerTable,
      pilesPerTable: totals.pilesPerTable,
      tables: project.tables.map((t, i) => ({
        id: projectId * 1000 + i + 1,
        ...t,
      })),
      trench: {
        totalM: blueprint.quantities.kanale ?? 0,
        segmentLength: 50,
        openM: totals.trenchOpenM,
        layersM: [...totals.layersM],
        segments: project.segments.map((s) => ({
          id: projectId * 1000 + s.segIndex + 1,
          ...s,
        })),
      },
    });
  }

  instantiate(
    projectId: number,
    input: InstantiateInput,
  ): Promise<ProjectDetail> {
    this.need('manage');
    const project = this.projectOf(projectId);
    if (project.header.mountType !== 'TOKE') {
      throw new Error(
        'Fazat e punës në tokë vlejnë vetëm për projekte në tokë. Ndryshoni llojin e montimit.',
      );
    }
    if (project.blueprint && project.state)
      return this.wait(this.detail(project));
    const quantities = { ...(input.quantities ?? {}) };
    project.blueprint = {
      options: {
        kontejneri: true,
        rrethoja: true,
        trafostacioni: true,
        ...(input.options ?? {}),
      },
      quantities,
      quantitiesNote: input.quantitiesNote ?? null,
      blocks: (input.blocks ?? []).map((b) => ({ ...b })),
      workdays: input.workdays ?? [1, 2, 3, 4, 5, 6],
      fieldStart: input.fieldStart ?? null,
      plannedEnd: input.plannedEnd ?? null,
      createdAt: new Date().toISOString(),
    };
    project.state = {
      options: project.blueprint.options,
      quantities: project.blueprint.quantities,
      workdays: project.blueprint.workdays,
      phases: this.engine.phases.map((tp) => {
        const base = emptyPhaseState(tp);
        return tp.optionKey &&
          project.blueprint!.options[tp.optionKey] === false
          ? { ...base, status: 'nuk_aplikohet' as const }
          : base;
      }),
    };
    this.rebuildHarta(project);
    return this.wait(this.detail(project));
  }

  setOption(
    projectId: number,
    key: string,
    value: boolean,
  ): Promise<ProjectDetail> {
    this.need('manage');
    const { project, blueprint, state } = this.withBlueprint(projectId);
    if (!this.engine.optionKeys.includes(key))
      throw new Error('Opsioni nuk është i vlefshëm');
    blueprint.options[key] = value;
    for (const phase of state.phases) {
      const tp = this.enginePhase(phase.code);
      if (tp.optionKey !== key) continue;
      if (!value && phase.status !== 'kryer') phase.status = 'nuk_aplikohet';
      if (value && phase.status === 'nuk_aplikohet')
        phase.status = 'planifikuar';
    }
    return this.wait(this.detail(project));
  }

  setQuantities(
    projectId: number,
    input: SetQuantitiesInput,
  ): Promise<ProjectDetail> {
    this.need('manage');
    const { project, blueprint, state } = this.withBlueprint(projectId);
    for (const [key, value] of Object.entries(input.quantities)) {
      if (!this.engine.quantityKeys.includes(key))
        throw new Error(`Sasia "${key}" nuk njihet.`);
      if (!Number.isFinite(value) || value < 0)
        throw new Error(`Sasia "${key}" duhet të jetë numër jo negativ.`);
      for (const tp of this.engine.phases) {
        const ps = this.phaseState(state, tp.code);
        if (tp.unitQuantityKey === key && ps.doneQty > value) {
          throw new Error(
            `Sasia e re për "${key}" (${value}) është më e vogël se sa është kryer te faza ${tp.nr} (${ps.doneQty}).`,
          );
        }
        for (const step of tp.steps) {
          const done = ps.steps.find((s) => s.code === step.code)?.doneQty ?? 0;
          if (step.unitQuantityKey === key && done > value) {
            throw new Error(
              `Sasia e re për "${key}" (${value}) është më e vogël se sa është kryer te ${step.code} (${done}).`,
            );
          }
        }
      }
    }
    Object.assign(blueprint.quantities, input.quantities);
    if (input.note !== undefined) blueprint.quantitiesNote = input.note;
    this.rebuildHarta(project);
    return this.wait(this.detail(project));
  }

  setBlocks(projectId: number, input: SetBlocksInput): Promise<HartaView> {
    this.need('manage');
    const { project, blueprint } = this.withBlueprint(projectId);
    blueprint.blocks = input.blocks.map((b) => ({ ...b }));
    this.rebuildHarta(project);
    return this.harta(projectId);
  }

  setPlan(projectId: number, input: PlanInput): Promise<ProjectDetail> {
    this.need('manage');
    const { project, blueprint, state } = this.withBlueprint(projectId);
    if (input.workdays) {
      blueprint.workdays.splice(
        0,
        blueprint.workdays.length,
        ...input.workdays,
      );
    }
    if (input.fieldStart !== undefined) blueprint.fieldStart = input.fieldStart;
    if (input.plannedEnd !== undefined) blueprint.plannedEnd = input.plannedEnd;
    for (const p of input.phases ?? []) {
      const ps = state.phases.find((x) => x.code === p.code);
      if (!ps) continue;
      ps.planStart = p.planStart;
      ps.planEnd = p.planEnd;
    }
    return this.wait(this.detail(project));
  }

  /** The mock has ground demo data only: roof projects keep their notice. */
  setPermitStep(): Promise<ProjectDetail> {
    return Promise.reject(
      new Error('Leja dhe kyçja nuk është në të dhënat demo.'),
    );
  }

  setMountType(
    projectId: number,
    input: MountTypeInput,
  ): Promise<ProjectDetail> {
    this.need('manage');
    const project = this.projectOf(projectId);
    if (
      project.state &&
      input.mountType !== 'TOKE' &&
      project.state.phases.some((p) => p.status !== 'planifikuar')
    ) {
      throw new Error(
        'Projekti ka punë të raportuar në tokë: lloji i montimit nuk ndryshohet më.',
      );
    }
    project.header.mountType = input.mountType;
    project.header.mountTypeLabel = MOUNT_TYPE_LABELS[input.mountType];
    return this.wait(this.detail(project));
  }

  // ---------- Phases, steps, checks ----------

  setPhaseStatus(
    projectId: number,
    code: string,
    input: PhaseStatusInput,
  ): Promise<PhaseView> {
    this.need('manage');
    const { project, state } = this.withBlueprint(projectId);
    const ps = this.phaseState(state, code);
    const meta = this.meta(project, code);
    if (input.status === 'KRYER') {
      const progress = phaseProgress(this.enginePhase(code), ps, state, {
        today: this.today,
      });
      if (!progress.applicable)
        throw new Error(
          `Faza ${this.jsonPhase(code).nr} nuk aplikohet për këtë projekt.`,
        );
      if (progress.blockers.length && !input.reason?.trim()) {
        throw new Error(
          `Faza nuk mund të mbyllet: ${progress.blockers.join(' ')} Shkruani arsyen për ta mbyllur gjithsesi.`,
        );
      }
      ps.status = 'kryer';
      ps.actualEnd = this.today;
      ps.actualStart ??= this.today;
      meta.doneBy = this.actor;
      meta.doneAt = new Date().toISOString();
      meta.doneReason = progress.blockers.length
        ? (input.reason ?? null)
        : null;
    } else {
      if (ps.status === 'nuk_aplikohet')
        throw new Error('Aktivizoni opsionin te Plani para se të hapni fazën.');
      ps.status = input.status === 'NE_PUNE' ? 'ne_pune' : 'planifikuar';
      ps.actualEnd = null;
      meta.doneBy = null;
      meta.doneAt = null;
      meta.doneReason = null;
    }
    return this.wait(this.phaseView(project, code));
  }

  patchPhase(
    projectId: number,
    code: string,
    input: PhasePatchInput,
  ): Promise<PhaseView> {
    this.need('manage');
    const { project } = this.withBlueprint(projectId);
    const meta = this.meta(project, code);
    if (input.responsibleText !== undefined)
      meta.responsibleText = input.responsibleText;
    if (input.responsibleUserId !== undefined)
      meta.responsibleUser = userById(input.responsibleUserId);
    if (input.notes !== undefined) meta.notes = input.notes;
    return this.wait(this.phaseView(project, code));
  }

  setStepDone(
    projectId: number,
    code: string,
    input: StepDoneInput,
  ): Promise<StepView> {
    this.need('review');
    const { project, state } = this.withBlueprint(projectId);
    const phaseCode = code.split('.')[0] ?? code;
    const phase = this.jsonPhase(phaseCode);
    const step = phase.steps.find((s) => s.code === code);
    if (!step) throw new Error(`Nënfaza ${code} nuk ekziston.`);
    if (step.kind !== 'check')
      throw new Error(`Nënfaza ${code} raportohet me sasi, jo me ✓.`);
    const ps = this.phaseState(state, phaseCode);
    const st = ps.steps.find((s) => s.code === code);
    if (!st) throw new Error(`Nënfaza ${code} nuk ekziston.`);
    st.isDone = input.isDone;
    if (input.isDone && ps.status === 'planifikuar') ps.status = 'ne_pune';
    this.meta(project, phaseCode).stepDone[code] = input.isDone
      ? { at: new Date().toISOString(), by: this.actor }
      : undefined;
    return this.wait(this.stepView(project, phase, step));
  }

  setStepTitle(
    projectId: number,
    code: string,
    input: StepTitleInput,
  ): Promise<StepView> {
    this.need('manage');
    const { project } = this.withBlueprint(projectId);
    const phaseCode = code.split('.')[0] ?? code;
    const phase = this.jsonPhase(phaseCode);
    const step = phase.steps.find((s) => s.code === code);
    if (!step) throw new Error(`Nënfaza ${code} nuk ekziston.`);
    if (!step.isEditableSlot)
      throw new Error('Vetëm nënfazat "Etj." mund të riemërohen.');
    this.meta(project, phaseCode).titles[code] = input.title.trim();
    return this.wait(this.stepView(project, phase, step));
  }

  setCheck(checkId: number, input: CheckInput): Promise<CheckView> {
    this.need('review');
    const projectId = Math.floor(checkId / 10000);
    const templateCheckId = checkId % 10000;
    const { project, state } = this.withBlueprint(projectId);
    const phase = DEMO_BLUEPRINT.phases.find((p) =>
      p.engineerChecks.some(
        (c) => syntheticCheckId(p.sort, c.sort) === templateCheckId,
      ),
    );
    if (!phase) throw new Error('Kontrolli nuk u gjet');
    const ps = this.phaseState(state, phase.code);
    const cs = ps.checks.find((c) => c.templateCheckId === templateCheckId);
    if (!cs) throw new Error('Kontrolli nuk u gjet');
    cs.isDone = input.isDone;
    this.meta(project, phase.code).checks[templateCheckId] = {
      note: input.note ?? null,
      at: input.isDone ? new Date().toISOString() : null,
      by: input.isDone ? this.actor : null,
    };
    return this.wait(
      this.checkView(project, phase, templateCheckId - phase.sort * 100),
    );
  }

  // ---------- Problems, members, audit ----------

  problems(
    projectId: number,
    status?: ProblemStatusCode,
  ): Promise<ProblemView[]> {
    this.need('read');
    const project = this.projectOf(projectId);
    return this.wait(
      project.problems
        .filter((p) => !status || p.status === status)
        .map((p) => this.problemView(p)),
    );
  }

  openProblem(
    projectId: number,
    input: OpenProblemInput,
  ): Promise<ProblemView> {
    this.need('review');
    const project = this.projectOf(projectId);
    const problem: MockProblem = {
      id: this.id(),
      projectId,
      phaseCode: input.phaseCode ?? null,
      reportId: null,
      text: input.text.trim(),
      status: 'HAPUR',
      openedAt: new Date().toISOString(),
      openedBy: this.actor,
      resolvedAt: null,
      resolvedBy: null,
      resolution: null,
    };
    project.problems.unshift(problem);
    return this.wait(this.problemView(problem));
  }

  resolveProblem(
    problemId: number,
    input: ResolveProblemInput,
  ): Promise<ProblemView> {
    this.need('review');
    const problem = this.projects
      .flatMap((p) => p.problems)
      .find((p) => p.id === problemId);
    if (!problem) throw new Error('Problemi nuk u gjet');
    problem.status = 'ZGJIDHUR';
    problem.resolution = input.resolution.trim();
    problem.resolvedAt = new Date().toISOString();
    problem.resolvedBy = this.actor;
    return this.wait(this.problemView(problem));
  }

  members(projectId: number): Promise<MemberView[]> {
    this.need('read');
    return this.wait(
      this.projectOf(projectId).members.map((m) => ({
        ...m,
        user: { ...m.user },
      })),
    );
  }

  setMembers(projectId: number, input: MembersInput): Promise<MemberView[]> {
    this.need('manage');
    const project = this.projectOf(projectId);
    for (const m of input.members) {
      if (m.role !== 'RAPORTUES') continue;
      const elsewhere = this.projects.find(
        (p) =>
          p.header.id !== projectId &&
          p.members.some(
            (x) => x.user.id === m.userId && x.role === 'RAPORTUES',
          ),
      );
      if (elsewhere)
        throw new Error(
          `Raportuesi është tashmë anëtar i projektit "${elsewhere.header.title}".`,
        );
    }
    project.members = input.members.map((m, i) => {
      const user = userById(m.userId);
      if (!user) throw new Error(`Përdoruesi ${m.userId} nuk u gjet`);
      return demoMember(projectId * 10 + i, user, m.role);
    });
    return this.members(projectId);
  }

  audit(): Promise<AuditPage> {
    this.need('audit');
    return this.wait({ items: [], nextCursor: null });
  }

  // ---------- Reports ----------

  reports(projectId: number, query: ReportsQuery = {}): Promise<ReportPage> {
    this.need('read');
    const project = this.projectOf(projectId);
    const all = project.reports
      .filter(
        (r) =>
          (!query.phase || r.phaseCode === query.phase) &&
          (!query.status || r.status === query.status),
      )
      .sort((a, b) => (a.submittedAt < b.submittedAt ? 1 : -1));
    const limit = Math.min(Math.max(query.limit ?? 20, 1), 50);
    const start = query.cursor ? Number(query.cursor) || 0 : 0;
    const items = all
      .slice(start, start + limit)
      .map((r) => this.reportView(project, r));
    return this.wait({
      items,
      nextCursor: start + limit < all.length ? String(start + limit) : null,
      total: all.length,
    });
  }

  // Raporti v2 is not in the demo data: the mock's me() leaves the flag
  // off, so the screens never ask for these.
  reportSheet(): Promise<ReportSheet> {
    return Promise.reject(
      new Error('Fleta e raportit nuk është në të dhënat demo.'),
    );
  }

  openReport(): Promise<{ ok: boolean }> {
    return this.wait({ ok: true });
  }

  archiveDay(): Promise<ArchiveDay> {
    return Promise.reject(new Error('Arkivi nuk është në të dhënat demo.'));
  }

  archiveMonth(): Promise<ArchiveMonth> {
    return Promise.reject(new Error('Arkivi nuk është në të dhënat demo.'));
  }

  archiveSearch(): Promise<ArchiveSearch> {
    return Promise.reject(new Error('Arkivi nuk është në të dhënat demo.'));
  }

  downloadReportPdf(): Promise<string> {
    return Promise.reject(new Error('PDF nuk është në të dhënat demo.'));
  }

  downloadArchiveDayPdf(): Promise<string> {
    return Promise.reject(new Error('PDF nuk është në të dhënat demo.'));
  }

  formUnits(): Promise<FormUnits> {
    return Promise.resolve({});
  }

  report(reportId: string): Promise<ReportView> {
    this.need('read');
    const { project, report } = this.findReport(reportId);
    return this.wait(this.reportView(project, report));
  }

  private submitTo(
    project: MockProject,
    input: SubmitReportInput,
    reporter: DemoUser,
  ): SubmitReportResult {
    const state = project.state;
    if (!state)
      throw new Error('Ky projekt nuk ka ende fazat e punës në tokë.');
    const existing = project.reports.find(
      (r) => r.reporter.id === reporter.id && r.clientId === input.clientId,
    );
    if (existing) {
      return {
        reportId: existing.id,
        status: existing.status,
        created: false,
        warnings: existing.warnings,
        photosExpected: existing.photos.length,
        photosUploaded: existing.photos.filter((p) => p.uploaded).length,
        photosRequired: minPhotosFor(existing.phaseCode),
      };
    }
    const result = applyLines(
      this.engine,
      state,
      input.phaseCode,
      this.linesOf(input),
      input.reportDate,
    );
    const hard = hardViolations(result);
    if (hard.length) throw new Error(hard.map((v) => v.message).join(' '));
    const report: MockReport = {
      id: input.id,
      clientId: input.clientId,
      projectId: project.header.id,
      phaseCode: input.phaseCode,
      reporter,
      reportDate: input.reportDate,
      submittedAt: new Date().toISOString(),
      status: 'SENT',
      note: input.note ?? null,
      hasProblem: !!input.hasProblem,
      problemText: input.problemText ?? null,
      supersedesReportId: input.supersedesReportId ?? null,
      reviewedBy: null,
      reviewedAt: null,
      reviewNote: null,
      lines: this.linesOf(input).map((l) => ({
        id: this.id(),
        stepCode: l.stepCode,
        qtyDelta: l.qtyDelta,
        checkDone: l.checkDone,
        tableLabel: l.tableLabel ?? null,
        segmentIndex: l.segmentIndex ?? null,
        overrideReason: l.overrideReason ?? null,
      })),
      photos: input.photos.map((p) => ({
        id: this.id(),
        clientPhotoId: p.clientPhotoId,
        uploaded: false,
        takenAt: p.takenAt ?? null,
        caption: p.caption ?? null,
      })),
      warnings: warningsOf(result),
    };
    project.reports.unshift(report);
    return {
      reportId: report.id,
      status: 'SENT',
      created: true,
      warnings: report.warnings,
      photosExpected: report.photos.length,
      photosUploaded: 0,
      photosRequired: minPhotosFor(report.phaseCode),
    };
  }

  private checkFor(
    project: MockProject,
    input: SubmitReportInput,
  ): CheckReportResult {
    const state = project.state;
    if (!state)
      throw new Error('Ky projekt nuk ka ende fazat e punës në tokë.');
    const result = applyLines(
      this.engine,
      state,
      input.phaseCode,
      this.linesOf(input),
      input.reportDate,
    );
    const errors = hardViolations(result);
    return {
      ok: errors.length === 0,
      errors,
      warnings: warningsOf(result),
      photosRequired: minPhotosFor(input.phaseCode),
    };
  }

  submitReport(
    projectId: number,
    input: SubmitReportInput,
  ): Promise<SubmitReportResult> {
    this.need('report');
    return this.wait(
      this.submitTo(this.projectOf(projectId), input, this.actor),
    );
  }

  checkReport(
    projectId: number,
    input: SubmitReportInput,
  ): Promise<CheckReportResult> {
    this.need('report');
    return this.wait(this.checkFor(this.projectOf(projectId), input));
  }

  uploadPhoto(
    reportId: string,
    clientPhotoId: string,
    _file: Blob,
    meta?: PhotoMeta,
  ): Promise<PhotoUploadResult> {
    this.need('report');
    const { project, report } = this.findReport(reportId);
    if (report.status !== 'SENT')
      throw new Error(
        'Fotot ngarkohen vetëm sa raporti është i dërguar (pa shqyrtim).',
      );
    let photo = report.photos.find((p) => p.clientPhotoId === clientPhotoId);
    if (!photo) {
      photo = {
        id: this.id(),
        clientPhotoId,
        uploaded: false,
        takenAt: null,
        caption: null,
      };
      report.photos.push(photo);
    }
    photo.uploaded = true;
    if (meta?.takenAt) photo.takenAt = meta.takenAt;
    if (meta?.caption) photo.caption = meta.caption;
    const view = this.reportView(project, report);
    return this.wait({
      photo: view.photos.find((p) => p.clientPhotoId === clientPhotoId)!,
      photosUploaded: view.photosUploaded,
      photosExpected: view.photosExpected,
    });
  }

  review(reportId: string, input: ReviewInput): Promise<ReviewResult> {
    this.need('review');
    const { project, report } = this.findReport(reportId);
    const state = project.state!;
    if (report.status !== 'SENT') {
      throw new Error(
        `Raporti është shqyrtuar tashmë (${report.status === 'APPROVED' ? 'miratuar' : 'refuzuar'}).`,
      );
    }
    if (input.decision === 'REJECTED') {
      report.status = 'REJECTED';
    } else {
      const uploaded = report.photos.filter((p) => p.uploaded).length;
      if (uploaded < minPhotosFor(report.phaseCode)) {
        throw new Error(
          `Raporti ka ${uploaded} foto të ngarkuara; duhen të paktën ${minPhotosFor(report.phaseCode)}.`,
        );
      }
      for (const o of input.overrides ?? []) {
        const line = report.lines.find((l) => l.id === o.lineId);
        if (line) line.overrideReason = o.reason;
      }
      const lines: LineInput[] = report.lines.map((l) => ({ ...l }));
      const result = applyLines(
        this.engine,
        state,
        report.phaseCode,
        lines,
        report.reportDate,
      );
      if (result.violations.length)
        throw new Error(result.violations.map((v) => v.message).join(' '));
      const index = state.phases.findIndex((p) => p.code === report.phaseCode);
      if (index >= 0) state.phases[index] = result.phase;
      else state.phases.push(result.phase);
      for (const l of report.lines) {
        if (l.tableLabel || l.segmentIndex !== null) {
          project.explicit.push({
            phaseCode: report.phaseCode,
            stepCode: l.stepCode,
            qtyDelta: l.qtyDelta,
            tableLabel: l.tableLabel,
            segmentIndex: l.segmentIndex,
          });
        }
      }
      this.rebuildHarta(project);
      if (report.hasProblem && report.problemText) {
        project.problems.unshift({
          id: this.id(),
          projectId: project.header.id,
          phaseCode: report.phaseCode,
          reportId: report.id,
          text: report.problemText,
          status: 'HAPUR',
          openedAt: new Date().toISOString(),
          openedBy: report.reporter,
          resolvedAt: null,
          resolvedBy: null,
          resolution: null,
        });
      }
      report.status = 'APPROVED';
      report.warnings = [];
    }
    report.reviewedBy = this.actor;
    report.reviewedAt = new Date().toISOString();
    report.reviewNote = input.note ?? null;
    return this.wait({
      report: this.reportView(project, report),
      phase: this.phaseView(project, report.phaseCode),
      progress: projectProgress(this.engine, state, { today: this.today }),
    });
  }

  // ---------- Live events ----------

  eventsToken(): Promise<StreamToken> {
    return this.wait({ token: 'mock', expiresIn: 60 });
  }

  eventsUrl(): string | null {
    return null;
  }

  // ---------- Reporter ----------

  /** The reporter in the mock: the actor when he is one, else Fatos on Drenas. */
  private reporter() {
    const actor = this.access === 'RAPORTUES' ? this.actor : DEMO_USERS.fatos;
    const project = this.projects.find((p) =>
      p.members.some((m) => m.user.id === actor.id && m.role === 'RAPORTUES'),
    );
    if (!project || !project.state)
      throw new Error(
        'Nuk jeni anëtar i asnjë projekti në terren. Kontaktoni zyrën.',
      );
    return { actor, project, state: project.state };
  }

  private reporterCard(project: MockProject, code: string): ReporterPhaseCard {
    const view = this.phaseView(project, code);
    return {
      phase: { ...this.phaseRef(code), title: view.title },
      status: view.status,
      isSequential: view.isSequential,
      unit: view.unit,
      progress: view.progress,
      steps: view.steps.filter((s) => s.applicable),
      photosRequired: minPhotosFor(code),
      tableLabels: project.tables.map((t) => t.label),
      segmentCount: project.segments.length,
    };
  }

  myContext(): Promise<ReporterContext> {
    this.need('read');
    const { actor, project, state } = this.reporter();
    const progress = projectProgress(this.engine, state, {
      today: this.today,
    });
    const terren = progress.phases.filter(
      (p) =>
        p.applicable &&
        this.enginePhase(p.code).section === 'terren' &&
        p.status !== 'kryer',
    );
    return this.wait({
      user: {
        id: actor.id,
        fullName: actor.fullName,
        phone: actor.phone,
        contractor: actor.contractor,
      },
      project: { ...project.header },
      today: this.today,
      gateOpen: progress.gateOpen,
      hasReportToday: project.reports.some(
        (r) => r.reportDate === this.today && r.reporter.id === actor.id,
      ),
      phasesInProgress: terren
        .filter((p) => p.status === 'ne_pune')
        .map((p) => this.reporterCard(project, p.code)),
      reportablePhases: terren.map((p) => this.reporterCard(project, p.code)),
      recentReports: project.reports
        .filter((r) => r.reporter.id === actor.id)
        .slice(0, 5)
        .map((r) => this.reportView(project, r)),
    });
  }

  myProject(): Promise<ProjectDetail> {
    this.need('read');
    return this.wait(this.detail(this.reporter().project));
  }

  myReports(limit = 20): Promise<ReportView[]> {
    this.need('read');
    const { actor, project } = this.reporter();
    return this.wait(
      project.reports
        .filter((r) => r.reporter.id === actor.id)
        .slice(0, limit)
        .map((r) => this.reportView(project, r)),
    );
  }

  myReport(reportId: string): Promise<ReportView> {
    this.need('read');
    const { actor, project } = this.reporter();
    const report = project.reports.find(
      (r) => r.id === reportId && r.reporter.id === actor.id,
    );
    if (!report) throw new Error('Raporti nuk u gjet');
    return this.wait(this.reportView(project, report));
  }

  submitMyReport(input: SubmitReportInput): Promise<SubmitReportResult> {
    this.need('report');
    const { actor, project } = this.reporter();
    return this.wait(this.submitTo(project, input, actor));
  }

  checkMyReport(input: SubmitReportInput): Promise<CheckReportResult> {
    this.need('report');
    return this.wait(this.checkFor(this.reporter().project, input));
  }

  uploadMyPhoto(
    reportId: string,
    clientPhotoId: string,
    file: Blob,
    meta?: PhotoMeta,
  ): Promise<PhotoUploadResult> {
    return this.uploadPhoto(reportId, clientPhotoId, file, meta);
  }
}
