import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma, TerreniReportStatus } from '@prisma/client';
import { kosovoMinutes } from '../../common/kosovo-time';
import { PrismaService } from '../../database/prisma.service';
import { MOUNT_TYPE_LABELS, REPORT_DEADLINE } from './shared/terreni-blueprint';
import {
  fmtQty,
  isoWeekday,
  reportWorkPhrases,
} from './shared/terreni-progress';
import type {
  ArchiveDay,
  ArchiveMissing,
  ArchiveMonth,
  ArchiveProject,
  ArchiveRow,
  ArchiveSearch,
  NoWorkReasonCode,
  ProblemLevelCode,
  ReportView,
} from './shared/terreni-types';
import { TerreniProjectsService } from './terreni-projects.service';
import { REMINDER_ACTION } from './terreni-reminders.service';
import {
  capacityLabel,
  isoDay,
  reportStatusLabel,
  toDbDay,
} from './terreni-state';
import {
  reportInclude,
  TerreniStateService,
  todayIso,
  type ReportRow,
} from './terreni-state.service';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MONTH = /^\d{4}-\d{2}$/;
const SEARCH_LIMIT = 50;

const BAD_DAY = 'Dita duhet të jetë në formën VVVV-MM-DD.';
const BAD_MONTH = 'Muaji duhet të jetë në formën VVVV-MM.';
const SHORT_QUERY = 'Shkruaj numrin e raportit ose të paktën 2 shkronja.';

const NO_WORK: Record<string, NoWorkReasonCode> = {
  SHI: 'shi',
  MATERIAL: 'material',
  EKIPI: 'ekipi',
  VENDIM: 'vendim',
  TJETER: 'tjeter',
};
const PROBLEM: Record<string, ProblemLevelCode> = {
  NONE: 'none',
  NOTE: 'note',
  BLOCKING: 'blocking',
};

const validDay = (iso: string) => {
  if (!DAY.test(iso)) return false;
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
};

/** "pranoi 2 nga 3 inverterë" — the corrected lines, as the archive row says. */
const correctionText = (report: ReportView): string | null => {
  const corrected = report.lines.filter(
    (l) =>
      l.qtyAccepted !== null &&
      l.qtyAccepted !== undefined &&
      l.qtyAccepted !== l.qtyDelta,
  );
  if (!corrected.length) return null;
  const units = new Set(corrected.map((l) => l.unitCode ?? ''));
  const accepted = corrected.reduce((s, l) => s + (l.qtyAccepted ?? 0), 0);
  const reported = corrected.reduce((s, l) => s + l.qtyDelta, 0);
  const unit = units.size === 1 ? [...units][0] : '';
  return `pranoi ${fmtQty(accepted)} nga ${fmtQty(reported)}${unit ? ` ${unit}` : ''}`;
};

// "Arkivi i raporteve" (SPEC §6.3): every report kept by its work day.
// One day: reports grouped by project, then the projects without a work
// report (a day without work, or a field phase in work and nothing sent);
// the month's calendar with a count per day; a search by number or words.
@Injectable()
export class TerreniArchiveService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly state: TerreniStateService,
    private readonly projects: TerreniProjectsService,
  ) {}

  /** The archive rows of these reports, newest sent first. */
  private async rowsOf(rows: ReportRow[]): Promise<ArchiveRow[]> {
    if (!rows.length) return [];
    const views = await this.state.reportViews(this.prisma, rows);
    const replaced = new Set(
      (
        await this.prisma.terreniReport.findMany({
          where: {
            supersedesReportId: { in: rows.map((r) => r.id) },
            deletedAt: null,
          },
          select: { supersedesReportId: true },
        })
      ).map((r) => r.supersedesReportId),
    );
    return rows.map((row, i) => {
      const view = views[i]!;
      return {
        id: row.id,
        reportNo: row.reportNo ?? null,
        projectId: row.projectId,
        projectTitle: view.projectTitle,
        reportDate: isoDay(row.reportDate)!,
        submittedAt: row.submittedAt.toISOString(),
        phase: view.phase,
        lineLabels: reportWorkPhrases(view.lines),
        photos: view.photosUploaded,
        statusLabel: reportStatusLabel(row, replaced.has(row.id)),
        problemLevel: PROBLEM[row.problemLevel] ?? 'none',
        hasProblem: row.hasProblem,
        late: row.submittedLate,
        isNoWork: row.isNoWork,
        noWorkReason: row.noWorkReason
          ? (NO_WORK[row.noWorkReason] ?? 'tjeter')
          : null,
        note: row.note,
        decidedBy: view.reviewedBy?.fullName ?? null,
        decidedAt: view.reviewedAt,
        reviewNote: view.reviewNote,
        correction: correctionText(view),
      };
    });
  }

  /** GET /terreni/archive/day?date= */
  async day(date: string, now = new Date()): Promise<ArchiveDay> {
    if (!validDay(date)) throw new BadRequestException(BAD_DAY);
    const today = todayIso(now);
    const found = await this.prisma.terreniReport.findMany({
      where: { reportDate: toDbDay(date), deletedAt: null },
      include: reportInclude,
      orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }],
    });
    const rows = await this.rowsOf(found);
    const work = rows.filter((r) => !r.isNoWork);
    const noWork = rows.filter((r) => r.isNoWork);

    // Projects that should have reported and did not.
    const reported = new Set(rows.map((r) => r.projectId));
    const expected: { projectId: number; phases: string[] }[] = [];
    if (date < today) {
      const reminders = await this.prisma.terreniAudit.findMany({
        where: { action: REMINDER_ACTION, rowId: { endsWith: `:${date}` } },
        select: { projectId: true, after: true },
      });
      for (const r of reminders) {
        if (r.projectId === null || reported.has(r.projectId)) continue;
        const after = (r.after ?? {}) as { phases?: unknown };
        const phases = Array.isArray(after.phases)
          ? after.phases.filter((p): p is string => typeof p === 'string')
          : [];
        expected.push({ projectId: r.projectId, phases });
      }
    } else if (date === today) {
      const weekday = isoWeekday(today);
      for (const c of await this.projects.projectsExpectingReports(today)) {
        if (!c.workdays.includes(weekday) || reported.has(c.project.id)) {
          continue;
        }
        expected.push({ projectId: c.project.id, phases: c.phases });
      }
    }

    const ids = [
      ...new Set([
        ...rows.map((r) => r.projectId),
        ...expected.map((e) => e.projectId),
      ]),
    ];
    const projects = new Map(
      (
        await this.prisma.project.findMany({
          where: { id: { in: ids } },
          select: { id: true, title: true, capacityKw: true, mountType: true },
        })
      ).map((p) => [p.id, p]),
    );
    const header = (id: number) => {
      const p = projects.get(id)!;
      return {
        title: p.title,
        capacityLabel: capacityLabel(
          p.capacityKw === null ? null : Number(p.capacityKw),
        ),
        mountTypeLabel: MOUNT_TYPE_LABELS[p.mountType],
      };
    };

    // Projects in the order of their latest report.
    const byProject = new Map<number, ArchiveProject>();
    for (const row of work) {
      let group = byProject.get(row.projectId);
      if (!group) {
        group = { id: row.projectId, ...header(row.projectId), reports: [] };
        byProject.set(row.projectId, group);
      }
      group.reports.push(row);
    }

    const beforeDeadline =
      date === today &&
      kosovoMinutes(now) < Number(REPORT_DEADLINE.split(':')[0]) * 60;
    const missing: ArchiveMissing[] = [
      ...noWork
        .filter((r) => !byProject.has(r.projectId))
        .map((r) => ({
          projectId: r.projectId,
          title: header(r.projectId).title,
          kind: 'pa_pune' as const,
          report: r,
          phases: [],
          beforeDeadline: false,
        })),
      // A reminder can outlive its project (deleted since): left out.
      ...expected
        .filter((e) => projects.has(e.projectId))
        .map((e) => ({
          projectId: e.projectId,
          title: header(e.projectId).title,
          kind: 'pa_raport' as const,
          report: null,
          phases: e.phases,
          beforeDeadline,
        })),
    ];
    // A project that marked no work and still sent work: its no-work note
    // stays with its reports.
    for (const r of noWork) {
      byProject.get(r.projectId)?.reports.push(r);
    }

    const label = (l: ArchiveRow['statusLabel']) =>
      work.filter((r) => r.statusLabel === l).length;
    return {
      date,
      today,
      deadline: REPORT_DEADLINE,
      counters: {
        reports: work.length,
        projects: new Set(work.map((r) => r.projectId)).size,
        approved: label('miratuar') + label('miratuar_me_korrigjim'),
        returned: label('kthyer') + label('zevendesuar'),
        waiting: label('per_shqyrtim'),
        missing: new Set(missing.map((m) => m.projectId)).size,
      },
      projects: [...byProject.values()],
      missing,
    };
  }

  /** GET /terreni/archive/month?month= */
  async month(month: string, now = new Date()): Promise<ArchiveMonth> {
    if (!MONTH.test(month)) throw new BadRequestException(BAD_MONTH);
    const [y, m] = month.split('-').map(Number);
    if (!m || m < 1 || m > 12) throw new BadRequestException(BAD_MONTH);
    const from = new Date(Date.UTC(y!, m - 1, 1));
    const to = new Date(Date.UTC(y!, m, 1));
    const rows = await this.prisma.terreniReport.findMany({
      where: { reportDate: { gte: from, lt: to }, deletedAt: null },
      select: {
        reportDate: true,
        isNoWork: true,
        status: true,
        problemLevel: true,
      },
    });
    const days = new Map<string, { reports: number; flagged: boolean }>();
    for (const r of rows) {
      const date = isoDay(r.reportDate)!;
      const day = days.get(date) ?? { reports: 0, flagged: false };
      if (!r.isNoWork) day.reports++;
      if (
        r.status === TerreniReportStatus.REJECTED ||
        r.problemLevel !== 'NONE'
      ) {
        day.flagged = true;
      }
      days.set(date, day);
    }
    return {
      month,
      today: todayIso(now),
      days: [...days.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, d]) => ({ date, ...d })),
    };
  }

  /** GET /terreni/archive/search?q= — a number ("26", "nr. 26") or words. */
  async search(raw: string): Promise<ArchiveSearch> {
    const q = (raw ?? '').trim().slice(0, 200);
    const number = /^(?:nr\.?\s*)?(\d{1,7})$/i.exec(q);
    const words = q.split(/\s+/).filter((w) => w.length >= 2);
    if (!number && !words.length) throw new BadRequestException(SHORT_QUERY);
    const where: Prisma.TerreniReportWhereInput = number
      ? { reportNo: Number(number[1]) }
      : {
          AND: words.map((w) => ({
            OR: [
              { note: { contains: w, mode: 'insensitive' } },
              { problemText: { contains: w, mode: 'insensitive' } },
            ],
          })),
        };
    const found = await this.prisma.terreniReport.findMany({
      where: { ...where, deletedAt: null },
      include: reportInclude,
      orderBy: [
        { reportDate: 'desc' },
        { submittedAt: 'desc' },
        { id: 'desc' },
      ],
      take: SEARCH_LIMIT + 1,
    });
    return {
      q,
      rows: await this.rowsOf(found.slice(0, SEARCH_LIMIT)),
      truncated: found.length > SEARCH_LIMIT,
    };
  }
}
