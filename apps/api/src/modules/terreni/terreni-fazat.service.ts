import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  StockRole,
  TerreniChangeKind,
  TerreniNeedKind,
  TerreniPhaseStatus,
  UserKind,
} from '@prisma/client';
import { OWNER_ROLE } from '../../common/company-roles';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  deadlineImpact,
  fazaStatus,
  needDue,
  needStateOfPhase,
  needTiming,
  phaseDefaults,
  schedule,
  type FazaDecisionItem,
  type FazaNeedView,
  type FazaRequestView,
  type FazatPerson,
  type FazatPlan,
  type FazatWarning,
  type FazaView,
  type ImpactRow,
  type MyFazat,
  type NeedSource,
  type NeedState,
  type WorkKind,
} from './shared/terreni-fazat';
import { isRoofTemplate } from './shared/terreni-kulm';
import {
  addWorkdays,
  fmtQty,
  type PhaseProgress,
} from './shared/terreni-progress';
import { TerreniEventsService } from './terreni-events.service';
import { TerreniProjectsService } from './terreni-projects.service';
import { audit, isoDay, toDbDay } from './terreni-state';
import { TerreniStateService, todayIso } from './terreni-state.service';
import { TerreniTemplateService } from './terreni-template.service';
import type { TerreniContext } from './terreni.guard';

type Tx = Prisma.TransactionClient;
type Loaded = Awaited<ReturnType<TerreniStateService['load']>>;

const person = { select: { id: true, fullName: true } } as const;

const needInclude = {
  providerUser: person,
  doneBy: person,
} satisfies Prisma.TerreniPhaseNeedInclude;

type NeedRow = Prisma.TerreniPhaseNeedGetPayload<{
  include: typeof needInclude;
}>;

const requestInclude = {
  requestedBy: person,
  newUser: person,
} satisfies Prisma.TerreniPhaseChangeRequestInclude;

type RequestRow = Prisma.TerreniPhaseChangeRequestGetPayload<{
  include: typeof requestInclude;
}>;

const phaseExtraSelect = {
  id: true,
  code: true,
  custom: true,
  titleOverride: true,
  sort: true,
  status: true,
  planStart: true,
  planEnd: true,
  actualEnd: true,
  responsibleText: true,
  responsibleUser: person,
  templatePhase: {
    select: {
      nr: true,
      title: true,
      shortTitle: true,
      section: true,
      sort: true,
      results: true,
      dependsOn: true,
      responsibleDefault: true,
    },
  },
  responsibleUserId: true,
  helperUser: person,
  assignedBy: person,
  assignedAt: true,
  seenAt: true,
  datesConfirmed: true,
  needs: { include: needInclude, orderBy: [{ sort: 'asc' }, { id: 'asc' }] },
  changeRequests: {
    where: { status: 'HAPUR' },
    include: requestInclude,
    orderBy: { createdAt: 'desc' },
    take: 1,
  },
} satisfies Prisma.TerreniPhaseSelect;

type PhaseExtra = Prisma.TerreniPhaseGetPayload<{
  select: typeof phaseExtraSelect;
}>;

/** Owners: Company structure's owners and the stock admins (Terreni ADMIN). */
export const OWNERS_WHERE: Prisma.UserWhereInput = {
  active: true,
  kind: UserKind.STAFF,
  OR: [{ stockRole: StockRole.ADMIN }, { employee: { role: OWNER_ROLE } }],
};

/** "8.12" → "8.13", "7" → "7.1"; never a number already taken. */
function nextNr(after: string, taken: string[]): string {
  const parts = after.split('.');
  const bump = (ps: string[]) => {
    const last = Number(ps[ps.length - 1]);
    return [...ps.slice(0, -1), String(Number.isFinite(last) ? last + 1 : 1)];
  };
  let cand = parts.length > 1 ? bump(parts).join('.') : `${after}.1`;
  while (taken.includes(cand)) {
    cand = bump(cand.split('.')).join('.');
  }
  return cand;
}

/** A custom phase's stored status, as Terreni's progress names it. */
const rowStatus = (s: TerreniPhaseStatus): PhaseProgress['status'] =>
  s === 'KRYER'
    ? 'kryer'
    : s === 'NE_PUNE'
      ? 'ne_pune'
      : s === 'NUK_APLIKOHET'
        ? 'nuk_aplikohet'
        : 'planifikuar';

/** The project's transport requests, customs releases and files. */
interface SourceIndex {
  transport: Map<
    number,
    {
      id: number;
      number: string;
      status: string;
      phaseId: number | null;
      trip: { id: number; number: string; status: string; day: Date } | null;
    }
  >;
  customs: Map<
    number,
    { id: number; number: string; status: string; currentStep: number }
  >;
  files: Map<number, { id: number; name: string }>;
}

const EMPTY_SOURCES: SourceIndex = {
  transport: new Map(),
  customs: new Map(),
  files: new Map(),
};

const TRIP_LABEL: Record<string, string> = {
  PLANIFIKUAR: 'Planifikuar',
  NE_RRUGE: 'Në rrugë',
  DOREZUAR: 'Në objekt',
  MBYLLUR: 'Në objekt',
};

/**
 * The state a linked module gives a need: a transport request (KR-…, also
 * found by itself when the request is for this need's phase), a customs
 * release (ZHD-…) or a project file. Null: the need's own state counts.
 */
function sourceOf(
  n: {
    kind: string;
    sourceType: string | null;
    sourceId: number | null;
    projectPhaseId: number;
  },
  idx: SourceIndex,
): { state: NeedState; expected: string | null; view: NeedSource } | null {
  let type = n.sourceType;
  let id = n.sourceId;
  let auto = false;
  if (!type && n.kind === 'MATERIAL') {
    // The phase's own transport request (not cancelled) tells the state.
    const own = [...idx.transport.values()].find(
      (r) => r.phaseId === n.projectPhaseId && r.status !== 'ANULUAR',
    );
    if (own) {
      type = 'transport';
      id = own.id;
      auto = true;
    }
  }
  if (!type || id === null) return null;
  if (type === 'transport') {
    const r = idx.transport.get(id);
    if (!r || r.status === 'ANULUAR') return null;
    const trip = r.trip && r.trip.status !== 'ANULUAR' ? r.trip : null;
    const done =
      trip && (trip.status === 'DOREZUAR' || trip.status === 'MBYLLUR');
    return {
      state: done ? 'GATI' : 'NE_PROCES',
      expected: !done && trip ? isoDay(trip.day) : null,
      view: {
        type: 'transport',
        id: r.id,
        number: r.number,
        label: trip
          ? (TRIP_LABEL[trip.status] ?? 'Planifikuar')
          : 'Pret planin',
        tripId: trip?.id ?? null,
        auto,
      },
    };
  }
  if (type === 'customs') {
    const c = idx.customs.get(id);
    if (!c) return null;
    const state: NeedState =
      c.status === 'COMPLETED'
        ? 'GATI'
        : c.status === 'ACTIVE'
          ? 'NE_PROCES'
          : 'MUNGON';
    return {
      state,
      expected: null,
      view: {
        type: 'customs',
        id: c.id,
        number: c.number,
        label:
          c.status === 'COMPLETED'
            ? 'Zhdoganuar'
            : c.status === 'ACTIVE'
              ? 'Në doganë'
              : c.status === 'REJECTED'
                ? 'Refuzuar'
                : 'Anuluar',
        tripId: null,
        auto: false,
      },
    };
  }
  if (type === 'file') {
    const f = idx.files.get(id);
    return {
      state: f ? 'GATI' : 'MUNGON',
      expected: null,
      view: {
        type: 'file',
        id,
        number: f?.name ?? 'Dokument i fshirë',
        label: f ? 'Ngarkuar' : 'Mungon',
        tripId: null,
        auto: false,
      },
    };
  }
  return null;
}

export interface FazaPatchInput {
  responsibleUserId?: number | null;
  helperUserId?: number | null;
  planStart?: string | null;
  planEnd?: string | null;
  /** A new deadline also moves the phases that wait on this one. */
  moveLater?: boolean;
  /** The owner's own name for the phase here; null: the template's. */
  title?: string | null;
  /** False: "Nuk aplikohet" in this project. */
  applicable?: boolean;
}

export interface CustomPhaseInput {
  title: string;
  section: 'para' | 'terren';
  /** Placed after this phase (else at the end of its section). */
  afterCode?: string | null;
  responsibleUserId?: number | null;
  planStart?: string | null;
  planEnd?: string | null;
  /** "Kur quhet e kryer". */
  result?: string | null;
}

export interface OrderInput {
  /** Every phase of the plan, in the new order. */
  codes: string[];
}

export type NeedSourceType = 'transport' | 'customs' | 'file';

export interface NeedCreateInput {
  kind: TerreniNeedKind;
  text: string;
  providerUserId?: number | null;
  dueDate?: string | null;
  sourcePhaseCode?: string | null;
}

export interface NeedPatchInput {
  text?: string;
  providerUserId?: number | null;
  dueDate?: string | null;
  expectedDate?: string | null;
  state?: NeedState;
  /** Link it to a module that knows its state; null type unlinks. */
  sourceType?: NeedSourceType | null;
  sourceId?: number | null;
}

export interface PlanStartInput {
  /** "Fillimi i projektit". */
  startDate: string;
}

export interface QuickAssignInput {
  workKind: WorkKind;
  userId: number;
}

export interface ChangeRequestInput {
  kind: TerreniChangeKind;
  newEnd?: string | null;
  newUserId?: number | null;
  reason: string;
}

export interface DecideInput {
  approve: boolean;
  comment?: string | null;
}

const NOT_OWNER = 'Planin e fazave e ndryshojnë vetëm pronarët.';
const NEED_NOT_FOUND = 'Nevoja nuk u gjet';
const PHASE_NOT_FOUND = 'Faza nuk u gjet';

const fazatLink = (projectId: number) => `/projects/${projectId}?tab=fazat`;

const MONTHS = [
  'jan',
  'shk',
  'mar',
  'pri',
  'maj',
  'qer',
  'kor',
  'gus',
  'sht',
  'tet',
  'nën',
  'dhj',
];
/** "14 dhj" in notifications. */
export const shortDay = (iso: string | null) =>
  iso
    ? `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`
    : '…';
const range = (a: string | null, b: string | null) =>
  `${shortDay(a)} → ${shortDay(b)}`;
export const firstName = (p: { fullName: string } | null | undefined) =>
  p?.fullName.split(' ')[0] ?? '';
const sectionOf = (s: string): 'para' | 'terren' =>
  s === 'PARA' ? 'para' : 'terren';

/**
 * Fazat dhe përgjegjësit (blueprint v1): the plan of a project's phases,
 * one responsible per phase, its dates and its needs. The phases are the
 * Terreni phases (same rows); this adds the helper, "E pashë", the needs,
 * the change requests and the plan's start and sending, and works out each
 * phase's status (shared/terreni-fazat.ts).
 */
@Injectable()
export class TerreniFazatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly state: TerreniStateService,
    private readonly template: TerreniTemplateService,
    private readonly projects: TerreniProjectsService,
    private readonly notifications: NotificationsService,
    private readonly events: TerreniEventsService,
  ) {}

  canEditPlan = (ctx: TerreniContext) => ctx.access === 'ADMIN';

  private assertOwner(ctx: TerreniContext) {
    if (!this.canEditPlan(ctx)) throw new ForbiddenException(NOT_OWNER);
  }

  private assertStaff(ctx: TerreniContext) {
    if (ctx.access === 'RAPORTUES' || ctx.user.kind !== UserKind.STAFF) {
      throw new ForbiddenException('Plani i fazave është për zyrën.');
    }
  }

  private async assertActiveUser(db: Tx, id: number | null | undefined) {
    if (id == null) return;
    const user = await db.user.findUnique({
      where: { id },
      select: { active: true, kind: true },
    });
    if (!user || !user.active || user.kind !== UserKind.STAFF) {
      throw new BadRequestException('Përdoruesi nuk u gjet');
    }
  }

  async ownerIds(db: Tx | PrismaService, except?: number) {
    const owners = await db.user.findMany({
      where: OWNERS_WHERE,
      select: { id: true },
    });
    return owners.map((o) => o.id).filter((id) => id !== except);
  }

  // ---------- Views ----------

  /** GET /terreni/projects/:projectId/fazat */
  /**
   * Staff with no Terreni role see a project's plan only when they are
   * named in it: responsible, helper or provider of a need.
   */
  private async assertNamed(projectId: number, ctx: TerreniContext) {
    if (ctx.access !== 'NONE') return;
    const me = ctx.user.id;
    const named = await this.prisma.terreniPhase.count({
      where: {
        projectId,
        OR: [
          { responsibleUserId: me },
          { helperUserId: me },
          { needs: { some: { providerUserId: me } } },
        ],
      },
    });
    if (!named) {
      throw new ForbiddenException('Nuk ke asnjë fazë në këtë projekt.');
    }
  }

  async plan(projectId: number, ctx: TerreniContext): Promise<FazatPlan> {
    this.assertStaff(ctx);
    await this.assertNamed(projectId, ctx);
    const loaded = await this.state.load(this.prisma, projectId);
    const me = { id: ctx.user.id, fullName: ctx.user.fullName };
    const [people, project, bp, templateRow] = await Promise.all([
      this.prisma.user.findMany({
        where: { active: true, kind: UserKind.STAFF },
        select: { id: true, fullName: true },
        orderBy: { fullName: 'asc' },
      }),
      this.prisma.project.findUnique({
        where: { id: projectId },
        select: {
          manager: {
            select: { user: { select: { id: true, fullName: true } } },
          },
        },
      }),
      this.prisma.terreniBlueprint.findUnique({
        where: { projectId },
        select: { planStart: true, planSentAt: true },
      }),
      this.prisma.terreniTemplate.findUnique({
        where: { code: loaded.templateCode },
        select: { name: true },
      }),
    ]);
    const started = !!loaded.state && loaded.phases.length > 0;
    const base = {
      projectId,
      projectTitle: loaded.project.title,
      today: loaded.today,
      me,
      can: { editPlan: this.canEditPlan(ctx) },
      people,
      templateCode: loaded.templateCode,
      templateName: templateRow?.name ?? loaded.templateCode,
      planStart: isoDay(bp?.planStart),
      planSentAt: bp?.planSentAt?.toISOString() ?? null,
      lead: project?.manager?.user ?? null,
      started,
      needsTerreniStart: !started && isRoofTemplate(loaded.templateCode),
    };
    if (!started) return { ...base, phases: [], warnings: [] };
    const phases = await this.viewsOf(loaded, true);
    return {
      ...base,
      phases,
      warnings: await this.warnings(projectId, phases),
    };
  }

  private async viewsOf(loaded: Loaded, withRate: boolean) {
    const [extras, progress, sources] = await Promise.all([
      this.prisma.terreniPhase.findMany({
        where: { projectId: loaded.project.id },
        select: phaseExtraSelect,
      }),
      withRate
        ? this.state.progress(this.prisma, loaded)
        : Promise.resolve(
            this.state.progressFromState(
              loaded.template,
              loaded.state!,
              loaded.today,
            ),
          ),
      this.sourcesOf(loaded.project.id),
    ]);
    return this.views(loaded, extras, progress?.phases ?? [], sources);
  }

  /**
   * The plan's phases of one loaded project: the template's phases (with
   * Terreni's progress) and the owner's own ones, in the owner's order.
   */
  private views(
    loaded: Loaded,
    extras: PhaseExtra[],
    progressPhases: PhaseProgress[],
    sources: SourceIndex = EMPTY_SOURCES,
  ): FazaView[] {
    const state = loaded.state!;
    const progressByCode = new Map(progressPhases.map((p) => [p.code, p]));
    const extraByCode = new Map(extras.map((e) => [e.code, e]));
    const workdays = state.workdays;
    const today = loaded.today;
    const customs = extras.filter((e) => e.custom);
    const statusOf = (code: string): PhaseProgress['status'] => {
      const p = progressByCode.get(code);
      if (p) return p.status;
      const c = extraByCode.get(code);
      return c?.custom ? rowStatus(c.status) : 'planifikuar';
    };
    // Every phase once: the engine's rows, then the owner's own.
    const items = [
      ...loaded.phases.map((row, i) => ({
        code: row.code,
        t: row.templatePhase,
        custom: false,
        order: extraByCode.get(row.code)?.sort ?? (i + 1) * 10,
        planStart: isoDay(row.planStart),
        planEnd: isoDay(row.planEnd),
        actualEnd: isoDay(row.actualEnd),
        responsible: row.responsibleUser,
        responsibleText:
          row.responsibleText ?? row.templatePhase.responsibleDefault,
      })),
      ...customs.map((c) => ({
        code: c.code,
        t: c.templatePhase,
        custom: true,
        order: c.sort ?? 100_000 + c.id,
        planStart: isoDay(c.planStart),
        planEnd: isoDay(c.planEnd),
        actualEnd: isoDay(c.actualEnd),
        responsible: c.responsibleUser,
        responsibleText:
          c.responsibleText ?? c.templatePhase.responsibleDefault,
      })),
    ].sort((a, b) => a.order - b.order);
    const nrByCode = new Map(items.map((it) => [it.code, it]));

    return items.map((it) => {
      const t = it.t;
      const p = progressByCode.get(it.code);
      const extra = extraByCode.get(it.code);
      const planStart = it.planStart;
      const planEnd = it.planEnd;
      const needs = (extra?.needs ?? []).map((n) =>
        this.needView(n, planStart, today, workdays, statusOf, sources),
      );
      const dependsOn = t.dependsOn
        .map((code) => nrByCode.get(code))
        .filter((d) => d !== undefined)
        .map((d) => ({
          code: d.code,
          nr: d.t.nr,
          title: extraByCode.get(d.code)?.titleOverride ?? d.t.shortTitle,
          done: ['kryer', 'nuk_aplikohet'].includes(statusOf(d.code)),
        }));
      const phaseStatus = statusOf(it.code);
      const section = sectionOf(t.section);
      const status = fazaStatus({
        phaseStatus,
        planStart,
        planEnd,
        needs,
        dependenciesDone: dependsOn.every((d) => d.done),
        today,
        workdays,
      });
      const req = extra?.changeRequests[0];
      const templateTitle = t.shortTitle || t.title;
      return {
        code: it.code,
        custom: it.custom,
        templateTitle,
        nr: t.nr,
        title: extra?.titleOverride ?? templateTitle,
        section,
        status,
        phaseStatus,
        responsible: it.responsible,
        responsibleText: it.responsibleText,
        helper: extra?.helperUser ?? null,
        assignedBy: extra?.assignedBy ?? null,
        assignedAt: extra?.assignedAt?.toISOString() ?? null,
        seenAt: extra?.seenAt?.toISOString() ?? null,
        planStart,
        planEnd,
        actualEnd: it.actualEnd,
        pct: p?.pct ?? (phaseStatus === 'kryer' ? 1 : 0),
        progressText: p ? progressText(p) : null,
        dependsOn,
        results: ((t.results ?? []) as { name: string }[]).map((r) => r.name),
        needs,
        datesConfirmed: extra?.datesConfirmed ?? false,
        workKind: it.custom
          ? 'projektim'
          : phaseDefaults(loaded.templateCode, it.code, section).kind,
        forecastDate: p?.forecastDate ?? null,
        request: req ? requestView(req) : null,
        canStart:
          phaseStatus === 'planifikuar' &&
          !!planStart &&
          today >= planStart &&
          status === 'gati',
      };
    });
  }

  /** What a project's needs can be linked to (blueprint §8). */
  private async sourcesOf(projectId: number): Promise<SourceIndex> {
    const [requests, releases, files] = await Promise.all([
      this.prisma.transportRequest.findMany({
        where: { projectId },
        select: {
          id: true,
          number: true,
          status: true,
          phaseId: true,
          transport: {
            select: { id: true, number: true, status: true, day: true },
          },
        },
        orderBy: { id: 'asc' },
      }),
      this.prisma.customsRelease.findMany({
        where: { projectId },
        select: { id: true, number: true, status: true, currentStep: true },
        orderBy: { id: 'asc' },
      }),
      this.prisma.projectFile.findMany({
        where: { projectId, reportId: null },
        select: { id: true, name: true },
        orderBy: { id: 'desc' },
      }),
    ]);
    return {
      transport: new Map(
        requests.map((r) => [
          r.id,
          {
            id: r.id,
            number: r.number,
            status: r.status,
            phaseId: r.phaseId,
            trip: r.transport,
          },
        ]),
      ),
      customs: new Map(releases.map((c) => [c.id, c])),
      files: new Map(files.map((f) => [f.id, f])),
    };
  }

  private needView(
    n: NeedRow,
    planStart: string | null,
    today: string,
    workdays: number[],
    statusOf: (code: string) => PhaseProgress['status'],
    sources: SourceIndex = EMPTY_SOURCES,
  ): FazaNeedView {
    // Where another module knows the truth, the state comes from it
    // (blueprint §3): another phase, a transport, a customs release, a file.
    const linked = sourceOf(n, sources);
    const state: NeedState =
      n.kind === 'FAZE' && n.sourcePhaseCode
        ? needStateOfPhase(statusOf(n.sourcePhaseCode))
        : (linked?.state ?? n.state);
    const input = {
      state,
      dueDate: isoDay(n.dueDate),
      expectedDate: linked?.expected ?? isoDay(n.expectedDate),
    };
    return {
      id: n.id,
      kind: n.kind,
      text: n.text,
      provider: n.providerUser,
      dueDate: input.dueDate,
      due: needDue(input, planStart, workdays),
      expectedDate: input.expectedDate,
      state,
      timing: needTiming(input, planStart, today, workdays),
      sourcePhaseCode: n.sourcePhaseCode,
      source: linked?.view ?? null,
      doneBy: n.doneBy,
      doneAt: n.doneAt?.toISOString() ?? null,
    };
  }

  /** The checks before "Krijo projektin" (blueprint §4A.6). */
  private async warnings(
    projectId: number,
    phases: FazaView[],
  ): Promise<FazatWarning[]> {
    const out: FazatWarning[] = [];
    const open = phases.filter(
      (p) => p.status !== 'nuk_aplikohet' && p.status !== 'kryer',
    );
    const missing = open.filter((p) => !p.responsible);
    if (missing.length === 1) {
      const p = missing[0];
      out.push({
        kind: 'pa_person',
        tone: 'bad',
        text: `${p.nr} ${p.title} nuk ka përgjegjës. Projekti nuk krijohet pa një emër për çdo fazë.`,
      });
    } else if (missing.length > 1) {
      out.push({
        kind: 'pa_person',
        tone: 'bad',
        text: `${missing.length} faza nuk kanë përgjegjës (${joinNrs(missing.map((p) => p.nr))}). Projekti nuk krijohet pa një emër për çdo fazë.`,
      });
    }
    const byCode = new Map(phases.map((p) => [p.code, p]));
    for (const p of open) {
      if (!p.planStart) continue;
      for (const d of p.dependsOn) {
        const dep = byCode.get(d.code);
        if (
          !dep?.planEnd ||
          dep.status === 'nuk_aplikohet' ||
          dep.status === 'kryer'
        ) {
          continue;
        }
        if (p.planStart <= dep.planEnd) {
          out.push({
            kind: 'radha',
            tone: 'warn',
            text: `${p.nr} ${p.title} nis më ${shortDay(p.planStart)}, para se të mbarojë ${dep.nr} ${dep.title} (${shortDay(dep.planEnd)}).`,
          });
          break;
        }
      }
    }
    // The same person on other projects on the same days (a warning).
    const mine = open.filter((p) => p.responsible && p.planStart && p.planEnd);
    const ids = [...new Set(mine.map((p) => p.responsible!.id))];
    if (ids.length === 0) return out;
    const others = await this.prisma.terreniPhase.findMany({
      where: {
        projectId: { not: projectId },
        responsibleUserId: { in: ids },
        status: { not: 'KRYER' },
        planStart: { not: null },
        planEnd: { not: null },
      },
      select: {
        responsibleUserId: true,
        planStart: true,
        planEnd: true,
        templatePhase: { select: { nr: true } },
        project: { select: { title: true } },
      },
      orderBy: { planStart: 'asc' },
    });
    for (const id of ids) {
      const here = mine.filter((p) => p.responsible!.id === id);
      const name = firstName(here[0].responsible);
      const byProject = new Map<
        string,
        { nrs: string[]; from: string; to: string; here: Set<FazaView> }
      >();
      for (const o of others) {
        if (o.responsibleUserId !== id) continue;
        const s = isoDay(o.planStart)!;
        const e = isoDay(o.planEnd)!;
        const hit = here.filter((p) => p.planStart! <= e && s <= p.planEnd!);
        if (hit.length === 0) continue;
        const g = byProject.get(o.project.title) ?? {
          nrs: [],
          from: s,
          to: e,
          here: new Set<FazaView>(),
        };
        g.nrs.push(o.templatePhase.nr);
        if (s < g.from) g.from = s;
        if (e > g.to) g.to = e;
        hit.forEach((h) => g.here.add(h));
        byProject.set(o.project.title, g);
      }
      for (const [title, g] of byProject) {
        const hs = [...g.here];
        const hFrom = hs.map((h) => h.planStart!).sort()[0];
        const hTo = hs
          .map((h) => h.planEnd!)
          .sort()
          .reverse()[0];
        out.push({
          kind: 'mbivendosje',
          tone: 'warn',
          text: `${name} ka në të njëjtat ditë ${g.nrs.length === 1 ? 'një fazë' : `${g.nrs.length} faza`} te ${title} (${joinNrs(g.nrs)}, ${range(g.from, g.to)}), kur këtu bën ${hs.length === 1 ? 'fazën' : 'fazat'} ${joinNrs(hs.map((h) => h.nr))}, ${range(hFrom, hTo)}.`,
        });
      }
    }
    return out;
  }

  /** GET /terreni/fazat/me: my phases and supplies, and (owners) decisions. */
  async mine(ctx: TerreniContext): Promise<MyFazat> {
    this.assertStaff(ctx);
    const userId = ctx.user.id;
    const owner = this.canEditPlan(ctx);
    const rows = await this.prisma.terreniPhase.findMany({
      where: owner
        ? {}
        : {
            OR: [
              { responsibleUserId: userId },
              { helperUserId: userId },
              { needs: { some: { providerUserId: userId } } },
            ],
          },
      select: { projectId: true },
      distinct: ['projectId'],
    });
    const today = todayIso();
    const phases: MyFazat['phases'] = [];
    const supplies: MyFazat['supplies'] = [];
    const decisions: FazaDecisionItem[] = [];
    for (const { projectId } of rows) {
      const loaded = await this.state.load(this.prisma, projectId);
      if (!loaded.state || loaded.phases.length === 0) continue;
      const [bp, extras, sources] = await Promise.all([
        this.prisma.terreniBlueprint.findUnique({
          where: { projectId },
          select: { planSentAt: true },
        }),
        this.prisma.terreniPhase.findMany({
          where: { projectId },
          select: phaseExtraSelect,
        }),
        this.sourcesOf(projectId),
      ]);
      const sent = !!bp?.planSentAt;
      const progress = this.state.progressFromState(
        loaded.template,
        loaded.state,
        loaded.today,
      );
      const extraByCode = new Map(extras.map((e) => [e.code, e]));
      const title = loaded.project.title;
      for (const view of this.views(loaded, extras, progress.phases, sources)) {
        if (view.status === 'nuk_aplikohet') continue;
        const ref = {
          projectId,
          projectTitle: title,
          phaseCode: view.code,
          phaseNr: view.nr,
          phaseTitle: view.title,
          person: view.responsible,
        };
        if (owner) {
          const decision = decisionOf(view, today, sent, loaded.state.workdays);
          if (decision) decisions.push({ ...ref, ...decision });
        }
        const extra = extraByCode.get(view.code);
        const responsible = extra?.responsibleUserId === userId;
        if (
          (responsible || view.helper?.id === userId) &&
          view.status !== 'kryer'
        ) {
          phases.push({
            projectId,
            projectTitle: title,
            phase: view,
            isNew: sent && responsible && !view.seenAt,
          });
        }
        if (view.status === 'kryer') continue;
        for (const need of view.needs) {
          if (need.provider?.id !== userId || need.state === 'GATI') continue;
          supplies.push({
            projectId,
            projectTitle: title,
            phaseCode: view.code,
            phaseNr: view.nr,
            phaseTitle: view.title,
            planStart: view.planStart,
            need,
          });
        }
      }
    }
    const day = (s: string | null) => s ?? '9999-12-31';
    phases.sort(
      (a, b) =>
        Number(b.isNew) - Number(a.isNew) ||
        day(a.phase.planStart).localeCompare(day(b.phase.planStart)),
    );
    supplies.sort((a, b) => day(a.need.due).localeCompare(day(b.need.due)));
    return { today, phases, supplies, decisions };
  }

  // ---------- Building the plan (Projekt i ri, step 2) ----------

  /**
   * POST /terreni/projects/:projectId/fazat/start (owners). Opens the
   * project's phases from its type's template when they are not open yet
   * (ground projects; a roof project starts at Terreni with its fields),
   * dates every phase not started from "Fillimi i projektit" with the usual
   * lengths and dependencies, and gives each phase without needs the usual
   * ones. Again with another date: the dates move, the needs stay.
   */
  async start(
    projectId: number,
    dto: PlanStartInput,
    ctx: TerreniContext,
  ): Promise<FazatPlan> {
    this.assertOwner(ctx);
    let loaded = await this.state.load(this.prisma, projectId);
    if (!loaded.state || loaded.phases.length === 0) {
      const code = await this.template.codeFor(loaded.project.mountType);
      if (!code) {
        throw new ConflictException(
          'Ky lloj projekti nuk ka ende shabllon fazash.',
        );
      }
      if (isRoofTemplate(code)) {
        throw new ConflictException(
          'Projektet në kulm nisin fazat te Terreni (fushat dhe stringjet). Pastaj kthehu këtu.',
        );
      }
      await this.projects.instantiate(projectId, {}, ctx);
      loaded = await this.state.load(this.prisma, projectId);
    }
    const state = loaded.state!;
    const templateCode = loaded.templateCode;
    const progress = this.state.progressFromState(
      loaded.template,
      state,
      loaded.today,
    );
    const statusByCode = new Map(
      progress.phases.map((p) => [p.code, p.status]),
    );
    const kindOf = (code: string, section: string) =>
      phaseDefaults(templateCode, code, sectionOf(section)).kind;
    const dates = schedule(
      loaded.phases.map((p) => ({
        code: p.code,
        dependsOn: p.templatePhase.dependsOn,
        days: phaseDefaults(
          templateCode,
          p.code,
          sectionOf(p.templatePhase.section),
        ).days,
        applicable: statusByCode.get(p.code) !== 'nuk_aplikohet',
      })),
      dto.startDate,
      state.workdays,
    );
    // The person of each kind of work already chosen, if any.
    const holder = (kind: WorkKind) =>
      loaded.phases.find(
        (x) =>
          x.responsibleUserId &&
          kindOf(x.code, x.templatePhase.section) === kind,
      )?.responsibleUserId ?? null;
    await this.prisma.$transaction(async (tx) => {
      await tx.terreniBlueprint.update({
        where: { projectId },
        data: { planStart: toDbDay(dto.startDate) },
      });
      const existing = await tx.terreniPhaseNeed.groupBy({
        by: ['projectPhaseId'],
        where: { projectPhase: { projectId } },
        _count: true,
      });
      const withNeeds = new Set(existing.map((e) => e.projectPhaseId));
      for (const p of loaded.phases) {
        const d = dates[p.code];
        const status = statusByCode.get(p.code);
        if (d && status === 'planifikuar') {
          await tx.terreniPhase.update({
            where: { id: p.id },
            data: {
              planStart: toDbDay(d.start),
              planEnd: toDbDay(d.end),
              datesConfirmed: false,
            },
          });
        }
        if (withNeeds.has(p.id) || status === 'kryer') continue;
        const defaults = phaseDefaults(
          templateCode,
          p.code,
          sectionOf(p.templatePhase.section),
        );
        let sort = 0;
        for (const n of defaults.needs) {
          if (n.phase && !loaded.phases.some((x) => x.code === n.phase)) {
            continue;
          }
          await tx.terreniPhaseNeed.create({
            data: {
              projectPhaseId: p.id,
              kind: n.kind,
              text: n.text,
              providerRole: n.provider,
              providerUserId: holder(n.provider),
              sourcePhaseCode: n.phase ?? null,
              sort: sort++,
              createdById: ctx.user.id,
            },
          });
        }
      }
      await audit(tx, {
        projectId,
        tableName: 'TerreniBlueprint',
        rowId: projectId,
        action: 'faza.plan.start',
        actorId: ctx.user.id,
        after: dto,
      });
    });
    this.events.emit({ type: 'phase.updated', projectId });
    return this.plan(projectId, ctx);
  }

  /**
   * POST /terreni/projects/:projectId/fazat/quick (owners): "Cakto shpejt",
   * one person for every open phase of a kind of work and for the needs
   * that kind provides.
   */
  async quickAssign(
    projectId: number,
    dto: QuickAssignInput,
    ctx: TerreniContext,
  ): Promise<FazatPlan> {
    this.assertOwner(ctx);
    const loaded = await this.state.load(this.prisma, projectId);
    if (!loaded.state) throw new NotFoundException(PHASE_NOT_FOUND);
    const progress = this.state.progressFromState(
      loaded.template,
      loaded.state,
      loaded.today,
    );
    const statusByCode = new Map(
      progress.phases.map((p) => [p.code, p.status]),
    );
    await this.prisma.$transaction(async (tx) => {
      await this.assertActiveUser(tx, dto.userId);
      const sent = await this.isSent(tx, projectId);
      for (const p of loaded.phases) {
        const section = sectionOf(p.templatePhase.section);
        if (
          phaseDefaults(loaded.templateCode, p.code, section).kind !==
          dto.workKind
        ) {
          continue;
        }
        const status = statusByCode.get(p.code);
        if (status === 'kryer' || status === 'nuk_aplikohet') continue;
        if (p.responsibleUserId === dto.userId) continue;
        await this.assign(tx, projectId, p.id, dto.userId, ctx, sent, {
          nr: p.templatePhase.nr,
          title: p.templatePhase.shortTitle,
          projectTitle: loaded.project.title,
          start: isoDay(p.planStart),
          end: isoDay(p.planEnd),
        });
      }
      await tx.terreniPhaseNeed.updateMany({
        where: { providerRole: dto.workKind, projectPhase: { projectId } },
        data: { providerUserId: dto.userId },
      });
      await audit(tx, {
        projectId,
        tableName: 'TerreniBlueprint',
        rowId: projectId,
        action: 'faza.plan.quick',
        actorId: ctx.user.id,
        after: dto,
      });
    });
    this.events.emit({ type: 'phase.updated', projectId });
    return this.plan(projectId, ctx);
  }

  private async isSent(db: Tx, projectId: number) {
    const bp = await db.terreniBlueprint.findUnique({
      where: { projectId },
      select: { planSentAt: true },
    });
    return !!bp?.planSentAt;
  }

  /** Name the responsible; once the plan is sent, tell them. */
  private async assign(
    tx: Tx,
    projectId: number,
    phaseId: number,
    userId: number | null,
    ctx: TerreniContext,
    sent: boolean,
    info: {
      nr: string;
      title: string;
      projectTitle: string;
      start: string | null;
      end: string | null;
    },
  ) {
    await tx.terreniPhase.update({
      where: { id: phaseId },
      data: {
        responsibleUserId: userId,
        assignedById: userId ? ctx.user.id : null,
        assignedAt: userId ? new Date() : null,
        seenAt: null,
      },
    });
    if (sent && userId) {
      const dates =
        info.start || info.end ? ` · ${range(info.start, info.end)}` : '';
      await this.notifications.notify(tx, [userId], {
        type: 'FAZA_ASSIGNED',
        title: `Fazë e re për ty: ${info.nr} ${info.title}`,
        body: `${info.projectTitle}${dates}. Shiko fazën dhe shtyp «E pashë» ose kërko ndryshim brenda 2 ditëve të punës.`,
        link: fazatLink(projectId),
      });
    }
  }

  /**
   * POST /terreni/projects/:projectId/fazat/send (owners): "Krijo projektin
   * dhe njofto ekipin". Every phase that applies needs a person. Each
   * person gets one notification with their phases and supplies.
   */
  async send(projectId: number, ctx: TerreniContext): Promise<FazatPlan> {
    this.assertOwner(ctx);
    const plan = await this.plan(projectId, ctx);
    if (!plan.started) throw new ConflictException('Plani nuk është nisur.');
    const open = plan.phases.filter(
      (p) => p.status !== 'nuk_aplikohet' && p.status !== 'kryer',
    );
    const missing = open.filter((p) => !p.responsible);
    if (missing.length > 0) {
      throw new ConflictException(
        `Cakto përgjegjësin edhe për ${joinNrs(missing.map((p) => p.nr))}.`,
      );
    }
    await this.prisma.$transaction(async (tx) => {
      const now = new Date();
      await tx.terreniBlueprint.update({
        where: { projectId },
        data: { planSentAt: now },
      });
      await tx.terreniPhase.updateMany({
        where: {
          projectId,
          responsibleUserId: { not: null },
          assignedAt: null,
        },
        data: { assignedById: ctx.user.id, assignedAt: now },
      });
      const people = new Map<
        number,
        { phases: FazaView[]; supplies: number; supplyPhases: Set<string> }
      >();
      const of = (id: number) => {
        const v = people.get(id) ?? {
          phases: [],
          supplies: 0,
          supplyPhases: new Set<string>(),
        };
        people.set(id, v);
        return v;
      };
      for (const p of open) {
        of(p.responsible!.id).phases.push(p);
        for (const n of p.needs) {
          if (
            n.provider &&
            n.kind !== 'FAZE' &&
            n.provider.id !== p.responsible!.id
          ) {
            const v = of(n.provider.id);
            v.supplies += 1;
            v.supplyPhases.add(p.code);
          }
        }
      }
      for (const [id, v] of people) {
        const first = v.phases[0];
        const last = v.phases[v.phases.length - 1];
        const parts = [
          v.phases.length > 0 &&
            (v.phases.length === 1 ? '1 fazë' : `${v.phases.length} faza`),
          v.supplies > 0 &&
            (v.supplies === 1 ? '1 furnizim' : `${v.supplies} furnizime`),
        ].filter(Boolean);
        // Days only where the plan has them: "Fillon me 3 Pull Out Testi
        // më 4 dhj", else just the phase.
        const at = (iso: string | null) => (iso ? ` më ${shortDay(iso)}` : '');
        const body = first
          ? `Fillon me ${first.nr} ${first.title}${at(first.planStart)}${last && last !== first ? ` dhe mbaron me ${last.nr} ${last.title}${at(last.planEnd)}` : at(first.planEnd) ? `, afati${at(first.planEnd)}` : ''}. Shtyp «E pashë» ose kërko ndryshim brenda 2 ditëve të punës.`
          : `Materiali për ${v.supplyPhases.size === 1 ? '1 fazë' : `${v.supplyPhases.size} faza`}. Shiko datat kur duhet në objekt.`;
        await this.notifications.notify(tx, [id], {
          type: 'FAZA_PLAN_SENT',
          title: `${plan.projectTitle}: ${parts.join(' dhe ')} ${v.phases.length + v.supplies === 1 ? 'është e jotja' : 'janë të tuat'}`,
          body,
          link: fazatLink(projectId),
        });
      }
      await audit(tx, {
        projectId,
        tableName: 'TerreniBlueprint',
        rowId: projectId,
        action: 'faza.plan.sent',
        actorId: ctx.user.id,
        after: { people: [...people.keys()] },
      });
    });
    this.events.emit({ type: 'phase.updated', projectId });
    return this.plan(projectId, ctx);
  }

  /** POST /terreni/projects/:projectId/fazat/confirm-dates (owners) */
  async confirmDates(
    projectId: number,
    ctx: TerreniContext,
  ): Promise<FazatPlan> {
    this.assertOwner(ctx);
    await this.prisma.$transaction(async (tx) => {
      await tx.terreniPhase.updateMany({
        where: { projectId },
        data: { datesConfirmed: true },
      });
      await audit(tx, {
        projectId,
        tableName: 'TerreniBlueprint',
        rowId: projectId,
        action: 'faza.dates.confirmed',
        actorId: ctx.user.id,
      });
    });
    return this.plan(projectId, ctx);
  }

  // ---------- One phase ----------

  private async phaseRow(db: Tx, projectId: number, code: string) {
    const phase = await db.terreniPhase.findUnique({
      where: { projectId_code: { projectId, code } },
      include: {
        templatePhase: { select: { nr: true, shortTitle: true } },
        project: { select: { title: true } },
      },
    });
    if (!phase) throw new NotFoundException(PHASE_NOT_FOUND);
    return phase;
  }

  /** PATCH /terreni/projects/:projectId/fazat/:code (owners) */
  async patchPhase(
    projectId: number,
    code: string,
    dto: FazaPatchInput,
    ctx: TerreniContext,
  ): Promise<FazatPlan> {
    this.assertOwner(ctx);
    // What else moves with a later deadline, on today's plan (as «Mirato»).
    const impact =
      dto.moveLater && dto.planEnd
        ? this.impactOf(await this.plan(projectId, ctx), code, dto.planEnd)
        : [];
    await this.prisma.$transaction(async (tx) => {
      const phase = await this.phaseRow(tx, projectId, code);
      await this.assertActiveUser(tx, dto.responsibleUserId);
      await this.assertActiveUser(tx, dto.helperUserId);
      const start =
        dto.planStart === undefined ? isoDay(phase.planStart) : dto.planStart;
      const end =
        dto.planEnd === undefined ? isoDay(phase.planEnd) : dto.planEnd;
      if (start && end && end < start) {
        throw new BadRequestException(
          'Afati nuk mund të jetë para fillimit të fazës.',
        );
      }
      const responsible =
        dto.responsibleUserId === undefined
          ? phase.responsibleUserId
          : dto.responsibleUserId;
      const helper =
        dto.helperUserId === undefined ? phase.helperUserId : dto.helperUserId;
      if (helper !== null && helper === responsible) {
        throw new BadRequestException(
          'Ndihmësi nuk mund të jetë vetë përgjegjësi.',
        );
      }
      if (
        dto.responsibleUserId !== undefined &&
        dto.responsibleUserId !== phase.responsibleUserId
      ) {
        await this.assign(
          tx,
          projectId,
          phase.id,
          dto.responsibleUserId,
          ctx,
          await this.isSent(tx, projectId),
          {
            nr: phase.templatePhase.nr,
            title: phase.templatePhase.shortTitle,
            projectTitle: phase.project.title,
            start,
            end,
          },
        );
      }
      if (dto.applicable !== undefined) {
        const off = phase.status === TerreniPhaseStatus.NUK_APLIKOHET;
        if (!dto.applicable === off) {
          // nothing to switch
        } else if (
          phase.status === TerreniPhaseStatus.NE_PUNE ||
          phase.status === TerreniPhaseStatus.KRYER
        ) {
          throw new ConflictException(
            'Një fazë që ka nisur nuk mund të hiqet nga projekti.',
          );
        }
      }
      await tx.terreniPhase.update({
        where: { id: phase.id },
        data: {
          ...(dto.title !== undefined && {
            titleOverride: dto.title?.trim() || null,
          }),
          ...(dto.applicable !== undefined &&
            (phase.status === TerreniPhaseStatus.PLANIFIKUAR ||
              phase.status === TerreniPhaseStatus.NUK_APLIKOHET) && {
              status: dto.applicable
                ? TerreniPhaseStatus.PLANIFIKUAR
                : TerreniPhaseStatus.NUK_APLIKOHET,
            }),
          ...(dto.helperUserId !== undefined && {
            helperUserId: dto.helperUserId,
          }),
          ...(dto.planStart !== undefined && {
            planStart: start ? toDbDay(start) : null,
          }),
          ...(dto.planEnd !== undefined && {
            planEnd: end ? toDbDay(end) : null,
          }),
        },
      });
      for (const m of impact) {
        await tx.terreniPhase.update({
          where: { projectId_code: { projectId, code: m.code } },
          data: {
            planStart: m.newStart ? toDbDay(m.newStart) : null,
            planEnd: m.newEnd ? toDbDay(m.newEnd) : null,
          },
        });
      }
      await audit(tx, {
        projectId,
        tableName: 'TerreniPhase',
        rowId: phase.id,
        action: 'faza.plan',
        actorId: ctx.user.id,
        before: {
          responsibleUserId: phase.responsibleUserId,
          helperUserId: phase.helperUserId,
          planStart: isoDay(phase.planStart),
          planEnd: isoDay(phase.planEnd),
        },
        after: { ...dto, moved: impact.map((m) => m.code) },
      });
    });
    this.events.emit({ type: 'phase.updated', projectId, phaseCode: code });
    return this.plan(projectId, ctx);
  }

  // ---------- The owner shapes the plan (blueprint §3) ----------

  /** POST /terreni/projects/:projectId/fazat/custom ("+ Shto fazë"). */
  async addCustom(
    projectId: number,
    dto: CustomPhaseInput,
    ctx: TerreniContext,
  ): Promise<FazatPlan> {
    this.assertOwner(ctx);
    const title = dto.title.trim();
    if (!title) throw new BadRequestException('Shkruaj emrin e fazës.');
    const plan = await this.plan(projectId, ctx);
    if (!plan.started) {
      throw new ConflictException('Mbush së pari fazat nga shablloni.');
    }
    if (dto.planStart && dto.planEnd && dto.planEnd < dto.planStart) {
      throw new BadRequestException(
        'Afati nuk mund të jetë para fillimit të fazës.',
      );
    }
    const section = dto.section === 'para' ? 'PARA' : 'TERREN';
    // Its number follows the phase it comes after: "8.12" → "8.13".
    const inSection = plan.phases.filter((p) => p.section === dto.section);
    const after =
      plan.phases.find((p) => p.code === dto.afterCode) ??
      inSection[inSection.length - 1] ??
      plan.phases[plan.phases.length - 1];
    const nr = nextNr(
      after?.nr ?? '0',
      plan.phases.map((p) => p.nr),
    );
    await this.prisma.$transaction(async (tx) => {
      await this.assertActiveUser(tx, dto.responsibleUserId);
      const bp = await tx.terreniBlueprint.findUniqueOrThrow({
        where: { projectId },
        select: { templateId: true },
      });
      // The next free number: a deleted one is never given again.
      const own = await tx.terreniTemplatePhase.findMany({
        where: { projectId },
        select: { code: true },
      });
      const top = Math.max(
        0,
        ...own.map((x) => Number(x.code.split('-').pop()) || 0),
      );
      const code = `X${projectId}-${top + 1}`;
      const tp = await tx.terreniTemplatePhase.create({
        data: {
          templateId: bp.templateId,
          projectId,
          code,
          section,
          nr,
          ref: nr,
          sort: 10_000 + top + 1,
          title,
          shortTitle: title,
          responsibleIsProposal: false,
          results: dto.result?.trim()
            ? [{ name: dto.result.trim(), isProposal: false }]
            : [],
          dependsOn: after && after.section === dto.section ? [after.code] : [],
        },
      });
      const sent = await this.isSent(tx, projectId);
      const row = await tx.terreniPhase.create({
        data: {
          projectId,
          templatePhaseId: tp.id,
          code,
          custom: true,
          planStart: dto.planStart ? toDbDay(dto.planStart) : null,
          planEnd: dto.planEnd ? toDbDay(dto.planEnd) : null,
        },
      });
      if (dto.responsibleUserId) {
        await this.assign(
          tx,
          projectId,
          row.id,
          dto.responsibleUserId,
          ctx,
          sent,
          {
            nr,
            title,
            projectTitle: plan.projectTitle,
            start: dto.planStart ?? null,
            end: dto.planEnd ?? null,
          },
        );
      }
      // The new order: right after the phase it follows.
      const codes = plan.phases.map((p) => p.code);
      const at = after ? codes.indexOf(after.code) + 1 : codes.length;
      codes.splice(at, 0, code);
      await this.writeOrder(tx, projectId, codes);
      await audit(tx, {
        projectId,
        tableName: 'TerreniPhase',
        rowId: row.id,
        action: 'faza.custom.added',
        actorId: ctx.user.id,
        after: { code, nr, title, section: dto.section },
      });
    });
    this.events.emit({ type: 'phase.updated', projectId });
    return this.plan(projectId, ctx);
  }

  /** DELETE /terreni/projects/:projectId/fazat/:code (an own phase only). */
  async deleteCustom(
    projectId: number,
    code: string,
    ctx: TerreniContext,
  ): Promise<FazatPlan> {
    this.assertOwner(ctx);
    await this.prisma.$transaction(async (tx) => {
      const phase = await this.phaseRow(tx, projectId, code);
      if (!phase.custom) {
        throw new ConflictException(
          'Fazat e shabllonit nuk fshihen: shëno «Nuk aplikohet».',
        );
      }
      if (
        phase.status === TerreniPhaseStatus.NE_PUNE ||
        phase.status === TerreniPhaseStatus.KRYER
      ) {
        throw new ConflictException('Një fazë që ka nisur nuk fshihet.');
      }
      await tx.terreniPhase.delete({ where: { id: phase.id } });
      await tx.terreniTemplatePhase.delete({
        where: { id: phase.templatePhaseId },
      });
      await audit(tx, {
        projectId,
        tableName: 'TerreniPhase',
        rowId: phase.id,
        action: 'faza.custom.deleted',
        actorId: ctx.user.id,
        before: {
          code,
          nr: phase.templatePhase.nr,
          title: phase.templatePhase.shortTitle,
        },
      });
    });
    this.events.emit({ type: 'phase.updated', projectId });
    return this.plan(projectId, ctx);
  }

  /** POST /terreni/projects/:projectId/fazat/order (the owner's order). */
  async order(
    projectId: number,
    dto: OrderInput,
    ctx: TerreniContext,
  ): Promise<FazatPlan> {
    this.assertOwner(ctx);
    const plan = await this.plan(projectId, ctx);
    const known = new Set(plan.phases.map((p) => p.code));
    const codes = dto.codes.filter((c) => known.has(c));
    // Any phase left out keeps its place at the end.
    for (const p of plan.phases)
      if (!codes.includes(p.code)) codes.push(p.code);
    await this.prisma.$transaction(async (tx) => {
      await this.writeOrder(tx, projectId, codes);
      await audit(tx, {
        projectId,
        tableName: 'TerreniBlueprint',
        rowId: projectId,
        action: 'faza.order',
        actorId: ctx.user.id,
        before: { codes: plan.phases.map((p) => p.code) },
        after: { codes },
      });
    });
    return this.plan(projectId, ctx);
  }

  private async writeOrder(tx: Tx, projectId: number, codes: string[]) {
    for (const [i, code] of codes.entries()) {
      await tx.terreniPhase.updateMany({
        where: { projectId, code },
        data: { sort: (i + 1) * 10 },
      });
    }
  }

  /**
   * POST /terreni/projects/:projectId/fazat/:code/close ("Mbyll fazën") for
   * an own phase: its responsible or an owner. The template's phases close
   * at Terreni, with their quantities and checks.
   */
  async closeCustom(
    projectId: number,
    code: string,
    ctx: TerreniContext,
  ): Promise<FazatPlan> {
    await this.prisma.$transaction(async (tx) => {
      const phase = await this.phaseRow(tx, projectId, code);
      if (!phase.custom) {
        throw new ConflictException('Kjo fazë mbyllet te Terreni.');
      }
      if (!this.canEditPlan(ctx) && phase.responsibleUserId !== ctx.user.id) {
        throw new ForbiddenException('Fazën e mbyll përgjegjësi i saj.');
      }
      if (phase.status === TerreniPhaseStatus.KRYER) return;
      await tx.terreniPhase.update({
        where: { id: phase.id },
        data: {
          status: TerreniPhaseStatus.KRYER,
          actualEnd: toDbDay(todayIso()),
          doneById: ctx.user.id,
        },
      });
      await audit(tx, {
        projectId,
        tableName: 'TerreniPhase',
        rowId: phase.id,
        action: 'faza.closed',
        actorId: ctx.user.id,
        before: { status: phase.status },
        after: { status: 'KRYER' },
      });
    });
    this.events.emit({ type: 'phase.updated', projectId, phaseCode: code });
    return this.plan(projectId, ctx);
  }

  /** GET /terreni/projects/:projectId/fazat/sources: what a need can follow. */
  async sources(projectId: number, ctx: TerreniContext) {
    this.assertStaff(ctx);
    await this.assertNamed(projectId, ctx);
    const idx = await this.sourcesOf(projectId);
    return {
      transport: [...idx.transport.values()]
        .filter((r) => r.status !== 'ANULUAR')
        .map((r) => ({ id: r.id, number: r.number })),
      customs: [...idx.customs.values()].map((c) => ({
        id: c.id,
        number: c.number,
      })),
      files: [...idx.files.values()].map((f) => ({ id: f.id, number: f.name })),
    };
  }

  private async assertSource(
    tx: Tx,
    projectId: number,
    type: NeedSourceType | null,
    id: number | null,
  ) {
    if (type === null) return;
    if (id === null) throw new BadRequestException('Zgjidh me çka lidhet.');
    const found =
      type === 'transport'
        ? await tx.transportRequest.count({ where: { id, projectId } })
        : type === 'customs'
          ? await tx.customsRelease.count({ where: { id, projectId } })
          : await tx.projectFile.count({ where: { id, projectId } });
    if (!found)
      throw new BadRequestException('Kjo lidhje nuk i përket projektit.');
  }

  /** POST /terreni/projects/:projectId/fazat/:code/seen ("E pashë") */
  async seen(
    projectId: number,
    code: string,
    ctx: TerreniContext,
  ): Promise<FazatPlan> {
    await this.prisma.$transaction(async (tx) => {
      const phase = await this.phaseRow(tx, projectId, code);
      if (
        phase.responsibleUserId !== ctx.user.id &&
        phase.helperUserId !== ctx.user.id
      ) {
        throw new ForbiddenException('Kjo fazë nuk është e jotja.');
      }
      if (phase.responsibleUserId === ctx.user.id && !phase.seenAt) {
        await tx.terreniPhase.update({
          where: { id: phase.id },
          data: { seenAt: new Date() },
        });
        await audit(tx, {
          projectId,
          tableName: 'TerreniPhase',
          rowId: phase.id,
          action: 'faza.seen',
          actorId: ctx.user.id,
        });
      }
    });
    return this.plan(projectId, ctx);
  }

  /** POST /terreni/projects/:projectId/fazat/seen-all: "E pashë" for all mine */
  async seenAll(projectId: number, ctx: TerreniContext): Promise<FazatPlan> {
    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.terreniPhase.updateMany({
        where: { projectId, responsibleUserId: ctx.user.id, seenAt: null },
        data: { seenAt: new Date() },
      });
      if (updated.count > 0) {
        await audit(tx, {
          projectId,
          tableName: 'TerreniPhase',
          rowId: `${projectId}:all`,
          action: 'faza.seen',
          actorId: ctx.user.id,
          after: { count: updated.count },
        });
      }
    });
    return this.plan(projectId, ctx);
  }

  /**
   * POST /terreni/projects/:projectId/fazat/:code/start ("Nis fazën"): the
   * responsible (or an owner) starts the phase on its start day, once every
   * need is ready and the earlier phases are done.
   */
  async startPhase(
    projectId: number,
    code: string,
    ctx: TerreniContext,
  ): Promise<FazatPlan> {
    const plan = await this.plan(projectId, ctx);
    const phase = plan.phases.find((p) => p.code === code);
    if (!phase) throw new NotFoundException(PHASE_NOT_FOUND);
    if (!this.canEditPlan(ctx) && phase.responsible?.id !== ctx.user.id) {
      throw new ForbiddenException('Fazën e nis përgjegjësi i saj.');
    }
    if (!phase.canStart) {
      const missing = phase.needs.filter((n) => n.state !== 'GATI');
      throw new ConflictException(
        phase.planStart && plan.today < phase.planStart
          ? `Faza hapet më ${shortDay(phase.planStart)}.`
          : missing.length > 0
            ? `Mungon: ${missing.map((n) => n.text).join(', ')}.`
            : 'Fazat e mëparshme nuk janë mbyllur.',
      );
    }
    if (phase.custom) {
      await this.prisma.terreniPhase.update({
        where: { projectId_code: { projectId, code } },
        data: {
          status: TerreniPhaseStatus.NE_PUNE,
          actualStart: toDbDay(plan.today),
        },
      });
      this.events.emit({ type: 'phase.updated', projectId, phaseCode: code });
    } else {
      await this.projects.setPhaseStatus(
        projectId,
        code,
        { status: 'NE_PUNE' },
        ctx,
      );
    }
    return this.plan(projectId, ctx);
  }

  // ---------- Change requests (blueprint §4C) ----------

  /** The phases that move if `code` ends on `newEnd`. */
  private impactOf(plan: FazatPlan, code: string, newEnd: string): ImpactRow[] {
    return deadlineImpact(
      plan.phases
        .filter((p) => p.status !== 'nuk_aplikohet')
        .map((p) => ({
          code: p.code,
          nr: p.nr,
          title: p.title,
          dependsOn: p.dependsOn.map((d) => d.code),
          planStart: p.planStart,
          planEnd: p.planEnd,
          done: p.phaseStatus === 'kryer',
          started: p.phaseStatus === 'ne_pune',
        })),
      code,
      newEnd,
    );
  }

  /**
   * POST /terreni/projects/:projectId/fazat/:code/requests: "Kërko ndryshim
   * afati" (a new date and why) or "Ia kaloj dikujt" (a person and why).
   * Only the responsible asks; the owners decide; the old values hold.
   */
  async requestChange(
    projectId: number,
    code: string,
    dto: ChangeRequestInput,
    ctx: TerreniContext,
  ): Promise<FazatPlan> {
    const plan = await this.plan(projectId, ctx);
    const phase = plan.phases.find((p) => p.code === code);
    if (!phase) throw new NotFoundException(PHASE_NOT_FOUND);
    if (phase.responsible?.id !== ctx.user.id) {
      throw new ForbiddenException(
        'Ndryshim kërkon vetëm përgjegjësi i fazës.',
      );
    }
    if (phase.request) {
      throw new ConflictException('Kjo fazë ka një kërkesë që pret vendimin.');
    }
    let impact: ImpactRow[] = [];
    if (dto.kind === 'AFAT') {
      if (!dto.newEnd) throw new BadRequestException('Zgjidh afatin e ri.');
      if (phase.planStart && dto.newEnd < phase.planStart) {
        throw new BadRequestException('Afati nuk mund të jetë para fillimit.');
      }
      if (dto.newEnd === phase.planEnd) {
        throw new BadRequestException('Ky është afati i tanishëm.');
      }
      impact = this.impactOf(plan, code, dto.newEnd);
    } else if (!dto.newUserId || dto.newUserId === ctx.user.id) {
      throw new BadRequestException('Zgjidh personin që e merr fazën.');
    }
    await this.prisma.$transaction(async (tx) => {
      const row = await this.phaseRow(tx, projectId, code);
      if (dto.kind === 'PERSON') await this.assertActiveUser(tx, dto.newUserId);
      const req = await tx.terreniPhaseChangeRequest.create({
        data: {
          projectPhaseId: row.id,
          kind: dto.kind,
          requestedById: ctx.user.id,
          oldEnd: row.planEnd,
          newEnd:
            dto.kind === 'AFAT' && dto.newEnd ? toDbDay(dto.newEnd) : null,
          newUserId: dto.kind === 'PERSON' ? dto.newUserId : null,
          reason: dto.reason.trim(),
          impact: impact as unknown as Prisma.InputJsonValue,
        },
      });
      await audit(tx, {
        projectId,
        tableName: 'TerreniPhaseChangeRequest',
        rowId: req.id,
        action: 'faza.request.opened',
        actorId: ctx.user.id,
        after: { phase: code, ...dto },
      });
      const who = firstName(ctx.user);
      await this.notifications.notify(
        tx,
        await this.ownerIds(tx, ctx.user.id),
        {
          type: 'FAZA_CHANGE_REQUEST',
          title:
            dto.kind === 'AFAT'
              ? `${who} kërkon afat të ri për ${phase.nr} ${phase.title}`
              : `${who} kërkon t'ia kalojë dikujt fazën ${phase.nr}`,
          body: `${plan.projectTitle}${dto.kind === 'AFAT' ? ` · ${shortDay(dto.newEnd!)} në vend të ${shortDay(phase.planEnd)}` : ''} · ${dto.reason.trim().slice(0, 160)}`,
          link: fazatLink(projectId),
        },
      );
    });
    this.events.emit({ type: 'phase.updated', projectId, phaseCode: code });
    return this.plan(projectId, ctx);
  }

  /** POST /terreni/fazat/requests/:id/decide (owners): approve or refuse */
  async decide(
    id: number,
    dto: DecideInput,
    ctx: TerreniContext,
  ): Promise<FazatPlan> {
    this.assertOwner(ctx);
    const req = await this.prisma.terreniPhaseChangeRequest.findUnique({
      where: { id },
      include: {
        ...requestInclude,
        projectPhase: {
          select: {
            id: true,
            projectId: true,
            code: true,
            planStart: true,
            planEnd: true,
            templatePhase: { select: { nr: true, shortTitle: true } },
            project: { select: { title: true } },
          },
        },
      },
    });
    if (!req) throw new NotFoundException('Kërkesa nuk u gjet');
    if (req.status !== 'HAPUR') {
      throw new ConflictException('Kjo kërkesë është vendosur tashmë.');
    }
    const phase = req.projectPhase;
    const projectId = phase.projectId;
    const newEnd = isoDay(req.newEnd);
    // The impact again, on today's plan.
    const impact =
      dto.approve && req.kind === 'AFAT' && newEnd
        ? this.impactOf(await this.plan(projectId, ctx), phase.code, newEnd)
        : [];
    await this.prisma.$transaction(async (tx) => {
      await tx.terreniPhaseChangeRequest.update({
        where: { id },
        data: {
          status: dto.approve ? 'MIRATUAR' : 'REFUZUAR',
          decidedById: ctx.user.id,
          decidedAt: new Date(),
          comment: dto.comment?.trim() || null,
          ...(dto.approve &&
            req.kind === 'AFAT' && {
              impact: impact as unknown as Prisma.InputJsonValue,
            }),
        },
      });
      if (dto.approve && req.kind === 'AFAT' && newEnd) {
        await tx.terreniPhase.update({
          where: { id: phase.id },
          data: { planEnd: toDbDay(newEnd) },
        });
        for (const m of impact) {
          await tx.terreniPhase.update({
            where: { projectId_code: { projectId, code: m.code } },
            data: {
              planStart: m.newStart ? toDbDay(m.newStart) : null,
              planEnd: m.newEnd ? toDbDay(m.newEnd) : null,
            },
          });
        }
      }
      if (dto.approve && req.kind === 'PERSON' && req.newUserId) {
        await this.assign(tx, projectId, phase.id, req.newUserId, ctx, true, {
          nr: phase.templatePhase.nr,
          title: phase.templatePhase.shortTitle,
          projectTitle: phase.project.title,
          start: isoDay(phase.planStart),
          end: isoDay(phase.planEnd),
        });
      }
      await audit(tx, {
        projectId,
        tableName: 'TerreniPhaseChangeRequest',
        rowId: id,
        action: dto.approve ? 'faza.request.approved' : 'faza.request.refused',
        actorId: ctx.user.id,
        after: {
          comment: dto.comment ?? null,
          moved: impact.map((m) => m.code),
        },
      });
      if (req.requestedById) {
        const what =
          req.kind === 'AFAT'
            ? `afati ${shortDay(newEnd)} për ${phase.templatePhase.nr}`
            : `kalimi i fazës ${phase.templatePhase.nr} te ${firstName(req.newUser)}`;
        await this.notifications.notify(tx, [req.requestedById], {
          type: 'FAZA_CHANGE_DECIDED',
          title: dto.approve ? `U miratua: ${what}` : `Nuk u miratua: ${what}`,
          body:
            dto.comment?.trim() ||
            (dto.approve
              ? impact.length
                ? `Lëvizin edhe ${joinNrs(impact.map((m) => m.nr))}.`
                : phase.project.title
              : `Mbetet ${shortDay(isoDay(req.oldEnd))}.`),
          link: fazatLink(projectId),
        });
      }
    });
    this.events.emit({
      type: 'phase.updated',
      projectId,
      phaseCode: phase.code,
    });
    return this.plan(projectId, ctx);
  }

  /** DELETE /terreni/fazat/requests/:id: the asker takes it back */
  async withdraw(id: number, ctx: TerreniContext): Promise<FazatPlan> {
    const req = await this.prisma.terreniPhaseChangeRequest.findUnique({
      where: { id },
      select: {
        status: true,
        requestedById: true,
        projectPhase: { select: { projectId: true } },
      },
    });
    if (!req) throw new NotFoundException('Kërkesa nuk u gjet');
    if (req.requestedById !== ctx.user.id) {
      throw new ForbiddenException('Kjo kërkesë nuk është e jotja.');
    }
    if (req.status !== 'HAPUR') {
      throw new ConflictException('Kjo kërkesë është vendosur tashmë.');
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.terreniPhaseChangeRequest.delete({ where: { id } });
      await audit(tx, {
        projectId: req.projectPhase.projectId,
        tableName: 'TerreniPhaseChangeRequest',
        rowId: id,
        action: 'faza.request.withdrawn',
        actorId: ctx.user.id,
      });
    });
    return this.plan(req.projectPhase.projectId, ctx);
  }

  // ---------- Needs ----------

  /** POST /terreni/projects/:projectId/fazat/:code/needs (owners, the responsible) */
  async addNeed(
    projectId: number,
    code: string,
    dto: NeedCreateInput,
    ctx: TerreniContext,
  ): Promise<FazatPlan> {
    await this.prisma.$transaction(async (tx) => {
      const phase = await this.phaseRow(tx, projectId, code);
      if (!this.canEditPlan(ctx) && phase.responsibleUserId !== ctx.user.id) {
        throw new ForbiddenException(
          'Nevojat i shtojnë pronarët ose përgjegjësi i fazës.',
        );
      }
      await this.assertActiveUser(tx, dto.providerUserId);
      let source: string | null = null;
      if (dto.kind === 'FAZE') {
        source = dto.sourcePhaseCode?.trim() || null;
        if (!source || source === code) {
          throw new BadRequestException('Zgjidh fazën tjetër që duhet.');
        }
        await this.phaseRow(tx, projectId, source);
      }
      const count = await tx.terreniPhaseNeed.count({
        where: { projectPhaseId: phase.id },
      });
      const need = await tx.terreniPhaseNeed.create({
        data: {
          projectPhaseId: phase.id,
          kind: dto.kind,
          text: dto.text.trim(),
          providerUserId: dto.providerUserId ?? null,
          dueDate: dto.dueDate ? toDbDay(dto.dueDate) : null,
          sourcePhaseCode: source,
          sort: count,
          createdById: ctx.user.id,
        },
      });
      await audit(tx, {
        projectId,
        tableName: 'TerreniPhaseNeed',
        rowId: need.id,
        action: 'faza.need.added',
        actorId: ctx.user.id,
        after: { phase: code, ...dto },
      });
      if (
        dto.providerUserId &&
        dto.providerUserId !== ctx.user.id &&
        (await this.isSent(tx, projectId))
      ) {
        const t = phase.templatePhase;
        await this.notifications.notify(tx, [dto.providerUserId], {
          type: 'FAZA_NEED_ASSIGNED',
          title: `Nevojë për fazën ${t.nr}: ${need.text}`,
          body: `${phase.project.title} · ${t.shortTitle}${dto.dueDate ? ` · deri më ${shortDay(dto.dueDate)}` : ''}`,
          link: fazatLink(projectId),
        });
      }
    });
    this.events.emit({ type: 'phase.updated', projectId, phaseCode: code });
    return this.plan(projectId, ctx);
  }

  private async needRow(db: Tx, id: number) {
    const need = await db.terreniPhaseNeed.findUnique({
      where: { id },
      include: {
        projectPhase: {
          select: { projectId: true, code: true, responsibleUserId: true },
        },
      },
    });
    if (!need) throw new NotFoundException(NEED_NOT_FOUND);
    return need;
  }

  /**
   * PATCH /terreni/fazat/needs/:id. Owners change anything; the provider
   * and the phase's responsible move its state and expected date.
   */
  async patchNeed(
    id: number,
    dto: NeedPatchInput,
    ctx: TerreniContext,
  ): Promise<FazatPlan> {
    const projectId = await this.prisma.$transaction(async (tx) => {
      const need = await this.needRow(tx, id);
      const owner = this.canEditPlan(ctx);
      const involved =
        need.providerUserId === ctx.user.id ||
        need.projectPhase.responsibleUserId === ctx.user.id;
      if (!owner && !involved) {
        throw new ForbiddenException('Kjo nevojë nuk është e jotja.');
      }
      const ownerOnly =
        dto.text !== undefined ||
        dto.providerUserId !== undefined ||
        dto.dueDate !== undefined;
      if (ownerOnly && !owner) throw new ForbiddenException(NOT_OWNER);
      if (need.kind === 'FAZE' && dto.state !== undefined) {
        throw new BadRequestException(
          'Kjo nevojë ndjek statusin e fazës tjetër.',
        );
      }
      await this.assertActiveUser(tx, dto.providerUserId);
      if (dto.sourceType !== undefined) {
        await this.assertSource(
          tx,
          need.projectPhase.projectId,
          dto.sourceType,
          dto.sourceId ?? null,
        );
      }
      const ready = dto.state === 'GATI' && need.state !== 'GATI';
      await tx.terreniPhaseNeed.update({
        where: { id },
        data: {
          ...(dto.text !== undefined && { text: dto.text.trim() }),
          ...(dto.providerUserId !== undefined && {
            providerUserId: dto.providerUserId,
            providerRole: null,
          }),
          ...(dto.dueDate !== undefined && {
            dueDate: dto.dueDate ? toDbDay(dto.dueDate) : null,
          }),
          ...(dto.expectedDate !== undefined && {
            expectedDate: dto.expectedDate ? toDbDay(dto.expectedDate) : null,
          }),
          ...(dto.state !== undefined && { state: dto.state }),
          ...(dto.sourceType !== undefined && {
            sourceType: dto.sourceType,
            sourceId: dto.sourceType ? (dto.sourceId ?? null) : null,
          }),
          ...(ready && { doneById: ctx.user.id, doneAt: new Date() }),
          ...(dto.state !== undefined &&
            dto.state !== 'GATI' && { doneById: null, doneAt: null }),
        },
      });
      await audit(tx, {
        projectId: need.projectPhase.projectId,
        tableName: 'TerreniPhaseNeed',
        rowId: id,
        action: 'faza.need.updated',
        actorId: ctx.user.id,
        before: {
          state: need.state,
          expectedDate: isoDay(need.expectedDate),
          providerUserId: need.providerUserId,
          dueDate: isoDay(need.dueDate),
          text: need.text,
        },
        after: dto,
      });
      return need.projectPhase.projectId;
    });
    this.events.emit({ type: 'phase.updated', projectId });
    return this.plan(projectId, ctx);
  }

  /** DELETE /terreni/fazat/needs/:id (owners, or who added it) */
  async deleteNeed(id: number, ctx: TerreniContext): Promise<FazatPlan> {
    const projectId = await this.prisma.$transaction(async (tx) => {
      const need = await this.needRow(tx, id);
      if (!this.canEditPlan(ctx) && need.createdById !== ctx.user.id) {
        throw new ForbiddenException(NOT_OWNER);
      }
      await tx.terreniPhaseNeed.delete({ where: { id } });
      await audit(tx, {
        projectId: need.projectPhase.projectId,
        tableName: 'TerreniPhaseNeed',
        rowId: id,
        action: 'faza.need.deleted',
        actorId: ctx.user.id,
        before: { phase: need.projectPhase.code, text: need.text },
      });
      return need.projectPhase.projectId;
    });
    this.events.emit({ type: 'phase.updated', projectId });
    return this.plan(projectId, ctx);
  }

  // ---------- For the morning check (FazatJobsService) ----------

  /** The projects whose plan was sent to the team. */
  async sentProjectIds(): Promise<number[]> {
    const rows = await this.prisma.terreniBlueprint.findMany({
      where: { planSentAt: { not: null } },
      select: { projectId: true },
    });
    return rows.map((r) => r.projectId);
  }

  /** One project's phases for the morning check (no rate). */
  async checkViews(projectId: number) {
    const loaded = await this.state.load(this.prisma, projectId);
    if (!loaded.state || loaded.phases.length === 0) return null;
    return {
      title: loaded.project.title,
      today: loaded.today,
      workdays: loaded.state.workdays,
      phases: await this.viewsOf(loaded, false),
    };
  }
}

/** What waits for an owner's decision on one phase, if anything. */
function decisionOf(
  view: FazaView,
  today: string,
  sent: boolean,
  workdays: number[],
): Pick<FazaDecisionItem, 'kind' | 'text' | 'request' | 'person'> | null {
  if (view.request) {
    const r = view.request;
    return {
      kind: 'kerkese',
      person: r.requestedBy,
      text:
        r.kind === 'AFAT'
          ? `${firstName(r.requestedBy)} kërkon afat të ri: ${shortDay(r.newEnd)} në vend të ${shortDay(r.oldEnd)}`
          : `${firstName(r.requestedBy)} kërkon t'ia kalojë fazën ${firstName(r.newUser)}`,
      request: r,
    };
  }
  if (
    view.status === 'me_vonese' &&
    view.planEnd &&
    today >= addWorkdays(view.planEnd, 3, [1, 2, 3, 4, 5, 6, 7])
  ) {
    return {
      kind: 'vonese',
      person: view.responsible,
      text: `Afati ishte ${shortDay(view.planEnd)}: datë e re, person tjetër apo pritet?`,
      request: null,
    };
  }
  if (
    sent &&
    view.responsible &&
    !view.seenAt &&
    view.assignedAt &&
    today >= addWorkdays(view.assignedAt.slice(0, 10), 2, workdays)
  ) {
    return {
      kind: 'pa_pare',
      person: view.responsible,
      text: `${firstName(view.responsible)} nuk e ka parë caktimin që nga ${shortDay(view.assignedAt.slice(0, 10))}`,
      request: null,
    };
  }
  return null;
}

function requestView(r: RequestRow): FazaRequestView {
  return {
    id: r.id,
    kind: r.kind,
    requestedBy: r.requestedBy,
    oldEnd: isoDay(r.oldEnd),
    newEnd: isoDay(r.newEnd),
    newUser: r.newUser,
    reason: r.reason,
    impact: (r.impact ?? []) as unknown as ImpactRow[],
    createdAt: r.createdAt.toISOString(),
  };
}

/** "8.10 dhe 8.12", "8.3, 8.4 dhe 8.5" */
export function joinNrs(nrs: string[]) {
  return nrs.length <= 1
    ? (nrs[0] ?? '')
    : `${nrs.slice(0, -1).join(', ')} dhe ${nrs[nrs.length - 1]}`;
}

/** "16 nga 36 tabela" for a unit phase; null for a checklist one. */
function progressText(p: PhaseProgress): string | null {
  if (p.target === null || !p.unitLabel || p.unitCode === null) return null;
  return `${fmtQty(p.doneQty)} nga ${fmtQty(p.target)} ${p.unitCode}`;
}

export type { FazatPerson };
