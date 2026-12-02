import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TerreniReportStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import {
  applyLines,
  phaseProgress,
  quantityOf,
  round2,
  type EnginePhase,
  type PhaseState,
  type ProjectState,
} from './shared/terreni-progress';
import type {
  AutoCheck,
  LineCorrectionInput,
  ReportSheet,
  ReportSheetStep,
  ReportStatusLabel,
  SheetFlowStep,
  SheetUnitCell,
  SheetUnitGrid,
} from './shared/terreni-types';
import {
  acceptedUnits,
  lineUnits,
  unitSetFor,
  unitShort,
  type UnitContext,
  type UnitSet,
} from './shared/terreni-units';
import { sentOnTime } from './terreni-checks';
import { TerreniChecksService } from './terreni-checks.service';
import { raportiV2Enabled } from './terreni-raporti-flag';
import { isoDay, reportStatusLabel, type PhaseRow } from './terreni-state';
import {
  NO_WORK_REASON_CODE,
  PROBLEM_LEVEL_CODE,
  reportInclude,
  TerreniStateService,
  type Loaded,
  type ReportRow,
} from './terreni-state.service';
import type { TerreniContext } from './terreni.guard';

const REPORT_NOT_FOUND = 'Raporti nuk u gjet';
export const NOT_OWN_REPORT = 'Mund të shihni vetëm raportet tuaja.';
export { sentOnTime };

type Snapshot = {
  status?: string;
  doneQty?: number;
  steps?: { code: string; doneQty: number; isDone: boolean }[];
};

/** A snapshot of the approval audit as the engine's phase state. */
const stateFromSnapshot = (base: PhaseState, snap: Snapshot): PhaseState => ({
  ...base,
  status: (snap.status?.toLowerCase() as PhaseState['status']) ?? base.status,
  doneQty: snap.doneQty ?? base.doneQty,
  steps: snap.steps
    ? snap.steps.map((s) => ({
        code: s.code,
        doneQty: s.doneQty,
        isDone: s.isDone,
      }))
    : base.steps,
});

const stepQty = (state: PhaseState, code: string | null) =>
  code === null
    ? state.doneQty
    : (state.steps.find((s) => s.code === code)?.doneQty ?? 0);

const stepDone = (state: PhaseState, code: string) =>
  state.steps.find((s) => s.code === code)?.isDone ?? false;

type VendiProposal = LineCorrectionInput & { stepCode: string | null };

/** Check "vendi"'s units and proposals, from the stored checks. */
const vendiDetail = (checks: AutoCheck[] | null) => {
  const detail = checks?.find((c) => c.code === 'vendi')?.detail as
    | {
        repeated?: {
          stepCode: string | null;
          units: string[];
          reportNos?: number[];
        }[];
        proposals?: VendiProposal[];
      }
    | null
    | undefined;
  return {
    repeated: detail?.repeated ?? [],
    proposals: detail?.proposals ?? [],
  };
};

/**
 * "Prano 2": the step's lines with "vendi"'s proposal where there is one,
 * as they are otherwise; null when no line of the step has a proposal.
 */
const proposalFor = (
  lines: { id: number; qtyDelta: unknown }[],
  proposals: VendiProposal[],
): ReportSheetStep['proposal'] => {
  const mine = proposals.filter((p) => lines.some((l) => l.id === p.lineId));
  if (!mine.length) return null;
  const accepted = round2(
    lines.reduce(
      (n, l) =>
        n +
        (mine.find((p) => p.lineId === l.id)?.qtyAccepted ??
          Number(l.qtyDelta)),
      0,
    ),
  );
  return {
    accepted,
    corrections: mine.map(({ lineId, qtyAccepted, reason, units }) => ({
      lineId,
      qtyAccepted,
      reason,
      units,
    })),
  };
};

// The report sheet (SPEC §6.2): one read of everything the sheet shows,
// for the review panel, the drawer, the archive and the PDF.
@Injectable()
export class TerreniSheetService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly state: TerreniStateService,
    private readonly checks: TerreniChecksService,
  ) {}

  /**
   * Who may open a report: the project's members, and with Raporti v2 a
   * reporter only his own (SPEC §7).
   */
  async assertCanSee(
    row: { projectId: number; reporterId: number },
    actor: TerreniContext,
  ) {
    await this.state.assertOwnProject(row.projectId, actor);
    if (
      raportiV2Enabled() &&
      actor.access === 'RAPORTUES' &&
      row.reporterId !== actor.user.id
    ) {
      throw new ForbiddenException(NOT_OWN_REPORT);
    }
  }

  /** GET /terreni/reports/:reportId/sheet */
  async sheet(reportId: string, actor: TerreniContext): Promise<ReportSheet> {
    const row = await this.prisma.terreniReport.findUnique({
      where: { id: reportId },
      include: reportInclude,
    });
    if (!row || row.deletedAt) throw new NotFoundException(REPORT_NOT_FOUND);
    await this.assertCanSee(row, actor);
    const loaded = await this.state.loadWithBlueprint(
      this.prisma,
      row.projectId,
    );
    return this.build(row, loaded);
  }

  async build(
    row: ReportRow,
    loaded: Loaded & { state: ProjectState },
  ): Promise<ReportSheet> {
    const [report] = await this.state.reportViews(this.prisma, [row]);
    const phaseCode = row.projectPhase.code;
    const enginePhase = loaded.template.phases.find(
      (p) => p.code === phaseCode,
    )!;
    const phaseRow = this.state.phaseOf(loaded, phaseCode);
    const blueprint = loaded.blueprint!;
    const timeZone = blueprint.timezone;
    const deadline = blueprint.reportDeadline;
    const reportDate = isoDay(row.reportDate)!;
    const { onTime, time } = sentOnTime(
      row.submittedAt,
      reportDate,
      deadline,
      timeZone,
    );

    const [supersedes, supersededBy, history, units] = await Promise.all([
      row.supersedesReportId
        ? this.prisma.terreniReport.findUnique({
            where: { id: row.supersedesReportId },
            select: { id: true, reportNo: true },
          })
        : null,
      this.prisma.terreniReport.findFirst({
        where: { supersedesReportId: row.id, deletedAt: null },
        select: { id: true, reportNo: true },
        orderBy: { submittedAt: 'asc' },
      }),
      this.history(row),
      this.state.unitContext(this.prisma, loaded),
    ]);

    const checks = Array.isArray(row.autoChecks)
      ? (row.autoChecks as unknown as AutoCheck[])
      : null;
    const vendi = vendiDetail(checks);
    const repeatedByStep = new Map<
      string | null,
      { units: string[]; reportNos: number[] }
    >();
    for (const r of vendi.repeated) {
      repeatedByStep.set(r.stepCode, {
        units: r.units,
        reportNos: r.reportNos ?? [],
      });
    }
    // "Prano 2" is offered only while the report waits.
    const proposals =
      row.status === TerreniReportStatus.SENT ? vendi.proposals : [];

    const { before, after } = await this.beforeAfter(row, loaded, phaseCode);
    const steps = this.steps(
      row,
      enginePhase,
      phaseRow,
      loaded,
      units,
      repeatedByStep,
      proposals,
      before,
      after,
    );

    const progressOf = (state: PhaseState | null) =>
      state
        ? phaseProgress(enginePhase, state, loaded.state, {
            today: loaded.today,
            deltas: [],
          })
        : null;
    const pBefore = progressOf(before);
    const pAfter = progressOf(after);

    return {
      report,
      reportNo: row.reportNo,
      statusLabel: this.statusLabel(row, !!supersededBy),
      supersedes,
      supersededBy,
      deadline,
      submittedTime: time,
      onTime,
      problemLevel: PROBLEM_LEVEL_CODE[row.problemLevel],
      crewCount: row.crewCount,
      isNoWork: row.isNoWork,
      noWorkReason: row.noWorkReason
        ? NO_WORK_REASON_CODE[row.noWorkReason]
        : null,
      phaseProgress:
        pBefore && pAfter
          ? {
              pctBefore: pBefore.pct,
              pctAfter: pAfter.pct,
              doneAfter: pAfter.doneQty,
              target: pAfter.target,
              unitLabel: enginePhase.unitLabel,
            }
          : null,
      steps,
      grid: this.grid(row, enginePhase, units, history, repeatedByStep, before),
      checks,
      flow: this.flow(row),
    };
  }

  private statusLabel(row: ReportRow, superseded: boolean): ReportStatusLabel {
    return reportStatusLabel(row, superseded);
  }

  /**
   * The phase before and after this report. Approved: as the approval
   * recorded it (audit). Waiting: the state now, and the engine applying
   * the lines. Returned: nothing entered the phase, so no change is shown.
   */
  private async beforeAfter(
    row: ReportRow,
    loaded: Loaded & { state: ProjectState },
    phaseCode: string,
  ): Promise<{ before: PhaseState | null; after: PhaseState | null }> {
    const current = loaded.state.phases.find((p) => p.code === phaseCode);
    if (!current) return { before: null, after: null };
    if (row.status === TerreniReportStatus.SENT) {
      const lines = this.state.acceptedLineInputs(row);
      const result = applyLines(
        loaded.template,
        loaded.state,
        phaseCode,
        lines,
        isoDay(row.reportDate)!,
      );
      return { before: current, after: result.phase };
    }
    if (row.status === TerreniReportStatus.APPROVED) {
      const audit = await this.prisma.terreniAudit.findFirst({
        where: {
          tableName: 'TerreniReport',
          rowId: row.id,
          action: 'report.approved',
        },
        orderBy: { at: 'asc' },
        select: { before: true, after: true },
      });
      if (!audit?.before || !audit.after) return { before: null, after: null };
      return {
        before: stateFromSnapshot(current, audit.before as Snapshot),
        after: stateFromSnapshot(current, audit.after as Snapshot),
      };
    }
    return { before: null, after: null };
  }

  /** "Puna e raportuar": every sub-phase of the phase, reported or not. */
  private steps(
    row: ReportRow,
    phase: EnginePhase,
    phaseRow: PhaseRow,
    loaded: Loaded & { state: ProjectState },
    units: UnitContext,
    repeatedByStep: Map<
      string | null,
      { units: string[]; reportNos: number[] }
    >,
    proposals: VendiProposal[],
    before: PhaseState | null,
    after: PhaseState | null,
  ): ReportSheetStep[] {
    const quantities = loaded.state.quantities;
    const linesOf = (code: string | null) =>
      row.lines.filter((l) => (l.projectStep?.code ?? null) === code);
    const build = (
      code: string | null,
      kind: 'unit' | 'check',
      unitQuantityKey: string | null,
      nr: string | null,
      title: string,
      unitWord: string | null,
    ): ReportSheetStep => {
      const lines = linesOf(code);
      const reported = round2(
        lines.reduce((n, l) => n + Number(l.qtyDelta), 0),
      );
      const corrected = lines.filter((l) => l.qtyAccepted !== null);
      const accepted = corrected.length
        ? round2(
            lines.reduce(
              (n, l) =>
                n + Number(l.qtyAccepted !== null ? l.qtyAccepted : l.qtyDelta),
              0,
            ),
          )
        : null;
      const set = unitSetFor(units, {
        phaseCode: phase.code,
        stepCode: code,
        kind,
        unitQuantityKey,
      });
      const target =
        kind === 'unit' ? quantityOf(quantities, unitQuantityKey) : null;
      return {
        code,
        nr,
        title,
        kind,
        unitWord,
        inReport: lines.length > 0,
        reported,
        accepted: accepted !== null && accepted !== reported ? accepted : null,
        correctionReason:
          corrected.map((l) => l.correctionReason).find(Boolean) ?? null,
        checkDone: lines.some((l) => l.checkDone),
        unitKind: set?.kind ?? null,
        units: [...new Set(lines.flatMap((l) => lineUnits(l)))],
        repeatedUnits: repeatedByStep.get(code)?.units ?? [],
        repeatedIn: repeatedByStep.get(code)?.reportNos ?? [],
        lines: lines.map((l) => ({
          id: l.id,
          qty: Number(l.qtyDelta),
          units: lineUnits(l),
        })),
        proposal: proposalFor(lines, proposals),
        before:
          before === null
            ? null
            : kind === 'check'
              ? Number(code ? stepDone(before, code) : 0)
              : stepQty(before, code),
        after:
          after === null
            ? null
            : kind === 'check'
              ? Number(code ? stepDone(after, code) : 0)
              : stepQty(after, code),
        target: target || null,
      };
    };

    const rows: ReportSheetStep[] = [];
    // A line on the phase itself (8.8 senzorë, 8.2 rrethoja, 7.4 panele).
    if (
      phase.unitQuantityKey &&
      (!phase.steps.length || linesOf(null).length)
    ) {
      rows.push(
        build(
          null,
          'unit',
          phase.unitQuantityKey,
          phase.nr,
          phase.shortTitle,
          phase.unitCode,
        ),
      );
    }
    for (const step of phase.steps) {
      const stepRow = phaseRow.steps.find((s) => s.code === step.code);
      if (!stepRow) continue;
      const t = stepRow.templateStep;
      rows.push(
        build(
          step.code,
          step.kind,
          step.unitQuantityKey,
          t.nr,
          stepRow.titleOverride ?? t.title,
          t.unitLabel ?? t.unitCode,
        ),
      );
    }
    return rows;
  }

  /**
   * The approved reports of the same phase before this one (for a decided
   * report: decided before it), with the units of their accepted lines.
   */
  private history(row: ReportRow) {
    return this.prisma.terreniReport.findMany({
      where: {
        projectId: row.projectId,
        projectPhaseId: row.projectPhaseId,
        status: TerreniReportStatus.APPROVED,
        deletedAt: null,
        id: { not: row.id },
        ...(row.reviewedAt &&
          row.status !== TerreniReportStatus.SENT && {
            reviewedAt: { lt: row.reviewedAt },
          }),
      },
      select: {
        lines: {
          select: {
            qtyDelta: true,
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
  }

  /**
   * "Ku u punua": the units of the phase's main unit kind. A unit is
   * "full" when every sub-phase counted on that kind was done on it
   * before, "partial" when some were, "this" when this report names it.
   */
  private grid(
    row: ReportRow,
    phase: EnginePhase,
    units: UnitContext,
    history: Awaited<ReturnType<TerreniSheetService['history']>>,
    repeatedByStep: Map<
      string | null,
      { units: string[]; reportNos: number[] }
    >,
    before: PhaseState | null,
  ): SheetUnitGrid | null {
    const targets: { code: string | null; set: UnitSet }[] = [];
    const consider = (
      code: string | null,
      kind: 'unit' | 'check',
      key: string | null,
    ) => {
      const set = unitSetFor(units, {
        phaseCode: phase.code,
        stepCode: code,
        kind,
        unitQuantityKey: key,
      });
      if (set) targets.push({ code, set });
    };
    if (phase.unitQuantityKey && !phase.steps.length) {
      consider(null, 'unit', phase.unitQuantityKey);
    }
    for (const s of phase.steps) consider(s.code, s.kind, s.unitQuantityKey);
    if (!targets.length) return null;
    const main = targets[0]!.set;
    const counted = targets.filter((t) => t.set.kind === main.kind);
    const countedCodes = new Set(counted.map((t) => t.code));

    // unit -> the sub-phases done on it before.
    const doneBefore = new Map<string, Set<string | null>>();
    for (const r of history) {
      for (const l of r.lines) {
        const code = l.projectStep?.code ?? null;
        if (!countedCodes.has(code)) continue;
        for (const u of acceptedUnits(l)) {
          if (!doneBefore.has(u)) doneBefore.set(u, new Set());
          doneBefore.get(u)!.add(code);
        }
      }
    }
    const inThis = new Set(
      row.lines
        .filter((l) => countedCodes.has(l.projectStep?.code ?? null))
        .flatMap((l) => lineUnits(l)),
    );
    const flagged = new Set(
      [...repeatedByStep.entries()]
        .filter(([code]) => countedCodes.has(code))
        .flatMap(([, r]) => r.units),
    );

    const cells: SheetUnitCell[] = main.labels.map((label) => {
      const done = doneBefore.get(label)?.size ?? 0;
      return {
        label,
        short: unitShort(main.kind, label),
        state: inThis.has(label)
          ? 'this'
          : done >= counted.length
            ? 'full'
            : done > 0
              ? 'partial'
              : 'none',
        flagged: flagged.has(label),
      };
    });

    // Work done before by reports that named no unit (older reports).
    const first = counted[0]!.code;
    const placed = [...doneBefore.values()].filter((s) => s.has(first)).length;
    const qtyBefore = before ? stepQty(before, first) : placed;
    return {
      kind: main.kind,
      noun: main.noun,
      cells,
      unplacedBefore: Math.max(0, Math.round(qtyBefore) - placed),
    };
  }

  private flow(row: ReportRow): SheetFlowStep[] {
    return [
      {
        key: 'sent',
        at: row.submittedAt.toISOString(),
        by: row.reporter.fullName,
      },
      {
        key: 'opened',
        at: row.openedAt?.toISOString() ?? null,
        by: row.openedBy?.fullName ?? null,
      },
      {
        key: 'decided',
        at: row.reviewedAt?.toISOString() ?? null,
        by: row.reviewedBy?.fullName ?? null,
      },
    ];
  }

  /**
   * POST /terreni/reports/:reportId/open — the first reviewer who opens a
   * waiting report is written down ("Hapur për shqyrtim"), and each open
   * judges the report again against the phase as it is now (SPEC §5.1:
   * another approval may have made a unit "already accepted").
   */
  async markOpened(reportId: string, actor: TerreniContext) {
    const row = await this.prisma.terreniReport.findUnique({
      where: { id: reportId },
      select: { projectId: true, reporterId: true, deletedAt: true },
    });
    if (!row || row.deletedAt) throw new NotFoundException(REPORT_NOT_FOUND);
    await this.assertCanSee(row, actor);
    await this.prisma.terreniReport.updateMany({
      where: {
        id: reportId,
        status: TerreniReportStatus.SENT,
        openedAt: null,
      },
      data: { openedById: actor.user.id, openedAt: new Date() },
    });
    await this.checks.refresh(this.prisma, reportId);
    return { ok: true };
  }
}
