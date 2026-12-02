import { Injectable } from '@nestjs/common';
import { Prisma, TerreniReportStatus } from '@prisma/client';
import {
  addDays,
  applyLines,
  hardViolations,
  type ProjectState,
  type Violation,
} from './shared/terreni-progress';
import { applyRoofLines } from './shared/terreni-kulm';
import type { AutoCheck } from './shared/terreni-types';
import { acceptedUnits, lineUnits, unitSetFor } from './shared/terreni-units';
import {
  computeChecks,
  localClock,
  type CheckInput,
  type CheckStep,
} from './terreni-checks';
import { isoDay } from './terreni-state';
import {
  reportInclude,
  TerreniStateService,
  type Db,
  type Loaded,
  type ReportRow,
} from './terreni-state.service';

const asJson = (checks: AutoCheck[]) =>
  checks as unknown as Prisma.InputJsonValue;

// Loads what the six checks of a report need (SPEC §5.1) and stores them
// on the report: at submit, each time a reviewer opens it, and once more
// at the decision (the record of what the engineer saw).
@Injectable()
export class TerreniChecksService {
  constructor(private readonly state: TerreniStateService) {}

  /** The checks of a waiting report against the phase as it stands. */
  async compute(
    db: Db,
    row: ReportRow,
    loaded: Loaded & { state: ProjectState },
  ): Promise<AutoCheck[]> {
    const phaseCode = row.projectPhase.code;
    const blueprint = loaded.blueprint!;
    const reportDate = isoDay(row.reportDate)!;
    const enginePhase = loaded.template.phases.find(
      (p) => p.code === phaseCode,
    );
    const phaseRow = this.state.phaseOf(loaded, phaseCode);

    // sasia / radha: the engine on the lines as sent.
    const lines = this.state.lineInputs(row);
    const result = applyLines(
      loaded.template,
      loaded.state,
      phaseCode,
      lines,
      reportDate,
    );
    const violations: Violation[] = [...result.violations];
    const overriddenRules: Violation[] = [...result.overridden];
    if (loaded.roof && !hardViolations(result).length) {
      const roof = applyRoofLines(loaded.roof, phaseCode, lines);
      violations.push(...roof.violations);
      overriddenRules.push(...roof.overridden);
    }
    const reasonOf = (v: Violation) =>
      row.lines.find(
        (l) => (l.projectStep?.code ?? null) === v.stepCode && l.overrideReason,
      )?.overrideReason ??
      row.lines.find((l) => l.overrideReason)?.overrideReason ??
      '';

    // The sub-phases as the messages name them.
    const units = await this.state.unitContext(db, loaded);
    const steps: Record<string, CheckStep> = {};
    if (enginePhase) {
      steps[''] = {
        nr: enginePhase.nr,
        unitWord: enginePhase.unitCode,
        unitKind:
          unitSetFor(units, {
            phaseCode,
            stepCode: null,
            kind: 'unit',
            unitQuantityKey: enginePhase.unitQuantityKey,
          })?.kind ?? null,
      };
      for (const s of enginePhase.steps) {
        const t = phaseRow.steps.find((r) => r.code === s.code)?.templateStep;
        steps[s.code] = {
          nr: t?.nr ?? s.nr ?? s.code,
          unitWord: t ? (t.unitLabel ?? t.unitCode) : s.unitCode,
          unitKind:
            unitSetFor(units, {
              phaseCode,
              stepCode: s.code,
              kind: s.kind,
              unitQuantityKey: s.unitQuantityKey,
            })?.kind ?? null,
        };
      }
    }

    const [approved, previous] = await Promise.all([
      db.terreniReport.findMany({
        where: {
          projectId: row.projectId,
          projectPhaseId: row.projectPhaseId,
          status: TerreniReportStatus.APPROVED,
          deletedAt: null,
          id: {
            notIn: [
              row.id,
              ...(row.supersedesReportId ? [row.supersedesReportId] : []),
            ],
          },
        },
        select: {
          reportNo: true,
          reportDate: true,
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
      }),
      db.terreniReport.findFirst({
        where: {
          projectId: row.projectId,
          projectPhaseId: row.projectPhaseId,
          reporterId: row.reporterId,
          deletedAt: null,
          id: { not: row.id },
          reportNo: { lt: row.reportNo },
        },
        orderBy: { reportNo: 'desc' },
        select: {
          reportNo: true,
          note: true,
          lines: {
            select: {
              qtyDelta: true,
              unitLabels: true,
              tableLabel: true,
              segmentIndex: true,
              fieldLabel: true,
              stringLabels: true,
              projectStep: { select: { code: true } },
            },
          },
        },
      }),
    ]);
    const from = addDays(reportDate, -7);
    const sent = localClock(row.submittedAt, blueprint.timezone);
    const input: CheckInput = {
      reportDate,
      sentDay: sent.day,
      sentTime: sent.time,
      deadline: blueprint.reportDeadline,
      isNoWork: row.isNoWork,
      note: row.note,
      lines: row.lines.map((l) => ({
        id: l.id,
        stepCode: l.projectStep?.code ?? null,
        qty: Number(l.qtyDelta),
        checkDone: l.checkDone,
        units: lineUnits(l),
      })),
      steps,
      photos: row.photos.map((p) => ({
        stepCode: p.projectStep?.code ?? null,
        takenDay: p.takenAt
          ? localClock(p.takenAt, blueprint.timezone).day
          : null,
      })),
      violations,
      overridden: overriddenRules.map((v) => ({
        violation: v,
        reason: reasonOf(v),
      })),
      accepted: approved.flatMap((r) =>
        r.lines.map((l) => ({
          reportNo: r.reportNo,
          stepCode: l.projectStep?.code ?? null,
          units: acceptedUnits(l),
        })),
      ),
      recent: approved
        .filter((r) => {
          const day = isoDay(r.reportDate)!;
          return day >= from && day < reportDate;
        })
        .flatMap((r) =>
          r.lines.map((l) => ({
            date: isoDay(r.reportDate)!,
            stepCode: l.projectStep?.code ?? null,
            qty: Number(l.qtyAccepted ?? l.qtyDelta),
          })),
        ),
      previous: previous
        ? {
            reportNo: previous.reportNo,
            note: previous.note,
            lines: previous.lines
              .filter((l) => Number(l.qtyDelta) > 0)
              .map((l) => ({
                stepCode: l.projectStep?.code ?? null,
                qty: Number(l.qtyDelta),
                units: lineUnits(l),
              })),
          }
        : null,
    };
    return computeChecks(input);
  }

  /**
   * Computes and stores the checks of a waiting report (and whether it was
   * sent late). Reports from before Raporti v2 keep no checks unless
   * `always` (a new submit): the spec does not judge them afterwards.
   */
  async refresh(
    db: Db,
    reportId: string,
    { always = false }: { always?: boolean } = {},
  ): Promise<AutoCheck[] | null> {
    const row = await db.terreniReport.findUnique({
      where: { id: reportId },
      include: reportInclude,
    });
    if (!row || row.deletedAt || row.status !== TerreniReportStatus.SENT) {
      return null;
    }
    if (!always && row.autoChecks === null) return null;
    const loaded = await this.state.loadWithBlueprint(db, row.projectId);
    const checks = await this.compute(db, row, loaded);
    const late = checks.find((c) => c.code === 'koha')?.level !== 'ok';
    await db.terreniReport.update({
      where: { id: reportId },
      data: { autoChecks: asJson(checks), submittedLate: late },
    });
    return checks;
  }
}
