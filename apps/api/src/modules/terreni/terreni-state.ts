import {
  DealOutcome,
  Prisma,
  TerreniPermitStatus,
  TerreniPhaseStatus,
  TerreniProposalStatus,
  TerreniReportStatus,
} from '@prisma/client';
import { MOUNT_TYPE_LABELS } from './shared/terreni-blueprint';
import {
  permitCurrentStep,
  type KulmGate,
  type KulmGuideJson,
  type KulmParallelTrack,
  type KulmQuantityKey,
  type PermitStatus,
  type RoofConfig,
  type RoofState,
} from './shared/terreni-kulm';
import type {
  PhaseProgress,
  PhaseState,
  PhaseStatus,
  ProjectState,
  ProposalStatus,
  StepProgress,
} from './shared/terreni-progress';
import type {
  BlueprintView,
  CheckView,
  MemberView,
  PermitView,
  PhaseRef,
  PhaseView,
  ProblemView,
  ProjectHeader,
  ReportStatusLabel,
  RoofView,
  StepView,
  TemplatePhaseView,
  TemplateStepView,
} from './shared/terreni-types';

// Rows of the Terreni tables as the services read them, and the mapping of
// those rows to the engine's state (shared/terreni-progress.ts) and to the
// contract's views (shared/terreni-types.ts). Pure functions: no database,
// no clock.

type Tx = Prisma.TransactionClient;

export const person = { select: { id: true, fullName: true } } as const;

/** A project phase with everything the views and the engine need. */
export const phaseInclude = {
  templatePhase: true,
  steps: { include: { templateStep: true, doneBy: person } },
  checks: { include: { templateCheck: true, doneBy: person } },
  responsibleUser: person,
  helperUser: person,
  doneBy: person,
} satisfies Prisma.TerreniPhaseInclude;

export type PhaseRow = Prisma.TerreniPhaseGetPayload<{
  include: typeof phaseInclude;
}>;
export type StepRow = PhaseRow['steps'][number];
export type CheckRow = PhaseRow['checks'][number];

export const blueprintSelect = {
  projectId: true,
  templateId: true,
  options: true,
  quantities: true,
  quantitiesNote: true,
  blocks: true,
  roofConfig: true,
  timezone: true,
  reportDeadline: true,
  workdays: true,
  fieldStart: true,
  plannedEnd: true,
  createdAt: true,
  template: { select: { code: true, quantityLabels: true, gate: true } },
} satisfies Prisma.TerreniBlueprintSelect;

export type BlueprintRow = Prisma.TerreniBlueprintGetPayload<{
  select: typeof blueprintSelect;
}>;

export const projectSelect = {
  id: true,
  code: true,
  title: true,
  location: true,
  capacityKw: true,
  mountType: true,
  stage: true,
  outcome: true,
  installer: true,
  updatedAt: true,
  partner: { select: { name: true } },
  contractor: { select: { name: true } },
  manager: {
    select: { user: { select: { id: true, kind: true, active: true } } },
  },
} satisfies Prisma.ProjectSelect;

export type ProjectRow = Prisma.ProjectGetPayload<{
  select: typeof projectSelect;
}>;

export const problemInclude = {
  projectPhase: { select: { code: true } },
  openedBy: person,
  resolvedBy: person,
} satisfies Prisma.TerreniProblemInclude;

export type ProblemRow = Prisma.TerreniProblemGetPayload<{
  include: typeof problemInclude;
}>;

export const memberInclude = {
  user: {
    select: {
      id: true,
      fullName: true,
      kind: true,
      phone: true,
      contractor: { select: { name: true } },
    },
  },
} satisfies Prisma.TerreniMemberInclude;

export type MemberRow = Prisma.TerreniMemberGetPayload<{
  include: typeof memberInclude;
}>;

// ---------- Roof columns of the template (kulm-v1) ----------

type StepExtrasRow = {
  unitLabel: string | null;
  howTo: Prisma.JsonValue | null;
  howToLabel: string | null;
  record: string | null;
  isQuestion: boolean;
  questionNote: string | null;
  conditionTag: string | null;
  isGuide: boolean;
};

/** The roof columns of a template step, as the views carry them. */
export const stepExtras = (
  s: StepExtrasRow,
): Pick<
  TemplateStepView,
  | 'unitLabel'
  | 'howTo'
  | 'howToLabel'
  | 'record'
  | 'isQuestion'
  | 'questionNote'
  | 'conditionTag'
  | 'isGuide'
> => ({
  unitLabel: s.unitLabel,
  howTo: (s.howTo ?? []) as string[],
  howToLabel: s.howToLabel,
  record: s.record,
  isQuestion: s.isQuestion,
  questionNote: s.questionNote,
  conditionTag: s.conditionTag,
  isGuide: s.isGuide,
});

type PhaseExtrasRow = {
  why: string | null;
  whyIsProposal: boolean;
  safetyNote: string | null;
  questionNote: string | null;
  progressRule: string | null;
  guide: Prisma.JsonValue | null;
  reportingUnitText: string | null;
  dependsOnText: string[];
  enablesText: string[];
};

/** The roof columns of a template phase, as the views carry them. */
export const phaseExtras = (
  p: PhaseExtrasRow,
): Pick<
  TemplatePhaseView,
  | 'why'
  | 'whyIsProposal'
  | 'safetyNote'
  | 'questionNote'
  | 'progressRule'
  | 'guide'
  | 'reportingUnitText'
  | 'dependsOnText'
  | 'enablesText'
> => ({
  why: p.why,
  whyIsProposal: p.whyIsProposal,
  safetyNote: p.safetyNote,
  questionNote: p.questionNote,
  progressRule: p.progressRule,
  guide: (p.guide ?? null) as KulmGuideJson | null,
  reportingUnitText: p.reportingUnitText,
  dependsOnText: p.dependsOnText,
  enablesText: p.enablesText,
});

// ---------- Small conversions ----------

/** A DATE column (UTC midnight) as "yyyy-MM-dd". */
export const isoDay = (d: Date | null | undefined) =>
  d ? d.toISOString().slice(0, 10) : null;

/** "yyyy-MM-dd" as the DATE column's value. */
export const toDbDay = (iso: string) => new Date(`${iso}T00:00:00Z`);

export const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

export const num = (d: Prisma.Decimal | number | null | undefined) =>
  d === null || d === undefined ? 0 : Number(d);

export const decimal = (n: number) => new Prisma.Decimal(n);

export const PHASE_STATUS_CODE: Record<TerreniPhaseStatus, PhaseStatus> = {
  PLANIFIKUAR: 'planifikuar',
  NE_PUNE: 'ne_pune',
  KRYER: 'kryer',
  NUK_APLIKOHET: 'nuk_aplikohet',
};

export const PHASE_STATUS_DB: Record<PhaseStatus, TerreniPhaseStatus> = {
  planifikuar: TerreniPhaseStatus.PLANIFIKUAR,
  ne_pune: TerreniPhaseStatus.NE_PUNE,
  kryer: TerreniPhaseStatus.KRYER,
  nuk_aplikohet: TerreniPhaseStatus.NUK_APLIKOHET,
};

export const proposalCode = (s: TerreniProposalStatus): ProposalStatus =>
  s === 'MIRATUAR' ? 'miratuar' : s === 'FSHIRE' ? 'fshire' : 'propozim';

export const sortedSteps = (phase: PhaseRow) =>
  [...phase.steps].sort((a, b) => a.templateStep.sort - b.templateStep.sort);

export const sortedChecks = (phase: PhaseRow) =>
  [...phase.checks].sort((a, b) => a.templateCheck.sort - b.templateCheck.sort);

export const sortedPhases = (phases: PhaseRow[]) =>
  [...phases].sort((a, b) => a.templatePhase.sort - b.templatePhase.sort);

// ---------- Engine state ----------

export const quantitiesOf = (bp: Pick<BlueprintRow, 'quantities'>) =>
  (bp.quantities ?? {}) as Record<string, number>;

export const optionsOf = (bp: Pick<BlueprintRow, 'options'>) =>
  (bp.options ?? {}) as Record<string, boolean>;

export const blocksOf = (bp: Pick<BlueprintRow, 'blocks'>) =>
  (bp.blocks ?? []) as { id: string; tables: number }[];

export const phaseStateOf = (phase: PhaseRow): PhaseState => ({
  code: phase.code,
  status: PHASE_STATUS_CODE[phase.status],
  doneQty: num(phase.doneQty),
  planStart: isoDay(phase.planStart),
  planEnd: isoDay(phase.planEnd),
  actualStart: isoDay(phase.actualStart),
  actualEnd: isoDay(phase.actualEnd),
  steps: phase.steps.map((s) => ({
    code: s.code,
    doneQty: num(s.doneQty),
    isDone: s.isDone,
  })),
  checks: phase.checks.map((c) => ({
    templateCheckId: c.templateCheckId,
    isDone: c.isDone,
  })),
});

export const projectStateOf = (
  bp: Pick<BlueprintRow, 'options' | 'quantities' | 'workdays'>,
  phases: PhaseRow[],
): ProjectState => ({
  options: optionsOf(bp),
  quantities: quantitiesOf(bp),
  workdays: bp.workdays.length ? bp.workdays : [1, 2, 3, 4, 5, 6],
  phases: phases.map(phaseStateOf),
});

// ---------- Views ----------

export const phaseRef = (
  t: Pick<PhaseRow['templatePhase'], 'code' | 'nr' | 'shortTitle' | 'section'>,
): PhaseRef => ({
  code: t.code,
  nr: t.nr,
  shortTitle: t.shortTitle,
  section: t.section === 'PARA' ? 'para' : 'terren',
});

/** 1220 -> "1.22 MWp", 600 -> "600 kWp". */
export const capacityLabel = (kw: number | null) => {
  if (kw === null || !Number.isFinite(kw)) return null;
  if (kw >= 1000) {
    const mw = (kw / 1000).toFixed(2).replace(/\.?0+$/, '');
    return `${mw} MWp`;
  }
  return `${Math.round(kw)} kWp`;
};

export const projectHeader = (p: ProjectRow): ProjectHeader => {
  const kw = p.capacityKw === null ? null : num(p.capacityKw);
  return {
    id: p.id,
    code: p.code,
    title: p.title,
    location: p.location,
    client: p.partner?.name ?? null,
    contractor: p.contractor?.name ?? p.installer ?? null,
    capacityKw: kw,
    capacityLabel: capacityLabel(kw),
    mountType: p.mountType,
    mountTypeLabel: MOUNT_TYPE_LABELS[p.mountType],
    // The stage key, as the web's own project screens name it.
    stage: p.stage,
    isLive: p.outcome === DealOutcome.OPEN,
  };
};

export const blueprintView = (
  bp: BlueprintRow,
  derived: { pilesPerTable: number; panelsPerTable: number },
  warnings: string[],
): BlueprintView => ({
  templateCode: bp.template.code,
  options: optionsOf(bp),
  quantities: quantitiesOf(bp),
  quantitiesNote: bp.quantitiesNote,
  blocks: blocksOf(bp),
  workdays: bp.workdays,
  timezone: bp.timezone,
  fieldStart: isoDay(bp.fieldStart),
  plannedEnd: isoDay(bp.plannedEnd),
  derived,
  createdAt: bp.createdAt.toISOString(),
  ...(warnings.length ? { warnings } : {}),
  roofConfig: (bp.roofConfig ?? null) as RoofConfig | null,
  quantityLabels: (bp.template.quantityLabels ?? null) as
    KulmQuantityKey[] | null,
  gate: (bp.template.gate ?? null) as KulmGate | null,
});

export const stepView = (s: StepRow, progress: StepProgress): StepView => {
  const t = s.templateStep;
  return {
    id: t.id,
    code: t.code,
    nr: t.nr,
    ref: t.ref,
    sort: t.sort,
    title: s.titleOverride ?? t.title,
    templateTitle: t.title,
    shortTitle: t.shortTitle,
    description: t.description,
    descriptionIsProposal: t.descriptionIsProposal,
    kind: t.kind === 'UNIT' ? 'unit' : 'check',
    unit:
      t.unitCode && t.unitQuantityKey
        ? { code: t.unitCode, quantityKey: t.unitQuantityKey }
        : null,
    isEngineerCheck: t.isEngineerCheck,
    isEditableSlot: t.isEditableSlot,
    documentNote: t.documentNote,
    optionKey: t.optionKey,
    ...stepExtras(t),
    projectStepId: s.id,
    applicable: progress.applicable,
    target: progress.target,
    doneQty: progress.doneQty,
    pct: progress.pct,
    isDone: progress.isDone,
    doneAt: iso(s.doneAt),
    doneBy: s.doneBy,
  };
};

export const checkView = (c: CheckRow): CheckView => ({
  id: c.id,
  templateCheckId: c.templateCheckId,
  sort: c.templateCheck.sort,
  text: c.templateCheck.text,
  isProposal: c.templateCheck.isProposal,
  proposalStatus: proposalCode(c.templateCheck.status),
  isDone: c.isDone,
  doneAt: iso(c.doneAt),
  doneBy: c.doneBy,
  note: c.note,
});

export interface PhaseCounts {
  openProblems: number;
  reportsCount: number;
  lastReportAt: Date | null;
}

export const phaseView = (
  phase: PhaseRow,
  progress: PhaseProgress,
  counts: PhaseCounts,
): PhaseView => {
  const t = phase.templatePhase;
  const stepsByCode = new Map(progress.steps.map((s) => [s.code, s]));
  return {
    id: t.id,
    code: t.code,
    section: t.section === 'PARA' ? 'para' : 'terren',
    nr: t.nr,
    ref: t.ref,
    sort: t.sort,
    title: t.title,
    shortTitle: t.shortTitle,
    subtitle: t.subtitle,
    documentNote: t.documentNote,
    optionKey: t.optionKey,
    responsibleDefault: t.responsibleDefault,
    responsibleIsProposal: t.responsibleIsProposal,
    unit:
      t.unitCode && t.unitQuantityKey
        ? {
            code: t.unitCode,
            label: t.unitLabel,
            quantityKey: t.unitQuantityKey,
          }
        : null,
    isSequential: t.isSequential,
    isGate: t.isGate,
    risks: (t.risks ?? []) as string[],
    results: (t.results ?? []) as { name: string; isProposal: boolean }[],
    dependsOn: t.dependsOn,
    enables: t.enables,
    documentRemark: t.documentRemark,
    ...phaseExtras(t),
    projectPhaseId: phase.id,
    status: progress.status,
    planStart: isoDay(phase.planStart),
    planEnd: isoDay(phase.planEnd),
    actualStart: isoDay(phase.actualStart),
    actualEnd: isoDay(phase.actualEnd),
    responsible: {
      // The plan's person (Fazat dhe përgjegjësit) wins; the free text and
      // the pack's default stay only as a fallback.
      text:
        phase.responsibleUser?.fullName ??
        phase.responsibleText ??
        t.responsibleDefault,
      // The pack's proposal until the engineer names someone by hand.
      isProposal:
        t.responsibleIsProposal &&
        phase.responsibleText === null &&
        phase.responsibleUserId === null,
      user: phase.responsibleUser,
      helper: phase.helperUser,
    },
    notes: phase.notes,
    doneBy: phase.doneBy,
    doneAt: isoDay(phase.actualEnd),
    doneReason: phase.doneReason,
    progress,
    steps: sortedSteps(phase).map((s) =>
      stepView(s, stepsByCode.get(s.code) ?? emptyStepProgress(s)),
    ),
    // Deleted proposals (FSHIRE) are hidden everywhere.
    checks: sortedChecks(phase)
      .filter((c) => c.templateCheck.status !== 'FSHIRE')
      .map(checkView),
    openProblems: counts.openProblems,
    reportsCount: counts.reportsCount,
    lastReportAt: iso(counts.lastReportAt),
  };
};

const emptyStepProgress = (s: StepRow): StepProgress => ({
  code: s.code,
  kind: s.templateStep.kind === 'UNIT' ? 'unit' : 'check',
  applicable: true,
  unitCode: s.templateStep.unitCode,
  target: null,
  doneQty: num(s.doneQty),
  isDone: s.isDone,
  pct: 0,
});

export const problemView = (p: ProblemRow): ProblemView => ({
  id: p.id,
  projectId: p.projectId,
  phaseCode: p.projectPhase?.code ?? null,
  reportId: p.reportId,
  text: p.text,
  status: p.status,
  openedAt: p.createdAt.toISOString(),
  openedBy: p.openedBy,
  resolvedAt: iso(p.resolvedAt),
  resolvedBy: p.resolvedBy,
  resolution: p.resolution,
});

export const memberView = (m: MemberRow): MemberView => ({
  id: m.id,
  user: {
    id: m.user.id,
    fullName: m.user.fullName,
    kind: m.user.kind,
    phone: m.user.phone,
    contractor: m.user.contractor?.name ?? null,
  },
  role: m.role,
});

// ---------- Audit ----------

export interface AuditEntry {
  projectId: number | null;
  tableName: string;
  rowId: string | number;
  action: string;
  actorId: number | null;
  before?: unknown;
  after?: unknown;
}

const asJson = (value: unknown) =>
  value === undefined || value === null
    ? Prisma.JsonNull
    : (JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue);

/** One append-only TerreniAudit row, in the caller's transaction. */
export const audit = (tx: Tx, entry: AuditEntry) =>
  tx.terreniAudit.create({
    data: {
      projectId: entry.projectId,
      tableName: entry.tableName,
      rowId: String(entry.rowId),
      action: entry.action,
      actorId: entry.actorId,
      before: asJson(entry.before),
      after: asJson(entry.after),
    },
  });

/** The phase row's state for an audit's before/after. */
export const phaseSnapshot = (phase: PhaseRow) => ({
  code: phase.code,
  status: phase.status,
  doneQty: num(phase.doneQty),
  actualStart: isoDay(phase.actualStart),
  actualEnd: isoDay(phase.actualEnd),
  doneReason: phase.doneReason,
  steps: sortedSteps(phase).map((s) => ({
    code: s.code,
    doneQty: num(s.doneQty),
    isDone: s.isDone,
  })),
});

// ---------- Roof projects: fields, strings, the permit track ----------

export const roofFieldInclude = {
  strings: { orderBy: { sort: 'asc' } },
} satisfies Prisma.TerreniRoofFieldInclude;

export type RoofFieldRow = Prisma.TerreniRoofFieldGetPayload<{
  include: typeof roofFieldInclude;
}>;

/** The roof rows as the roof rules read them (shared/terreni-kulm.ts). */
export const roofStateOf = (rows: RoofFieldRow[]): RoofState => {
  const fields = [...rows].sort((a, b) => a.sort - b.sort);
  return {
    fields: fields.map((f) => ({
      label: f.label,
      sort: f.sort,
      panelsTarget: f.panelsTarget,
      uprofilaTarget: f.uprofilaTarget,
      uprofilaDone: f.uprofilaDone,
      endClamps: f.endClamps,
      midClamps: f.midClamps,
      boltsInspected: f.boltsInspected,
      roofInspected: f.roofInspected,
      clampBoltsTested: f.clampBoltsTested,
    })),
    strings: fields
      .flatMap((f) =>
        f.strings.map((s) => ({
          name: s.name,
          fieldLabel: f.label,
          inverter: s.inverter,
          nr: s.nr,
          sort: s.sort,
          panelsTarget: s.panelsTarget,
          dcLaid: s.dcLaid,
          panelsMounted: s.panelsMounted,
          vocMeasured: s.vocMeasured,
          connected: s.connected,
        })),
      )
      .sort((a, b) => a.sort - b.sort),
  };
};

export const roofView = (
  bp: Pick<BlueprintRow, 'roofConfig'>,
  roof: RoofState,
): RoofView => {
  const config = (bp.roofConfig ?? null) as RoofConfig | null;
  return {
    panelsPerString: config?.panelsPerString ?? 0,
    stringsPerInverter: config?.stringsPerInverter ?? [],
    fields: roof.fields,
    strings: roof.strings,
  };
};

export const PERMIT_STATUS_CODE: Record<TerreniPermitStatus, PermitStatus> = {
  PLANIFIKUAR: 'planifikuar',
  NE_PROCES: 'ne_proces',
  KRYER: 'kryer',
};

export const PERMIT_STATUS_DB: Record<PermitStatus, TerreniPermitStatus> = {
  planifikuar: TerreniPermitStatus.PLANIFIKUAR,
  ne_proces: TerreniPermitStatus.NE_PROCES,
  kryer: TerreniPermitStatus.KRYER,
};

/** The track of the template with the project's own statuses. */
export const permitView = (
  track: KulmParallelTrack,
  rows: {
    code: string;
    status: TerreniPermitStatus;
    doneDate: Date | null;
    note: string | null;
  }[],
): PermitView => {
  const byCode = new Map(rows.map((r) => [r.code, r]));
  const steps = [...track.steps]
    .sort((a, b) => a.sort - b.sort)
    .map((s) => {
      const row = byCode.get(s.code);
      return {
        ...s,
        status: row ? PERMIT_STATUS_CODE[row.status] : ('planifikuar' as const),
        doneDate: isoDay(row?.doneDate),
        note: row?.note ?? null,
      };
    });
  return {
    title: track.title,
    isProposal: track.isProposal,
    source: track.source,
    current: permitCurrentStep(steps),
    steps,
  };
};

/**
 * The status as people read it (SPEC §4.3): a report another replaces is
 * "zëvendësuar"; an approval that accepted less on a line is "miratuar me
 * korrigjim".
 */
export const reportStatusLabel = (
  row: {
    status: TerreniReportStatus;
    lines: { qtyDelta: unknown; qtyAccepted: unknown }[];
  },
  superseded: boolean,
): ReportStatusLabel => {
  if (superseded) return 'zevendesuar';
  if (row.status === TerreniReportStatus.SENT) return 'per_shqyrtim';
  if (row.status === TerreniReportStatus.REJECTED) return 'kthyer';
  const corrected = row.lines.some(
    (l) =>
      l.qtyAccepted !== null && Number(l.qtyAccepted) !== Number(l.qtyDelta),
  );
  return corrected ? 'miratuar_me_korrigjim' : 'miratuar';
};
