import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DamageStatus,
  DealOutcome,
  FieldReportStatus,
  IssueStatus,
  LeadSource,
  LeadStatus,
  Prisma,
  ProjectEventKind,
  ProjectEventStatus,
  ProjectStage,
  ShipmentStatus,
  StockRequestStatus,
} from '@prisma/client';
import {
  addDays,
  addWeeks,
  differenceInCalendarDays,
  endOfISOWeek,
  format,
  getISOWeek,
  startOfISOWeek,
  subDays,
  subWeeks,
} from 'date-fns';
import { STAGE_BY_KEY, STAGES } from '../common/phases';
import { CompanyService } from '../company/company.service';
import { PrismaService } from '../prisma/prisma.service';
import { daysBetween } from '../projects/project-insights';
import { StockProduct, StockService } from '../stock/stock.service';
import {
  day,
  num,
  qty,
  shortName,
  StockStatus,
  today,
  toDay,
} from '../stock/stock.utils';
import {
  CompanyReport,
  ReportKpi,
  ReportPlanItem,
  ReportProject,
  ReportTone,
  ReportWait,
} from './company-report.types';
import { count, IDLE_DAYS, weekLabel } from './reports.service';

// ---------- Formatting ----------

/** 24800 -> "€24.800" (dot thousands, no cents, as the rest of the app). */
const eur = (n: number) => `€${num(Math.round(n))}`;
/** 42.5 -> "42,5 kW". */
const kw = (n: number) =>
  `${n.toLocaleString('de-DE', { maximumFractionDigits: 1 })} kW`;
const dec = (d: Prisma.Decimal | null) => d?.toNumber() ?? 0;
/** "2026-10-29" -> "29.10" */
const dayMonth = (yyyyMmDd: string) =>
  `${yyyyMmDd.slice(8, 10)}.${yyyyMmDd.slice(5, 7)}`;

// Monday first, as the ISO week. Written lowercase: they sit inside a line.
const WEEKDAYS = [
  'e hënë',
  'e martë',
  'e mërkurë',
  'e enjte',
  'e premte',
  'e shtunë',
  'e diel',
];
/** "2026-10-12" -> "e hënë" (read as a calendar day, no timezone shift). */
const weekday = (yyyyMmDd: string) =>
  WEEKDAYS[(new Date(`${yyyyMmDd}T12:00:00Z`).getUTCDay() + 6) % 7];

// Same wording as the frontend's LEAD_SOURCE_LABELS (web/src/config/leads.ts).
const LEAD_SOURCE_LABELS: Record<LeadSource, string> = {
  WEBSITE: 'Uebfaqja',
  REFERRAL: 'Rekomandim',
  SOCIAL_MEDIA: 'Rrjetet sociale',
  PHONE: 'Telefonatë',
  WALK_IN: 'Erdhi në zyrë',
  EVENT: 'Event / panair',
  OTHER: 'Tjetër',
};

const TONE_ORDER: Record<ReportTone, number> = {
  bad: 0,
  warn: 1,
  ok: 2,
  mute: 3,
};

/** A dependency waited on this long blocks its project ("bad"). */
const BLOCKING_DAYS = 7;
/** A lead still NEW after this many days counts as unanswered. */
const UNANSWERED_DAYS = 2;
/** How many past weeks the conversion average looks at. */
const AVERAGE_WEEKS = 4;
const MAX_TO_FOLLOW = 10;

const stageNumber = (s: ProjectStage) => STAGE_BY_KEY[s].number;
const stageLabel = (s: ProjectStage) => STAGE_BY_KEY[s].label;
/** 0–100 along the 9 stages: Kërkesa = 0, Garancia = 100. */
const progress = (s: ProjectStage) =>
  Math.round(((stageNumber(s) - 1) / (STAGES.length - 1)) * 100);

// Stage moves are only kept as history lines, written by ProjectsService
// (changeStage and the phase board) as "Faza u ndryshua: Oferta → Kontrata".
const STAGE_MOVE = /^Faza u ndryshua: (.+) → (.+)$/;
const STAGE_BY_LABEL = new Map(STAGES.map((s) => [s.label, s.key]));
const parseStageMove = (text: string) => {
  const m = STAGE_MOVE.exec(text);
  const from = m && STAGE_BY_LABEL.get(m[1]);
  const to = m && STAGE_BY_LABEL.get(m[2]);
  return from && to ? { from, to } : null;
};

// ---------- Time ranges ----------

interface Range {
  /** Local time, for timestamp columns (createdAt…). */
  start: Date;
  end: Date;
  /**
   * The same days as UTC midnights, for DATE columns (and task due dates,
   * which are stored the same way): gte first day, lt the day after.
   */
  days: { gte: Date; lt: Date };
}

const rangeOf = (start: Date): Range => {
  const end = endOfISOWeek(start);
  return {
    start,
    end,
    days: {
      gte: toDay(format(start, 'yyyy-MM-dd')),
      lt: toDay(format(addDays(start, 7), 'yyyy-MM-dd')),
    },
  };
};
const inRange = (d: Date, r: Range) => d >= r.start && d <= r.end;

const projectLink = (id: number | null) => (id ? `/projects/${id}` : null);

/**
 * The company report ("Raport", 6 tabs): the week's sales, projects, money,
 * stock, what blocks us and next week's plan, built only from the database.
 */
@Injectable()
export class CompanyReportService {
  constructor(
    private prisma: PrismaService,
    private company: CompanyService,
    private stock: StockService,
    private config: ConfigService,
  ) {}

  async report(date?: string): Promise<CompanyReport> {
    const ref = date ? new Date(date) : new Date();
    if (Number.isNaN(ref.getTime())) {
      throw new BadRequestException(
        'date duhet të jetë një datë si 2026-10-06',
      );
    }
    const now = new Date();
    const week = rangeOf(startOfISOWeek(ref));
    const ctx: Ctx = {
      now,
      today: today(),
      todayDay: toDay(today()),
      week,
      previous: rangeOf(subWeeks(week.start, 1)),
      next: rangeOf(addWeeks(week.start, 1)),
      history: Array.from({ length: AVERAGE_WEEKS }, (_, i) =>
        rangeOf(subWeeks(week.start, i + 1)),
      ),
    };

    const [sales, projects, money, stock, waitsAndTasks, nextWeek] =
      await Promise.all([
        this.sales(ctx),
        this.projects(ctx),
        this.money(ctx),
        this.stockSection(ctx),
        this.waitsAndTasks(ctx),
        this.nextWeek(ctx),
      ]);

    const blockers = {
      waits: [
        ...waitsAndTasks.waits,
        ...stock.incomingWaits,
        ...money.overdueWaits,
      ].sort((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone]),
      idleProjects: projects.idle,
      overdueTasks: waitsAndTasks.overdueTasks.map(({ title, who, days }) => ({
        title,
        who,
        days,
      })),
      overloaded: waitsAndTasks.overloaded,
    };

    const action = this.action({
      outNeeded: stock.outNeeded,
      oldestWait: waitsAndTasks.oldestWait,
      overdueInvoice: money.section.toFollow.find((i) => i.daysOverdue > 0),
      overdueTask: waitsAndTasks.overdueTasks[0],
    });

    return {
      company: this.config.get<string>('COMPANY_NAME') ?? 'ACSOLAR',
      week: {
        number: getISOWeek(week.start),
        start: week.start,
        end: week.end,
        label: weekLabel(week.start, week.end),
      },
      generatedAt: now,
      overview: {
        summary: [
          this.goodSentence(sales.section, money.section),
          this.attentionSentence({
            outOfStock: stock.outCount,
            longWaits: waitsAndTasks.waits.filter((w) => w.tone === 'bad')
              .length,
            overdueEur: money.section.overdueEur,
            overdueTasks: blockers.overdueTasks.length,
            idleProjects: blockers.idleProjects.length,
          }),
        ].join(' '),
        action,
        kpis: this.kpis(sales.section, projects, money, stock),
      },
      sales: sales.section,
      projects: projects.section,
      money: money.section,
      stock: stock.section,
      blockers,
      nextWeek: [
        { title: action, who: null, day: null, link: null },
        ...nextWeek,
      ],
    };
  }

  // ---------- Sales ----------

  private async sales(ctx: Ctx) {
    // One window from the oldest averaged week to the end of this one, then
    // counted per week in code.
    const from = ctx.history[ctx.history.length - 1].start;
    const window = { gte: from, lte: ctx.week.end };
    const [leads, created, moves, visits, calculations, unanswered] =
      await Promise.all([
        this.prisma.lead.findMany({
          where: { createdAt: window },
          select: { createdAt: true, source: true },
        }),
        this.prisma.project.findMany({
          where: { createdAt: window },
          select: {
            id: true,
            createdAt: true,
            stage: true,
            valueEur: true,
            capacityKw: true,
          },
        }),
        this.prisma.projectActivity.findMany({
          where: {
            createdAt: window,
            text: { startsWith: 'Faza u ndryshua: ' },
          },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          select: {
            projectId: true,
            text: true,
            createdAt: true,
            project: { select: { valueEur: true, capacityKw: true } },
          },
        }),
        this.prisma.projectEvent.count({
          where: { kind: ProjectEventKind.VISIT, date: ctx.week.days },
        }),
        this.prisma.solarCalculation.findMany({
          where: { createdAt: { gte: ctx.week.start, lte: ctx.week.end } },
          select: { result: true },
        }),
        this.prisma.lead.findMany({
          where: {
            status: LeadStatus.NEW,
            createdAt: { lte: subDays(ctx.now, UNANSWERED_DAYS) },
          },
          orderBy: { createdAt: 'asc' },
          take: 20,
          select: { id: true, fullName: true, company: true, createdAt: true },
        }),
      ]);

    const parsedMoves = moves
      .map((m) => ({ ...m, move: parseStageMove(m.text) }))
      .filter((m) => m.move);
    // The stage a project was created in: where its first move started from,
    // or where it still is.
    const firstStage = new Map<number, ProjectStage>();
    for (const m of parsedMoves) {
      if (!firstStage.has(m.projectId)) {
        firstStage.set(m.projectId, m.move!.from);
      }
    }
    const contractNumber = stageNumber(ProjectStage.CONTRACT);

    // Contracts are not stored as their own record, so a "contract" is a
    // project that crossed into Kontrata (or a later stage) in the range: a
    // stage move from before Kontrata to Kontrata or later, or a new project
    // created at Kontrata or later. Approximation: it is read from the
    // history lines (ProjectActivity); a project moved forward, back and
    // forward again counts once per range.
    const contractsIn = (r: Range) => {
      const ids = new Map<
        number,
        { valueEur: Prisma.Decimal | null; capacityKw: Prisma.Decimal | null }
      >();
      for (const m of parsedMoves) {
        if (
          inRange(m.createdAt, r) &&
          stageNumber(m.move!.from) < contractNumber &&
          stageNumber(m.move!.to) >= contractNumber
        ) {
          ids.set(m.projectId, m.project);
        }
      }
      for (const p of created) {
        const initial = firstStage.get(p.id) ?? p.stage;
        if (inRange(p.createdAt, r) && stageNumber(initial) >= contractNumber) {
          ids.set(p.id, p);
        }
      }
      return [...ids.values()];
    };
    // A request is a new lead or a new project. A lead later turned into a
    // project counts twice, but usually in different weeks.
    const requestsIn = (r: Range) =>
      leads.filter((l) => inRange(l.createdAt, r)).length +
      created.filter((p) => inRange(p.createdAt, r)).length;
    const ratio = (contracts: number, requests: number) =>
      requests ? Math.round((contracts / requests) * 100) : null;

    const weekLeads = leads.filter((l) => inRange(l.createdAt, ctx.week));
    const requests = requestsIn(ctx.week);
    const contracts = contractsIn(ctx.week);
    const offersValue = calculations.reduce((sum, c) => {
      // ISolarCalcResult.offerPrice (engineer/solar-calc.ts), in EUR.
      const price = (c.result as { offerPrice?: unknown } | null)?.offerPrice;
      return sum + (typeof price === 'number' ? price : 0);
    }, 0);

    const sources = new Map<LeadSource, number>();
    for (const l of weekLeads) {
      sources.set(l.source, (sources.get(l.source) ?? 0) + 1);
    }

    return {
      section: {
        newLeads: weekLeads.length,
        newLeadsPrevious: leads.filter((l) =>
          inRange(l.createdAt, ctx.previous),
        ).length,
        funnel: [
          { key: ProjectStage.REQUEST, count: requests },
          // Visits dated this week, done or still planned.
          { key: ProjectStage.VISIT, count: visits },
          // Every saved calculation is an offer (the offer PDF is built from it).
          { key: ProjectStage.OFFER, count: calculations.length },
          { key: ProjectStage.CONTRACT, count: contracts.length },
        ].map((s) => ({ ...s, label: stageLabel(s.key) })),
        conversion: ratio(contracts.length, requests),
        conversionAverage: ratio(
          ctx.history.reduce((n, r) => n + contractsIn(r).length, 0),
          ctx.history.reduce((n, r) => n + requestsIn(r), 0),
        ),
        leadSources: [...sources.entries()]
          .map(([source, n]) => ({
            source,
            label: LEAD_SOURCE_LABELS[source],
            count: n,
          }))
          .sort((a, b) => b.count - a.count),
        offers: { count: calculations.length, valueEur: offersValue },
        contracts: {
          count: contracts.length,
          valueEur: contracts.reduce((sum, p) => sum + dec(p.valueEur), 0),
          capacityKw: contracts.reduce((sum, p) => sum + dec(p.capacityKw), 0),
        },
        unanswered: unanswered.map((l) => ({
          id: l.id,
          name: l.company ? `${l.fullName} (${l.company})` : l.fullName,
          days: differenceInCalendarDays(ctx.now, l.createdAt),
        })),
      },
    };
  }

  // ---------- Projects ----------

  private async projects(ctx: Ctx) {
    const inWeek = { gte: ctx.week.start, lte: ctx.week.end };
    const [open, waits, created, moves, closed, field, issues] =
      await Promise.all([
        this.prisma.project.findMany({
          where: { outcome: DealOutcome.OPEN },
          select: {
            id: true,
            title: true,
            stage: true,
            stageChangedAt: true,
            nextStep: true,
            valueEur: true,
            capacityKw: true,
            manager: { select: { fullName: true } },
            // The first open checklist line of the current stage stands in
            // for an empty "next step", as on the projects list.
            checklistItems: {
              where: { state: { not: 'DONE' } },
              orderBy: { position: 'asc' },
              select: { stage: true, label: true },
            },
          },
        }),
        this.prisma.dependency.findMany({
          where: { resolvedAt: null, projectId: { not: null } },
          orderBy: { since: 'asc' },
          select: { projectId: true, since: true, waitingFor: true },
        }),
        this.prisma.project.findMany({
          where: { createdAt: inWeek },
          orderBy: { createdAt: 'asc' },
          select: { id: true, title: true, stage: true },
        }),
        this.prisma.projectActivity.findMany({
          where: {
            createdAt: inWeek,
            text: { startsWith: 'Faza u ndryshua: ' },
          },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          select: {
            text: true,
            project: { select: { id: true, title: true } },
          },
        }),
        this.prisma.project.findMany({
          where: { closedAt: inWeek },
          orderBy: { closedAt: 'asc' },
          select: { id: true, title: true, outcome: true },
        }),
        Promise.all([
          // Sent this week (whatever happened to them since)…
          this.prisma.fieldReport.count({ where: { createdAt: inWeek } }),
          // …and reviewed this week.
          this.prisma.fieldReport.count({
            where: { reviewedAt: inWeek, status: FieldReportStatus.APPROVED },
          }),
          this.prisma.fieldReport.count({
            where: { reviewedAt: inWeek, status: FieldReportStatus.RETURNED },
          }),
        ]),
        this.prisma.projectIssue.findMany({
          where: { status: IssueStatus.OPEN },
          orderBy: { createdAt: 'asc' },
          select: {
            title: true,
            createdAt: true,
            project: { select: { id: true, title: true } },
          },
        }),
      ]);

    // The oldest open wait per project (the list is oldest first).
    const waitOf = new Map<number, (typeof waits)[number]>();
    for (const w of waits) {
      if (!waitOf.has(w.projectId!)) waitOf.set(w.projectId!, w);
    }

    const rows = open.map((p) => {
      const idleDays = differenceInCalendarDays(ctx.now, p.stageChangedAt);
      const wait = waitOf.get(p.id);
      const waitDays = wait ? differenceInCalendarDays(ctx.now, wait.since) : 0;
      const status: ReportProject['status'] =
        wait && waitDays >= BLOCKING_DAYS
          ? { label: `${waitDays} ditë pret`, tone: 'bad' }
          : wait
            ? { label: `Pret: ${wait.waitingFor}`, tone: 'warn' }
            : idleDays >= IDLE_DAYS
              ? { label: `${idleDays} ditë pa lëvizje`, tone: 'warn' }
              : { label: 'Në rregull', tone: 'ok' };
      const item: ReportProject = {
        id: p.id,
        title: p.title,
        stageLabel: stageLabel(p.stage),
        progress: progress(p.stage),
        nextStep:
          p.nextStep ??
          p.checklistItems.find((c) => c.stage === p.stage)?.label ??
          null,
        manager: p.manager?.fullName ?? null,
        status,
        valueEur: p.valueEur?.toNumber() ?? null,
        capacityKw: p.capacityKw?.toNumber() ?? null,
      };
      return { item, idleDays, stage: p.stage };
    });

    const list = rows
      .map((r) => r.item)
      .sort(
        (a, b) =>
          TONE_ORDER[a.status.tone] - TONE_ORDER[b.status.tone] ||
          (b.valueEur ?? 0) - (a.valueEur ?? 0),
      );

    // What moved, as in the weekly report, but by stage (the 9 the team
    // works with) rather than by the older 11 phases.
    const firstFrom = new Map<number, ProjectStage>();
    const stageMoves = moves
      .map((m) => ({ project: m.project, move: parseStageMove(m.text) }))
      .filter((m) => m.move);
    for (const m of stageMoves) {
      if (!firstFrom.has(m.project.id)) {
        firstFrom.set(m.project.id, m.move!.from);
      }
    }
    const moved = [
      ...created.map((p) => ({
        projectId: p.id,
        text: `${p.title} nisi në fazën ${stageLabel(firstFrom.get(p.id) ?? p.stage)}.`,
      })),
      ...stageMoves.map((m) => ({
        projectId: m.project.id,
        text: `${m.project.title} kaloi nga ${stageLabel(m.move!.from)} në ${stageLabel(m.move!.to)}.`,
      })),
      ...closed.map((p) => ({
        projectId: p.id,
        text: `${p.title}: ${p.outcome === DealOutcome.WON ? 'u fitua' : 'u humb'}.`,
      })),
    ];

    const [submitted, approved, returned] = field;
    return {
      section: {
        active: open.length,
        valueEur: open.reduce((sum, p) => sum + dec(p.valueEur), 0),
        capacityKw: open.reduce((sum, p) => sum + dec(p.capacityKw), 0),
        list,
        moved,
        field: { submitted, approved, returned },
        openIssues: issues.map((i) => ({
          projectId: i.project.id,
          project: i.project.title,
          title: i.title,
          days: differenceInCalendarDays(ctx.now, i.createdAt),
        })),
      },
      idle: rows
        .filter((r) => r.idleDays >= IDLE_DAYS)
        .sort((a, b) => b.idleDays - a.idleDays)
        .map((r) => ({
          projectId: r.item.id,
          title: r.item.title,
          stageLabel: r.item.stageLabel,
          days: r.idleDays,
        })),
      inInstallation: rows.filter((r) => r.stage === ProjectStage.INSTALLATION)
        .length,
      worstTone: list.reduce<ReportTone>(
        (worst, p) =>
          TONE_ORDER[p.status.tone] < TONE_ORDER[worst] ? p.status.tone : worst,
        'ok',
      ),
    };
  }

  // ---------- Money ----------

  private async money(ctx: Ctx) {
    const [invoices, issued, payments] = await Promise.all([
      // Every active invoice with what was paid on it, to find the unpaid ones.
      this.prisma.invoice.findMany({
        where: { cancelledAt: null },
        orderBy: [{ dueDate: 'asc' }, { id: 'asc' }],
        select: {
          id: true,
          number: true,
          amountEur: true,
          dueDate: true,
          project: { select: { id: true, title: true } },
          payments: { select: { amountEur: true } },
        },
      }),
      this.prisma.invoice.aggregate({
        where: { cancelledAt: null, issuedAt: ctx.week.days },
        _sum: { amountEur: true },
        _count: { _all: true },
      }),
      this.prisma.payment.aggregate({
        where: { paidAt: ctx.week.days, invoice: { cancelledAt: null } },
        _sum: { amountEur: true },
        _count: { _all: true },
      }),
    ]);

    // Rounded to the cent: payments in several parts must add up to "paid".
    const unpaid = invoices
      .map((i) => {
        const amount = dec(i.amountEur);
        const paid = i.payments.reduce((sum, p) => sum + dec(p.amountEur), 0);
        return {
          ...i,
          amount,
          open: Math.round((amount - paid) * 100) / 100,
          due: day(i.dueDate),
        };
      })
      .filter((i) => i.open > 0);
    // A bill due today is not late yet.
    const overdue = unpaid.filter((i) => i.dueDate < ctx.todayDay);
    const sumOpen = (list: typeof unpaid) =>
      list.reduce((sum, i) => sum + i.open, 0);
    const collectedEur = dec(payments._sum.amountEur);

    return {
      section: {
        invoicedEur: dec(issued._sum.amountEur),
        invoicedCount: issued._count._all,
        collectedEur,
        paymentsCount: payments._count._all,
        overdueEur: sumOpen(overdue),
        overdueCount: overdue.length,
        // Oldest due date first, so the overdue ones come first.
        toFollow: unpaid.slice(0, MAX_TO_FOLLOW).map((i) => ({
          id: i.id,
          number: i.number,
          project: i.project.title,
          amountEur: i.amount,
          openEur: i.open,
          dueDate: i.due,
          daysOverdue: Math.max(0, daysBetween(i.due, ctx.today)),
        })),
        expectedNextWeekEur: sumOpen(
          unpaid.filter(
            (i) =>
              i.dueDate >= ctx.next.days.gte && i.dueDate < ctx.next.days.lt,
          ),
        ),
      },
      // What this week could bring in: what came in, plus what is still open
      // on bills due by the end of the week (late ones included).
      expectedThisWeekEur:
        collectedEur +
        sumOpen(unpaid.filter((i) => i.dueDate < ctx.week.days.lt)),
      overdueWaits: overdue.map((i): ReportWait => ({
        title: `Pagesa e faturës ${i.number}`,
        detail: `${i.project.title} · ${eur(i.open)}`,
        badge: count(daysBetween(i.due, ctx.today), 'ditë', 'ditë') + ' vonesë',
        tone: 'bad',
        link: '/finance',
      })),
    };
  }

  // ---------- Stock ----------

  private async stockSection(ctx: Ctx) {
    const [products, warehouses, requests, shipments, damagedWaiting] =
      await Promise.all([
        this.stock.stockProducts(),
        this.prisma.warehouse.count(),
        this.prisma.stockRequest.groupBy({
          by: ['status'],
          where: { createdAt: { gte: ctx.week.start, lte: ctx.week.end } },
          _count: { _all: true },
        }),
        this.prisma.shipment.findMany({
          where: { status: ShipmentStatus.IN_TRANSIT },
          orderBy: [{ expectedAt: 'asc' }, { id: 'asc' }],
          select: {
            name: true,
            expectedAt: true,
            lines: {
              select: {
                quantity: true,
                product: { select: { name: true, unit: true } },
              },
            },
          },
        }),
        this.prisma.damageReport.count({
          where: { status: DamageStatus.REPORTED },
        }),
      ]);

    // Out of stock first, then the furthest under the minimum.
    const attention = products
      .filter((p) => p.status !== StockStatus.OK)
      .sort(
        (a, b) =>
          Number(b.status === StockStatus.OUT) -
            Number(a.status === StockStatus.OUT) ||
          a.free - a.minQuantity - (b.free - b.minQuantity),
      );
    const requestCount = (...statuses: StockRequestStatus[]) =>
      requests
        .filter((r) => statuses.includes(r.status))
        .reduce((n, r) => n + r._count._all, 0);

    const incoming = shipments.map((s) => ({
      name: s.name,
      expectedAt: day(s.expectedAt),
      lines: s.lines
        .map(
          (l) =>
            `${shortName(l.product.name)} · ${qty(l.quantity, l.product.unit)}`,
        )
        .join(', '),
    }));

    return {
      section: {
        products: products.length,
        warehouses,
        attention: attention.map((p) => ({
          productId: p.id,
          name: p.name,
          free: qty(p.free, p.unit),
          minimum: qty(p.minQuantity, p.unit),
          status:
            p.status === StockStatus.OUT
              ? { label: 'Mbaroi', tone: 'bad' as const }
              : { label: 'Nën minimum', tone: 'warn' as const },
          todo: this.stockTodo(p),
        })),
        // Requests sent this week, and where they stand now.
        requests: {
          total: requests.reduce((n, r) => n + r._count._all, 0),
          approved: requestCount(
            StockRequestStatus.APPROVED,
            StockRequestStatus.ISSUED,
          ),
          pending: requestCount(StockRequestStatus.PENDING),
        },
        incoming,
        damagedWaiting,
      },
      outCount: attention.filter((p) => p.status === StockStatus.OUT).length,
      // Out of stock while someone is waiting for it: the most urgent kind.
      outNeeded: attention.find(
        (p) => p.status === StockStatus.OUT && p.requested > 0,
      ),
      incomingWaits: incoming.map((s): ReportWait => ({
        title: s.name,
        detail: s.lines || 'Dërgesë pa rreshta',
        badge: `pritet ${dayMonth(s.expectedAt)}`,
        tone: 'warn',
        link: '/stock?tab=shipments',
      })),
    };
  }

  /** What to do about a product that is out or under the minimum. */
  private stockTodo(p: StockProduct) {
    // Enough to be back at the minimum and cover the requests waiting,
    // minus what is already on the way.
    const need = Math.max(
      0,
      p.minQuantity + p.requested - p.free - p.inTransit,
    );
    const arriving =
      p.inTransit > 0
        ? `${qty(p.inTransit, p.unit)} në rrugë${p.nextArrival ? `, pritet ${dayMonth(p.nextArrival)}` : ''}`
        : null;
    if (need > 0) {
      return `Porosit ${qty(need, p.unit)}${arriving ? ` (${arriving})` : ''}`;
    }
    return arriving
      ? `${arriving.charAt(0).toUpperCase()}${arriving.slice(1)}`
      : 'Porosit sipas nevojës';
  }

  // ---------- Blockers ----------

  private async waitsAndTasks(ctx: Ctx) {
    const [dependencies, overdueTasks, structure] = await Promise.all([
      this.prisma.dependency.findMany({
        where: { resolvedAt: null },
        orderBy: { since: 'asc' },
        select: {
          waitingFor: true,
          detail: true,
          since: true,
          project: { select: { id: true, title: true } },
          owner: { select: { fullName: true } },
        },
      }),
      // A task due today is not overdue yet; due dates are stored as midnight.
      this.prisma.task.findMany({
        where: { doneAt: null, dueDate: { lt: ctx.todayDay } },
        orderBy: { dueDate: 'asc' },
        select: {
          title: true,
          dueDate: true,
          assignee: { select: { fullName: true } },
        },
      }),
      this.company.structure(),
    ]);

    const waits = dependencies.map((d): ReportWait => {
      const days = differenceInCalendarDays(ctx.now, d.since);
      return {
        title: d.detail ? `${d.waitingFor} – ${d.detail}` : d.waitingFor,
        detail:
          d.project?.title ??
          (d.owner ? `Ndjek: ${d.owner.fullName}` : 'Pa projekt'),
        badge: count(days, 'ditë', 'ditë'),
        tone: days >= BLOCKING_DAYS ? 'bad' : 'warn',
        link: projectLink(d.project?.id ?? null),
      };
    });

    return {
      waits,
      oldestWait: dependencies[0],
      overdueTasks: overdueTasks.map((t) => ({
        title: t.title,
        who: t.assignee?.fullName ?? null,
        days: daysBetween(day(t.dueDate!), ctx.today),
      })),
      overloaded: structure.people
        .filter((p) => p.overloaded)
        .map((p) => ({ name: p.fullName, reason: p.overloadReason ?? '' })),
    };
  }

  // ---------- Next week ----------

  private async nextWeek(ctx: Ctx): Promise<ReportPlanItem[]> {
    const [tasks, events] = await Promise.all([
      this.prisma.task.findMany({
        where: { doneAt: null, dueDate: ctx.next.days },
        orderBy: [{ dueDate: 'asc' }, { id: 'asc' }],
        select: {
          title: true,
          dueDate: true,
          projectId: true,
          assignee: { select: { fullName: true } },
        },
      }),
      // Still to happen (planned) or with a problem to sort out; done ones
      // need nothing more.
      this.prisma.projectEvent.findMany({
        where: {
          date: ctx.next.days,
          status: { not: ProjectEventStatus.DONE },
        },
        orderBy: [{ date: 'asc' }, { time: 'asc' }, { id: 'asc' }],
        select: {
          title: true,
          date: true,
          time: true,
          project: {
            select: {
              id: true,
              title: true,
              manager: { select: { fullName: true } },
            },
          },
        },
      }),
    ]);

    return [
      ...tasks.map((t) => ({
        date: day(t.dueDate!),
        item: {
          title: t.title,
          who: t.assignee?.fullName ?? null,
          day: weekday(day(t.dueDate!)),
          link: projectLink(t.projectId),
        },
      })),
      ...events.map((e) => ({
        date: day(e.date),
        item: {
          title: `${e.time ? `${e.time} · ` : ''}${e.title} (${e.project.title})`,
          who: e.project.manager?.fullName ?? null,
          day: weekday(day(e.date)),
          link: projectLink(e.project.id),
        },
      })),
    ]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((x) => x.item);
  }

  // ---------- Overview ----------

  private kpis(
    sales: CompanyReport['sales'],
    projects: Awaited<ReturnType<CompanyReportService['projects']>>,
    money: Awaited<ReturnType<CompanyReportService['money']>>,
    stock: Awaited<ReturnType<CompanyReportService['stockSection']>>,
  ): ReportKpi[] {
    const leadDiff = sales.newLeads - sales.newLeadsPrevious;
    const attention = stock.section.attention.length;
    const expected = money.expectedThisWeekEur;
    return [
      {
        key: 'leads',
        label: 'Klientë të rinj',
        value: String(sales.newLeads),
        note:
          leadDiff === 0
            ? 'Njësoj si java e kaluar'
            : `${leadDiff > 0 ? '+' : '−'}${Math.abs(leadDiff)} nga java e kaluar`,
        tone: leadDiff < 0 ? 'warn' : sales.newLeads ? 'ok' : 'mute',
      },
      {
        key: 'offers',
        label: 'Oferta',
        value: String(sales.offers.count),
        note: `${eur(sales.offers.valueEur)} gjithsej`,
        tone: sales.offers.count ? 'ok' : 'mute',
      },
      {
        key: 'contracts',
        label: 'Kontrata',
        value: String(sales.contracts.count),
        note: sales.contracts.count
          ? `${eur(sales.contracts.valueEur)} · ${kw(sales.contracts.capacityKw)}`
          : 'Asnjë kontratë këtë javë',
        tone: sales.contracts.count ? 'ok' : 'mute',
      },
      {
        key: 'activeProjects',
        label: 'Projekte aktive',
        value: String(projects.section.active),
        note: `${projects.inInstallation} në terren`,
        tone: !projects.section.active
          ? 'mute'
          : projects.worstTone === 'ok'
            ? 'ok'
            : 'warn',
      },
      {
        key: 'collected',
        label: 'Të arkëtuara',
        value: eur(money.section.collectedEur),
        note: expected
          ? `nga ${eur(expected)} të pritura`
          : 'Asnjë pagesë e pritur',
        tone: money.section.overdueEur > 0 ? 'bad' : expected ? 'ok' : 'mute',
      },
      {
        key: 'stock',
        label: 'Stoku',
        value: String(attention),
        note: attention ? 'produkte për porosi' : 'Stoku në rregull',
        tone: stock.outCount ? 'bad' : attention ? 'warn' : 'ok',
      },
    ];
  }

  /** First sentence: what went well this week. */
  private goodSentence(
    sales: CompanyReport['sales'],
    money: CompanyReport['money'],
  ) {
    const requests = sales.funnel[0].count;
    const offers = sales.offers.count;
    const contracts = sales.contracts.count;
    const parts = [
      requests &&
        (requests === 1
          ? 'erdhi 1 kërkesë e re'
          : `erdhën ${requests} kërkesa të reja`),
      offers && (offers === 1 ? 'u bë 1 ofertë' : `u bënë ${offers} oferta`),
      contracts &&
        `${contracts === 1 ? 'u nënshkrua 1 kontratë' : `u nënshkruan ${contracts} kontrata`}${sales.contracts.valueEur ? ` (${eur(sales.contracts.valueEur)})` : ''}`,
      money.collectedEur > 0 && `u arkëtuan ${eur(money.collectedEur)}`,
    ].filter((p): p is string => Boolean(p));
    if (!parts.length) {
      return 'Këtë javë nuk pati kërkesa, oferta, kontrata apo pagesa të reja.';
    }
    return `Këtë javë ${joinAnd(parts)}.`;
  }

  /** Second sentence: what needs attention. */
  private attentionSentence(n: {
    outOfStock: number;
    longWaits: number;
    overdueEur: number;
    overdueTasks: number;
    idleProjects: number;
  }) {
    const parts = [
      n.outOfStock &&
        (n.outOfStock === 1
          ? '1 produkt ka mbaruar'
          : `${n.outOfStock} produkte kanë mbaruar`),
      n.longWaits &&
        (n.longWaits === 1
          ? '1 pritje zgjat mbi një javë'
          : `${n.longWaits} pritje zgjasin mbi një javë`),
      n.overdueEur > 0 && `${eur(n.overdueEur)} në fatura janë me vonesë`,
      n.overdueTasks &&
        (n.overdueTasks === 1
          ? '1 detyrë është me vonesë'
          : `${n.overdueTasks} detyra janë me vonesë`),
      n.idleProjects &&
        (n.idleProjects === 1
          ? `1 projekt nuk ka lëvizur prej ${IDLE_DAYS}+ ditësh`
          : `${n.idleProjects} projekte nuk kanë lëvizur prej ${IDLE_DAYS}+ ditësh`),
    ].filter((p): p is string => Boolean(p));
    return parts.length
      ? `Kërkon vëmendje: ${joinAnd(parts)}.`
      : 'Asgjë nuk kërkon vëmendje urgjente.';
  }

  /**
   * The single most important step: a product we ran out of while someone
   * waits for it, then the oldest wait, then the longest-overdue bill, then
   * the oldest overdue task.
   */
  private action(x: {
    outNeeded: StockProduct | undefined;
    oldestWait:
      | {
          waitingFor: string;
          detail: string | null;
          project: { title: string } | null;
        }
      | undefined;
    overdueInvoice: CompanyReport['money']['toFollow'][number] | undefined;
    overdueTask: { title: string; who: string | null } | undefined;
  }) {
    const { outNeeded: p, oldestWait: w, overdueInvoice: i } = x;
    if (p) {
      return `Porosit ${shortName(p.name)}: ka mbaruar dhe kërkesat në pritje kanë nevojë për ${qty(p.requested, p.unit)}.`;
    }
    if (w) {
      return `Dërgo rikujtim te: ${w.waitingFor}${w.detail ? ` (${w.detail})` : ''}${w.project ? `, që ${w.project.title} të ecë përpara` : ''}.`;
    }
    if (i) {
      return `Kërko pagesën e faturës ${i.number} (${i.project}): ${eur(i.openEur)}, ${count(i.daysOverdue, 'ditë', 'ditë')} me vonesë.`;
    }
    if (x.overdueTask) {
      return `Përfundo detyrën me vonesë "${x.overdueTask.title}"${x.overdueTask.who ? ` (${x.overdueTask.who})` : ''}.`;
    }
    return 'Vazhdo t’i çosh projektet aktive në fazën e radhës.';
  }
}

interface Ctx {
  now: Date;
  /** "yyyy-MM-dd", Kosovo time. */
  today: string;
  /** Today as a UTC midnight, for DATE columns. */
  todayDay: Date;
  week: Range;
  previous: Range;
  next: Range;
  /** The weeks before this one, newest first, for averages. */
  history: Range[];
}

/** ["a", "b", "c"] -> "a, b dhe c" */
const joinAnd = (parts: string[]) =>
  parts.length > 1
    ? `${parts.slice(0, -1).join(', ')} dhe ${parts[parts.length - 1]}`
    : parts[0];
