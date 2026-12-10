import { ForbiddenException, Injectable } from '@nestjs/common';
import { UserKind } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import type {
  FazatPerson,
  FazaStatus,
  FazaView,
  NeedKind,
} from './shared/terreni-fazat';
import { TerreniFazatService } from './terreni-fazat.service';
import type { TerreniContext } from './terreni.guard';

// Fazat dhe përgjegjësit, read models for the pages around the plan
// (blueprint §6 touch points, §9 "load per person per week"):
// Raporti javor (late and blocked phases), Struktura e kompanisë (each
// person's load by week) and Takimet (my phases as bars). Read only; the
// statuses come from the plan (fazaStatus), never stored.

export interface LatePhaseItem {
  projectId: number;
  projectTitle: string;
  code: string;
  nr: string;
  title: string;
  planEnd: string;
  daysLate: number;
  inWork: boolean;
}

export interface LateByPerson {
  person: FazatPerson | null;
  phases: LatePhaseItem[];
}

export interface BlockingNeed {
  kind: NeedKind;
  text: string;
  provider: FazatPerson | null;
  due: string | null;
}

export interface BlockedPhaseItem {
  projectId: number;
  projectTitle: string;
  code: string;
  nr: string;
  title: string;
  planStart: string | null;
  responsible: FazatPerson | null;
  needs: BlockingNeed[];
  /** Earlier phases still open: "8.6 Hapja e kanaleve". */
  waitsFor: string[];
}

/** GET /terreni/fazat-reads/report */
export interface FazatReportRead {
  today: string;
  late: LateByPerson[];
  blocked: BlockedPhaseItem[];
}

export interface LoadWeek {
  /** Monday, yyyy-MM-dd. */
  start: string;
  /** Sunday. */
  end: string;
}

export interface PersonLoad {
  person: FazatPerson;
  /** One cell per week: open phases held, supplies not ready due. */
  weeks: { phases: number; supplies: number }[];
}

/** GET /terreni/fazat-reads/load */
export interface FazatLoadRead {
  weeks: LoadWeek[];
  people: PersonLoad[];
}

export interface PhaseBar {
  projectId: number;
  projectTitle: string;
  code: string;
  nr: string;
  title: string;
  planStart: string;
  planEnd: string;
  status: FazaStatus;
  role: 'pergjegjes' | 'ndihmes';
}

/** GET /terreni/fazat-reads/bars */
export interface FazatBarsRead {
  bars: PhaseBar[];
}

const OFF: FazaStatus[] = ['kryer', 'nuk_aplikohet'];
const DAY = 86_400_000;
const LOAD_WEEKS = 6;

const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const days = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY);

/** The Monday of the week holding `day` (yyyy-MM-dd). */
const mondayOf = (day: string) => {
  const t = Date.parse(day);
  const dow = new Date(t).getUTCDay(); // 0 Sunday
  return iso(t - ((dow + 6) % 7) * DAY);
};

interface ProjectViews {
  projectId: number;
  title: string;
  today: string;
  phases: FazaView[];
}

@Injectable()
export class TerreniFazatReadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fazat: TerreniFazatService,
  ) {}

  private assertStaff(ctx: TerreniContext) {
    if (ctx.access === 'RAPORTUES' || ctx.user.kind !== UserKind.STAFF) {
      throw new ForbiddenException('Plani i fazave është për zyrën.');
    }
  }

  private isOwner(ctx: TerreniContext) {
    return ctx.access === 'ADMIN';
  }

  /**
   * Every plan this login may read: the owners all, the others only the
   * plans that were sent to the team and hold them (phase or supply).
   */
  private async views(ctx: TerreniContext): Promise<ProjectViews[]> {
    const owner = this.isOwner(ctx);
    const userId = ctx.user.id;
    const rows = await this.prisma.terreniPhase.findMany({
      where: owner
        ? {}
        : {
            project: { terreniBlueprint: { planSentAt: { not: null } } },
            OR: [
              { responsibleUserId: userId },
              { helperUserId: userId },
              { needs: { some: { providerUserId: userId } } },
            ],
          },
      select: { projectId: true },
      distinct: ['projectId'],
    });
    const out: ProjectViews[] = [];
    for (const { projectId } of rows) {
      const v = await this.fazat.checkViews(projectId);
      if (!v) continue;
      out.push({
        projectId,
        title: v.title,
        today: v.today,
        phases: v.phases,
      });
    }
    return out;
  }

  /** Raporti javor: late phases per person, blocked phases with their need. */
  async report(ctx: TerreniContext): Promise<FazatReportRead> {
    this.assertStaff(ctx);
    const owner = this.isOwner(ctx);
    const me = ctx.user.id;
    const projects = await this.views(ctx);
    const today = projects[0]?.today ?? iso(Date.now());
    const late = new Map<number, LateByPerson>();
    const blocked: BlockedPhaseItem[] = [];
    for (const pr of projects) {
      const byCode = new Map(pr.phases.map((p) => [p.code, p]));
      for (const p of pr.phases) {
        const mine = p.responsible?.id === me || p.helper?.id === me;
        if (p.status === 'me_vonese' && p.planEnd && (owner || mine)) {
          const key = p.responsible?.id ?? 0;
          const e = late.get(key) ?? { person: p.responsible, phases: [] };
          e.phases.push({
            projectId: pr.projectId,
            projectTitle: pr.title,
            code: p.code,
            nr: p.nr,
            title: p.title,
            planEnd: p.planEnd,
            daysLate: days(p.planEnd, pr.today),
            inWork: p.phaseStatus === 'ne_pune',
          });
          late.set(key, e);
        }
        if (p.status === 'e_bllokuar') {
          const needs = p.needs
            .filter((n) => n.state !== 'GATI')
            .map((n) => ({
              kind: n.kind,
              text: n.text,
              provider: n.provider,
              due: n.due,
            }));
          const waitsFor = p.dependsOn
            .filter((d) => !d.done)
            .map((d) => `${d.nr} ${byCode.get(d.code)?.title ?? d.title}`);
          const concerns =
            owner || mine || needs.some((n) => n.provider?.id === me);
          if (concerns) {
            blocked.push({
              projectId: pr.projectId,
              projectTitle: pr.title,
              code: p.code,
              nr: p.nr,
              title: p.title,
              planStart: p.planStart,
              responsible: p.responsible,
              needs,
              waitsFor,
            });
          }
        }
      }
    }
    const lateList = [...late.values()]
      .map((e) => ({
        ...e,
        phases: e.phases.sort((a, b) => b.daysLate - a.daysLate),
      }))
      .sort((a, b) => b.phases.length - a.phases.length);
    blocked.sort((a, b) =>
      (a.planStart ?? '').localeCompare(b.planStart ?? ''),
    );
    return { today, late: lateList, blocked };
  }

  /**
   * Struktura e kompanisë: per person and week, the open phases they hold
   * (dates overlapping the week) and the supplies they owe that week (a
   * late one counts in the first week). Owners see everyone, others
   * themselves.
   */
  async load(ctx: TerreniContext): Promise<FazatLoadRead> {
    this.assertStaff(ctx);
    const owner = this.isOwner(ctx);
    const projects = await this.views(ctx);
    const today = projects[0]?.today ?? iso(Date.now());
    const first = Date.parse(mondayOf(today));
    const weeks: LoadWeek[] = Array.from({ length: LOAD_WEEKS }, (_, i) => ({
      start: iso(first + i * 7 * DAY),
      end: iso(first + (i * 7 + 6) * DAY),
    }));
    const people = new Map<number, PersonLoad>();
    const cell = (p: FazatPerson) => {
      const e = people.get(p.id) ?? {
        person: p,
        weeks: weeks.map(() => ({ phases: 0, supplies: 0 })),
      };
      people.set(p.id, e);
      return e;
    };
    for (const pr of projects) {
      for (const p of pr.phases) {
        if (OFF.includes(p.status)) continue;
        if (p.responsible && p.planStart && p.planEnd) {
          const e = cell(p.responsible);
          weeks.forEach((w, i) => {
            if (p.planStart! <= w.end && p.planEnd! >= w.start) {
              e.weeks[i].phases += 1;
            }
          });
        }
        for (const n of p.needs) {
          if (!n.provider || n.state === 'GATI' || !n.due) continue;
          const i =
            n.due < weeks[0].start
              ? 0
              : weeks.findIndex((w) => n.due! >= w.start && n.due! <= w.end);
          if (i < 0) continue;
          cell(n.provider).weeks[i].supplies += 1;
        }
      }
    }
    const list = [...people.values()]
      .filter((e) => owner || e.person.id === ctx.user.id)
      .filter((e) => e.weeks.some((w) => w.phases + w.supplies > 0))
      .sort((a, b) => a.person.fullName.localeCompare(b.person.fullName));
    return { weeks, people: list };
  }

  /** Takimet: my open phases (responsible or helper) as bars in a range. */
  async bars(
    ctx: TerreniContext,
    from?: string,
    to?: string,
  ): Promise<FazatBarsRead> {
    this.assertStaff(ctx);
    const me = ctx.user.id;
    const projects = await this.views(ctx);
    const bars: PhaseBar[] = [];
    for (const pr of projects) {
      for (const p of pr.phases) {
        if (OFF.includes(p.status) || !p.planStart || !p.planEnd) continue;
        const role =
          p.responsible?.id === me
            ? 'pergjegjes'
            : p.helper?.id === me
              ? 'ndihmes'
              : null;
        if (!role) continue;
        if (from && p.planEnd < from) continue;
        if (to && p.planStart > to) continue;
        bars.push({
          projectId: pr.projectId,
          projectTitle: pr.title,
          code: p.code,
          nr: p.nr,
          title: p.title,
          planStart: p.planStart,
          planEnd: p.planEnd,
          status: p.status,
          role,
        });
      }
    }
    bars.sort((a, b) => a.planStart.localeCompare(b.planStart));
    return { bars };
  }
}
