import { Injectable } from '@nestjs/common';
import {
  AbsenceState,
  ContractKind,
  Prisma,
  TerreniPhaseStatus,
} from '@prisma/client';
import { kosovoDay } from '../../common/kosovo-time';
import { PrismaService } from '../../database/prisma.service';
import {
  AbsenceRow,
  awayUntil,
  balance,
  BalanceInput,
  EntitlementRow,
} from './engine/leave-engine';
import { firstStart } from './engine/profile-engine';

/** A Date column (@db.Date) as "yyyy-MM-dd". */
export const dayOf = (d: Date) => d.toISOString().slice(0, 10);
export const asDate = (d: string) => new Date(`${d}T00:00:00Z`);
const num = (d: Prisma.Decimal | null) => (d === null ? null : Number(d));

export const absenceRow = (a: {
  id: number;
  kind: AbsenceRow['kind'];
  state: AbsenceRow['state'];
  fromOn: Date;
  toOn: Date;
  excludedDates: string[];
}): AbsenceRow => ({
  id: a.id,
  kind: a.kind,
  state: a.state,
  fromOn: dayOf(a.fromOn),
  toOn: dayOf(a.toOn),
  excludedDates: a.excludedDates,
});

/** Absences that still count (requested or approved). */
export const LIVE_STATES: AbsenceState[] = [
  AbsenceState.KERKUAR,
  AbsenceState.APROVUAR,
];

// Reads the rows the leave engine needs (layer 1 → layer 2). Shared by the
// profile (ring, attention, header) and the Pushimet endpoints.
@Injectable()
export class LeaveData {
  constructor(private readonly prisma: PrismaService) {}

  /** The public holidays that count (not cancelled), as a set of days. */
  async holidays(db: Prisma.TransactionClient = this.prisma) {
    const rows = await db.publicHoliday.findMany({
      where: { cancelledAt: null },
      select: { onDate: true },
    });
    return new Set(rows.map((r) => dayOf(r.onDate)));
  }

  /** Everything the engine needs for one person. */
  async inputFor(
    employeeId: number,
    holidays?: ReadonlySet<string>,
  ): Promise<BalanceInput> {
    const [contracts, absences, entitlements, hol] = await Promise.all([
      this.prisma.employmentContract.findMany({
        where: { employeeId, cancelledAt: null, kind: ContractKind.CONTRACT },
        select: {
          id: true,
          kind: true,
          startsOn: true,
          endsOn: true,
          probationEndsOn: true,
          cancelledAt: true,
        },
      }),
      this.prisma.absence.findMany({
        where: { employeeId, state: { in: LIVE_STATES } },
        select: {
          id: true,
          kind: true,
          state: true,
          fromOn: true,
          toOn: true,
          excludedDates: true,
        },
      }),
      this.prisma.leaveEntitlement.findMany({ where: { employeeId } }),
      holidays ? Promise.resolve(holidays) : this.holidays(),
    ]);
    return {
      firstStart: firstStart(
        contracts.map((c) => ({
          ...c,
          startsOn: dayOf(c.startsOn),
          endsOn: c.endsOn && dayOf(c.endsOn),
          probationEndsOn: c.probationEndsOn && dayOf(c.probationEndsOn),
        })),
      ),
      absences: absences.map(absenceRow),
      entitlements: entitlements.map(entitlementRow),
      holidays: hol,
    };
  }

  /**
   * Struktura and Sot: for every person, "në pushim deri" today and (where
   * the caller asks) the annual days left this year.
   */
  async everyone(today: string, withLeft: (employeeId: number) => boolean) {
    const year = Number(today.slice(0, 4));
    const [holidays, absences, contracts, entitlements] = await Promise.all([
      this.holidays(),
      this.prisma.absence.findMany({
        where: { state: { in: LIVE_STATES } },
        select: {
          id: true,
          employeeId: true,
          kind: true,
          state: true,
          fromOn: true,
          toOn: true,
          excludedDates: true,
        },
      }),
      this.prisma.employmentContract.findMany({
        where: { cancelledAt: null, kind: ContractKind.CONTRACT },
        select: { employeeId: true, startsOn: true },
      }),
      this.prisma.leaveEntitlement.findMany(),
    ]);
    const by = <T extends { employeeId: number }>(rows: T[], id: number) =>
      rows.filter((r) => r.employeeId === id);
    return (employeeId: number) => {
      const rows = by(absences, employeeId).map(absenceRow);
      const away = awayUntil(rows, today, holidays);
      if (!withLeft(employeeId)) return { away, left: null };
      const starts = by(contracts, employeeId)
        .map((c) => dayOf(c.startsOn))
        .sort();
      const b = balance(
        {
          firstStart: starts[0] ?? null,
          absences: rows,
          entitlements: by(entitlements, employeeId).map(entitlementRow),
          holidays,
        },
        year,
        today,
      );
      return { away, left: b.annual.left };
    };
  }

  /** The open tasks with a deadline and the field phases a person leads. */
  async workOf(employeeId: number) {
    const [tasks, user] = await Promise.all([
      this.prisma.task.findMany({
        where: { assigneeId: employeeId, doneAt: null, dueDate: { not: null } },
        select: { id: true, title: true, dueDate: true },
      }),
      this.prisma.user.findFirst({
        where: { employeeId },
        select: { id: true },
      }),
    ]);
    const phases = user
      ? await this.prisma.terreniPhase.findMany({
          where: {
            responsibleUserId: user.id,
            status: {
              in: [TerreniPhaseStatus.PLANIFIKUAR, TerreniPhaseStatus.NE_PUNE],
            },
          },
          select: {
            id: true,
            planStart: true,
            planEnd: true,
            templatePhase: { select: { shortTitle: true } },
            project: { select: { title: true } },
          },
        })
      : [];
    return {
      tasks: tasks.map((t) => ({
        id: t.id,
        title: t.title,
        // A deadline is a moment; its Kosovo day is what the range compares.
        dueDate: kosovoDay(t.dueDate!),
      })),
      phases: phases.map((p) => ({
        id: p.id,
        title: p.templatePhase.shortTitle,
        project: p.project.title,
        planStart: p.planStart && dayOf(p.planStart),
        planEnd: p.planEnd && dayOf(p.planEnd),
      })),
    };
  }
}

export const entitlementRow = (e: {
  year: number;
  annualDays: Prisma.Decimal | null;
  extraDays: Prisma.Decimal;
  carriedOverDays: Prisma.Decimal | null;
}): EntitlementRow => ({
  year: e.year,
  annualDays: num(e.annualDays),
  extraDays: Number(e.extraDays),
  carriedOverDays: num(e.carriedOverDays),
});
