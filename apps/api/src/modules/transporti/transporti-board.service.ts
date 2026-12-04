import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DamageStatus,
  IssueStatus,
  StockUnit,
  TransportClaimStatus,
  TransportKind,
  TransportReceipt,
  TransportRequestStatus,
  TransportStatus,
} from '@prisma/client';
import { addCalendarDays, kosovoDay } from '../../common/kosovo-time';
import { trimToNull } from '../../common/normalize';
import { PrismaService } from '../../database/prisma.service';
import { toDay, UNIT_LABEL } from '../stock/stock.utils';
import { VehicleDto } from './dto/transporti.dto';
import { TRANSPORTI_FORBIDDEN } from './transporti-access';
import {
  carrierFurnitor,
  costTripsOf,
  projectCost,
  transportBudgets,
} from './transporti-costs';
import {
  hideCost,
  RequestView,
  requestInclude,
  requestView,
  tripInclude,
  TripView,
  tripView,
  vehicleSelect,
} from './transporti-views';
import { TransportiContext } from './transporti.guard';
import {
  formatWeight,
  proposeVehicle,
  rankVehicles,
  Vehicle,
} from './shared/transporti-load';

const AFTERNOON = '12:00';

/** "720 panele · 20 paleta · 23,4 t" */
export function loadWords(
  lines: { quantity: number; product: { name: string; unit: StockUnit } }[],
  load: { pallets: number; kg: number },
) {
  const what = lines
    .map((l) =>
      l.product.unit === StockUnit.PIECE
        ? `${l.quantity} × ${l.product.name}`
        : `${l.quantity} ${UNIT_LABEL[l.product.unit]} ${l.product.name}`,
    )
    .join(', ');
  const parts = [
    load.pallets ? `${load.pallets} paleta` : null,
    load.kg ? formatWeight(load.kg) : null,
  ].filter(Boolean);
  return { what, size: parts.join(' · ') };
}

const daysSince = (iso: string, today: string) =>
  Math.round(
    (Date.parse(`${today}T00:00:00Z`) -
      Date.parse(`${iso.slice(0, 10)}T00:00:00Z`)) /
      86_400_000,
  );

/** "që sot" / "që dje" / "prej 4 ditësh" */
export const waitingWords = (days: number) =>
  days <= 0 ? 'që sot' : days === 1 ? 'që dje' : `prej ${days} ditësh`;

/** Monday of the week of `day` (YYYY-MM-DD). */
const mondayOf = (day: string) => {
  const wd = new Date(`${day}T00:00:00Z`).getUTCDay();
  return addCalendarDays(day, -((wd + 6) % 7));
};

/**
 * Besi's board (Stoku → Transporti, the Main board) and «Automjetet»: all
 * projects together, because one truck often serves two of them.
 */
@Injectable()
export class TransportiBoardService {
  constructor(private readonly prisma: PrismaService) {}

  // ---------- Automjetet ----------

  async vehicles(ctx: TransportiContext, withInactive = false) {
    const rows = await this.prisma.transportVehicle.findMany({
      where: withInactive ? {} : { active: true },
      select: {
        ...vehicleSelect,
        routePrices: {
          select: {
            projectId: true,
            priceCents: true,
            project: { select: { title: true } },
          },
          orderBy: { projectId: 'asc' },
        },
      },
      orderBy: [{ active: 'desc' }, { maxKg: 'asc' }, { id: 'asc' }],
    });
    return rows.map(({ routePrices, ...v }) => {
      const routes = routePrices.map((r) => ({
        projectId: r.projectId,
        project: r.project.title,
        priceCents: r.priceCents,
      }));
      return ctx.can.seeCost
        ? { ...v, routePrices: routes }
        : { ...v, priceCents: null, ratePerKmCents: null, routePrices: [] };
    });
  }

  /** As the load maths reads them. */
  async activeVehicles(): Promise<Vehicle[]> {
    return this.prisma.transportVehicle.findMany({
      where: { active: true },
      select: {
        id: true,
        name: true,
        carrier: true,
        size: true,
        maxKg: true,
        palletPlaces: true,
        hasCrane: true,
        priceCents: true,
        ratePerKmCents: true,
      },
    });
  }

  async saveVehicle(
    ctx: TransportiContext,
    id: number | null,
    dto: VehicleDto,
  ) {
    if (!ctx.can.plan) throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
    const { carrier, carrierSupplierId } = await carrierFurnitor(
      this.prisma,
      dto.carrierSupplierId ?? null,
      trimToNull(dto.carrier) ?? null,
    );
    const data = {
      name: dto.name.trim(),
      carrier,
      carrierSupplierId,
      ratePerKmCents: dto.ratePerKmCents ?? null,
      size: dto.size,
      maxKg: dto.maxKg,
      palletPlaces: dto.palletPlaces,
      hasCrane: dto.hasCrane,
      priceCents: dto.priceCents ?? null,
      note: trimToNull(dto.note) ?? null,
      active: dto.active ?? true,
    };
    const routes = dto.routePrices ?? null;
    if (routes) {
      const ids = [...new Set(routes.map((r) => r.projectId))];
      if (ids.length !== routes.length) {
        throw new BadRequestException('Një objekt ka vetëm një çmim.');
      }
      const found = await this.prisma.project.count({
        where: { id: { in: ids } },
      });
      if (found !== ids.length) {
        throw new BadRequestException('Objekti nuk u gjet.');
      }
    }
    if (id !== null) {
      const found = await this.prisma.transportVehicle.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!found) throw new NotFoundException('Automjeti nuk u gjet');
    }
    return this.prisma.$transaction(async (tx) => {
      const saved =
        id === null
          ? await tx.transportVehicle.create({ data, select: vehicleSelect })
          : await tx.transportVehicle.update({
              where: { id },
              data,
              select: vehicleSelect,
            });
      if (routes) {
        await tx.transportRoutePrice.deleteMany({
          where: { vehicleId: saved.id },
        });
        if (routes.length) {
          await tx.transportRoutePrice.createMany({
            data: routes.map((r) => ({
              vehicleId: saved.id,
              projectId: r.projectId,
              priceCents: r.priceCents,
            })),
          });
        }
      }
      return saved;
    });
  }

  // ---------- The board ----------

  async board(ctx: TransportiContext) {
    if (!ctx.can.plan && !ctx.can.seeCost) {
      throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
    }
    const today = kosovoDay(new Date());
    const monday = mondayOf(today);
    const sunday = addCalendarDays(monday, 6);

    const [weekTrips, liveTrips, waiting, vehicles, problemTrips] =
      await Promise.all([
        this.prisma.transport.findMany({
          where: {
            day: { gte: toDay(monday), lte: toDay(sunday) },
            status: { not: TransportStatus.ANULUAR },
          },
          include: tripInclude,
          orderBy: [{ day: 'asc' }, { windowFrom: 'asc' }, { id: 'asc' }],
        }),
        // Planned or on the road on any day: the vehicles' state, joins.
        this.prisma.transport.findMany({
          where: {
            status: {
              in: [TransportStatus.PLANIFIKUAR, TransportStatus.NE_RRUGE],
            },
          },
          include: tripInclude,
          orderBy: [{ day: 'asc' }, { windowFrom: 'asc' }],
        }),
        this.prisma.transportRequest.findMany({
          where: { status: TransportRequestStatus.KERKUAR },
          include: {
            ...requestInclude,
            project: { select: { id: true, title: true } },
          },
          orderBy: [
            { neededBy: { sort: 'asc', nulls: 'last' } },
            { id: 'asc' },
          ],
        }),
        this.activeVehicles(),
        this.prisma.transport.findMany({
          where: {
            receipt: TransportReceipt.ME_VEREJTJE,
            OR: [
              { claimStatus: TransportClaimStatus.HAPUR },
              { issue: { status: IssueStatus.OPEN } },
              {
                requests: {
                  some: {
                    lines: {
                      some: { damageReport: { status: DamageStatus.REPORTED } },
                    },
                  },
                },
              },
            ],
          },
          select: {
            id: true,
            number: true,
            claimStatus: true,
            projectId: true,
          },
          orderBy: { receivedAt: 'desc' },
        }),
      ]);

    const sites = await this.prisma.transportSiteProfile.findMany({
      where: {
        projectId: { in: [...new Set(waiting.map((r) => r.projectId))] },
      },
      select: { projectId: true, truckAccess: true },
    });
    const accessOf = new Map(sites.map((s) => [s.projectId, s.truckAccess]));

    const week = weekTrips.map(tripView);
    const live = liveTrips.map(tripView);

    // ---- Kërkesa pa plan ----
    const unplanned = waiting.map((r) => {
      const v = requestView(r);
      const project = r.project;
      return {
        ...this.requestRow(v, project),
        ...this.suggestion(
          v,
          waiting.map(requestView),
          live,
          vehicles,
          accessOf.get(r.projectId) ?? null,
        ),
      };
    });

    // ---- Plani i javës ----
    const days = Array.from({ length: 7 }, (_, i) =>
      addCalendarDays(monday, i),
    ).map((day) => {
      const trips = week
        .filter((t) => t.day === day)
        .map((t) => this.tripRow(t, ctx.can.seeCost));
      const late = unplanned
        .filter((r) => r.neededBy === day && r.kind !== TransportKind.KTHIM)
        .map(
          (r) => `${r.number} duhet në objekt këtë ditë dhe ende nuk ka plan.`,
        );
      return {
        day,
        past: day < today,
        today: day === today,
        trips,
        warnings: late,
      };
    });

    // ---- The four tiles ----
    const todayTrips = week.filter((t) => t.day === today);
    const oldest = [...waiting].sort(
      (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
    )[0];
    const firstProblem = problemTrips[0];
    const tiles = {
      today: {
        count: todayTrips.length,
        onRoad: todayTrips.filter((t) => t.status === TransportStatus.NE_RRUGE)
          .length,
        afternoon: todayTrips.filter(
          (t) =>
            t.status === TransportStatus.PLANIFIKUAR &&
            t.windowFrom >= AFTERNOON,
        ).length,
      },
      unplanned: {
        count: waiting.length,
        oldestWaits: oldest
          ? waitingWords(daysSince(oldest.createdAt.toISOString(), today))
          : null,
      },
      week: {
        count: week.length,
        pallets: week.reduce((s, t) => s + t.load.pallets, 0),
        projects: new Set(week.map((t) => t.project?.id).filter(Boolean)).size,
      },
      problems: {
        count: problemTrips.length,
        first: firstProblem
          ? `dëmtim te ${firstProblem.number}${firstProblem.claimStatus === TransportClaimStatus.HAPUR ? ' · ankesë e hapur' : ''}`
          : null,
      },
    };

    // ---- Automjetet: today's state ----
    const vehicleRows = (await this.vehicles(ctx)).map((v) => {
      const onRoad = live.find(
        (t) => t.vehicleId === v.id && t.status === TransportStatus.NE_RRUGE,
      );
      const busy = live.find(
        (t) =>
          t.vehicleId === v.id &&
          t.status === TransportStatus.PLANIFIKUAR &&
          t.day === today,
      );
      return {
        ...v,
        state: onRoad
          ? { key: 'NE_RRUGE' as const, text: 'Në rrugë', trip: onRoad.number }
          : busy
            ? {
                key: 'I_ZENE' as const,
                text: `I zënë ${busy.loadAt ?? busy.windowFrom}–${busy.windowTo}`,
                trip: busy.number,
              }
            : { key: 'I_LIRE' as const, text: 'I lirë', trip: null },
      };
    });

    // ---- Kostoja e transportit sipas projektit ----
    let costs: {
      project: { id: number; title: string };
      spentCents: number;
      budgetCents: number | null;
    }[] = [];
    if (ctx.can.seeCost) {
      const projectIds = [
        ...new Set(
          [...week, ...live].flatMap((t) => [
            ...(t.project ? [t.project.id] : []),
            ...t.requests.map((r) => r.projectId),
          ]),
        ),
      ];
      const [budgets, trips, projects] = await Promise.all([
        transportBudgets(this.prisma, projectIds),
        costTripsOf(this.prisma, projectIds),
        this.prisma.project.findMany({
          where: { id: { in: projectIds } },
          select: { id: true, title: true },
        }),
      ]);
      costs = projects
        .map((p) => {
          const c = projectCost(
            trips.get(p.id) ?? [],
            budgets.get(p.id) ?? null,
          );
          return {
            project: p,
            spentCents: c.spentCents,
            budgetCents: c.budgetCents,
          };
        })
        .filter((c) => c.spentCents > 0 || c.budgetCents !== null)
        .sort((a, b) => b.spentCents - a.spentCents);
    }

    return {
      today,
      week: { from: monday, to: sunday },
      can: { plan: ctx.can.plan, seeCost: ctx.can.seeCost },
      tiles,
      unplanned,
      days,
      vehicles: vehicleRows,
      costs,
    };
  }

  /** One row of «Kërkesa pa plan»: from → to and the load in words. */
  private requestRow(v: RequestView, project: { id: number; title: string }) {
    const words = loadWords(v.lines, v.load);
    const isReturn = v.kind === TransportKind.KTHIM;
    return {
      id: v.id,
      number: v.number,
      kind: v.kind,
      project,
      from: isReturn
        ? project.title
        : v.kind === TransportKind.DIREKT_NGA_DOGANA
          ? 'Dogana'
          : (v.from?.name ?? 'Depoja'),
      to: isReturn ? (v.to?.name ?? 'Depoja') : project.title,
      what: isReturn
        ? [
            v.emptyPallets ? `${v.emptyPallets} paleta bosh` : null,
            words.what || null,
          ]
            .filter(Boolean)
            .join(', ')
        : words.what,
      size: words.size,
      neededBy: v.neededBy,
      phase: v.phase,
      requestedBy: v.requestedBy,
      createdAt: v.createdAt,
      customsRelease: v.customsRelease,
    };
  }

  /**
   * The chip beside «Planifiko» (rule 6): a return joins a delivery to the
   * same site («Bashkoje me KR-118»); otherwise the vehicle the app proposes.
   */
  private suggestion(
    v: RequestView,
    waiting: RequestView[],
    live: TripView[],
    vehicles: Vehicle[],
    access: Parameters<typeof proposeVehicle>[1],
  ) {
    if (v.kind === TransportKind.KTHIM) {
      const request = waiting.find(
        (w) => w.projectId === v.projectId && w.kind !== TransportKind.KTHIM,
      );
      if (request) {
        return {
          chip: `Bashkoje me ${request.number}`,
          joinWith: {
            kind: 'REQUEST' as const,
            id: request.id,
            number: request.number,
          },
        };
      }
      const trip = live.find(
        (t) =>
          t.project?.id === v.projectId &&
          t.status === TransportStatus.PLANIFIKUAR &&
          t.kind !== TransportKind.KTHIM,
      );
      if (trip) {
        return {
          chip: `Bashkoje me ${trip.number}`,
          joinWith: { kind: 'TRIP' as const, id: trip.id, number: trip.number },
        };
      }
    }
    if (v.kind === TransportKind.DOREZIM_NE_OBJEKT && v.neededBy) {
      // Rule 6: the same site and day: one truck.
      const trip = live.find(
        (t) =>
          t.project?.id === v.projectId &&
          t.day === v.neededBy &&
          t.status === TransportStatus.PLANIFIKUAR &&
          t.kind === TransportKind.DOREZIM_NE_OBJEKT &&
          (!t.vehicleInfo ||
            t.vehicleInfo.palletPlaces - t.load.pallets >= v.load.pallets),
      );
      if (trip) {
        return {
          chip: `Bashkoje me ${trip.number}`,
          joinWith: { kind: 'TRIP' as const, id: trip.id, number: trip.number },
        };
      }
      const request = waiting.find(
        (w) =>
          w.id !== v.id &&
          w.projectId === v.projectId &&
          w.kind === TransportKind.DOREZIM_NE_OBJEKT &&
          w.neededBy === v.neededBy &&
          w.from?.id === v.from?.id &&
          w.fromSupplier?.id === v.fromSupplier?.id,
      );
      if (request) {
        return {
          chip: `Bashkoje me ${request.number}`,
          joinWith: {
            kind: 'REQUEST' as const,
            id: request.id,
            number: request.number,
          },
        };
      }
    }
    const ranked = rankVehicles(v.load, vehicles, access, v.unloading);
    const pick = ranked.find((r) => r.fit === 'PROPOZIM');
    if (pick) {
      const name = pick.vehicle.carrier
        ? `${pick.vehicle.name}, ${pick.vehicle.carrier}`
        : pick.vehicle.name;
      return { chip: name, joinWith: null };
    }
    const p = proposeVehicle(v.load, access, v.unloading);
    return {
      chip: `${p.count > 1 ? `${p.count} × ` : ''}${p.label}${p.crane ? ' me vinç' : ''}`,
      joinWith: null,
    };
  }

  /** One line of «Plani i javës». */
  private tripRow(t: TripView, seeCost: boolean) {
    const words = loadWords(t.lines, t.load);
    const shown = hideCost(t, seeCost);
    return {
      id: t.id,
      number: t.number,
      kind: t.kind,
      status: t.status,
      waitsCustoms: t.waitsCustoms,
      /** L2: when the goods started waiting at the terminal. */
      customsWaitingSince: t.customsRelease?.waitingSince ?? null,
      loadAt: t.loadAt,
      windowFrom: t.windowFrom,
      windowTo: t.windowTo,
      from:
        t.kind === TransportKind.KTHIM
          ? (t.project?.title ?? '')
          : t.kind === TransportKind.DIREKT_NGA_DOGANA
            ? 'Dogana'
            : t.kind === TransportKind.HYRJE_NE_DEPO
              ? (t.fromSupplier?.name ??
                (t.customsRelease ? 'Dogana' : 'Furnitori'))
              : (t.fromSupplier?.name ?? t.from?.name ?? 'Depoja'),
      to:
        t.kind === TransportKind.KTHIM ||
        t.kind === TransportKind.HYRJE_NE_DEPO ||
        t.kind === TransportKind.MES_DEPOVE
          ? (t.to?.name ?? 'Depoja')
          : `${t.project?.title ?? ''}${this.otherProjects(t)}`,
      held: !!t.held,
      bounced: !!t.bounced,
      late: !!t.late,
      /** «Me dëmtim» vs «Me mungesë» at a receipt with a remark. */
      damaged: t.lines.some((l) => (l.damaged ?? 0) > 0),
      craneFrom: t.craneFrom,
      craneTo: t.craneTo,
      dud: t.customsRelease?.dud ?? null,
      project: t.project,
      what: words.what,
      size: words.size,
      vehicle: t.vehicle,
      carrier: t.carrier,
      ready: !!t.readyAt,
      receipt: t.receipt,
      returnWaiting: t.returnWaiting,
      hasReturn: t.returnLines.length > 0,
      priceCents: shown.priceCents,
      extraCents: shown.extraCents,
    };
  }

  /** A truck shared with another project («Bashkohet» a delivery). */
  private otherProjects(t: TripView) {
    const others = new Set(
      t.requests
        .filter((r) => r.projectId !== t.project?.id)
        .map((r) => r.projectId),
    ).size;
    return others ? ` + ${others} objekt tjetër` : '';
  }

  /** "Kërkesë e re": the projects one may ask for, the newest first. */
  async projects(ctx: TransportiContext, q?: string) {
    if (!ctx.can.ask) throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
    const text = q?.trim();
    if (text && text.length > 80)
      throw new BadRequestException('Kërkimi është shumë i gjatë.');
    const rows = await this.prisma.project.findMany({
      where: {
        ...(text
          ? {
              OR: [
                { title: { contains: text, mode: 'insensitive' } },
                { code: { contains: text, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        title: true,
        code: true,
        transportSite: { select: { projectId: true } },
      },
      orderBy: { updatedAt: 'desc' },
      take: 30,
    });
    return rows.map((p) => ({
      id: p.id,
      title: p.title,
      code: p.code,
      hasSite: p.transportSite !== null,
    }));
  }
}
