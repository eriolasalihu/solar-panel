import { BadRequestException, Injectable } from '@nestjs/common';
import { AbsenceState, ContractKind, StockRole } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { EmployeeProfileService } from './employee-profile.service';
import {
  addDays,
  awayUntil,
  coversDay,
  usedInMonth,
} from './engine/leave-engine';
import {
  currentContract,
  daysUntil,
  PROFILE_SETTINGS,
} from './engine/profile-engine';
import { absenceRow, asDate, dayOf, LeaveData } from './leave-data';
import { must, profileToday } from './profile-shared';

// Pushimet seen from the rest of the app (spec 10): Pasqyra's "Kërkon
// vendimin tënd", Financa's month of absences and who is away.
@Injectable()
export class LeaveOverviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly profile: EmployeeProfileService,
    private readonly data: LeaveData,
  ) {}

  /**
   * Pasqyra "Kërkon vendimin tënd" (owners, spec 7 and 10): open leave
   * requests, contracts that end (or ended) within the reminder window and
   * probation that ends soon. Only each person's current contract counts.
   */
  async decisions(userId: number) {
    await this.profile.mustOwner(userId);
    const today = profileToday();
    const [requests, people] = await Promise.all([
      this.prisma.absence.findMany({
        where: { state: AbsenceState.KERKUAR },
        orderBy: { fromOn: 'asc' },
        include: { employee: { select: { id: true, fullName: true } } },
      }),
      this.prisma.employee.findMany({
        where: { status: 'AKTIV' },
        select: {
          id: true,
          fullName: true,
          contracts: {
            where: { cancelledAt: null, kind: ContractKind.CONTRACT },
            select: {
              id: true,
              kind: true,
              startsOn: true,
              endsOn: true,
              probationEndsOn: true,
              cancelledAt: true,
            },
          },
        },
      }),
    ]);
    const contracts: {
      contractId: number;
      employee: { id: number; fullName: string };
      kind: 'contract_ends' | 'contract_ended' | 'probation_ends';
      date: string;
      days: number;
      link: string;
    }[] = [];
    for (const person of people) {
      const current = currentContract(
        person.contracts.map((c) => ({
          ...c,
          startsOn: dayOf(c.startsOn),
          endsOn: c.endsOn && dayOf(c.endsOn),
          probationEndsOn: c.probationEndsOn && dayOf(c.probationEndsOn),
        })),
      );
      if (!current) continue;
      const employee = { id: person.id, fullName: person.fullName };
      const link = `/company/${person.id}/punesimi`;
      if (current.endsOn) {
        const days = daysUntil(today, current.endsOn);
        if (days <= PROFILE_SETTINGS.contractReminderDays)
          contracts.push({
            contractId: current.id,
            employee,
            kind: days < 0 ? 'contract_ended' : 'contract_ends',
            date: current.endsOn,
            days,
            link,
          });
      }
      if (current.probationEndsOn) {
        const days = daysUntil(today, current.probationEndsOn);
        if (days >= 0 && days <= PROFILE_SETTINGS.probationReminderDays)
          contracts.push({
            contractId: current.id,
            employee,
            kind: 'probation_ends',
            date: current.probationEndsOn,
            days,
            link,
          });
      }
    }
    contracts.sort((a, b) => a.days - b.days);
    return {
      requests: requests.map((r) => ({
        absenceId: r.id,
        employee: r.employee,
        kind: r.kind,
        fromOn: dayOf(r.fromOn),
        toOn: dayOf(r.toOn),
        workingDays: r.workingDays,
        requestedAt: r.requestedAt.toISOString(),
        link: `/company/${r.employeeId}/pushimet`,
      })),
      contracts,
    };
  }

  /**
   * Financa (spec 10): the month's absences per person, with unpaid and
   * sick days apart, for Erza's payroll in Pro-Data. Owners and Financa.
   * Only approved absences count; the kind is shown here because Financa
   * may see the Pushimet tab (spec 9).
   */
  async financeMonth(userId: number, month: string) {
    const user = await this.profile.userOf(userId);
    must(user.stockRole === StockRole.ADMIN || user.customsFinance);
    const first = `${month}-01`;
    const last = addDays(`${nextMonth(month)}-01`, -1);
    const [holidays, rows] = await Promise.all([
      this.data.holidays(),
      this.prisma.absence.findMany({
        where: {
          state: AbsenceState.APROVUAR,
          fromOn: { lte: asDate(last) },
          toOn: { gte: asDate(first) },
        },
        include: {
          employee: { select: { id: true, fullName: true, status: true } },
        },
        orderBy: [{ employeeId: 'asc' }, { fromOn: 'asc' }],
      }),
    ]);
    const byPerson = new Map<number, typeof rows>();
    for (const r of rows)
      byPerson.set(r.employeeId, [...(byPerson.get(r.employeeId) ?? []), r]);
    const people = [...byPerson.values()]
      .map((list) => {
        const used = usedInMonth(list.map(absenceRow), month, holidays);
        return {
          employee: {
            id: list[0]!.employee.id,
            fullName: list[0]!.employee.fullName,
            status: list[0]!.employee.status,
          },
          annualDays: used.annual.length,
          lejeDays: used.leje.length,
          sickDays: used.sick.length,
          unpaidDays: used.unpaid.length,
          days: used,
          absences: list.map((a) => ({
            id: a.id,
            kind: a.kind,
            fromOn: dayOf(a.fromOn),
            toOn: dayOf(a.toOn),
            hasPaper: a.documentId !== null,
          })),
        };
      })
      .filter((p) => p.annualDays + p.lejeDays + p.sickDays + p.unpaidDays > 0)
      .sort((a, b) => a.employee.fullName.localeCompare(b.employee.fullName));
    const sum = (k: 'annualDays' | 'lejeDays' | 'sickDays' | 'unpaidDays') =>
      people.reduce((t, p) => t + p[k], 0);
    return {
      month,
      people,
      totals: {
        annualDays: sum('annualDays'),
        lejeDays: sum('lejeDays'),
        sickDays: sum('sickDays'),
        unpaidDays: sum('unpaidDays'),
      },
    };
  }

  /**
   * Who is away on the days from–to (everyone may ask): Sot, Struktura and
   * the Jep detyrë warning. Only dates, never the kind (spec 9: a colleague
   * sees "në pushim deri…" and nothing else).
   */
  async away(from: string, to: string) {
    if (to < from || daysUntil(from, to) > 92)
      throw new BadRequestException('Zgjidhni një periudhë deri në 3 muaj.');
    const holidays = await this.data.holidays();
    const rows = await this.prisma.absence.findMany({
      where: {
        state: AbsenceState.APROVUAR,
        fromOn: { lte: asDate(to) },
        toOn: { gte: asDate(from) },
        employee: { status: 'AKTIV' },
      },
      include: { employee: { select: { id: true, fullName: true } } },
      orderBy: { fromOn: 'asc' },
    });
    const byPerson = new Map<number, typeof rows>();
    for (const r of rows)
      byPerson.set(r.employeeId, [...(byPerson.get(r.employeeId) ?? []), r]);
    return [...byPerson.values()].map((list) => {
      const absences = list.map(absenceRow);
      // Days away inside the window (any calendar day the leave covers).
      const days: string[] = [];
      for (let d = from; d <= to; d = addDays(d, 1))
        if (absences.some((a) => coversDay(a, d))) days.push(d);
      return {
        employee: list[0]!.employee,
        periods: absences.map((a) => ({ fromOn: a.fromOn, toOn: a.toOn })),
        days,
        untilFrom: awayUntil(absences, from, holidays)?.until ?? null,
      };
    });
  }
}

/** "2026-12" → "2027-01". */
function nextMonth(month: string) {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
}
