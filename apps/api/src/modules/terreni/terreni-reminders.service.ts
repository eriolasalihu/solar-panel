import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { UserKind } from '@prisma/client';
import { kosovoMinutes } from '../../common/kosovo-time';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { formatDay, REPORT_DEADLINE } from './shared/terreni-blueprint';
import { isoWeekday } from './shared/terreni-progress';
import { REVIEWER_WHERE } from './terreni-access';
import { TerreniProjectsService } from './terreni-projects.service';
import { audit, toDbDay } from './terreni-state';
import { todayIso } from './terreni-state.service';

const EVERY_MS = 15 * 60_000;
const FIRST_RUN_MS = 60_000;
/** 17:05 Europe/Belgrade: five minutes after the report deadline. */
const RUN_AFTER_MINUTES = 17 * 60 + 5;
export const REMINDER_ACTION = 'reminder.sent';

// "Ende pa raport sot (afati 17:00)": every 15 minutes after 17:05 (Kosovo
// time), each live TOKE project with an open gate, a field phase in work
// and no report dated today gets one notification to the reviewers
// (admins, Rroni, Agoni) and the project manager — on the project's own
// workdays only. Once per project per day: the TerreniAudit row
// `reminder.sent` with rowId "{projectId}:{day}" is the lock, written in
// the same transaction as the notifications, under an advisory lock so two
// servers never send it twice.
@Injectable()
export class TerreniRemindersService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TerreniRemindersService.name);
  private timer: NodeJS.Timeout | null = null;
  private first: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: TerreniProjectsService,
    private readonly notifications: NotificationsService,
  ) {}

  onModuleInit() {
    // Scripts (the seeds) and tests start the app context too: no timers.
    if (
      process.env.TERRENI_REMINDERS === 'off' ||
      process.env.FIELD_REMINDERS === 'off' ||
      process.env.NODE_ENV === 'test'
    ) {
      return;
    }
    this.first = setTimeout(() => void this.tick(), FIRST_RUN_MS);
    this.timer = setInterval(() => void this.tick(), EVERY_MS);
    this.first.unref();
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.first) clearTimeout(this.first);
    if (this.timer) clearInterval(this.timer);
  }

  private async tick() {
    if (this.running) return;
    this.running = true;
    try {
      await this.run(new Date());
    } catch (error) {
      this.logger.error(
        `Kujtesat "Ende pa raport sot" dështuan: ${(error as Error).message}`,
      );
    } finally {
      this.running = false;
    }
  }

  /**
   * One pass at `now` (passed in, so it can be checked with any time).
   * Returns the ids of the projects reminded about in this pass.
   */
  async run(now: Date): Promise<number[]> {
    if (kosovoMinutes(now) < RUN_AFTER_MINUTES) return [];
    const today = todayIso(now);
    const weekday = isoWeekday(today);
    const candidates = await this.projects.projectsExpectingReports(today);
    const reminded: number[] = [];
    for (const { project, workdays, phases } of candidates) {
      if (!workdays.includes(weekday)) continue;
      const reports = await this.prisma.terreniReport.count({
        where: {
          projectId: project.id,
          deletedAt: null,
          reportDate: toDbDay(today),
        },
      });
      if (reports > 0) continue;
      const rowId = `${project.id}:${today}`;
      const sent = await this.prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`terreni-reminder:${rowId}`}))`;
        const done = await tx.terreniAudit.findFirst({
          where: { action: REMINDER_ACTION, rowId },
          select: { id: true },
        });
        if (done) return false;
        const reviewers = await tx.user.findMany({
          where: REVIEWER_WHERE,
          select: { id: true },
        });
        const recipients = new Set(reviewers.map((u) => u.id));
        const manager = project.manager?.user;
        if (manager && manager.kind === UserKind.STAFF && manager.active) {
          recipients.add(manager.id);
        }
        await audit(tx, {
          projectId: project.id,
          tableName: 'Project',
          rowId,
          action: REMINDER_ACTION,
          actorId: null,
          // The phases in work, for "Pa raport pune këtë ditë" in the archive.
          after: { day: today, recipients: [...recipients], phases },
        });
        await this.notifications.notify(tx, [...recipients], {
          type: 'TERRENI_NO_REPORT_TODAY',
          title: `Ende pa raport sot: ${project.title}`,
          body: `Asnjë raport nga terreni deri në ora ${REPORT_DEADLINE} (${formatDay(today, true)}).`,
          link: `/terreni/${project.id}?tab=raportet`,
        });
        return true;
      });
      if (sent) reminded.push(project.id);
    }
    if (reminded.length) {
      this.logger.log(
        `Kujtesë "Ende pa raport sot": projektet ${reminded.join(', ')}`,
      );
    }
    return reminded;
  }
}
