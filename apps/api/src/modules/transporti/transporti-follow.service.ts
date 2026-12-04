import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CustomsReleaseStatus,
  FinanceSupplierStatus,
  FinanceSupplierType,
  StockRole,
  TerreniPhaseStatus,
  TransportClaimStatus,
  TransportKind,
  TransportMissingOutcome,
  TransportRequestStatus,
  TransportStatus,
} from '@prisma/client';
import {
  addCalendarDays,
  kosovoDay,
  kosovoMinutes,
} from '../../common/kosovo-time';
import { trimToNull } from '../../common/normalize';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { toDay } from '../stock/stock.utils';
import {
  BounceDto,
  DepotTripDto,
  MatchBillDto,
  RescheduleDto,
  SettleMissingDto,
} from './dto/transporti.dto';
import { TRANSPORTI_FORBIDDEN } from './transporti-access';
import { TRANSPORTI_TX } from './transporti-flag';
import { tripReceivers } from './transporti-people';
import {
  dayOf,
  dayWords,
  isDepotKind,
  receivePath,
  tabLink,
  tripInclude,
  tripCost,
  tripView,
  Tx,
} from './transporti-views';
import { TransportiContext } from './transporti.guard';
import { phaseCategories, TransportiService } from './transporti.service';
import { formatEuro, workingDaysBefore } from './shared/transporti-load';

/** Blueprint §4 step 3 (proposal): «Gati për pranim» by 16:00 the day before. */
export const READY_BY_MINUTES = 16 * 60;
/** Blueprint §6 (proposal): not delivered two hours after the window. */
export const LATE_AFTER_MINUTES = 120;

const minutesOf = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export type DecisionKind =
  'HELD' | 'BOUNCED' | 'LATE' | 'DAMAGE' | 'MISSING' | 'EXTRA';

/**
 * What happens when a trip goes wrong (blueprint §6), the depot trips,
 * the phase's material, «Kërkon vendimin tënd» and Erza's bill matching.
 */
@Injectable()
export class TransportiFollowService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly transporti: TransportiService,
  ) {}

  private async trip(tx: Tx, id: number) {
    const trip = await tx.transport.findUnique({
      where: { id },
      include: tripInclude,
    });
    if (!trip) throw new NotFoundException('Transporti nuk u gjet');
    return trip;
  }

  /** The owners' admins and Erza: an extra cost is their decision too. */
  private async moneyPeople(tx: Tx, except: number | null) {
    const people = await tx.user.findMany({
      where: {
        active: true,
        OR: [{ stockRole: StockRole.ADMIN }, { customsFinance: true }],
        ...(except ? { NOT: { id: except } } : {}),
      },
      select: { id: true },
    });
    return people.map((u) => u.id);
  }

  // ---------- «E mbajtur» and «Me vonesë» (the watch, every few minutes) ----------

  /**
   * After 16:00: a delivery due tomorrow (or already due) with no «Gati për
   * pranim» is held, and Besi is told once. Returns how many were held.
   */
  async holdUnready(now = new Date()) {
    if (kosovoMinutes(now) < READY_BY_MINUTES) return 0;
    const tomorrow = addCalendarDays(kosovoDay(now), 1);
    const trips = await this.prisma.transport.findMany({
      where: {
        status: TransportStatus.PLANIFIKUAR,
        kind: {
          in: [
            TransportKind.DOREZIM_NE_OBJEKT,
            TransportKind.DIREKT_NGA_DOGANA,
          ],
        },
        day: { lte: toDay(tomorrow) },
        readyAt: null,
        heldAt: null,
      },
      select: { id: true, number: true, day: true, projectId: true },
    });
    let held = 0;
    for (const t of trips) {
      await this.prisma.$transaction(async (tx) => {
        const { count } = await tx.transport.updateMany({
          where: { id: t.id, heldAt: null, readyAt: null },
          data: {
            heldAt: now,
            heldReason: 'Pa «Gati për pranim» deri në 16:00 të ditës para.',
          },
        });
        if (!count) return;
        held += 1;
        const project = t.projectId
          ? await tx.project.findUnique({
              where: { id: t.projectId },
              select: { title: true },
            })
          : null;
        await this.notifications.notifyStockManagers(tx, {
          type: 'TRANSPORT_HELD',
          title: `${t.number} u mbajt: objekti nuk tha «Gati»`,
          body: `${project?.title ?? ''} · ${dayWords(dayOf(t.day))}. Telefononi marrësin, ose caktoni një ditë tjetër.`,
          link: t.projectId ? tabLink(t.projectId) : null,
        });
      }, TRANSPORTI_TX);
    }
    return held;
  }

  /** Not delivered two hours after the window: Besi is told once. */
  async flagLate(now = new Date()) {
    const today = kosovoDay(now);
    const minutes = kosovoMinutes(now);
    const trips = await this.prisma.transport.findMany({
      where: {
        status: TransportStatus.NE_RRUGE,
        lateNotifiedAt: null,
        bouncedAt: null,
        kind: { not: TransportKind.KTHIM },
        day: { lte: toDay(today) },
      },
      select: {
        id: true,
        number: true,
        day: true,
        windowTo: true,
        projectId: true,
        project: { select: { title: true } },
      },
    });
    let late = 0;
    for (const t of trips) {
      const overdue =
        dayOf(t.day) < today ||
        minutes >= minutesOf(t.windowTo) + LATE_AFTER_MINUTES;
      if (!overdue) continue;
      await this.prisma.$transaction(async (tx) => {
        const { count } = await tx.transport.updateMany({
          where: { id: t.id, lateNotifiedAt: null },
          data: { lateNotifiedAt: now },
        });
        if (!count) return;
        late += 1;
        const message = {
          type: 'TRANSPORT_LATE',
          title: `${t.number} ende nuk është pranuar`,
          body: `${t.project?.title ?? ''} · pritej deri ${t.windowTo}. Telefononi shoferin.`,
          link: receivePath(t.id),
        };
        await this.notifications.notifyStockManagers(tx, message);
      }, TRANSPORTI_TX);
    }
    return late;
  }

  // ---------- «E kthyer» and another day ----------

  /** The truck got there and could not unload: the material stays on it. */
  async bounce(ctx: TransportiContext, id: number, dto: BounceDto) {
    await this.prisma.$transaction(async (tx) => {
      const trip = await this.trip(tx, id);
      const receivers = await tripReceivers(tx, trip);
      if (!ctx.can.plan && !receivers.has(ctx.user.id)) {
        throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
      }
      if (
        trip.status !== TransportStatus.NE_RRUGE ||
        trip.bouncedAt ||
        trip.kind === TransportKind.KTHIM ||
        isDepotKind(trip.kind)
      ) {
        throw new BadRequestException(
          'Vetëm një transport në rrugë për në objekt mund të kthehet.',
        );
      }
      const reason = dto.reason.trim();
      const extra = dto.extraCents ?? 0;
      await tx.transport.update({
        where: { id },
        data: {
          bouncedAt: new Date(),
          bounceReason: reason,
          ...(extra
            ? {
                extraCents: (trip.extraCents ?? 0) + extra,
                extraReason: [trip.extraReason, `E kthyer: ${reason}`]
                  .filter(Boolean)
                  .join(' · '),
              }
            : {}),
        },
      });
      const title = `${trip.number} u kthye pa u shkarkuar`;
      const body = `${trip.project?.title ?? ''} · ${reason}${extra ? ` · shtesë ${formatEuro(extra)}` : ''}`;
      const link = trip.projectId ? tabLink(trip.projectId) : null;
      await this.notifications.notifyStockManagers(
        tx,
        { type: 'TRANSPORT_BOUNCED', title, body, link },
        ctx.user.id,
      );
      if (extra) {
        await this.notifications.notify(
          tx,
          await this.moneyPeople(tx, ctx.user.id),
          { type: 'TRANSPORT_EXTRA', title, body, link },
        );
      }
    }, TRANSPORTI_TX);
    return this.transporti.trip(ctx, id);
  }

  /**
   * Besi: another day. A held trip waits for a new «Gati»; a bounced one
   * goes again with the same load (it is still on the truck).
   */
  async reschedule(ctx: TransportiContext, id: number, dto: RescheduleDto) {
    if (!ctx.can.plan) throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
    if (dto.windowFrom >= dto.windowTo) {
      throw new BadRequestException(
        'Ora e fillimit duhet para orës së fundit.',
      );
    }
    if (dto.day < kosovoDay(new Date())) {
      throw new BadRequestException('Dita e transportit ka kaluar.');
    }
    await this.prisma.$transaction(async (tx) => {
      const trip = await this.trip(tx, id);
      const planned = trip.status === TransportStatus.PLANIFIKUAR;
      const bounced =
        trip.status === TransportStatus.NE_RRUGE && !!trip.bouncedAt;
      if (!planned && !bounced) {
        throw new BadRequestException(
          'Ditë tjetër merr vetëm një transport i planifikuar ose i kthyer.',
        );
      }
      const note = trimToNull(dto.note);
      await tx.transport.update({
        where: { id },
        data: {
          day: toDay(dto.day),
          windowFrom: dto.windowFrom,
          windowTo: dto.windowTo,
          heldAt: null,
          heldReason: null,
          bouncedAt: null,
          lateNotifiedAt: null,
          // A new day needs a new «Gati» from the site.
          ...(planned && dayOf(trip.day) !== dto.day
            ? { readyAt: null, readyById: null, readyNote: null }
            : {}),
          ...(note
            ? { note: [trip.note, note].filter(Boolean).join(' · ') }
            : {}),
        },
      });
      const people = await tripReceivers(tx, trip);
      people.delete(ctx.user.id);
      await this.notifications.notify(tx, [...people], {
        type: 'TRANSPORT_PLANNED',
        title: `${trip.number} vjen ${dayWords(dto.day)} ${dto.windowFrom}–${dto.windowTo}`,
        body: [trip.project?.title, note].filter(Boolean).join(' · '),
        link: trip.projectId ? tabLink(trip.projectId) : null,
      });
    }, TRANSPORTI_TX);
    return this.transporti.trip(ctx, id);
  }

  /** What became of the pieces that did not arrive (blueprint §6). */
  async settleMissing(
    ctx: TransportiContext,
    lineId: number,
    dto: SettleMissingDto,
  ) {
    if (!ctx.can.plan) throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
    const transportId = await this.prisma.$transaction(async (tx) => {
      const line = await tx.transportRequestLine.findUnique({
        where: { id: lineId },
        select: {
          id: true,
          loadedQuantity: true,
          receivedQuantity: true,
          missingOutcome: true,
          product: { select: { name: true } },
          request: { select: { transportId: true, kind: true } },
        },
      });
      if (!line?.request.transportId) {
        throw new NotFoundException('Rreshti nuk u gjet');
      }
      const missing =
        line.loadedQuantity !== null && line.receivedQuantity !== null
          ? line.loadedQuantity - line.receivedQuantity
          : 0;
      if (missing <= 0 || line.missingOutcome !== null) {
        throw new BadRequestException(
          `${line.product.name}: nuk ka copa që presin vendimin.`,
        );
      }
      const { count } = await tx.transportRequestLine.updateMany({
        where: { id: lineId, missingOutcome: null },
        data: {
          missingOutcome: dto.outcome,
          missingNote: dto.note.trim(),
          missingSettledAt: new Date(),
          // They came after all: now they are on site.
          ...(dto.outcome === TransportMissingOutcome.ARRITEN
            ? { receivedQuantity: line.loadedQuantity }
            : {}),
        },
      });
      if (!count) throw new ConflictException('U vendos sapo nga dikush.');
      return line.request.transportId;
    }, TRANSPORTI_TX);
    return this.transporti.trip(ctx, transportId);
  }

  // ---------- Depot trips (HYRJE_NE_DEPO, MES_DEPOVE) ----------

  async createDepotTrip(ctx: TransportiContext, dto: DepotTripDto) {
    if (!ctx.can.plan) throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
    if (dto.day < kosovoDay(new Date())) {
      throw new BadRequestException('Dita e transportit ka kaluar.');
    }
    if (dto.windowFrom >= dto.windowTo) {
      throw new BadRequestException(
        'Ora e fillimit duhet para orës së fundit.',
      );
    }
    const into = dto.kind === TransportKind.HYRJE_NE_DEPO;
    if (into && !dto.fromSupplierId === !dto.customsReleaseId) {
      throw new BadRequestException(
        'Hyrja në depo vjen ose nga një furnitor, ose nga dogana.',
      );
    }
    if (!into) {
      if (!dto.fromWarehouseId) {
        throw new BadRequestException('Zgjidhni depon prej nga niset.');
      }
      if (dto.fromWarehouseId === dto.toWarehouseId) {
        throw new BadRequestException('Dy depo të ndryshme.');
      }
    }
    const id = await this.prisma.$transaction(async (tx) => {
      const warehouses = await tx.warehouse.count({
        where: {
          id: {
            in: [dto.toWarehouseId, dto.fromWarehouseId].filter(
              (x): x is number => !!x,
            ),
          },
        },
      });
      if (warehouses !== (into ? 1 : 2)) {
        throw new BadRequestException('Depoja nuk u gjet.');
      }
      if (dto.fromSupplierId) {
        const supplier = await tx.supplier.findUnique({
          where: { id: dto.fromSupplierId },
          select: { id: true },
        });
        if (!supplier) throw new BadRequestException('Furnitori nuk u gjet.');
      }
      if (dto.customsReleaseId) {
        const release = await tx.customsRelease.findUnique({
          where: { id: dto.customsReleaseId },
          select: { status: true },
        });
        if (!release || release.status === CustomsReleaseStatus.CANCELLED) {
          throw new BadRequestException('Zhdoganimi nuk u gjet.');
        }
      }
      const productIds = [...new Set(dto.lines.map((l) => l.productId))];
      const found = await tx.product.count({
        where: { id: { in: productIds } },
      });
      if (found !== productIds.length) {
        throw new BadRequestException('Produkti nuk u gjet.');
      }
      let vehicleName = dto.vehicle?.trim() ?? '';
      let carrier: string | null = null;
      let carrierSupplierId: number | null = null;
      let price = dto.priceCents ?? null;
      if (dto.vehicleId) {
        const v = await tx.transportVehicle.findUnique({
          where: { id: dto.vehicleId },
        });
        if (!v || !v.active)
          throw new BadRequestException('Automjeti nuk është në listë.');
        vehicleName = v.name;
        carrier = v.carrier;
        carrierSupplierId = v.carrierSupplierId;
        price ??= v.priceCents;
      }
      const year = kosovoDay(new Date()).slice(0, 4);
      const next = async (prefix: 'TR' | 'FD') => {
        const key = `${prefix}-${year}`;
        const row = await tx.transportCounter.upsert({
          where: { key },
          create: { key, last: 1 },
          update: { last: { increment: 1 } },
        });
        return `${key}-${String(row.last).padStart(3, '0')}`;
      };
      const trip = await tx.transport.create({
        data: {
          number: await next('TR'),
          deliveryNote: await next('FD'),
          kind: dto.kind,
          fromWarehouseId: into ? null : dto.fromWarehouseId,
          toWarehouseId: dto.toWarehouseId,
          fromSupplierId: into ? (dto.fromSupplierId ?? null) : null,
          customsReleaseId: into ? (dto.customsReleaseId ?? null) : null,
          day: toDay(dto.day),
          windowFrom: dto.windowFrom,
          windowTo: dto.windowTo,
          vehicleId: dto.vehicleId ?? null,
          vehicle: vehicleName,
          carrier,
          carrierSupplierId,
          priceCents: price,
          note: trimToNull(dto.note) ?? null,
          plannedById: ctx.user.id,
          // The depot is always ready for its own trucks.
          readyAt: new Date(),
          readyById: ctx.user.id,
          depotLines: {
            create: dto.lines.map((l) => ({
              productId: l.productId,
              quantity: l.quantity,
            })),
          },
        },
      });
      return trip.id;
    }, TRANSPORTI_TX);
    return this.transporti.trip(ctx, id);
  }

  /** What a depot trip can come from: Furnitorët, releases, the depots. */
  async depotOptions(ctx: TransportiContext) {
    if (!ctx.can.plan) throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
    const [suppliers, releases, warehouses, products] = await Promise.all([
      this.prisma.supplier.findMany({
        where: { status: FinanceSupplierStatus.ACTIVE },
        select: { id: true, name: true, supplierType: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.customsRelease.findMany({
        where: { status: CustomsReleaseStatus.ACTIVE },
        select: {
          id: true,
          number: true,
          quantity: true,
          productId: true,
          product: { select: { name: true } },
        },
        orderBy: { id: 'desc' },
        take: 50,
      }),
      this.prisma.warehouse.findMany({
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.product.findMany({
        where: { archivedAt: null },
        select: { id: true, name: true, sku: true, unit: true },
        orderBy: { name: 'asc' },
      }),
    ]);
    return { suppliers, releases, warehouses, products };
  }

  // ---------- Carriers (Furnitorët of type TRANSPORT) ----------

  async carriers(ctx: TransportiContext) {
    if (!ctx.can.plan && !ctx.can.seeCost) {
      throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
    }
    return this.prisma.supplier.findMany({
      where: {
        supplierType: FinanceSupplierType.TRANSPORT,
        status: FinanceSupplierStatus.ACTIVE,
      },
      select: { id: true, name: true, phone: true },
      orderBy: { name: 'asc' },
    });
  }

  // ---------- Terreni: each phase shows its material ----------

  /**
   * Per field phase that uses material: on site, on the road, planned,
   * asked or not asked yet, with the date it is needed by (rule 5).
   */
  async phaseMaterial(ctx: TransportiContext, projectId: number) {
    const [phases, requests] = await Promise.all([
      this.prisma.terreniPhase.findMany({
        where: { projectId },
        select: {
          id: true,
          code: true,
          status: true,
          planStart: true,
          planEnd: true,
          templatePhase: { select: { nr: true, title: true, sort: true } },
        },
        orderBy: { templatePhase: { sort: 'asc' } },
      }),
      this.prisma.transportRequest.findMany({
        where: {
          projectId,
          status: { not: TransportRequestStatus.ANULUAR },
          kind: { not: TransportKind.KTHIM },
        },
        select: {
          number: true,
          status: true,
          phaseId: true,
          neededBy: true,
          transport: {
            select: { number: true, status: true, day: true, windowFrom: true },
          },
          lines: {
            select: {
              quantity: true,
              receivedQuantity: true,
              damagedQuantity: true,
              loadedQuantity: true,
              missingOutcome: true,
              product: { select: { name: true, category: true } },
            },
          },
        },
      }),
    ]);
    const today = kosovoDay(new Date());
    const runOut = await this.transporti.phasesRunOut(projectId, phases, today);
    // Without the trip's people a field reporter sees no other site.
    if (!ctx.can.view) {
      const own = await this.prisma.transportSiteProfile.findUnique({
        where: { projectId },
        select: { receiverId: true, backupReceiverId: true },
      });
      if (
        !own ||
        (own.receiverId !== ctx.user.id && own.backupReceiverId !== ctx.user.id)
      ) {
        throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
      }
    }
    return phases
      .filter((p) => phaseCategories(p.templatePhase.title).length > 0)
      .map((p) => {
        // Tagged with the phase, or untagged and carrying its material.
        const cats = phaseCategories(p.templatePhase.title);
        const mine = requests.filter(
          (r) =>
            r.phaseId === p.id ||
            (r.phaseId === null &&
              r.lines.some((l) => cats.includes(l.product.category))),
        );
        const start = p.planStart ? dayOf(p.planStart) : null;
        // Rule 5: two working days before the phase runs out (as on the
        // request page); without a pace, before it starts.
        const neededBy =
          runOut.get(p.id)?.neededBy ??
          (start ? workingDaysBefore(start, 2) : null);
        const allIn =
          mine.length > 0 &&
          mine.every((r) =>
            r.lines.every(
              (l) =>
                l.receivedQuantity !== null &&
                (l.missingOutcome !== null ||
                  l.receivedQuantity >= (l.loadedQuantity ?? 0)),
            ),
          );
        const onRoad = mine.find(
          (r) => r.transport?.status === TransportStatus.NE_RRUGE,
        );
        const planned = mine.find(
          (r) => r.transport?.status === TransportStatus.PLANIFIKUAR,
        );
        const asked = mine.find(
          (r) => r.status === TransportRequestStatus.KERKUAR,
        );
        const state = allIn
          ? ('NE_OBJEKT' as const)
          : onRoad
            ? ('NE_RRUGE' as const)
            : planned
              ? ('PLANIFIKUAR' as const)
              : asked
                ? ('KERKUAR' as const)
                : mine.length
                  ? ('NE_OBJEKT' as const)
                  : ('PA_KERKESE' as const);
        const words = {
          NE_OBJEKT: 'Materiali është në objekt',
          NE_RRUGE: `Në rrugë · ${onRoad?.transport?.number ?? ''}`,
          PLANIFIKUAR: planned?.transport
            ? `Vjen ${dayWords(dayOf(planned.transport.day))} ${planned.transport.windowFrom} · ${planned.transport.number}`
            : 'I planifikuar',
          KERKUAR: `I kërkuar · ${asked?.number ?? ''} pret planin`,
          PA_KERKESE: 'Ende pa kërkesë transporti',
        }[state];
        const late =
          state !== 'NE_OBJEKT' &&
          p.status !== TerreniPhaseStatus.KRYER &&
          !!neededBy &&
          neededBy <= today;
        return {
          phaseId: p.id,
          code: p.code,
          nr: p.templatePhase.nr,
          title: p.templatePhase.title,
          planStart: start,
          neededBy,
          state,
          text: words,
          late,
          requests: mine.map((r) => ({
            number: r.number,
            what: r.lines
              .map((l) => `${l.quantity} ${l.product.name}`)
              .join(', '),
            trip: r.transport?.number ?? null,
          })),
          link: tabLink(projectId),
        };
      });
  }

  // ---------- «Kërkon vendimin tënd» (Pasqyra and Besi's board) ----------

  async decisions(ctx: TransportiContext) {
    if (!ctx.can.plan && !ctx.can.seeCost) return [];
    const since = new Date(Date.now() - 14 * 86_400_000);
    const trips = await this.prisma.transport.findMany({
      where: {
        OR: [
          { status: TransportStatus.PLANIFIKUAR, heldAt: { not: null } },
          { status: TransportStatus.NE_RRUGE, bouncedAt: { not: null } },
          { status: TransportStatus.NE_RRUGE, lateNotifiedAt: { not: null } },
          { claimStatus: TransportClaimStatus.HAPUR },
          {
            requests: {
              some: {
                lines: {
                  some: {
                    missingOutcome: null,
                    receivedQuantity: { not: null },
                    loadedQuantity: { not: null },
                  },
                },
              },
            },
          },
          {
            status: TransportStatus.MBYLLUR,
            extraCents: { gt: 0 },
            closedAt: { gte: since },
          },
        ],
      },
      include: tripInclude,
      orderBy: [{ day: 'asc' }, { id: 'asc' }],
    });
    const today = kosovoDay(new Date());
    const out: {
      key: string;
      kind: DecisionKind;
      tripId: number;
      number: string;
      project: { id: number; title: string } | null;
      title: string;
      body: string;
      /** The field phase would stop: the material is needed by now. */
      urgent: boolean;
      link: string;
      at: string;
    }[] = [];
    for (const t of trips) {
      const v = tripView(t);
      const project = t.project && { id: t.project.id, title: t.project.title };
      const link = t.projectId ? tabLink(t.projectId) : receivePath(t.id);
      const urgent = v.requests.some(
        (r) =>
          (!!r.neededBy && r.neededBy <= today) ||
          (!!r.phase?.planStart &&
            r.phase.planStart <= addCalendarDays(today, 1)),
      );
      const push = (
        kind: DecisionKind,
        title: string,
        body: string,
        at: Date | null,
      ) =>
        out.push({
          key: `${kind}-${t.id}`,
          kind,
          tripId: t.id,
          number: t.number,
          project,
          title,
          body,
          urgent,
          link,
          at: (at ?? t.updatedAt).toISOString(),
        });
      if (t.status === TransportStatus.PLANIFIKUAR && t.heldAt) {
        push(
          'HELD',
          `${t.number} është e mbajtur`,
          `${project?.title ?? ''} · ${dayWords(v.day)} ${v.windowFrom}: objekti nuk tha «Gati për pranim». Telefononi, ose caktoni një ditë tjetër.`,
          t.heldAt,
        );
      }
      if (t.status === TransportStatus.NE_RRUGE && t.bouncedAt) {
        push(
          'BOUNCED',
          `${t.number} u kthye pa u shkarkuar`,
          `${t.bounceReason ?? ''} · materiali është ende në kamion: caktoni ditën e re.`,
          t.bouncedAt,
        );
      } else if (t.status === TransportStatus.NE_RRUGE && t.lateNotifiedAt) {
        push(
          'LATE',
          `${t.number} vonohet`,
          `${project?.title ?? ''} · pritej deri ${v.windowTo}${urgent ? ' · faza e punës mund të ndalet' : ''}.`,
          t.lateNotifiedAt,
        );
      }
      if (t.claimStatus === TransportClaimStatus.HAPUR) {
        const damaged = v.lines.reduce((s, l) => s + (l.damaged ?? 0), 0);
        push(
          'DAMAGE',
          `${t.number}: dorëzim me dëmtim`,
          `${damaged ? `${damaged} copë të dëmtuara · ` : ''}ankesa për ${t.carrier ?? 'transportuesin'} është e hapur.`,
          t.claimOpenedAt,
        );
      }
      const missing = v.lines.filter(
        (l) => l.missing > 0 && l.missingOutcome === null,
      );
      if (missing.length) {
        push(
          'MISSING',
          `${t.number}: copa që mungojnë`,
          `${missing.map((l) => `${l.missing} ${l.product.name}`).join(', ')} janë ende «në rrugë». Vendosni: arritën apo humbën.`,
          t.receivedAt,
        );
      }
      if (
        ctx.can.seeCost &&
        t.status === TransportStatus.MBYLLUR &&
        (t.extraCents ?? 0) > 0 &&
        t.closedAt &&
        t.closedAt >= since
      ) {
        push(
          'EXTRA',
          `${t.number}: shtesë ${formatEuro(t.extraCents ?? 0)}`,
          `${project?.title ?? ''} · ${t.extraReason ?? ''}`,
          t.closedAt,
        );
      }
    }
    return out.sort(
      (a, b) => Number(b.urgent) - Number(a.urgent) || a.at.localeCompare(b.at),
    );
  }

  // ---------- Erza: the carrier's bill matched to its trips ----------

  async bills(ctx: TransportiContext) {
    if (!ctx.can.seeCost) throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
    const [trips, bills] = await Promise.all([
      this.prisma.transport.findMany({
        where: {
          status: TransportStatus.MBYLLUR,
          OR: [
            { carrier: { not: null } },
            { carrierSupplierId: { not: null } },
          ],
        },
        select: {
          id: true,
          number: true,
          day: true,
          vehicle: true,
          carrier: true,
          carrierSupplierId: true,
          priceCents: true,
          extraCents: true,
          billId: true,
          project: { select: { id: true, title: true } },
        },
        orderBy: [{ day: 'desc' }, { id: 'desc' }],
        take: 300,
      }),
      this.prisma.financeBill.findMany({
        where: {
          supplier: { supplierType: FinanceSupplierType.TRANSPORT },
        },
        select: {
          id: true,
          supplierNo: true,
          issuedOn: true,
          netEur: true,
          grossEur: true,
          supplier: { select: { id: true, name: true } },
        },
        orderBy: { issuedOn: 'desc' },
        take: 100,
      }),
    ]);
    const tripRow = (t: (typeof trips)[number]) => ({
      id: t.id,
      number: t.number,
      day: dayOf(t.day),
      vehicle: t.vehicle,
      carrier: t.carrier,
      carrierSupplierId: t.carrierSupplierId,
      project: t.project,
      costCents: tripCost(t) ?? 0,
    });
    return {
      unmatched: trips.filter((t) => t.billId === null).map(tripRow),
      bills: bills.map((b) => {
        const matched = trips.filter((t) => t.billId === b.id).map(tripRow);
        const tripsCents = matched.reduce((s, t) => s + t.costCents, 0);
        const netCents = Math.round(Number(b.netEur) * 100);
        return {
          id: b.id,
          number: b.supplierNo,
          issuedOn: dayOf(b.issuedOn),
          supplier: b.supplier,
          netCents,
          grossCents: Math.round(Number(b.grossEur) * 100),
          trips: matched,
          tripsCents,
          /** The bill (net) minus the trips' confirmed prices. */
          differenceCents: matched.length ? netCents - tripsCents : null,
        };
      }),
    };
  }

  async matchBill(ctx: TransportiContext, dto: MatchBillDto) {
    if (!ctx.can.seeCost) throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
    await this.prisma.$transaction(async (tx) => {
      const bill = await tx.financeBill.findUnique({
        where: { id: dto.billId },
        select: {
          id: true,
          supplierId: true,
          supplier: { select: { supplierType: true } },
        },
      });
      if (!bill) throw new NotFoundException('Fatura nuk u gjet');
      if (bill.supplier?.supplierType !== FinanceSupplierType.TRANSPORT) {
        throw new BadRequestException(
          'Fatura nuk është e një transportuesi (Furnitor i llojit transport).',
        );
      }
      const ids = [...new Set(dto.transportIds)];
      const trips = await tx.transport.findMany({
        where: { id: { in: ids } },
        select: {
          id: true,
          number: true,
          status: true,
          billId: true,
          carrierSupplierId: true,
        },
      });
      if (trips.length !== ids.length) {
        throw new NotFoundException('Transporti nuk u gjet');
      }
      for (const t of trips) {
        if (t.status !== TransportStatus.MBYLLUR) {
          throw new BadRequestException(
            `${t.number}: përputhet vetëm një transport i mbyllur (me çmimin përfundimtar).`,
          );
        }
        if (t.billId && t.billId !== bill.id) {
          throw new ConflictException(`${t.number} ka tashmë një faturë.`);
        }
        if (t.carrierSupplierId && t.carrierSupplierId !== bill.supplierId) {
          throw new BadRequestException(
            `${t.number} është i një transportuesi tjetër.`,
          );
        }
      }
      await tx.transport.updateMany({
        where: { id: { in: ids } },
        data: { billId: bill.id, billMatchedAt: new Date() },
      });
    }, TRANSPORTI_TX);
    return this.bills(ctx);
  }

  async unmatchBill(ctx: TransportiContext, transportId: number) {
    if (!ctx.can.seeCost) throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
    await this.prisma.transport.updateMany({
      where: { id: transportId },
      data: { billId: null, billMatchedAt: null },
    });
    return this.bills(ctx);
  }
}

export type DecisionRow = Awaited<
  ReturnType<TransportiFollowService['decisions']>
>[number];
