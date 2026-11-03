import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import {
  FieldPhaseKey,
  FieldPhaseStatus,
  Prisma,
  StockRole,
  UserKind,
} from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../../database/prisma.service';
import { REPORT_DEADLINE_HOUR } from './field-process';
import { isWorkingDay, kosovoDay, kosovoMinutes } from './field-progress';

const EVERY_MS = 15 * 60_000;
const FIRST_RUN_MS = 60_000;
const toDbDay = (value: string) => new Date(`${value}T00:00:00Z`);
const dmy = (d: string) => d.split('-').reverse().join('.');

// "Raportet çdo ditë para orës 17:00": every 15 minutes after 17:00 (Kosovo
// time, working days), each project with a field phase in progress and
// assigned field workers but no report today gets one reminder to the stock
// ADMINs and the project manager's login. Once per project per day: the
// FieldReminder row (unique project + day) is written in the same
// transaction as the notifications, so restarts or two servers never send
// it twice.
@Injectable()
export class FieldRemindersService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(FieldRemindersService.name);
  private timer: NodeJS.Timeout | null = null;
  private first: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  onModuleInit() {
    // Scripts (the demo seed) start the app context too: no timers there.
    if (process.env.FIELD_REMINDERS === 'off') return;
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
        `Kujtesat e raporteve dështuan: ${(error as Error).message}`,
      );
    } finally {
      this.running = false;
    }
  }

  /**
   * One pass at `now` (passed in, so it can be checked with any time).
   * Returns the projects reminded about in this pass.
   */
  async run(now: Date) {
    const today = kosovoDay(now);
    if (
      !isWorkingDay(today) ||
      kosovoMinutes(now) < REPORT_DEADLINE_HOUR * 60
    ) {
      return [];
    }
    const date = toDbDay(today);
    const projects = await this.prisma.project.findMany({
      where: {
        fieldPhases: {
          some: {
            status: FieldPhaseStatus.IN_PROGRESS,
            phase: { not: FieldPhaseKey.OFFICE },
          },
        },
        fieldAssignments: {
          some: { user: { kind: UserKind.FIELD_WORKER, active: true } },
        },
        fieldReports: { none: { date } },
        fieldReminders: { none: { date } },
      },
      select: {
        id: true,
        title: true,
        manager: {
          select: { user: { select: { id: true, kind: true, active: true } } },
        },
      },
    });
    if (projects.length === 0) return [];

    const admins = await this.prisma.user.findMany({
      where: { kind: UserKind.STAFF, active: true, stockRole: StockRole.ADMIN },
      select: { id: true },
    });
    const reminded: number[] = [];
    for (const project of projects) {
      const recipients = new Set(admins.map((a) => a.id));
      const manager = project.manager?.user;
      if (manager && manager.kind === UserKind.STAFF && manager.active) {
        recipients.add(manager.id);
      }
      try {
        await this.prisma.$transaction(async (tx) => {
          // The unique (project, day) row: a second pass (or server) fails here.
          await tx.fieldReminder.create({
            data: { projectId: project.id, date },
          });
          await this.notifications.notify(tx, [...recipients], {
            type: 'FIELD_REPORT_MISSING',
            title: `Raporti i sotëm mungon: ${project.title}`,
            body: `Asnjë raport nga terreni deri në ora ${REPORT_DEADLINE_HOUR}:00 (${dmy(today)}).`,
            link: `/engineer/field/${project.id}`,
          });
        });
        reminded.push(project.id);
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          continue; // already reminded today
        }
        throw error;
      }
    }
    if (reminded.length) {
      this.logger.log(
        `Kujtesë për raportin e sotëm: projektet ${reminded.join(', ')}`,
      );
    }
    return reminded;
  }
}
