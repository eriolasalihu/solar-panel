import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { kosovoMinutes } from '../../common/kosovo-time';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NEED_SOON_WORKDAYS, subtractWorkdays } from './shared/terreni-fazat';
import { addWorkdays } from './shared/terreni-progress';
import {
  firstName,
  shortDay,
  TerreniFazatService,
} from './terreni-fazat.service';
import { audit } from './terreni-state';

const EVERY_MS = 30 * 60_000;
const FIRST_RUN_MS = 90_000;
/** The morning check runs from 07:00 Kosovo time. */
const RUN_AFTER_MINUTES = 7 * 60;
const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7];

interface Message {
  /** Sent once per key (a TerreniAudit row marks it). */
  key: string;
  to: number[];
  type: string;
  title: string;
  body: string;
}

/**
 * The morning check of Fazat dhe përgjegjësit (blueprint §4B), for every
 * project whose plan was sent to the team:
 * - 7 working days before a phase starts, each need not ready goes to the
 *   person who provides it;
 * - a need that misses its date: "Nevojë vonon" / "Rrezikon nisjen" to the
 *   phase's responsible (and the owners when the start is at risk);
 * - 1 day after the deadline, not closed: "Çka po e pengon?" to the
 *   responsible; 3 days after: to the owners (it is in their "Pret nga ti");
 * - a phase closed: "Radha jote" to the person of each phase that waits
 *   for it.
 * Each message goes once: a TerreniAudit row (action faza.job.*) marks it.
 */
@Injectable()
export class TerreniFazatJobsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TerreniFazatJobsService.name);
  private timer: NodeJS.Timeout | null = null;
  private first: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly fazat: TerreniFazatService,
    private readonly notifications: NotificationsService,
  ) {}

  onModuleInit() {
    if (
      process.env.FAZAT_JOBS === 'off' ||
      process.env.TERRENI_REMINDERS === 'off' ||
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
        `Kontrolli i mëngjesit i fazave dështoi: ${(error as Error).message}`,
      );
    } finally {
      this.running = false;
    }
  }

  /** One pass at `now`; returns the keys sent. */
  async run(now: Date): Promise<string[]> {
    if (kosovoMinutes(now) < RUN_AFTER_MINUTES) return [];
    const sent: string[] = [];
    const owners = await this.fazat.ownerIds(this.prisma);
    for (const projectId of await this.fazat.sentProjectIds()) {
      const view = await this.fazat.checkViews(projectId);
      if (!view) continue;
      for (const m of this.messages(projectId, view, owners)) {
        if (await this.sendOnce(projectId, m)) sent.push(m.key);
      }
    }
    return sent;
  }

  private messages(
    projectId: number,
    view: NonNullable<Awaited<ReturnType<TerreniFazatService['checkViews']>>>,
    owners: number[],
  ): Message[] {
    const { title, today, workdays, phases } = view;
    const out: Message[] = [];
    const byCode = new Map(phases.map((p) => [p.code, p]));
    for (const p of phases) {
      if (p.status === 'nuk_aplikohet') continue;
      const head = `${p.nr} ${p.title}`;
      const resp = p.responsible ? [p.responsible.id] : [];
      // A phase closed: "Radha jote" for the phases that wait for it.
      if (p.status === 'kryer') {
        for (const next of phases) {
          if (
            next.status === 'kryer' ||
            next.status === 'nuk_aplikohet' ||
            !next.responsible ||
            !next.dependsOn.some((d) => d.code === p.code)
          ) {
            continue;
          }
          const allDone = next.dependsOn.every(
            (d) => byCode.get(d.code)?.status === 'kryer' || d.done,
          );
          if (!allDone) continue;
          out.push({
            key: `radha:${projectId}:${next.code}`,
            to: [next.responsible.id],
            type: 'FAZA_RADHA',
            title: `Radha jote: ${next.nr} ${next.title}`,
            body: `${title} · ${head} u mbyll.${next.planStart ? ` Fillimi ${shortDay(next.planStart)}.` : ''}`,
          });
        }
        continue;
      }
      // 7 working days before the start: the needs not ready.
      if (
        p.planStart &&
        p.phaseStatus === 'planifikuar' &&
        today >= subtractWorkdays(p.planStart, NEED_SOON_WORKDAYS, workdays)
      ) {
        for (const n of p.needs) {
          if (n.state === 'GATI' || !n.provider || n.kind === 'FAZE') continue;
          out.push({
            key: `soon:${n.id}`,
            to: [n.provider.id],
            type: 'FAZA_NEED_SOON',
            title: `Duhet deri më ${shortDay(n.due)}: ${n.text}`,
            body: `${title} · për ${head}, që fillon më ${shortDay(p.planStart)}.`,
          });
        }
      }
      // A need that misses its date.
      for (const n of p.needs) {
        if (n.timing === 'rrezikon') {
          out.push({
            key: `risk:${n.id}:${n.due}`,
            to: [...new Set([...resp, ...owners])],
            type: 'FAZA_NEED_RISK',
            title: `Rrezikon nisjen: ${head}`,
            body: `${title} · ${n.text}${n.provider ? ` nga ${firstName(n.provider)}` : ''} duhej më ${shortDay(n.due)}${n.expectedDate ? `, vjen ${shortDay(n.expectedDate)}` : ', pa datë arritjeje'}.`,
          });
        } else if (n.timing === 'vonon') {
          out.push({
            key: `late:${n.id}:${n.due}`,
            to: resp,
            type: 'FAZA_NEED_LATE',
            title: `Nevojë vonon: ${n.text}`,
            body: `${title} · për ${head}: duhej më ${shortDay(n.due)}, vjen ${shortDay(n.expectedDate)}. Faza mund të nisë me kohë.`,
          });
        }
      }
      // After the deadline.
      if (p.status === 'me_vonese' && p.planEnd) {
        if (today >= addWorkdays(p.planEnd, 1, ALL_DAYS)) {
          out.push({
            key: `late1:${projectId}:${p.code}:${p.planEnd}`,
            to: resp,
            type: 'FAZA_LATE',
            title: `Me vonesë: ${head}`,
            body: `${title} · afati ishte ${shortDay(p.planEnd)}. Çka po e pengon? Kërko afat të ri te faza.`,
          });
        }
        if (today >= addWorkdays(p.planEnd, 3, ALL_DAYS)) {
          out.push({
            key: `late3:${projectId}:${p.code}:${p.planEnd}`,
            to: owners,
            type: 'FAZA_LATE_OWNER',
            title: `3 ditë pas afatit: ${head}`,
            body: `${title} · ${p.responsible ? firstName(p.responsible) : 'Pa përgjegjës'} · afati ${shortDay(p.planEnd)}. Datë e re, person tjetër apo pritet?`,
          });
        }
      }
    }
    return out.filter((m) => m.to.length > 0);
  }

  private async sendOnce(projectId: number, m: Message): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`faza-job:${m.key}`}))`;
      const done = await tx.terreniAudit.findFirst({
        where: { action: 'faza.job', rowId: m.key },
        select: { id: true },
      });
      if (done) return false;
      await audit(tx, {
        projectId,
        tableName: 'TerreniPhase',
        rowId: m.key,
        action: 'faza.job',
        actorId: null,
        after: { to: m.to, type: m.type },
      });
      await this.notifications.notify(tx, m.to, {
        type: m.type,
        title: m.title,
        body: m.body,
        link: `/projects/${projectId}?tab=fazat`,
      });
      return true;
    });
  }
}
