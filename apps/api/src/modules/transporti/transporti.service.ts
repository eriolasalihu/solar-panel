import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CustomsDestination,
  CustomsReleaseStatus,
  FinanceSupplierStatus,
  FinanceSupplierType,
  DamageLocation,
  DamageStatus,
  ProductCategory,
  ShipmentStatus,
  StockMovementType,
  StockRequestStatus,
  StockRole,
  TerreniPermitStatus,
  TerreniPhaseStatus,
  TransportClaimStatus,
  TransportKind,
  TransportLineCondition,
  TransportMissingOutcome,
  TransportPhotoKind,
  TransportReceipt,
  TransportRequestStatus,
  TransportStatus,
  TransportTruckAccess,
  TransportUnloading,
} from '@prisma/client';
import {
  addCalendarDays,
  isWorkingDay,
  kosovoDay,
} from '../../common/kosovo-time';
import { trimToNull } from '../../common/normalize';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { projectManagerUserId } from '../stock/project-material-sync';
import { heldQuantities } from '../stock/stock-quantities';
import { StockLedgerService } from '../stock/stock-ledger.service';
import { freeQuantity, toDay } from '../stock/stock.utils';
import {
  CloseDto,
  CreateRequestDto,
  LoadDto,
  PackingDto,
  PlanDto,
  ReadyDto,
  ReceiveDto,
  ReturnDto,
  ReturnReceiveDto,
  SiteProfileDto,
} from './dto/transporti.dto';
import { TRANSPORTI_FORBIDDEN } from './transporti-access';
import {
  TransportiBoardService,
  waitingWords,
} from './transporti-board.service';
import {
  carrierFurnitor,
  costTripsOf,
  projectCost,
  transportBudgets,
} from './transporti-costs';
import { TRANSPORTI_TX } from './transporti-flag';
import { canReceiveTrip, tripReceivers } from './transporti-people';
import { TransportiPhotosService } from './transporti-photos.service';
import {
  BOARD_LINK,
  dayOf,
  dayWords,
  dudOf,
  hideCost,
  isDepotKind,
  loadPath,
  contact,
  packingOf,
  packingSelect,
  person,
  planPath,
  productSelect,
  receivePath,
  releaseSelect,
  RequestRow,
  RequestView,
  requestInclude,
  requestView,
  tabLink,
  tripInclude,
  TripRow,
  TripView,
  tripView,
  Tx,
} from './transporti-views';
import { TransportiContext } from './transporti.guard';
import { KIND_LABEL as PHOTO_LABEL } from './transporti-photos.service';
import {
  checkRequest,
  formatEuro,
  loadOf,
  piecesOf,
  proposedDates,
  runsOutDay,
  workingDaysAfter,
  workingDaysBefore,
  proposeVehicle,
  rankVehicles,
} from './shared/transporti-load';

export { loadPath, receivePath };

const RETURN_PHOTO =
  'Kthimi pret foton e materialit (Kthe material → foto) para planit.';

/** Which material a Terreni phase is about, from its title (rule 5). */
const PHASE_CATEGORIES: [RegExp, ProductCategory][] = [
  [/panel/i, ProductCategory.PANEL],
  [/invert/i, ProductCategory.INVERTER],
  [/konstruks|strukt/i, ProductCategory.MOUNTING],
  [/kabll|lidhj/i, ProductCategory.CABLE],
  [/bateri/i, ProductCategory.BATTERY],
];
/** Leja dhe kyçja: the ground permit step «Lejohet ndërtimi». */
export const PERMIT_BUILD_STEP = 'M2';

export const phaseCategories = (title: string) =>
  PHASE_CATEGORIES.filter(([re]) => re.test(title)).map(([, c]) => c);

/** Own vehicle: rate × km, there and back (rule 8). */
export const kmPrice = (rate: number | null, km: number | null) =>
  rate && km ? rate * km * 2 : null;

/** Rule 4: the crane's hours, both or none, overlapping the truck's. */
export function craneCheck(dto: {
  craneFrom?: string | null;
  craneTo?: string | null;
  windowFrom: string;
  windowTo: string;
}) {
  const { craneFrom: from, craneTo: to } = dto;
  if (!from && !to) return;
  if (!from || !to || from >= to) {
    throw new BadRequestException(
      'Shkruani orët e vinçit: nga dhe deri, nga më e hershmja.',
    );
  }
  if (to <= dto.windowFrom || from >= dto.windowTo) {
    throw new BadRequestException(
      'Vinçi dhe kamioni duhet të jenë në objekt në të njëjtat orë.',
    );
  }
}

@Injectable()
export class TransportiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: StockLedgerService,
    private readonly notifications: NotificationsService,
    private readonly board: TransportiBoardService,
    private readonly photos: TransportiPhotosService,
  ) {}

  // ---------- Numbers ----------

  /** KR-2026-001, TR-2026-001, FD-2026-001: one series per kind and year. */
  private async nextNumber(tx: Tx, prefix: 'KR' | 'TR' | 'FD') {
    const key = `${prefix}-${kosovoDay(new Date()).slice(0, 4)}`;
    const row = await tx.transportCounter.upsert({
      where: { key },
      create: { key, last: 1 },
      update: { last: { increment: 1 } },
    });
    return `${key}-${String(row.last).padStart(3, '0')}`;
  }

  /** The number the next one will get (only shown: «bëhet TR-044»). */
  private async peekNumber(prefix: 'TR' | 'FD') {
    const key = `${prefix}-${kosovoDay(new Date()).slice(0, 4)}`;
    const row = await this.prisma.transportCounter.findUnique({
      where: { key },
    });
    return `${key}-${String((row?.last ?? 0) + 1).padStart(3, '0')}`;
  }

  // ---------- The project's tab ----------

  async projectTab(ctx: TransportiContext, projectId: number) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        title: true,
        code: true,
        items: {
          select: { quantity: true, product: { select: productSelect } },
        },
      },
    });
    if (!project) throw new NotFoundException('Projekti nuk u gjet');

    const [site, requests, trips, stockRequests, shipments, budgets] =
      await Promise.all([
        this.prisma.transportSiteProfile.findUnique({
          where: { projectId },
          include: {
            receiver: person,
            backupReceiver: person,
            updatedBy: person,
          },
        }),
        this.prisma.transportRequest.findMany({
          where: { projectId },
          include: requestInclude,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        }),
        // Its own trips, and a truck shared with another project.
        this.prisma.transport.findMany({
          where: {
            OR: [{ projectId }, { requests: { some: { projectId } } }],
          },
          include: tripInclude,
          orderBy: [{ day: 'desc' }, { windowFrom: 'desc' }, { id: 'desc' }],
        }),
        // Material asked from the stock the old way ("Kërko material").
        this.prisma.stockRequest.findMany({
          where: {
            projectId,
            status: {
              in: [
                StockRequestStatus.PENDING,
                StockRequestStatus.APPROVED,
                StockRequestStatus.ISSUED,
              ],
            },
          },
          select: {
            status: true,
            quantity: true,
            product: { select: productSelect },
          },
        }),
        // Goods sent straight to this site (Stoku → Dërgesat).
        this.prisma.shipment.findMany({
          where: {
            projectId,
            status: {
              in: [ShipmentStatus.IN_TRANSIT, ShipmentStatus.RECEIVED],
            },
          },
          select: {
            status: true,
            lines: {
              select: { quantity: true, product: { select: productSelect } },
            },
          },
        }),
        ctx.can.seeCost
          ? transportBudgets(this.prisma, [projectId])
          : Promise.resolve(new Map<number, number>()),
      ]);

    // ---- Materiali: sa duhet dhe sa ka mbërritur ----
    type Row = {
      product: (typeof project.items)[number]['product'];
      needed: number | null;
      onSite: number;
      damaged: number;
      onRoad: number;
      onRoadTrips: { number: string; today: boolean }[];
      asked: number;
      askedIn: string[];
      missing: number;
    };
    const rows = new Map<number, Row>();
    const row = (product: Row['product']) => {
      let r = rows.get(product.id);
      if (!r) {
        r = {
          product,
          needed: null,
          onSite: 0,
          damaged: 0,
          onRoad: 0,
          onRoadTrips: [],
          asked: 0,
          askedIn: [],
          missing: 0,
        };
        rows.set(product.id, r);
      }
      return r;
    };
    for (const item of project.items) {
      const r = row(item.product);
      r.needed = (r.needed ?? 0) + item.quantity;
    }
    const today = kosovoDay(new Date());
    const tripById = new Map(trips.map((t) => [t.id, t]));
    for (const req of requests) {
      if (req.status === TransportRequestStatus.ANULUAR) continue;
      const trip = req.transportId ? tripById.get(req.transportId) : null;
      const onRoadAt = (r: Row, n: number) => {
        r.onRoad += n;
        if (trip && !r.onRoadTrips.some((x) => x.number === trip.number)) {
          r.onRoadTrips.push({
            number: trip.number,
            today: dayOf(trip.day) === today,
          });
        }
      };
      for (const line of req.lines) {
        const r = row(line.product);
        if (req.kind === TransportKind.KTHIM) {
          // Back in the depot: no longer on site.
          if (line.receivedQuantity !== null) {
            r.onSite -= line.receivedQuantity;
            if (line.condition === TransportLineCondition.DEMTUAR) {
              r.damaged = Math.max(0, r.damaged - line.receivedQuantity);
            }
          }
          continue;
        }
        if (line.loadedQuantity === null) {
          r.asked += line.quantity;
          if (!r.askedIn.includes(req.number)) r.askedIn.push(req.number);
        } else if (trip?.status === TransportStatus.NE_RRUGE) {
          r.onRoad += line.loadedQuantity;
          r.onRoadTrips.push({
            number: trip.number,
            today: dayOf(trip.day) === today,
          });
        } else {
          const received = line.receivedQuantity ?? line.loadedQuantity;
          r.onSite += received;
          r.damaged += line.damagedQuantity ?? 0;
          const gap = line.loadedQuantity - received;
          // Missing pieces stay "në rrugë" until Besi settles them (§6).
          if (gap > 0 && line.missingOutcome === null) onRoadAt(r, gap);
          else r.missing += gap;
        }
      }
    }
    // Planned and leaving today: «Vjen sot».
    for (const t of trips) {
      if (t.status !== TransportStatus.PLANIFIKUAR || dayOf(t.day) !== today)
        continue;
      for (const req of t.requests) {
        if (req.kind === TransportKind.KTHIM) continue;
        for (const line of req.lines) {
          const r = row(line.product);
          if (!r.onRoadTrips.some((x) => x.number === t.number)) {
            r.onRoadTrips.push({ number: t.number, today: true });
          }
        }
      }
    }
    for (const s of stockRequests) {
      const r = row(s.product);
      if (s.status === StockRequestStatus.ISSUED) r.onSite += s.quantity;
      else r.asked += s.quantity;
    }
    for (const s of shipments) {
      for (const l of s.lines) {
        const r = row(l.product);
        if (s.status === ShipmentStatus.RECEIVED) r.onSite += l.quantity;
        else r.onRoad += l.quantity;
      }
    }
    const material = [...rows.values()]
      .map((r) => {
        const usable = r.onSite - r.damaged;
        const toSend =
          r.needed === null
            ? null
            : Math.max(0, r.needed - usable - r.onRoad - r.asked);
        const comingToday = r.onRoadTrips.some((t) => t.today);
        return {
          product: {
            id: r.product.id,
            name: r.product.name,
            sku: r.product.sku,
            unit: r.product.unit,
            category: r.product.category,
            packing: packingOf(r.product),
          },
          needed: r.needed,
          onSite: r.onSite,
          damaged: r.damaged,
          onRoad: r.onRoad,
          onRoadTrips: r.onRoadTrips.map((t) => t.number),
          comingToday,
          asked: r.asked,
          askedIn: r.askedIn,
          missing: r.missing,
          toSend,
          state:
            r.needed !== null && usable >= r.needed
              ? ('COMPLETE' as const)
              : r.damaged > 0 || r.missing > 0
                ? ('PROBLEM' as const)
                : comingToday
                  ? ('TODAY' as const)
                  : r.onRoad > 0
                    ? ('ON_ROAD' as const)
                    : r.asked > 0
                      ? ('ASKED' as const)
                      : toSend
                        ? ('TO_SEND' as const)
                        : ('ON_SITE' as const),
        };
      })
      .sort(
        (a, b) =>
          Number(b.needed !== null) - Number(a.needed !== null) ||
          a.product.name.localeCompare(b.product.name),
      );

    // ---- The four numbers ----
    const panels = material.filter(
      (m) => m.product.category === ProductCategory.PANEL,
    );
    const panelNeeded = panels.reduce((s, m) => s + (m.needed ?? 0), 0);
    const tripViews = trips.map(tripView);
    const open = requests.filter(
      (r) => r.status === TransportRequestStatus.KERKUAR,
    );
    const openViews = open.map(requestView);
    const todayTrips = tripViews.filter(
      (t) => t.day === today && t.status !== TransportStatus.ANULUAR,
    );

    // ---- Kostoja ----
    const cost = ctx.can.seeCost
      ? projectCost(
          (await costTripsOf(this.prisma, [projectId])).get(projectId) ?? [],
          budgets.get(projectId) ?? null,
        )
      : null;

    // ---- Problemet ----
    const problems = tripViews
      .filter(
        (t) =>
          t.receipt === TransportReceipt.ME_VEREJTJE ||
          t.lines.some((l) => (l.damaged ?? 0) > 0),
      )
      .map((t) => {
        const damaged = t.lines.reduce((s, l) => s + (l.damaged ?? 0), 0);
        const missing = t.lines.reduce(
          (s, l) =>
            s + Math.max(0, (l.loaded ?? 0) - (l.received ?? l.loaded ?? 0)),
          0,
        );
        return {
          trip: { id: t.id, number: t.number, day: t.day },
          lines: t.lines
            .filter(
              (l) =>
                (l.damaged ?? 0) > 0 ||
                (l.loaded ?? 0) > (l.received ?? l.loaded ?? 0),
            )
            .map((l) => ({
              lineId: l.id,
              product: l.product,
              damaged: l.damaged ?? 0,
              missing: (l.loaded ?? 0) - (l.received ?? l.loaded ?? 0),
              missingOutcome: l.missingOutcome,
              missingNote: l.missingNote,
              damageStatus: l.damageStatus,
            })),
          damaged,
          missing,
          note: t.receiptNote,
          receivedAt: t.receivedAt,
          photoCount: t.photoCount,
          issue: t.issue,
          carrier: t.carrier,
          claim: t.claim && {
            ...t.claim,
            days: t.claim.openedAt
              ? Math.max(
                  0,
                  Math.round(
                    (Date.parse(`${today}T00:00:00Z`) -
                      Date.parse(
                        `${kosovoDay(new Date(t.claim.openedAt))}T00:00:00Z`,
                      )) /
                      86_400_000,
                  ),
                )
              : 0,
          },
        };
      });

    // Open requests: a return says what it joins.
    const requestsOut = openViews.map((r) => {
      let joinsWith: string | null = null;
      if (r.kind === TransportKind.KTHIM) {
        joinsWith =
          openViews.find((o) => o.kind !== TransportKind.KTHIM)?.number ??
          tripViews.find(
            (t) =>
              t.status === TransportStatus.PLANIFIKUAR &&
              t.kind !== TransportKind.KTHIM,
          )?.number ??
          null;
      }
      return { ...r, joinsWith };
    });

    return {
      project: { id: project.id, title: project.title, code: project.code },
      today,
      can: {
        ask: ctx.can.ask,
        plan: ctx.can.plan,
        load: ctx.can.load,
        editSite: ctx.can.editSite,
        editPacking: ctx.can.editPacking,
        seeCost: ctx.can.seeCost,
      },
      now: this.nowLine(
        site !== null,
        open,
        tripViews,
        problems,
        today,
        await this.phaseStop(open, projectId, today),
      ),
      mountedPanels: await this.mountedPanels(projectId),
      numbers: {
        panels: panels.length
          ? {
              needed: panelNeeded,
              onSite: panels.reduce((s, m) => s + m.onSite - m.damaged, 0),
              pallets: panels.reduce(
                (s, m) =>
                  s +
                  (m.product.packing.piecesPerPallet
                    ? Math.floor(
                        (m.onSite - m.damaged) /
                          m.product.packing.piecesPerPallet,
                      )
                    : 0),
                0,
              ),
              palletsNeeded: panels.reduce(
                (s, m) =>
                  s +
                  (m.product.packing.piecesPerPallet && m.needed
                    ? Math.ceil(m.needed / m.product.packing.piecesPerPallet)
                    : 0),
                0,
              ),
            }
          : null,
        today: todayTrips.map((t) => ({
          id: t.id,
          number: t.number,
          status: t.status,
          window: `${t.windowFrom}–${t.windowTo}`,
          windowFrom: t.windowFrom,
          vehicle: t.vehicle,
          pallets: t.load.pallets,
          what: t.lines
            .map((l) => `${l.quantity} ${l.product.name}`)
            .join(', '),
        })),
        openRequests: open.length,
        openRequestWords: openViews.map((r) =>
          r.kind === TransportKind.KTHIM
            ? `${r.number} kthim`
            : `${r.number} pa plan`,
        ),
        cost: cost && {
          spentCents: cost.spentCents,
          budgetCents: cost.budgetCents,
          leftCents: cost.leftCents,
          extras: cost.extras.length,
          extraCents: cost.extras.reduce((s, e) => s + e.cents, 0),
        },
      },
      material,
      trips: tripViews
        .filter((t) => t.status !== TransportStatus.ANULUAR)
        .map((t) => hideCost(t, ctx.can.seeCost)),
      cancelledTrips: tripViews.filter(
        (t) => t.status === TransportStatus.ANULUAR,
      ).length,
      requests: requestsOut,
      site: site && {
        truckAccess: site.truckAccess,
        unloading: site.unloading,
        liftingNote: site.liftingNote,
        palletPlace: site.palletPlace,
        receiver: site.receiver,
        backupReceiver: site.backupReceiver,
        receivingHours: site.receivingHours,
        maxPalletsOnSite: site.maxPalletsOnSite,
        distanceKm: site.distanceKm,
        note: site.note,
        updatedBy: site.updatedBy,
        updatedAt: site.updatedAt.toISOString(),
      },
      cost: cost && {
        ...cost,
        forecast: await this.forecast(
          openViews,
          projectId,
          site,
          cost.leftCents,
        ),
      },
      problems,
    };
  }

  /**
   * "Mbetet €420 · pas KR-118 rreth €260": what the open delivery requests
   * will likely cost (the vehicle the app proposes, at the route's price,
   * the km rate or its usual price).
   */
  private async forecast(
    open: RequestView[],
    projectId: number,
    site: {
      truckAccess: TransportTruckAccess;
      distanceKm: number | null;
    } | null,
    leftCents: number | null,
  ) {
    const asks = open.filter((r) => r.kind !== TransportKind.KTHIM);
    if (!asks.length) return null;
    const [vehicles, routes] = await Promise.all([
      this.board.activeVehicles(),
      this.prisma.transportRoutePrice.findMany({
        where: { projectId },
        select: { vehicleId: true, priceCents: true },
      }),
    ]);
    const routeOf = new Map(routes.map((x) => [x.vehicleId, x.priceCents]));
    const requests = asks.map((r) => {
      const pick = rankVehicles(
        r.load,
        vehicles,
        site?.truckAccess ?? null,
        r.unloading,
      ).find((x) => x.fit === 'PROPOZIM')?.vehicle;
      const cents = pick
        ? (routeOf.get(pick.id) ??
          kmPrice(pick.ratePerKmCents ?? null, site?.distanceKm ?? null) ??
          pick.priceCents ??
          null)
        : null;
      return { number: r.number, cents, vehicle: pick?.name ?? null };
    });
    const known = requests.filter((x) => x.cents !== null);
    const cents = known.reduce((a, x) => a + (x.cents ?? 0), 0);
    return {
      requests,
      cents,
      afterCents:
        leftCents === null || !known.length ? null : leftCents - cents,
    };
  }

  /** "Hapi tani": what waits, and what happens if it stays so. */
  private nowLine(
    hasSite: boolean,
    open: RequestRow[],
    trips: TripView[],
    problems: {
      trip: { number: string };
      lines: { damageStatus: string | null }[];
    }[],
    today: string,
    stop: { requestId: number; nr: string; day: string } | null,
  ): string | null {
    if (!hasSite) {
      return 'Plotësoni «Objekti: si pranohet materiali». Pa të nuk mund të kërkohet transport.';
    }
    const tomorrow = addCalendarDays(today, 1);
    const unready = trips.find(
      (t) =>
        t.status === TransportStatus.PLANIFIKUAR &&
        t.kind !== TransportKind.KTHIM &&
        t.day <= tomorrow &&
        !t.readyAt,
    );
    if (unready) {
      return `${unready.number} vjen ${unready.day === today ? 'sot' : 'nesër'} ${unready.windowFrom}–${unready.windowTo}: pret «Gati për pranim» nga ${unready.receivers.map((r) => r.fullName).join(', ')}. Pa të kamioni nuk ngarkohet.`;
    }
    const onRoad = trips.find((t) => t.status === TransportStatus.NE_RRUGE);
    if (onRoad) {
      return `${onRoad.number} është në rrugë, pritet ${onRoad.windowFrom}–${onRoad.windowTo}.`;
    }
    const waiting = open
      .filter((r) => r.kind !== TransportKind.KTHIM && r.neededBy)
      .sort((a, b) => a.neededBy!.getTime() - b.neededBy!.getTime())[0];
    if (waiting?.neededBy) {
      const late = dayOf(waiting.neededBy) <= tomorrow;
      const words = loadOf(
        waiting.lines.map((l) => ({
          pallets: l.pallets,
          quantity: l.quantity,
          packing: packingOf(l.product),
        })),
      );
      const halt =
        stop && stop.requestId === waiting.id
          ? ` Pa to, faza ${stop.nr} ndalet ${stop.day <= today ? 'sot' : dayWords(stop.day)}.`
          : '';
      return `kërkesa ${waiting.number} pret planin e Besit. ${words.pallets ? `${words.pallets} paleta ` : ''}duhen në objekt deri ${dayWords(dayOf(waiting.neededBy))}${late ? '. Koha po kalon.' : '.'}${halt}`;
    }
    const problem = problems.find((p) =>
      p.lines.some((l) => l.damageStatus === DamageStatus.REPORTED),
    );
    if (problem) {
      return `${problem.trip.number}: materiali i dëmtuar pret vendimin e stokut.`;
    }
    return null;
  }

  /**
   * What the «Kërko transport» page offers: products with packing, free
   * stock and what the project still needs; the Terreni phases with the
   * proposed dates; the customs releases for this site; the vehicles.
   */
  async catalog(ctx: TransportiContext, projectId: number) {
    if (!ctx.can.view) {
      // The field reporter: the own project only («Kthe material»).
      const member = await this.prisma.terreniMember.count({
        where: { projectId, userId: ctx.user.id },
      });
      if (!ctx.can.receiveOwn || !member) {
        throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
      }
    }
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, title: true, code: true },
    });
    if (!project) throw new NotFoundException('Projekti nuk u gjet');
    const today = kosovoDay(new Date());
    const [products, warehouses, users, site, phases, releases, vehicles] =
      await Promise.all([
        this.prisma.product.findMany({
          where: { archivedAt: null },
          select: { ...productSelect, stockQuantity: true },
          orderBy: { name: 'asc' },
        }),
        this.prisma.warehouse.findMany({
          select: { id: true, name: true },
          orderBy: { name: 'asc' },
        }),
        // The field reporter is the usual receiver (blueprint §7 Terreni).
        this.prisma.user.findMany({
          where: { active: true },
          select: { id: true, fullName: true, kind: true },
          orderBy: { fullName: 'asc' },
        }),
        this.prisma.transportSiteProfile.findUnique({
          where: { projectId },
          include: { receiver: person, backupReceiver: person },
        }),
        this.prisma.terreniPhase.findMany({
          where: {
            projectId,
            status: {
              in: [TerreniPhaseStatus.PLANIFIKUAR, TerreniPhaseStatus.NE_PUNE],
            },
          },
          select: {
            id: true,
            code: true,
            status: true,
            planStart: true,
            planEnd: true,
            templatePhase: {
              select: { nr: true, title: true, shortTitle: true, sort: true },
            },
          },
          orderBy: { templatePhase: { sort: 'asc' } },
        }),
        this.prisma.customsRelease.findMany({
          where: {
            projectId,
            destination: CustomsDestination.SITE,
            status: CustomsReleaseStatus.ACTIVE,
            transportRequests: {
              none: { status: { not: TransportRequestStatus.ANULUAR } },
            },
          },
          select: { ...releaseSelect, product: { select: productSelect } },
          orderBy: { id: 'asc' },
        }),
        this.board.activeVehicles(),
      ]);
    const held = await heldQuantities(
      this.prisma,
      products.map((p) => p.id),
    );
    // "Furnitori vendor → objekt": the suppliers a truck can come from.
    const suppliers = await this.prisma.supplier.findMany({
      where: {
        status: FinanceSupplierStatus.ACTIVE,
        OR: [
          { supplierType: null },
          { supplierType: { not: FinanceSupplierType.TRANSPORT } },
        ],
      },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
    const stillNeeded = await this.stillNeeded(this.prisma, projectId);
    const [pace, permitWarning, now] = await Promise.all([
      this.workPace(projectId, phases),
      this.permitWarning(this.prisma, projectId),
      this.siteNow(projectId, null, today),
    ]);
    return {
      project,
      today,
      permitWarning,
      /** About how many pallets already wait on site (maxPalletsOnSite). */
      palletsOnSite: now.palletsOnSite,
      products: products
        .map((p) => ({
          id: p.id,
          name: p.name,
          sku: p.sku,
          unit: p.unit,
          category: p.category,
          packing: packingOf(p),
          free: freeQuantity(p.stockQuantity, held(p.id)),
          inProject: stillNeeded.has(p.id),
          stillNeeded: stillNeeded.get(p.id) ?? null,
          onSite: pace.left(p.id, p.category),
          perDay: pace.perDay(p.id, p.category),
        }))
        .sort((a, b) => Number(b.inProject) - Number(a.inProject)),
      warehouses,
      suppliers,
      users,
      site: site && {
        truckAccess: site.truckAccess,
        unloading: site.unloading,
        liftingNote: site.liftingNote,
        palletPlace: site.palletPlace,
        receivingHours: site.receivingHours,
        maxPalletsOnSite: site.maxPalletsOnSite,
        distanceKm: site.distanceKm,
        receiver: site.receiver,
        backupReceiver: site.backupReceiver,
      },
      phases: phases.map((p) => {
        const start = p.planStart ? dayOf(p.planStart) : null;
        const out = this.phaseRunsOut(p, products, pace, today);
        return {
          id: p.id,
          code: p.code,
          nr: p.templatePhase.nr,
          title: p.templatePhase.title,
          shortTitle: p.templatePhase.shortTitle,
          status: p.status,
          planStart: start,
          planEnd: p.planEnd ? dayOf(p.planEnd) : null,
          categories: phaseCategories(p.templatePhase.title),
          runsOut: out.day,
          runsOutProduct: out.product,
          proposedDates: out.day
            ? proposedDates(out.day, today)
            : start
              ? [workingDaysAfter(today, 1)]
              : [],
        };
      }),
      releases: releases.map((r) => ({
        id: r.id,
        number: r.number,
        dud: dudOf(r),
        step: r.currentStep,
        /** L2: how many days the goods have stood at the terminal. */
        waitingSince: r.waitingSince.toISOString(),
        quantity: r.quantity,
        product: { ...r.product, packing: packingOf(r.product) },
        neededOn: null as string | null,
      })),
      vehicles: vehicles.map((v) =>
        ctx.can.seeCost ? v : { ...v, priceCents: null, ratePerKmCents: null },
      ),
    };
  }

  /**
   * Rule 5 (proposal: about two weeks): what is usable on site now, and how
   * much the phase that uses a product puts in per working day (its share
   * of the project's material over the phase's planned working days).
   */
  private async workPace(
    projectId: number,
    phases: {
      planStart: Date | null;
      planEnd: Date | null;
      templatePhase: { title: string };
    }[],
  ) {
    const [items, mountedTables, mountedStrings, lines] = await Promise.all([
      this.prisma.projectItem.findMany({
        where: { projectId },
        select: { productId: true, quantity: true },
      }),
      this.prisma.terreniTable.aggregate({
        where: { projectId },
        _sum: { panelsMounted: true },
      }),
      this.prisma.terreniString.aggregate({
        where: { projectId },
        _sum: { panelsMounted: true },
      }),
      this.prisma.transportRequestLine.findMany({
        where: {
          request: {
            projectId,
            status: { not: TransportRequestStatus.ANULUAR },
          },
          receivedQuantity: { not: null },
        },
        select: {
          productId: true,
          receivedQuantity: true,
          damagedQuantity: true,
          request: { select: { kind: true } },
        },
      }),
    ]);
    const onSite = new Map<number, number>();
    for (const l of lines) {
      const good = (l.receivedQuantity ?? 0) - (l.damagedQuantity ?? 0);
      const sign = l.request.kind === TransportKind.KTHIM ? -1 : 1;
      onSite.set(l.productId, (onSite.get(l.productId) ?? 0) + sign * good);
    }
    const need = new Map<number, number>();
    for (const i of items) {
      need.set(i.productId, (need.get(i.productId) ?? 0) + i.quantity);
    }
    const perDay = (productId: number, category: ProductCategory) => {
      const total = need.get(productId);
      if (!total) return null;
      const phase = phases.find(
        (p) =>
          p.planStart &&
          p.planEnd &&
          phaseCategories(p.templatePhase.title).includes(category),
      );
      if (!phase?.planStart || !phase.planEnd) return null;
      let days = 0;
      for (
        let d = dayOf(phase.planStart);
        d <= dayOf(phase.planEnd);
        d = addCalendarDays(d, 1)
      ) {
        if (isWorkingDay(d)) days += 1;
      }
      return days ? total / days : null;
    };
    // Panels already mounted (Terreni: tables + strings) are used, not left.
    const mounted =
      (mountedTables._sum.panelsMounted ?? 0) +
      (mountedStrings._sum.panelsMounted ?? 0);
    let toTake = mounted;
    const left = new Map<number, number>();
    const panelIds = new Set<number>();
    return {
      onSite,
      perDay,
      mounted,
      /** What is on site and not yet used, per product. */
      left: (productId: number, category: ProductCategory) => {
        const cached = left.get(productId);
        if (cached !== undefined) return cached;
        let v = Math.max(0, onSite.get(productId) ?? 0);
        if (category === ProductCategory.PANEL && !panelIds.has(productId)) {
          panelIds.add(productId);
          const take = Math.min(v, toTake);
          toTake -= take;
          v -= take;
        }
        left.set(productId, v);
        return v;
      },
      need,
    };
  }

  /**
   * Rule 5 at «Dërgo kërkesën»: the site's pace, the asked phase's run-out
   * day, and about how many pallets already wait on site (unused material
   * over its packing).
   */
  private async siteNow(
    projectId: number,
    phaseId: number | null,
    today: string,
  ) {
    const [phases, items] = await Promise.all([
      this.prisma.terreniPhase.findMany({
        where: { projectId },
        select: {
          id: true,
          planStart: true,
          planEnd: true,
          templatePhase: { select: { nr: true, title: true } },
        },
      }),
      this.prisma.projectItem.findMany({
        where: { projectId },
        select: {
          product: { select: { id: true, name: true, category: true } },
        },
      }),
    ]);
    const pace = await this.workPace(projectId, phases);
    const asked = phaseId ? phases.find((p) => p.id === phaseId) : undefined;
    let phase: {
      nr: string;
      runsOut: string | null;
      product: string | null;
    } | null = null;
    if (asked) {
      const products = [
        ...new Map(items.map((i) => [i.product.id, i.product])).values(),
      ];
      const out = this.phaseRunsOut(asked, products, pace, today);
      phase = {
        nr: asked.templatePhase.nr,
        runsOut: out.day,
        product: out.product,
      };
    }
    const ids = [...pace.onSite.keys()];
    const packed = ids.length
      ? await this.prisma.product.findMany({
          where: { id: { in: ids } },
          select: { id: true, category: true, ...packingSelect },
        })
      : [];
    let palletsOnSite = 0;
    for (const p of packed) {
      const per = packingOf(p).piecesPerPallet;
      const left = pace.left(p.id, p.category);
      if (per && left > 0) palletsOnSite += Math.ceil(left / per);
    }
    return { pace, phase, palletsOnSite };
  }

  /** Panels mounted so far (Terreni: tables of a ground site + strings of a roof). */
  private async mountedPanels(projectId: number) {
    const [t, st] = await Promise.all([
      this.prisma.terreniTable.aggregate({
        where: { projectId },
        _sum: { panelsMounted: true },
      }),
      this.prisma.terreniString.aggregate({
        where: { projectId },
        _sum: { panelsMounted: true },
      }),
    ]);
    return (t._sum.panelsMounted ?? 0) + (st._sum.panelsMounted ?? 0);
  }

  /**
   * "Hapi tani": the first waiting delivery request with a phase, and the
   * day that phase stops without it (rule 5).
   */
  private async phaseStop(
    open: {
      id: number;
      kind: TransportKind;
      neededBy: Date | null;
      phaseId: number | null;
    }[],
    projectId: number,
    today: string,
  ) {
    const waiting = open
      .filter((r) => r.kind !== TransportKind.KTHIM && r.neededBy)
      .sort((a, b) => a.neededBy!.getTime() - b.neededBy!.getTime())[0];
    if (!waiting?.phaseId) return null;
    const phase = await this.prisma.terreniPhase.findUnique({
      where: { id: waiting.phaseId },
      select: {
        planStart: true,
        planEnd: true,
        templatePhase: { select: { nr: true, title: true } },
      },
    });
    if (!phase) return null;
    const items = await this.prisma.projectItem.findMany({
      where: { projectId },
      select: { product: { select: { id: true, name: true, category: true } } },
    });
    const products = [
      ...new Map(items.map((i) => [i.product.id, i.product])).values(),
    ];
    const pace = await this.workPace(projectId, [phase]);
    const out = this.phaseRunsOut(phase, products, pace, today);
    return out.day
      ? { requestId: waiting.id, nr: phase.templatePhase.nr, day: out.day }
      : null;
  }

  /**
   * Rule 5 for the Terreni phase card: per phase, the day it runs out and
   * the day the material must be on site (two working days before), the
   * same days the request page proposes.
   */
  async phasesRunOut(
    projectId: number,
    phases: {
      id: number;
      planStart: Date | null;
      planEnd: Date | null;
      templatePhase: { title: string };
    }[],
    today: string,
  ) {
    const items = await this.prisma.projectItem.findMany({
      where: { projectId },
      select: { product: { select: { id: true, name: true, category: true } } },
    });
    const products = [
      ...new Map(items.map((i) => [i.product.id, i.product])).values(),
    ];
    const pace = await this.workPace(projectId, phases);
    return new Map(
      phases.map((p) => {
        const out = this.phaseRunsOut(p, products, pace, today);
        return [
          p.id,
          {
            runsOut: out.day,
            neededBy: out.day ? workingDaysBefore(out.day, 2) : null,
          },
        ];
      }),
    );
  }

  /**
   * Rule 5: the day a phase runs out of its material (the earliest of its
   * products), and which product that is.
   */
  private phaseRunsOut(
    phase: { planStart: Date | null; templatePhase: { title: string } },
    products: { id: number; name: string; category: ProductCategory }[],
    pace: Awaited<ReturnType<TransportiService['workPace']>>,
    today: string,
  ): { day: string | null; product: string | null } {
    const start = phase.planStart ? dayOf(phase.planStart) : null;
    const cats = phaseCategories(phase.templatePhase.title);
    let best: { day: string; product: string } | null = null;
    for (const p of products) {
      if (!cats.includes(p.category) || !pace.need.has(p.id)) continue;
      const day = runsOutDay({
        start,
        today,
        left: pace.left(p.id, p.category),
        perDay: pace.perDay(p.id, p.category),
      });
      if (day && (!best || day < best.day)) best = { day, product: p.name };
    }
    if (best) return best;
    return { day: start && start > today ? start : null, product: null };
  }

  /**
   * Leja dhe kyçja: a delivery to a ground site before M2 «Lejohet
   * ndërtimi» gets a warning. Only where the project has an M2 step.
   */
  private async permitWarning(db: Tx, projectId: number) {
    const m2 = await db.terreniPermitStep.findUnique({
      where: { projectId_code: { projectId, code: PERMIT_BUILD_STEP } },
      select: { status: true },
    });
    if (!m2 || m2.status === TerreniPermitStatus.KRYER) return null;
    return 'Leja: M2 «Lejohet ndërtimi» ende nuk është kryer. Materiali mund të dërgohet, por punimet në tokë nuk fillojnë pa të.';
  }

  // ---------- Objekti: si pranohet materiali ----------

  async saveSite(
    ctx: TransportiContext,
    projectId: number,
    dto: SiteProfileDto,
  ) {
    if (!ctx.can.editSite) throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true },
    });
    if (!project) throw new NotFoundException('Projekti nuk u gjet');
    const ids = [dto.receiverId, dto.backupReceiverId].filter(
      (v): v is number => typeof v === 'number',
    );
    const found = await this.prisma.user.count({
      where: { id: { in: ids }, active: true },
    });
    if (found !== new Set(ids).size) {
      throw new BadRequestException('Marrësi duhet të jetë përdorues aktiv.');
    }
    const data = {
      truckAccess: dto.truckAccess,
      unloading: dto.unloading,
      liftingNote: trimToNull(dto.liftingNote) ?? null,
      palletPlace: dto.palletPlace.trim(),
      receiverId: dto.receiverId,
      backupReceiverId:
        dto.backupReceiverId && dto.backupReceiverId !== dto.receiverId
          ? dto.backupReceiverId
          : null,
      receivingHours: dto.receivingHours.trim(),
      maxPalletsOnSite: dto.maxPalletsOnSite ?? null,
      distanceKm: dto.distanceKm ?? null,
      note: trimToNull(dto.note) ?? null,
      updatedById: ctx.user.id,
    };
    await this.prisma.transportSiteProfile.upsert({
      where: { projectId },
      create: { projectId, ...data },
      update: data,
    });
    return { ok: true };
  }

  // ---------- Packing ----------

  async setPacking(ctx: TransportiContext, productId: number, dto: PackingDto) {
    if (!ctx.can.editPacking) {
      throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
    }
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { id: true },
    });
    if (!product) throw new NotFoundException('Produkti nuk u gjet');
    await this.prisma.product.update({
      where: { id: productId },
      data: {
        piecesPerPallet: dto.piecesPerPallet,
        palletWeightKg: dto.palletWeightKg,
        palletStackable: dto.palletStackable,
        ...(dto.handling !== undefined
          ? {
              transportHandling: dto.handling
                .map((l) => l.trim())
                .filter(Boolean),
            }
          : {}),
        ...(dto.manualUrl !== undefined
          ? { handlingManualUrl: trimToNull(dto.manualUrl) ?? null }
          : {}),
      },
    });
    return { ok: true };
  }

  // ---------- 1 · Ask ----------

  async ask(ctx: TransportiContext, projectId: number, dto: CreateRequestDto) {
    if (!ctx.can.ask) throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
    if (dto.clientKey) {
      const again = await this.prisma.transportRequest.findUnique({
        where: { clientKey: dto.clientKey },
        include: requestInclude,
      });
      if (again) return { request: requestView(again), warnings: [] };
    }
    const customs = dto.kind === TransportKind.DIREKT_NGA_DOGANA;
    const supplierId = customs ? null : (dto.fromSupplierId ?? null);
    const today = kosovoDay(new Date());

    const created = await this.prisma.$transaction(async (tx) => {
      if (supplierId) {
        const supplier = await tx.supplier.findUnique({
          where: { id: supplierId },
          select: { id: true },
        });
        if (!supplier) throw new BadRequestException('Furnitori nuk u gjet.');
      }
      const project = await tx.project.findUnique({
        where: { id: projectId },
        select: { id: true, title: true },
      });
      if (!project) throw new NotFoundException('Projekti nuk u gjet');
      const site = await tx.transportSiteProfile.findUnique({
        where: { projectId },
      });
      if (!customs && !supplierId && dto.fromWarehouseId) {
        const w = await tx.warehouse.findUnique({
          where: { id: dto.fromWarehouseId },
          select: { id: true },
        });
        if (!w) throw new BadRequestException('Depoja nuk ekziston.');
      }
      if (dto.phaseId) {
        const phase = await tx.terreniPhase.findFirst({
          where: { id: dto.phaseId, projectId },
          select: { id: true },
        });
        if (!phase)
          throw new BadRequestException('Faza nuk është e këtij projekti.');
      }
      const receiverId = dto.receiverId ?? site?.receiverId;
      if (receiverId === undefined) {
        throw new BadRequestException('Zgjidhni marrësin në objekt.');
      }
      const receiver = await tx.user.findFirst({
        where: { id: receiverId, active: true },
        select: { id: true },
      });
      if (!receiver) {
        throw new BadRequestException('Marrësi duhet të jetë përdorues aktiv.');
      }

      // Straight from customs: the release is the line; nothing is
      // reserved in the depot (the goods are not there).
      let release: { id: number; productId: number; quantity: number } | null =
        null;
      if (customs) {
        const r = await tx.customsRelease.findUnique({
          where: { id: dto.customsReleaseId! },
          select: {
            ...releaseSelect,
            transportRequests: {
              where: { status: { not: TransportRequestStatus.ANULUAR } },
              select: { id: true },
            },
          },
        });
        if (
          !r ||
          r.projectId !== projectId ||
          r.destination !== CustomsDestination.SITE ||
          r.status !== CustomsReleaseStatus.ACTIVE
        ) {
          throw new BadRequestException(
            'Zhdoganimi nuk është për këtë objekt ose nuk është më aktiv.',
          );
        }
        if (r.transportRequests.length) {
          throw new ConflictException(
            'Ky zhdoganim ka tashmë një kërkesë transporti.',
          );
        }
        release = { id: r.id, productId: r.productId, quantity: r.quantity };
      }
      const asked = release
        ? [
            {
              productId: release.productId,
              pallets: null,
              quantity: release.quantity,
            },
          ]
        : dto.lines;
      const productIds = [...new Set(asked.map((l) => l.productId))];
      if (productIds.length !== asked.length) {
        throw new BadRequestException('Çdo material vetëm një herë.');
      }

      // Under the lock: nobody reserves the same pieces meanwhile.
      await this.ledger.lock(tx, productIds);
      const products = await tx.product.findMany({
        where: { id: { in: productIds } },
        select: { ...productSelect, stockQuantity: true, archivedAt: true },
      });
      const held = await heldQuantities(tx, productIds);
      const missing = productIds.find(
        (id) => !products.some((p) => p.id === id),
      );
      if (missing !== undefined) {
        throw new BadRequestException(`Produkti ${missing} nuk ekziston.`);
      }
      const archived = products.find((p) => p.archivedAt !== null);
      if (archived && !customs && !supplierId) {
        throw new BadRequestException(
          `${archived.name} është arkivuar dhe nuk mund të kërkohet.`,
        );
      }
      const stillNeeded = await this.stillNeeded(tx, projectId);
      // Rule 5 on the server too: what waits on site, the phase's pace, and
      // the day the phase runs out.
      const { pace, phase, palletsOnSite } = await this.siteNow(
        projectId,
        dto.phaseId ?? null,
        today,
      );
      const lines = asked.map((l) => {
        const p = products.find((x) => x.id === l.productId)!;
        const packing = packingOf(p);
        const pallets = l.pallets ?? null;
        const fromPallets = pallets ? piecesOf(pallets, packing) : null;
        if (pallets && fromPallets === null) {
          throw new BadRequestException(
            `${p.name}: paketimi nuk dihet, kërkojeni në copë.`,
          );
        }
        return {
          productId: p.id,
          productName: p.name,
          pallets,
          quantity: fromPallets ?? l.quantity,
          packing,
          stillNeeded: stillNeeded.get(p.id) ?? null,
          // Customs or supplier goods are not in the depot: no free check.
          free:
            customs || supplierId
              ? Number.MAX_SAFE_INTEGER
              : freeQuantity(p.stockQuantity, held(p.id)),
          onSite: pace.left(p.id, p.category),
          perDay: pace.perDay(p.id, p.category),
        };
      });
      const warnings = checkRequest({
        lines,
        neededBy: dto.neededBy,
        today,
        site: site && { maxPalletsOnSite: site.maxPalletsOnSite },
        palletsOnSite,
        phase,
      });
      const blocking = warnings.find((w) => w.blocks);
      if (blocking) {
        if (blocking.key === 'NOT_ENOUGH_FREE') {
          throw new ConflictException(blocking.text);
        }
        throw new BadRequestException(blocking.text);
      }

      const number = await this.nextNumber(tx, 'KR');
      const request = await tx.transportRequest.create({
        data: {
          number,
          kind: customs
            ? TransportKind.DIREKT_NGA_DOGANA
            : TransportKind.DOREZIM_NE_OBJEKT,
          projectId,
          fromWarehouseId:
            customs || supplierId ? null : (dto.fromWarehouseId ?? null),
          fromSupplierId: supplierId,
          customsReleaseId: release?.id ?? null,
          phaseId: dto.phaseId ?? null,
          neededBy: toDay(dto.neededBy),
          unloading: dto.unloading ?? site!.unloading,
          receiverId,
          note: trimToNull(dto.note) ?? null,
          requestedById: ctx.user.id,
          clientKey: dto.clientKey ?? null,
          lines: {
            create: lines.map((l) => ({
              productId: l.productId,
              pallets: l.pallets,
              quantity: l.quantity,
            })),
          },
        },
        include: requestInclude,
      });
      const load = loadOf(lines);
      await this.notifications.notifyStockManagers(
        tx,
        {
          type: 'TRANSPORT_REQUEST_NEW',
          title: `${number} pret planin: ${project.title}`,
          body: `${customs ? 'Direkt nga dogana · ' : ''}${load.pallets ? `${load.pallets} paleta · ` : ''}duhet deri ${dayWords(dto.neededBy)} · kërkoi ${ctx.user.fullName}`,
          link: planPath(request.id),
        },
        ctx.user.id,
      );
      return { request, warnings };
    }, TRANSPORTI_TX);

    return {
      request: requestView(created.request),
      warnings: created.warnings,
    };
  }

  /**
   * "Kthe material": leftovers, broken pieces or empty pallets back to a
   * depot. Nothing is reserved; the stock comes in when the depot counts it.
   */
  async askReturn(ctx: TransportiContext, projectId: number, dto: ReturnDto) {
    // The field reporter asks for a return from the own project (Main, KR-120).
    const ownField =
      ctx.can.receiveOwn &&
      (await this.prisma.terreniMember.count({
        where: { projectId, userId: ctx.user.id },
      })) > 0;
    if (!ctx.can.ask && !ownField) {
      throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
    }
    if (!dto.lines.length && !dto.emptyPallets) {
      throw new BadRequestException('Shkruani çka kthehet.');
    }
    if (dto.clientKey) {
      const again = await this.prisma.transportRequest.findUnique({
        where: { clientKey: dto.clientKey },
        include: requestInclude,
      });
      if (again) return requestView(again);
    }
    const keys = dto.lines.map((l) => `${l.productId}:${l.condition}`);
    if (new Set(keys).size !== keys.length) {
      throw new BadRequestException(
        'Çdo material me gjendjen e tij vetëm një herë.',
      );
    }
    const created = await this.prisma.$transaction(async (tx) => {
      const project = await tx.project.findUnique({
        where: { id: projectId },
        select: { id: true, title: true },
      });
      if (!project) throw new NotFoundException('Projekti nuk u gjet');
      const warehouse = await tx.warehouse.findUnique({
        where: { id: dto.toWarehouseId },
        select: { id: true },
      });
      if (!warehouse) throw new BadRequestException('Depoja nuk ekziston.');
      const productIds = [...new Set(dto.lines.map((l) => l.productId))];
      const found = await tx.product.count({
        where: { id: { in: productIds } },
      });
      if (found !== productIds.length) {
        throw new BadRequestException('Një produkt nuk ekziston.');
      }
      const site = await tx.transportSiteProfile.findUnique({
        where: { projectId },
        select: { receiverId: true, unloading: true },
      });
      const number = await this.nextNumber(tx, 'KR');
      const request = await tx.transportRequest.create({
        data: {
          number,
          kind: TransportKind.KTHIM,
          projectId,
          toWarehouseId: dto.toWarehouseId,
          neededBy: dto.neededBy ? toDay(dto.neededBy) : null,
          unloading: site?.unloading ?? TransportUnloading.DORE,
          // Who hands it over on site.
          receiverId: site?.receiverId ?? ctx.user.id,
          emptyPallets: dto.emptyPallets ?? null,
          note: trimToNull(dto.note) ?? null,
          requestedById: ctx.user.id,
          clientKey: dto.clientKey ?? null,
          lines: {
            create: dto.lines.map((l) => ({
              productId: l.productId,
              quantity: l.quantity,
              condition: l.condition,
            })),
          },
        },
        include: requestInclude,
      });
      await this.notifications.notifyStockManagers(
        tx,
        {
          type: 'TRANSPORT_RETURN_NEW',
          title: `${number}: kthim nga ${project.title}`,
          body: `${dto.neededBy ? `deri ${dayWords(dto.neededBy)}` : 'Pa afat'} · kërkoi ${ctx.user.fullName}`,
          link: BOARD_LINK,
        },
        ctx.user.id,
      );
      return request;
    }, TRANSPORTI_TX);
    return requestView(created);
  }

  /** Per product: what the project's list needs minus what is asked, on the road or on site. */
  private async stillNeeded(tx: Tx, projectId: number) {
    const [items, lines, stock] = await Promise.all([
      tx.projectItem.findMany({
        where: { projectId },
        select: { productId: true, quantity: true },
      }),
      tx.transportRequestLine.findMany({
        where: {
          request: {
            projectId,
            status: { not: TransportRequestStatus.ANULUAR },
            kind: { not: TransportKind.KTHIM },
          },
        },
        select: {
          productId: true,
          quantity: true,
          loadedQuantity: true,
          receivedQuantity: true,
          damagedQuantity: true,
          missingOutcome: true,
        },
      }),
      tx.stockRequest.findMany({
        where: {
          projectId,
          status: {
            in: [
              StockRequestStatus.PENDING,
              StockRequestStatus.APPROVED,
              StockRequestStatus.ISSUED,
            ],
          },
        },
        select: { productId: true, quantity: true },
      }),
    ]);
    const left = new Map<number, number>();
    for (const i of items) {
      left.set(i.productId, (left.get(i.productId) ?? 0) + i.quantity);
    }
    const take = (productId: number, n: number) => {
      if (left.has(productId)) left.set(productId, left.get(productId)! - n);
    };
    for (const l of lines) {
      // Broken or missing pieces still have to come.
      // Missing pieces still "në rrugë" are coming; lost ones are not.
      const arrived =
        l.missingOutcome === TransportMissingOutcome.HUMBEN
          ? (l.receivedQuantity ?? l.loadedQuantity)
          : l.loadedQuantity;
      const counted =
        l.loadedQuantity === null
          ? l.quantity
          : (arrived ?? 0) - (l.damagedQuantity ?? 0);
      take(l.productId, counted);
    }
    for (const s of stock) take(s.productId, s.quantity);
    return left;
  }

  async cancelRequest(ctx: TransportiContext, id: number, reason: string) {
    await this.prisma.$transaction(async (tx) => {
      const request = await tx.transportRequest.findUnique({
        where: { id },
        select: {
          id: true,
          number: true,
          status: true,
          projectId: true,
          requestedById: true,
        },
      });
      if (!request) throw new NotFoundException('Kërkesa nuk u gjet');
      if (!ctx.can.plan && request.requestedById !== ctx.user.id) {
        throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
      }
      // Only while it waits; a planned one goes off its trip first.
      const { count } = await tx.transportRequest.updateMany({
        where: { id, status: TransportRequestStatus.KERKUAR },
        data: {
          status: TransportRequestStatus.ANULUAR,
          cancelledAt: new Date(),
          cancelledById: ctx.user.id,
          cancelReason: reason.trim(),
        },
      });
      if (count === 0) {
        throw new BadRequestException(
          'Vetëm një kërkesë që pret planin mund të anulohet. Anuloni transportin e saj më parë.',
        );
      }
      await this.notifications.notifyStockManagers(
        tx,
        {
          type: 'TRANSPORT_REQUEST_CANCELLED',
          title: `${request.number} u anulua`,
          body: reason.trim(),
          link: tabLink(request.projectId),
        },
        ctx.user.id,
      );
    }, TRANSPORTI_TX);
    return { ok: true };
  }

  // ---------- 2 · Plan ----------

  async plan(ctx: TransportiContext, dto: PlanDto) {
    if (!ctx.can.plan) throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
    const today = kosovoDay(new Date());
    if (dto.day < today) {
      throw new BadRequestException('Dita e transportit ka kaluar.');
    }
    if (dto.windowFrom >= dto.windowTo) {
      throw new BadRequestException(
        'Ora e fillimit duhet para orës së fundit.',
      );
    }
    if (dto.loadAt && dto.loadAt > dto.windowFrom) {
      throw new BadRequestException(
        'Ngarkimi në depo duhet para shkarkimit në objekt.',
      );
    }
    craneCheck(dto);
    const ids = [...new Set(dto.requestIds)];
    const tripId = await this.prisma.$transaction(async (tx) => {
      const requests = await tx.transportRequest.findMany({
        where: { id: { in: ids } },
        include: requestInclude,
      });
      if (requests.length !== ids.length) {
        throw new NotFoundException('Kërkesa nuk u gjet');
      }
      if (requests.some((r) => r.status !== TransportRequestStatus.KERKUAR)) {
        throw new BadRequestException('Kërkesa nuk pret më planin.');
      }
      const projectId = requests[0].projectId;
      if (requests.some((r) => r.projectId !== projectId)) {
        throw new BadRequestException(
          'Një transport shkon në një objekt: kërkesat duhet të jenë të të njëjtit projekt.',
        );
      }
      const outgoing = requests.filter((r) => r.kind !== TransportKind.KTHIM);
      const back = requests.filter((r) => r.kind === TransportKind.KTHIM);
      const kinds = new Set(outgoing.map((r) => r.kind));
      if (kinds.size > 1) {
        throw new BadRequestException(
          'Një transport vjen ose nga depoja ose nga dogana, jo nga të dyja.',
        );
      }
      const kind = outgoing[0]?.kind ?? TransportKind.KTHIM;
      const releases = outgoing
        .map((r) => r.customsReleaseId)
        .filter((x): x is number => x !== null);
      if (releases.length > 1) {
        throw new BadRequestException(
          'Një transport nga dogana mbart një zhdoganim.',
        );
      }
      if (new Set(outgoing.map((r) => r.fromSupplierId ?? 0)).size > 1) {
        throw new BadRequestException(
          'Një kamion niset ose nga depoja, ose nga një furnitor.',
        );
      }
      // Kind 5 (§7): a return goes with its photo and quantities.
      const noPhoto = back.find(
        (r) => r.lines.length > 0 && r._count.photos === 0,
      );
      if (noPhoto) {
        throw new BadRequestException(`${noPhoto.number}: ${RETURN_PHOTO}`);
      }
      // Rule 3: no truck leaves for a site that cannot unload.
      const site = await tx.transportSiteProfile.findUnique({
        where: { projectId },
      });
      if (!site && outgoing.length) {
        throw new BadRequestException(
          'Objekti nuk ka «si pranohet materiali». Pa të asnjë kamion nuk niset.',
        );
      }
      let vehicleName = dto.vehicle?.trim() ?? '';
      let { carrier, carrierSupplierId } = dto.vehicleId
        ? {
            carrier: null as string | null,
            carrierSupplierId: null as number | null,
          }
        : await carrierFurnitor(
            tx,
            dto.carrierSupplierId ?? null,
            trimToNull(dto.carrier) ?? null,
          );
      let price = dto.priceCents ?? null;
      const distanceKm = dto.distanceKm ?? site?.distanceKm ?? null;
      if (dto.vehicleId) {
        const v = await tx.transportVehicle.findUnique({
          where: { id: dto.vehicleId },
        });
        if (!v || !v.active)
          throw new BadRequestException('Automjeti nuk është në listë.');
        vehicleName = v.name;
        carrier = v.carrier;
        carrierSupplierId = v.carrierSupplierId;
        // Rule 3 (Plani): not too small, gets into the site, and a crane
        // where the site cannot unload.
        const load = [...outgoing, ...back]
          .map((r) => requestView(r).load)
          .reduce(
            (a, b) => ({
              pallets: a.pallets + b.pallets,
              places: a.places + b.places,
              kg: a.kg + b.kg,
              incomplete: a.incomplete || b.incomplete,
            }),
            { pallets: 0, places: 0, kg: 0, incomplete: false },
          );
        const [fit] = rankVehicles(
          load,
          [v],
          site?.truckAccess ?? null,
          outgoing[0]?.unloading ?? null,
        );
        if (
          fit.fit === 'NUK_MJAFTON' ||
          fit.fit === 'NUK_HYN' ||
          fit.fit === 'PA_VINC'
        ) {
          throw new BadRequestException(`${v.name}: ${fit.why}`);
        }
        const route = projectId
          ? await tx.transportRoutePrice.findUnique({
              where: {
                vehicleId_projectId: { vehicleId: v.id, projectId },
              },
              select: { priceCents: true },
            })
          : null;
        price ??=
          route?.priceCents ??
          kmPrice(v.ratePerKmCents, distanceKm) ??
          v.priceCents;
      }
      const number = await this.nextNumber(tx, 'TR');
      const deliveryNote = await this.nextNumber(tx, 'FD');
      const trip = await tx.transport.create({
        data: {
          number,
          deliveryNote,
          kind,
          projectId,
          fromWarehouseId: outgoing[0]?.fromWarehouse?.id ?? null,
          fromSupplierId: outgoing[0]?.fromSupplierId ?? null,
          toWarehouseId:
            kind === TransportKind.KTHIM
              ? (back[0]?.toWarehouse?.id ?? null)
              : null,
          customsReleaseId: releases[0] ?? null,
          day: toDay(dto.day),
          loadAt: dto.loadAt ?? null,
          windowFrom: dto.windowFrom,
          windowTo: dto.windowTo,
          craneFrom: dto.craneFrom ?? null,
          craneTo: dto.craneTo ?? null,
          distanceKm,
          vehicleId: dto.vehicleId ?? null,
          vehicle: vehicleName,
          carrier,
          carrierSupplierId,
          priceCents: price,
          driverName: trimToNull(dto.driverName) ?? null,
          plate: trimToNull(dto.plate) ?? null,
          note: trimToNull(dto.note) ?? null,
          plannedById: ctx.user.id,
        },
      });
      // Only those still waiting: a concurrent plan of the same request loses.
      const { count } = await tx.transportRequest.updateMany({
        where: { id: { in: ids }, status: TransportRequestStatus.KERKUAR },
        data: {
          status: TransportRequestStatus.PLANIFIKUAR,
          transportId: trip.id,
        },
      });
      if (count !== ids.length) {
        throw new ConflictException(
          'Kërkesa u planifikua sapo nga dikush tjetër.',
        );
      }
      // A return's photos («Kthe material») go with it to the trip.
      await tx.transportPhoto.updateMany({
        where: { requestId: { in: ids } },
        data: { transportId: trip.id },
      });
      const people = new Set<number>();
      for (const r of requests) {
        people.add(r.requestedBy.id);
        people.add(r.receiver.id);
      }
      people.delete(ctx.user.id);
      await this.notifications.notify(tx, [...people], {
        type: 'TRANSPORT_PLANNED',
        title: `${number} vjen ${dayWords(dto.day)} ${dto.windowFrom}–${dto.windowTo}`,
        body: `${requests.map((r) => r.number).join(', ')} · ${vehicleName}`,
        link: tabLink(projectId),
      });
      return trip.id;
    }, TRANSPORTI_TX);
    return this.trip(ctx, tripId);
  }

  /** «Bashko kthimin»: a return rides on a trip already planned to its site. */
  async joinTrip(
    ctx: TransportiContext,
    requestId: number,
    transportId: number,
  ) {
    if (!ctx.can.plan) throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
    await this.prisma.$transaction(async (tx) => {
      const request = await tx.transportRequest.findUnique({
        where: { id: requestId },
        select: {
          id: true,
          number: true,
          kind: true,
          status: true,
          projectId: true,
          fromSupplierId: true,
          _count: { select: { lines: true, photos: true } },
        },
      });
      if (!request) throw new NotFoundException('Kërkesa nuk u gjet');
      if (
        request.kind === TransportKind.KTHIM &&
        request._count.lines > 0 &&
        request._count.photos === 0
      ) {
        throw new BadRequestException(RETURN_PHOTO);
      }
      const trip = await tx.transport.findUnique({
        where: { id: transportId },
        select: {
          id: true,
          number: true,
          status: true,
          projectId: true,
          kind: true,
          fromSupplierId: true,
        },
      });
      if (!trip) throw new NotFoundException('Transporti nuk u gjet');
      if (
        request.kind !== TransportKind.KTHIM &&
        (request.fromSupplierId ?? null) !== (trip.fromSupplierId ?? null)
      ) {
        throw new BadRequestException(
          'Një kamion niset ose nga depoja, ose nga një furnitor.',
        );
      }
      const shared = request.kind !== TransportKind.KTHIM;
      if (shared) {
        // Step 6: one truck for two projects, its cost split by pallets.
        if (
          request.kind !== TransportKind.DOREZIM_NE_OBJEKT ||
          trip.kind !== TransportKind.DOREZIM_NE_OBJEKT
        ) {
          throw new BadRequestException(
            'Bashkohen vetëm dërgesat nga depoja, ose një kthim.',
          );
        }
      } else if (trip.projectId !== request.projectId) {
        throw new BadRequestException('Transporti shkon në një objekt tjetër.');
      }
      if (trip.status !== TransportStatus.PLANIFIKUAR) {
        throw new BadRequestException(
          'Bashkohet vetëm te një transport që ende s’është nisur.',
        );
      }
      const { count } = await tx.transportRequest.updateMany({
        where: { id: requestId, status: TransportRequestStatus.KERKUAR },
        data: { status: TransportRequestStatus.PLANIFIKUAR, transportId },
      });
      if (count === 0)
        throw new ConflictException('Kërkesa nuk pret më planin.');
      await tx.transportPhoto.updateMany({
        where: { requestId },
        data: { transportId },
      });
      if (shared && trip.projectId !== request.projectId) {
        // A second site: it too must say «Gati për pranim».
        await tx.transport.update({
          where: { id: transportId },
          data: { readyAt: null, readyById: null, readyNote: null },
        });
      }
    }, TRANSPORTI_TX);
    return this.trip(ctx, transportId);
  }

  async cancelTrip(ctx: TransportiContext, id: number, reason: string) {
    if (!ctx.can.plan) throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
    await this.prisma.$transaction(async (tx) => {
      const trip = await this.getTrip(tx, id);
      const { count } = await tx.transport.updateMany({
        where: { id, status: TransportStatus.PLANIFIKUAR },
        data: {
          status: TransportStatus.ANULUAR,
          cancelledAt: new Date(),
          cancelledById: ctx.user.id,
          cancelReason: reason.trim(),
        },
      });
      if (count === 0) {
        throw new BadRequestException(
          'Vetëm një transport që nuk është ngarkuar mund të anulohet.',
        );
      }
      // Its requests wait for a new plan; the stock stays reserved.
      await tx.transportRequest.updateMany({
        where: { transportId: id, status: TransportRequestStatus.PLANIFIKUAR },
        data: { status: TransportRequestStatus.KERKUAR, transportId: null },
      });
      const people = await tripReceivers(tx, trip);
      people.delete(ctx.user.id);
      await this.notifications.notify(tx, [...people], {
        type: 'TRANSPORT_CANCELLED',
        title: `${trip.number} u anulua`,
        body: `${reason.trim()} · Kërkesat presin një plan të ri.`,
        link: trip.projectId ? tabLink(trip.projectId) : null,
      });
    }, TRANSPORTI_TX);
    return { ok: true };
  }

  // ---------- One trip (the phone screens, the trip's page) ----------

  private async getTrip(tx: Tx, id: number) {
    const trip = await tx.transport.findUnique({
      where: { id },
      include: tripInclude,
    });
    if (!trip) throw new NotFoundException('Transporti nuk u gjet');
    return trip;
  }

  async trip(ctx: TransportiContext, id: number) {
    const trip = await this.getTrip(this.prisma, id);
    const site = trip.projectId
      ? await this.prisma.transportSiteProfile.findUnique({
          where: { projectId: trip.projectId },
          include: { receiver: contact, backupReceiver: contact },
        })
      : null;
    const view = tripView(trip);
    const receive = await canReceiveTrip(this.prisma, ctx, trip);
    // A field reporter opens only the trips to the own site (§8).
    if (!ctx.can.view && !receive) {
      throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
    }
    const isReturn = trip.kind === TransportKind.KTHIM;
    const depot = isDepotKind(trip.kind);
    const proposal = proposeVehicle(
      view.load,
      site?.truckAccess ?? null,
      view.lines.length
        ? (trip.requests[0]?.unloading ?? site?.unloading ?? null)
        : null,
    );
    const open = trip.status === TransportStatus.PLANIFIKUAR;
    return {
      ...hideCost(view, ctx.can.seeCost),
      driverSignatureImage: trip.driverSignatureImage,
      receiverSignatureImage: trip.receiverSignatureImage,
      photos: await this.photos.list(id),
      proposal,
      site: site && {
        truckAccess: site.truckAccess,
        unloading: site.unloading,
        liftingNote: site.liftingNote,
        palletPlace: site.palletPlace,
        receivingHours: site.receivingHours,
        receiver: site.receiver,
        backupReceiver: site.backupReceiver,
      },
      today: kosovoDay(new Date()),
      can: {
        ready: open && !isReturn && !depot && (receive || ctx.can.plan),
        // A return is loaded on site by its people; the rest at the depot.
        load:
          open &&
          !view.waitsCustoms &&
          (isReturn ? receive || ctx.can.load : ctx.can.load),
        receive:
          trip.status === TransportStatus.NE_RRUGE &&
          !trip.bouncedAt &&
          (isReturn || depot ? ctx.can.load : receive),
        /** «E kthyer»: at the site, the truck cannot unload. */
        bounce:
          trip.status === TransportStatus.NE_RRUGE &&
          !trip.bouncedAt &&
          !isReturn &&
          !depot &&
          (receive || ctx.can.plan),
        /** Besi: another day for a held, bounced or planned trip. */
        reschedule:
          ctx.can.plan &&
          (open ||
            (trip.status === TransportStatus.NE_RRUGE && !!trip.bouncedAt)),
        settleMissing:
          ctx.can.plan &&
          view.lines.some((l) => l.missing > 0 && l.missingOutcome === null),
        receiveReturn:
          !isReturn &&
          view.returnWaiting &&
          ctx.can.load &&
          trip.status === TransportStatus.DOREZUAR,
        cancel: open && ctx.can.plan,
        close:
          trip.status === TransportStatus.DOREZUAR &&
          !view.returnWaiting &&
          ctx.can.plan,
        closeClaim:
          trip.claimStatus === TransportClaimStatus.HAPUR && ctx.can.plan,
        seeCost: ctx.can.seeCost,
      },
    };
  }

  // ---------- 3 · The day before ----------

  async ready(ctx: TransportiContext, id: number, dto: ReadyDto) {
    await this.prisma.$transaction(async (tx) => {
      const trip = await this.getTrip(tx, id);
      const receiver = await canReceiveTrip(tx, ctx, trip);
      if (!receiver && !ctx.can.plan) {
        throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
      }
      if (trip.status !== TransportStatus.PLANIFIKUAR) {
        throw new BadRequestException('Transporti nuk pret më pranimin.');
      }
      if (trip.readyAt) return;
      if (isDepotKind(trip.kind)) return;
      await tx.transport.update({
        where: { id },
        data: {
          readyAt: new Date(),
          readyById: ctx.user.id,
          readyNote: trimToNull(dto.note) ?? null,
          // «E mbajtur» ends with the answer (or Besi's call).
          heldAt: null,
          heldReason: null,
        },
      });
      await this.notifications.notifyStockManagers(
        tx,
        {
          type: 'TRANSPORT_READY',
          title: `${trip.number}: objekti është gati për pranim`,
          body: `${trip.project?.title ?? ''} · ${ctx.user.fullName}`,
          link: loadPath(id),
        },
        ctx.user.id,
      );
    }, TRANSPORTI_TX);
    return this.trip(ctx, id);
  }

  /**
   * A "Direkt nga dogana" trip moves its customs release on: loaded is
   * step 5 done (the release waits for receipt, step 6); received is step 6
   * done and the release is completed with what arrived in good condition.
   */
  private async advanceRelease(
    tx: Tx,
    releaseId: number,
    step: 5 | 6,
    userId: number,
    receipt?: { received: number; note: string | null },
  ) {
    const release = await tx.customsRelease.findUnique({
      where: { id: releaseId },
      select: { status: true, currentStep: true },
    });
    if (!release || release.status !== CustomsReleaseStatus.ACTIVE) return;
    const now = new Date();
    await tx.customsReleaseStep.upsert({
      where: { releaseId_step: { releaseId, step } },
      create: { releaseId, step, doneById: userId, doneAt: now },
      update: { doneById: userId, doneAt: now },
    });
    await tx.customsRelease.update({
      where: { id: releaseId },
      data:
        step === 5
          ? { currentStep: 6, waitingSince: now }
          : {
              currentStep: 6,
              status: CustomsReleaseStatus.COMPLETED,
              receivedQuantity: receipt?.received ?? null,
              receiptNote: receipt?.note ?? null,
              closedAt: now,
            },
    });
  }

  // ---------- 4 · Load ----------

  async load(ctx: TransportiContext, id: number, dto: LoadDto) {
    await this.prisma.$transaction(async (tx) => {
      const first = await this.getTrip(tx, id);
      const isReturn = first.kind === TransportKind.KTHIM;
      const may = isReturn
        ? ctx.can.load || (await canReceiveTrip(tx, ctx, first))
        : ctx.can.load;
      if (!may) throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
      const outgoing = first.requests.filter((r) =>
        isReturn ? true : r.kind !== TransportKind.KTHIM,
      );
      const productIds = outgoing.flatMap((r) =>
        r.lines.map((l) => l.product.id),
      );
      if (isDepotKind(first.kind)) {
        await this.loadDepot(tx, ctx, first, dto);
        return;
      }
      await this.ledger.lock(tx, productIds);
      const trip = await this.getTrip(tx, id);
      const view = tripView(trip);
      if (trip.status !== TransportStatus.PLANIFIKUAR) {
        throw new BadRequestException('Transporti nuk pret ngarkimin.');
      }
      if (view.waitsCustoms) {
        throw new BadRequestException(
          `Malli pret zhdoganimin (${view.customsRelease?.number}). Shënojeni te Stoku → Doganor para ngarkimit.`,
        );
      }
      if (!isReturn && !trip.readyAt) {
        throw new BadRequestException(
          'Marrësi ende nuk ka thënë «Gati për pranim». Telefonojeni dhe shënojeni para ngarkimit.',
        );
      }
      // L2 step 4: the loader takes two photos, every time.
      const needs = isReturn
        ? [TransportPhotoKind.KTHIM, TransportPhotoKind.RRIPAT]
        : [TransportPhotoKind.NGARKESA, TransportPhotoKind.RRIPAT];
      const lacking = needs.filter(
        (k) => !trip.photos.some((p) => p.kind === k),
      );
      if (lacking.length) {
        throw new BadRequestException(
          `Bëni fotot para ngarkimit: ${lacking.map((k) => PHOTO_LABEL[k]).join(' dhe ')}.`,
        );
      }
      const lines = trip.requests
        .filter((r) => (isReturn ? true : r.kind !== TransportKind.KTHIM))
        .flatMap((r) => r.lines.map((l) => ({ line: l, request: r })));
      if (!lines.length && !view.emptyPallets) {
        throw new BadRequestException('Transporti nuk ka material.');
      }
      const checked = new Set(dto.checkedLineIds);
      const unchecked = lines.find(({ line }) => !checked.has(line.id));
      if (unchecked || checked.size !== lines.length) {
        throw new BadRequestException(
          unchecked
            ? `Shënoni çdo rresht: ${unchecked.line.product.name} nuk është shënuar.`
            : 'Rreshtat nuk përputhen me transportin.',
        );
      }
      const day = kosovoDay(new Date());
      for (const { line, request } of lines) {
        // From the depot only: customs or supplier goods and returns change
        // no depot stock here.
        if (
          trip.kind === TransportKind.DOREZIM_NE_OBJEKT &&
          !request.fromSupplierId
        ) {
          const before = await this.ledger.state(tx, line.product.id);
          await this.ledger.record(tx, {
            productId: line.product.id,
            type: StockMovementType.OUT,
            quantity: -line.quantity,
            occurredAt: day,
            note: `${trip.number} · ${request.number} · ${trip.deliveryNote}`,
            projectId: request.projectId,
            transportId: id,
            userId: ctx.user.id,
          });
          await this.ledger.notifyIfDropped(tx, before, ctx.user.id);
        }
        await tx.transportRequestLine.update({
          where: { id: line.id },
          data: { loadedQuantity: line.quantity },
        });
      }
      const driver = dto.driverName.trim();
      await tx.transport.update({
        where: { id },
        data: {
          status: TransportStatus.NE_RRUGE,
          loadedAt: new Date(),
          loadedById: ctx.user.id,
          driverName: driver,
          plate: dto.plate.trim().toUpperCase(),
          driverSignature: driver,
          driverSignatureImage: dto.signature,
        },
      });
      // Stoku → Doganor: step 5 (transport) is done when the truck leaves.
      if (
        trip.kind === TransportKind.DIREKT_NGA_DOGANA &&
        trip.customsReleaseId
      ) {
        await this.advanceRelease(tx, trip.customsReleaseId, 5, ctx.user.id);
      }
      const people = isReturn
        ? new Set<number>()
        : await tripReceivers(tx, trip);
      people.delete(ctx.user.id);
      await this.notifications.notify(tx, [...people], {
        type: 'TRANSPORT_LOADED',
        title: `${trip.number} u nis: pritet ${trip.windowFrom}–${trip.windowTo}`,
        body: `${trip.project?.title ?? ''} · ${dto.plate.trim().toUpperCase()}`,
        link: receivePath(id),
      });
      if (isReturn) {
        await this.notifications.notifyStockManagers(
          tx,
          {
            type: 'TRANSPORT_RETURN_LOADED',
            title: `${trip.number}: kthimi u nis për në depo`,
            body: trip.project?.title ?? '',
            link: receivePath(id),
          },
          ctx.user.id,
        );
      }
    }, TRANSPORTI_TX);
    return this.trip(ctx, id);
  }

  /** «U ngarkua» of a depot trip: every line ticked, nothing reserved. */
  private async loadDepot(
    tx: Tx,
    ctx: TransportiContext,
    trip: TripRow,
    dto: LoadDto,
  ) {
    if (trip.status !== TransportStatus.PLANIFIKUAR) {
      throw new BadRequestException('Transporti nuk pret ngarkimin.');
    }
    const view = tripView(trip);
    if (view.waitsCustoms) {
      throw new BadRequestException(
        `Malli pret zhdoganimin (${view.customsRelease?.number}). Shënojeni te Stoku → Doganor para ngarkimit.`,
      );
    }
    // L2 step 4: the two photos, every time (depot trips too).
    const lacking = [
      TransportPhotoKind.NGARKESA,
      TransportPhotoKind.RRIPAT,
    ].filter((k) => !trip.photos.some((p) => p.kind === k));
    if (lacking.length) {
      throw new BadRequestException(
        `Bëni fotot para ngarkimit: ${lacking.map((k) => PHOTO_LABEL[k]).join(' dhe ')}.`,
      );
    }
    const checked = new Set(dto.checkedLineIds);
    const unchecked = trip.depotLines.find((l) => !checked.has(l.id));
    if (unchecked || checked.size !== trip.depotLines.length) {
      throw new BadRequestException(
        unchecked
          ? `Shënoni çdo rresht: ${unchecked.product.name} nuk është shënuar.`
          : 'Rreshtat nuk përputhen me transportin.',
      );
    }
    for (const line of trip.depotLines) {
      await tx.transportDepotLine.update({
        where: { id: line.id },
        data: { loadedQuantity: line.quantity },
      });
    }
    const driver = dto.driverName.trim();
    await tx.transport.update({
      where: { id: trip.id },
      data: {
        status: TransportStatus.NE_RRUGE,
        loadedAt: new Date(),
        loadedById: ctx.user.id,
        driverName: driver,
        plate: dto.plate.trim().toUpperCase(),
        driverSignature: driver,
        driverSignatureImage: dto.signature,
      },
    });
  }

  /**
   * «U pranua» in the depot. From a Furnitor the goods enter the stock
   * here (IN); from customs, Stoku → Doganor counts them; between two
   * depots the company's stock does not change.
   */
  private async receiveDepot(
    tx: Tx,
    ctx: TransportiContext,
    id: number,
    dto: ReceiveDto,
  ) {
    const trip = await this.getTrip(tx, id);
    if (trip.status !== TransportStatus.NE_RRUGE) {
      throw new BadRequestException('Transporti nuk është në rrugë.');
    }
    const answers = new Map(dto.lines.map((a) => [a.lineId, a]));
    if (trip.depotLines.some((l) => !answers.has(l.id))) {
      throw new BadRequestException('Numëroni çdo rresht të transportit.');
    }
    const intoStock =
      trip.kind === TransportKind.HYRJE_NE_DEPO && !trip.customsReleaseId;
    if (intoStock) {
      await this.ledger.lock(
        tx,
        trip.depotLines.map((l) => l.product.id),
      );
    }
    const note = trimToNull(dto.note) ?? null;
    let remark = false;
    const day = kosovoDay(new Date());
    for (const line of trip.depotLines) {
      const a = answers.get(line.id)!;
      const loaded = line.loadedQuantity ?? line.quantity;
      if (a.received > loaded) {
        throw new BadRequestException(
          `${line.product.name}: u ngarkuan ${loaded}, jo më shumë.`,
        );
      }
      if (a.damaged > a.received) {
        throw new BadRequestException(
          `${line.product.name}: të dëmtuarat janë pjesë e të pranuarave.`,
        );
      }
      if (a.received < loaded || a.damaged > 0) remark = true;
      if (intoStock && a.received > 0) {
        await this.ledger.record(tx, {
          productId: line.product.id,
          type: StockMovementType.IN,
          quantity: a.received,
          occurredAt: day,
          note: `${trip.number} · ${trip.deliveryNote} nga ${trip.fromSupplier?.name ?? 'furnitori'}`,
          transportId: id,
          userId: ctx.user.id,
        });
      }
      if (a.damaged > 0) {
        await tx.damageReport.create({
          data: {
            productId: line.product.id,
            quantity: a.damaged,
            location: DamageLocation.WAREHOUSE,
            description: `${trip.number} (${trip.deliveryNote})${note ? `: ${note}` : ''}`,
            reportedById: ctx.user.id,
          },
        });
      }
      await tx.transportDepotLine.update({
        where: { id: line.id },
        data: { receivedQuantity: a.received },
      });
      // Between depots: stock is kept per product, in one depot. When the
      // whole stock of a product moved, the product now lives in the new one.
      if (
        trip.kind === TransportKind.MES_DEPOVE &&
        trip.toWarehouseId &&
        a.received > 0
      ) {
        const p = await tx.product.findUnique({
          where: { id: line.product.id },
          select: { warehouseId: true, stockQuantity: true },
        });
        if (
          p &&
          p.warehouseId === trip.fromWarehouseId &&
          a.received >= p.stockQuantity
        ) {
          await tx.product.update({
            where: { id: line.product.id },
            data: { warehouseId: trip.toWarehouseId },
          });
        }
      }
    }
    if (remark && !note) {
      throw new BadRequestException(
        'Shkruani çka mungon ose çka është e dëmtuar, para nënshkrimit.',
      );
    }
    await tx.transport.update({
      where: { id },
      data: {
        status: TransportStatus.DOREZUAR,
        receivedAt: new Date(),
        receivedById: ctx.user.id,
        receipt: remark
          ? TransportReceipt.ME_VEREJTJE
          : TransportReceipt.NE_RREGULL,
        receiptNote: note,
        receiverSignature: ctx.user.fullName,
        receiverSignatureImage: dto.signature,
        ...(remark && trip.carrier
          ? {
              claimStatus: TransportClaimStatus.HAPUR,
              claimOpenedAt: new Date(),
            }
          : {}),
      },
    });
  }

  // ---------- 5 · Receive ----------

  async receive(ctx: TransportiContext, id: number, dto: ReceiveDto) {
    const first = await this.getTrip(this.prisma, id);
    if (first.bouncedAt) {
      throw new BadRequestException(
        'Transporti u kthye pa u shkarkuar: Besi cakton ditën e re.',
      );
    }
    if (isDepotKind(first.kind)) {
      if (!ctx.can.load) throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
      await this.prisma.$transaction(
        (tx) => this.receiveDepot(tx, ctx, id, dto),
        TRANSPORTI_TX,
      );
      return this.trip(ctx, id);
    }
    if (first.kind === TransportKind.KTHIM) {
      // A return trip is received at the depot: counted back into stock.
      if (!ctx.can.load) throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
      await this.prisma.$transaction(async (tx) => {
        const trip = await this.getTrip(tx, id);
        if (trip.status !== TransportStatus.NE_RRUGE) {
          throw new BadRequestException('Kthimi nuk është në rrugë.');
        }
        await this.countReturnIn(
          tx,
          ctx,
          trip,
          dto.lines.map((l) => ({ lineId: l.lineId, quantity: l.received })),
          dto.note ?? null,
        );
        await tx.transport.update({
          where: { id },
          data: {
            status: TransportStatus.DOREZUAR,
            receivedAt: new Date(),
            receivedById: ctx.user.id,
            receipt: TransportReceipt.NE_RREGULL,
            receiptNote: trimToNull(dto.note) ?? null,
            receiverSignature: ctx.user.fullName,
            receiverSignatureImage: dto.signature,
          },
        });
      }, TRANSPORTI_TX);
      return this.trip(ctx, id);
    }

    await this.prisma.$transaction(async (tx) => {
      const trip = await this.getTrip(tx, id);
      if (!(await canReceiveTrip(tx, ctx, trip))) {
        throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
      }
      if (trip.status !== TransportStatus.NE_RRUGE) {
        throw new BadRequestException('Transporti nuk është në rrugë.');
      }
      const lines = trip.requests
        .filter((r) => r.kind !== TransportKind.KTHIM)
        .flatMap((r) => r.lines.map((l) => ({ line: l, request: r })));
      const answers = new Map(dto.lines.map((a) => [a.lineId, a]));
      if (
        answers.size !== lines.length ||
        lines.some(({ line }) => !answers.has(line.id))
      ) {
        throw new BadRequestException('Numëroni çdo rresht të transportit.');
      }
      let remark = false;
      let damagedTotal = 0;
      let missingTotal = 0;
      for (const { line } of lines) {
        const a = answers.get(line.id)!;
        const loaded = line.loadedQuantity ?? 0;
        if (a.received > loaded) {
          throw new BadRequestException(
            `${line.product.name}: u ngarkuan ${loaded}, jo më shumë.`,
          );
        }
        if (a.damaged > a.received) {
          throw new BadRequestException(
            `${line.product.name}: të dëmtuarat janë pjesë e të pranuarave.`,
          );
        }
        if (a.damaged > 0 || a.received < loaded) remark = true;
        damagedTotal += a.damaged;
        missingTotal += loaded - a.received;
      }
      const note = trimToNull(dto.note) ?? null;
      if (remark && !note) {
        throw new BadRequestException(
          'Shkruani çka mungon ose çka është e dëmtuar, para nënshkrimit.',
        );
      }
      // §6: a claim is not lost for lack of evidence.
      // Pranimi board: "Foto: paleta" and "Foto: panelet", both, at damage.
      const damagePhotos = [
        TransportPhotoKind.PALETA,
        TransportPhotoKind.PANELET,
      ].filter((k) => !trip.photos.some((p) => p.kind === k));
      if (damagedTotal > 0 && damagePhotos.length) {
        throw new BadRequestException(
          `Bëni fotot e dëmtimit para nënshkrimit: ${damagePhotos.map((k) => PHOTO_LABEL[k]).join(' dhe ')}.`,
        );
      }
      for (const { line, request } of lines) {
        const a = answers.get(line.id)!;
        let damageReportId: number | null = null;
        if (a.damaged > 0) {
          // Left the depot already: TRANSPORT changes no stock; the stock
          // manager decides (returned to the supplier, written off…).
          const report = await tx.damageReport.create({
            data: {
              productId: line.product.id,
              quantity: a.damaged,
              location: DamageLocation.TRANSPORT,
              description: `${trip.number} (${trip.deliveryNote}): ${note}`,
              projectId: request.projectId,
              reportedById: ctx.user.id,
            },
          });
          damageReportId = report.id;
        }
        await tx.transportRequestLine.update({
          where: { id: line.id },
          data: {
            receivedQuantity: a.received,
            damagedQuantity: a.damaged,
            damageReportId,
          },
        });
      }

      // A return riding on this truck: what was put on it here.
      const back = trip.requests
        .filter((r) => r.kind === TransportKind.KTHIM)
        .flatMap((r) => r.lines);
      if (back.length) {
        const given = new Map(
          (dto.handedOver ?? []).map((h) => [h.lineId, h.quantity]),
        );
        for (const line of back) {
          const q = given.get(line.id) ?? line.quantity;
          if (q > line.quantity) {
            throw new BadRequestException(
              `${line.product.name}: kthehen ${line.quantity}, jo më shumë.`,
            );
          }
          await tx.transportRequestLine.update({
            where: { id: line.id },
            data: { loadedQuantity: q },
          });
        }
      }

      // Damage or shortage: a problem in the project, with the photos, and
      // a claim prepared for the carrier (not for ACE's own vehicle).
      let issueId: number | null = null;
      const withCarrier = !!trip.carrier;
      if (remark && trip.projectId) {
        const parts = [
          damagedTotal ? `${damagedTotal} copë të dëmtuara` : null,
          missingTotal ? `${missingTotal} copë mungojnë` : null,
        ].filter(Boolean);
        const issue = await tx.projectIssue.create({
          data: {
            projectId: trip.projectId,
            title: `${trip.number}: ${parts.join(', ')}`,
            detail: `${note}\nFletëdërgesa ${trip.deliveryNote} u nënshkrua me vërejtje.${withCarrier ? ` Ankesa për ${trip.carrier} është përgatitur.` : ''}`,
            createdById: ctx.user.id,
          },
        });
        issueId = issue.id;
      }
      await tx.transport.update({
        where: { id },
        data: {
          status: TransportStatus.DOREZUAR,
          receivedAt: new Date(),
          receivedById: ctx.user.id,
          receipt: remark
            ? TransportReceipt.ME_VEREJTJE
            : TransportReceipt.NE_RREGULL,
          receiptNote: note,
          receiverSignature: ctx.user.fullName,
          receiverSignatureImage: dto.signature,
          issueId,
          ...(remark && withCarrier
            ? {
                claimStatus: TransportClaimStatus.HAPUR,
                claimOpenedAt: new Date(),
              }
            : {}),
        },
      });
      // Stoku → Doganor: step 6 (receipt) closes the release.
      if (
        trip.kind === TransportKind.DIREKT_NGA_DOGANA &&
        trip.customsReleaseId
      ) {
        const good = lines
          .filter(
            ({ request }) => request.customsReleaseId === trip.customsReleaseId,
          )
          .reduce((n, { line }) => {
            const a = answers.get(line.id)!;
            return n + a.received - a.damaged;
          }, 0);
        await this.advanceRelease(tx, trip.customsReleaseId, 6, ctx.user.id, {
          received: good,
          note,
        });
      }
      const title = remark
        ? `${trip.number} u pranua me vërejtje`
        : `${trip.number} u pranua në objekt`;
      const body = [trip.project?.title, note].filter(Boolean).join(' · ');
      const link = trip.projectId ? tabLink(trip.projectId) : null;
      const people = new Set(trip.requests.map((r) => r.requestedBy.id));
      if (remark && trip.projectId) {
        const manager = await projectManagerUserId(tx, trip.projectId);
        if (manager) people.add(manager);
      }
      people.delete(ctx.user.id);
      const type = remark ? 'TRANSPORT_PROBLEM' : 'TRANSPORT_RECEIVED';
      await this.notifications.notify(tx, [...people], {
        type,
        title,
        body,
        link,
      });
      await this.notifications.notifyStockManagers(
        tx,
        { type, title, body, link },
        ctx.user.id,
      );
    }, TRANSPORTI_TX);
    return this.trip(ctx, id);
  }

  /** «Kthimi u pranua në depo» for a return that rode on a delivery. */
  async receiveReturn(
    ctx: TransportiContext,
    id: number,
    dto: ReturnReceiveDto,
  ) {
    if (!ctx.can.load) throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
    await this.prisma.$transaction(async (tx) => {
      const trip = await this.getTrip(tx, id);
      if (!tripView(trip).returnWaiting) {
        throw new BadRequestException(
          'Ky transport nuk ka kthim që pret depon.',
        );
      }
      await this.countReturnIn(tx, ctx, trip, dto.lines, dto.note ?? null);
    }, TRANSPORTI_TX);
    return this.trip(ctx, id);
  }

  /**
   * Counts a return into the depot: good pieces back to free stock (IN),
   * broken ones IN and straight to «Dëmtuar» (a WAREHOUSE damage report
   * that holds them until the stock decides).
   */
  private async countReturnIn(
    tx: Tx,
    ctx: TransportiContext,
    trip: TripRow,
    counted: { lineId: number; quantity: number }[],
    note: string | null,
  ) {
    const lines = trip.requests
      .filter((r) => r.kind === TransportKind.KTHIM)
      .flatMap((r) => r.lines.map((l) => ({ line: l, request: r })))
      .filter(
        ({ line }) =>
          line.loadedQuantity !== null && line.receivedQuantity === null,
      );
    const answers = new Map(counted.map((c) => [c.lineId, c.quantity]));
    if (lines.some(({ line }) => !answers.has(line.id))) {
      throw new BadRequestException('Numëroni çdo rresht të kthimit.');
    }
    await this.ledger.lock(
      tx,
      lines.map(({ line }) => line.product.id),
    );
    const day = kosovoDay(new Date());
    for (const { line, request } of lines) {
      const q = answers.get(line.id)!;
      if (q > (line.loadedQuantity ?? 0)) {
        throw new BadRequestException(
          `${line.product.name}: u ngarkuan ${line.loadedQuantity}, jo më shumë.`,
        );
      }
      let damageReportId: number | null = null;
      if (q > 0) {
        await this.ledger.record(tx, {
          productId: line.product.id,
          type: StockMovementType.IN,
          quantity: q,
          occurredAt: day,
          note: `Kthim ${trip.number} · ${request.number} nga ${trip.project?.title ?? 'objekti'}`,
          projectId: request.projectId,
          transportId: trip.id,
          userId: ctx.user.id,
        });
        if (line.condition === TransportLineCondition.DEMTUAR) {
          const report = await tx.damageReport.create({
            data: {
              productId: line.product.id,
              quantity: q,
              location: DamageLocation.WAREHOUSE,
              description: `Kthim i dëmtuar nga ${trip.project?.title ?? 'objekti'} (${trip.number})${note ? `: ${note}` : ''}`,
              projectId: request.projectId,
              reportedById: ctx.user.id,
            },
          });
          damageReportId = report.id;
        }
      }
      await tx.transportRequestLine.update({
        where: { id: line.id },
        data: {
          receivedQuantity: q,
          damagedQuantity:
            line.condition === TransportLineCondition.DEMTUAR ? q : 0,
          damageReportId,
        },
      });
    }
  }

  // ---------- 6 · Close ----------

  /** Besi confirms the final price: the agreed one plus any extra with its reason. */
  async close(ctx: TransportiContext, id: number, dto: CloseDto) {
    if (!ctx.can.plan) throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
    await this.prisma.$transaction(async (tx) => {
      const trip = await this.getTrip(tx, id);
      if (trip.status !== TransportStatus.DOREZUAR) {
        throw new BadRequestException(
          'Mbyllet vetëm një transport i dorëzuar.',
        );
      }
      if (tripView(trip).returnWaiting) {
        throw new BadRequestException('Kthimi ende pret të numërohet në depo.');
      }
      const extra = dto.extraCents ?? 0;
      await tx.transport.update({
        where: { id },
        data: {
          status: TransportStatus.MBYLLUR,
          priceCents: dto.priceCents,
          extraCents: extra || null,
          extraReason: extra ? (trimToNull(dto.extraReason) ?? null) : null,
          closedAt: new Date(),
          closedById: ctx.user.id,
        },
      });
      if (extra) {
        // An extra cost is a decision for the owners and Erza (rule 8).
        const people = await tx.user.findMany({
          where: {
            active: true,
            OR: [{ stockRole: StockRole.ADMIN }, { customsFinance: true }],
            NOT: { id: ctx.user.id },
          },
          select: { id: true },
        });
        await this.notifications.notify(
          tx,
          people.map((u) => u.id),
          {
            type: 'TRANSPORT_EXTRA',
            title: `${trip.number}: shtesë ${formatEuro(extra)}`,
            body: `${trip.project?.title ?? ''} · ${trimToNull(dto.extraReason) ?? ''}`,
            link: trip.projectId ? tabLink(trip.projectId) : null,
          },
        );
      }
    }, TRANSPORTI_TX);
    return this.trip(ctx, id);
  }

  /** The carrier's claim is settled. */
  async closeClaim(ctx: TransportiContext, id: number, resolution: string) {
    if (!ctx.can.plan) throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
    const { count } = await this.prisma.transport.updateMany({
      where: { id, claimStatus: TransportClaimStatus.HAPUR },
      data: {
        claimStatus: TransportClaimStatus.MBYLLUR,
        claimClosedAt: new Date(),
        claimResolution: resolution.trim(),
      },
    });
    if (count === 0)
      throw new BadRequestException('Ky transport nuk ka ankesë të hapur.');
    return this.trip(ctx, id);
  }

  // ---------- Sot: "Ngarko sot", "Prano sot" ----------

  async today(ctx: TransportiContext) {
    const today = kosovoDay(new Date());
    const tomorrow = addCalendarDays(today, 1);
    const [planned, onRoad, delivered, waiting] = await Promise.all([
      this.prisma.transport.findMany({
        where: {
          status: TransportStatus.PLANIFIKUAR,
          day: { lte: toDay(tomorrow) },
        },
        include: tripInclude,
        orderBy: [{ day: 'asc' }, { windowFrom: 'asc' }],
      }),
      this.prisma.transport.findMany({
        where: { status: TransportStatus.NE_RRUGE },
        include: tripInclude,
        orderBy: [{ day: 'asc' }, { windowFrom: 'asc' }],
      }),
      // A return that rode on a delivery waits to be counted in.
      ctx.can.load
        ? this.prisma.transport.findMany({
            where: {
              status: TransportStatus.DOREZUAR,
              kind: { not: TransportKind.KTHIM },
              requests: {
                some: {
                  kind: TransportKind.KTHIM,
                  lines: {
                    some: {
                      loadedQuantity: { not: null },
                      receivedQuantity: null,
                    },
                  },
                },
              },
            },
            include: tripInclude,
          })
        : Promise.resolve([]),
      ctx.can.plan
        ? this.prisma.transportRequest.findMany({
            where: { status: TransportRequestStatus.KERKUAR },
            include: {
              ...requestInclude,
              project: { select: { id: true, title: true } },
            },
            orderBy: [
              { neededBy: { sort: 'asc', nulls: 'last' } },
              { id: 'asc' },
            ],
          })
        : Promise.resolve([]),
    ]);

    const mine = async (trip: TripRow) =>
      (await tripReceivers(this.prisma, trip)).has(ctx.user.id);

    const card = (t: TripRow) => {
      const v = tripView(t);
      return {
        id: v.id,
        number: v.number,
        kind: v.kind,
        status: v.status,
        day: v.day,
        loadAt: v.loadAt,
        windowFrom: v.windowFrom,
        windowTo: v.windowTo,
        project: v.project,
        from: v.from,
        to: v.to,
        vehicle: v.vehicle,
        plate: v.plate,
        readyAt: v.readyAt,
        waitsCustoms: v.waitsCustoms,
        pallets: v.load.pallets,
        kg: v.load.kg,
        receivers: v.receivers,
        returnWaiting: v.returnWaiting,
      };
    };

    const receive: ReturnType<typeof card>[] = [];
    for (const t of [...onRoad, ...planned]) {
      // A return on the road is received at the depot (Besi's "Ngarko sot").
      if (
        t.kind === TransportKind.KTHIM &&
        t.status === TransportStatus.NE_RRUGE
      )
        continue;
      if (await mine(t)) receive.push(card(t));
    }
    const load = ctx.can.load
      ? [
          ...planned.filter((t) => t.kind !== TransportKind.KTHIM),
          ...onRoad.filter((t) => t.kind === TransportKind.KTHIM),
          ...delivered,
        ].map(card)
      : [];
    return {
      today,
      // Besi: what leaves the depot today (and tomorrow's, to prepare), and
      // returns coming back.
      load,
      // The receiver: what comes to my site, and tomorrow's "Gati për pranim".
      receive,
      // Besi: requests without a plan, the most urgent first.
      unplanned: waiting.map((r) => ({
        id: r.id,
        number: r.number,
        kind: r.kind,
        neededBy: r.neededBy ? dayOf(r.neededBy) : null,
        project: (r as typeof r & { project: { id: number; title: string } })
          .project,
        requestedBy: r.requestedBy,
        load: requestView(r).load,
        waits: waitingWords(
          Math.round(
            (Date.parse(`${today}T00:00:00Z`) -
              Date.parse(`${kosovoDay(r.createdAt)}T00:00:00Z`)) /
              86_400_000,
          ),
        ),
      })),
    };
  }

  /**
   * «Planifiko transportin» (the Plani board): one request with the load,
   * the route, the vehicles ranked, the site's readiness, a return to join,
   * the cost against the budget and the papers the plan will write.
   */
  async requestForPlan(ctx: TransportiContext, id: number) {
    if (!ctx.can.plan) throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
    const r = await this.prisma.transportRequest.findUnique({
      where: { id },
      include: {
        ...requestInclude,
        project: { select: { id: true, title: true, code: true } },
      },
    });
    if (!r) throw new NotFoundException('Kërkesa nuk u gjet');
    const [
      site,
      allVehicles,
      routes,
      returns,
      plannedTrips,
      projectTrips,
      budgets,
    ] = await Promise.all([
      this.prisma.transportSiteProfile.findUnique({
        where: { projectId: r.projectId },
        include: { receiver: person, backupReceiver: person },
      }),
      this.board.activeVehicles(),
      this.prisma.transportRoutePrice.findMany({
        where: { projectId: r.projectId },
        select: { vehicleId: true, priceCents: true },
      }),
      // Rule 6: a return waiting at the same site rides back; another
      // delivery to the same site from the same depot goes along.
      r.kind === TransportKind.KTHIM
        ? Promise.resolve([])
        : this.prisma.transportRequest.findMany({
            where: {
              projectId: r.projectId,
              status: TransportRequestStatus.KERKUAR,
              id: { not: r.id },
              OR: [
                { kind: TransportKind.KTHIM },
                ...(r.kind === TransportKind.DOREZIM_NE_OBJEKT
                  ? [
                      {
                        kind: TransportKind.DOREZIM_NE_OBJEKT,
                        fromWarehouseId: r.fromWarehouseId,
                        fromSupplierId: r.fromSupplierId,
                      },
                    ]
                  : []),
              ],
            },
            include: requestInclude,
            orderBy: [{ kind: 'asc' }, { neededBy: 'asc' }],
          }),
      // Who is busy when (the vehicle cards), from today on.
      this.prisma.transport.findMany({
        where: {
          status: {
            in: [TransportStatus.PLANIFIKUAR, TransportStatus.NE_RRUGE],
          },
          vehicleId: { not: null },
        },
        select: {
          number: true,
          vehicleId: true,
          day: true,
          loadAt: true,
          windowFrom: true,
          windowTo: true,
          status: true,
        },
      }),
      ctx.can.seeCost
        ? costTripsOf(this.prisma, [r.projectId]).then(
            (m) => m.get(r.projectId) ?? [],
          )
        : Promise.resolve([]),
      ctx.can.seeCost
        ? transportBudgets(this.prisma, [r.projectId])
        : Promise.resolve(new Map<number, number>()),
    ]);
    // The route's own price wins (§9: price per route or rate per km).
    const routeOf = new Map(routes.map((x) => [x.vehicleId, x.priceCents]));
    const vehicles = allVehicles.map((v) =>
      routeOf.has(v.id)
        ? { ...v, priceCents: routeOf.get(v.id)!, ratePerKmCents: null }
        : v,
    );
    // Step 6: a truck already planned (this site or another), with room left.
    const sharable =
      r.kind === TransportKind.DOREZIM_NE_OBJEKT
        ? await this.prisma.transport.findMany({
            where: {
              status: TransportStatus.PLANIFIKUAR,
              kind: TransportKind.DOREZIM_NE_OBJEKT,
              day: {
                gte: toDay(kosovoDay(new Date())),
                ...(r.neededBy ? { lte: r.neededBy } : {}),
              },
            },
            include: tripInclude,
            orderBy: [{ day: 'asc' }, { windowFrom: 'asc' }],
            take: 10,
          })
        : [];
    const view = requestView(r);
    const ranked = rankVehicles(
      view.load,
      vehicles,
      site?.truckAccess ?? null,
      r.unloading,
    ).map((x) => ({
      ...x,
      vehicle: ctx.can.seeCost
        ? x.vehicle
        : { ...x.vehicle, priceCents: null, ratePerKmCents: null },
      busy: plannedTrips
        .filter((t) => t.vehicleId === x.vehicle.id)
        .map((t) => ({
          number: t.number,
          day: dayOf(t.day),
          from: t.loadAt ?? t.windowFrom,
          to: t.windowTo,
          onRoad: t.status === TransportStatus.NE_RRUGE,
        })),
    }));
    const cost = ctx.can.seeCost
      ? projectCost(projectTrips, budgets.get(r.projectId) ?? null)
      : null;
    return {
      request: view,
      project: r.project,
      today: kosovoDay(new Date()),
      nextNumbers: {
        trip: await this.peekNumber('TR'),
        deliveryNote: await this.peekNumber('FD'),
      },
      proposal: proposeVehicle(
        view.load,
        site?.truckAccess ?? null,
        r.unloading,
      ),
      vehicles: ranked,
      hasSite: site !== null,
      // "Gatishmëria e objektit": the first four points of rule 3.
      site: site && {
        truckAccess: site.truckAccess,
        unloading: site.unloading,
        liftingNote: site.liftingNote,
        palletPlace: site.palletPlace,
        receivingHours: site.receivingHours,
        maxPalletsOnSite: site.maxPalletsOnSite,
        distanceKm: site.distanceKm,
        receiver: site.receiver,
        backupReceiver: site.backupReceiver,
      },
      returns: returns.map(requestView),
      sharedTrips: sharable
        .map(tripView)
        .map((t) => {
          const room = t.vehicleInfo
            ? t.vehicleInfo.palletPlaces - t.load.pallets
            : null;
          return {
            id: t.id,
            number: t.number,
            day: t.day,
            windowFrom: t.windowFrom,
            windowTo: t.windowTo,
            project: t.project,
            vehicle: t.vehicle,
            carrier: t.carrier,
            pallets: t.load.pallets,
            room,
            fits: room === null || room >= view.load.pallets,
            /** Rule 6: the same site; the same day as needed, when so. */
            sameSite: t.project?.id === r.projectId,
            sameDay: !!view.neededBy && t.day === view.neededBy,
          };
        })
        .filter((t) => t.fits)
        .sort(
          (a, b) =>
            Number(b.sameSite) - Number(a.sameSite) ||
            Number(b.sameDay) - Number(a.sameDay),
        ),
      permitWarning: await this.permitWarning(this.prisma, r.projectId),
      kmPrice: ctx.can.seeCost
        ? vehicles
            .map((v) => ({
              vehicleId: v.id,
              cents: kmPrice(
                v.ratePerKmCents ?? null,
                site?.distanceKm ?? null,
              ),
            }))
            .filter((x) => x.cents !== null)
        : [],
      cost: cost && {
        budgetCents: cost.budgetCents,
        spentCents: cost.spentCents,
        leftCents: cost.leftCents,
      },
      can: { seeCost: ctx.can.seeCost },
    };
  }

  /**
   * "Shto X panele te KR-…": more of a product on a request that still
   * waits for its plan (pieces broken on an earlier trip). Reserves them.
   */
  async addToRequest(
    ctx: TransportiContext,
    id: number,
    dto: { productId: number; quantity: number },
  ) {
    await this.prisma.$transaction(async (tx) => {
      const request = await tx.transportRequest.findUnique({
        where: { id },
        select: { id: true, status: true, requestedById: true, kind: true },
      });
      if (!request) throw new NotFoundException('Kërkesa nuk u gjet');
      if (!ctx.can.ask) throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
      if (request.status !== TransportRequestStatus.KERKUAR) {
        throw new BadRequestException(
          'Shtohet vetëm te një kërkesë që pret ende planin.',
        );
      }
      if (request.kind !== TransportKind.DOREZIM_NE_OBJEKT) {
        throw new BadRequestException(
          'Shtohet vetëm te një dërgesë nga depoja.',
        );
      }
      await this.ledger.lock(tx, [dto.productId]);
      const product = await tx.product.findUnique({
        where: { id: dto.productId },
        select: { ...productSelect, stockQuantity: true, archivedAt: true },
      });
      if (!product || product.archivedAt) {
        throw new BadRequestException('Produkti nuk mund të kërkohet.');
      }
      const held = await heldQuantities(tx, [product.id]);
      const free = freeQuantity(product.stockQuantity, held(product.id));
      if (dto.quantity > free) {
        throw new ConflictException(
          `${product.name}: në depo janë të lira vetëm ${free}.`,
        );
      }
      const line = await tx.transportRequestLine.findFirst({
        where: { requestId: id, productId: product.id },
      });
      if (line) {
        const quantity = line.quantity + dto.quantity;
        await tx.transportRequestLine.update({
          where: { id: line.id },
          data: {
            quantity,
            pallets: product.piecesPerPallet
              ? Math.ceil(quantity / product.piecesPerPallet)
              : null,
          },
        });
      } else {
        await tx.transportRequestLine.create({
          data: {
            requestId: id,
            productId: product.id,
            quantity: dto.quantity,
            pallets: product.piecesPerPallet
              ? Math.ceil(dto.quantity / product.piecesPerPallet)
              : null,
          },
        });
      }
    }, TRANSPORTI_TX);
    return { ok: true };
  }
}
