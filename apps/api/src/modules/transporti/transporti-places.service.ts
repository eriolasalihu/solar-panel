import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DamageStatus,
  StockMovementType,
  StockRequestStatus,
  TransportKind,
  TransportRequestStatus,
  TransportStatus,
} from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { onRoadOf, quantitiesOf } from '../customs/customs.math';
import { CustomsStore } from '../customs/customs.store';
import { TRANSPORTI_FORBIDDEN } from './transporti-access';
import { dayOf, packingOf, productSelect } from './transporti-views';
import { TransportiContext } from './transporti.guard';

/**
 * L4 "Stoku: five places for every item" (Doganor · Depo · Në rrugë · Në
 * objekt · Dëmtuar), and the Doganor hand-off: a customs release's
 * Transporti request and trip ("Ndjekja e dërgesës" is that trip's page).
 */
@Injectable()
export class TransportiPlacesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly customs: CustomsStore,
  ) {}

  /** Where every piece of one product is now. */
  async places(ctx: TransportiContext, productId: number) {
    if (!ctx.can.view) throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: {
        ...productSelect,
        stockQuantity: true,
        warehouse: { select: { id: true, name: true } },
      },
    });
    if (!product) throw new NotFoundException('Produkti nuk u gjet');
    const [
      records,
      customsStock,
      onRoadLines,
      shortLines,
      siteLines,
      issued,
      damage,
    ] = await Promise.all([
      this.customs.records(this.prisma, productId),
      // «Stoku doganor» counts what was added as customs stock
      // (StockService.customs()): Doganor shows the same number.
      this.prisma.stockMovement.aggregate({
        where: { productId, customs: true, type: StockMovementType.IN },
        _sum: { quantity: true },
      }),
      // Loaded and not yet received: on a truck now.
      this.prisma.transportRequestLine.findMany({
        where: {
          productId,
          loadedQuantity: { not: null },
          receivedQuantity: null,
          request: {
            status: { not: TransportRequestStatus.ANULUAR },
            transport: { status: TransportStatus.NE_RRUGE },
          },
        },
        select: {
          loadedQuantity: true,
          request: {
            select: {
              kind: true,
              customsReleaseId: true,
              transport: { select: { id: true, number: true } },
            },
          },
        },
      }),
      // Received short and not settled yet: still counted as on the road
      // until someone says where the missing pieces went.
      this.prisma.transportRequestLine.findMany({
        where: {
          productId,
          loadedQuantity: { not: null },
          receivedQuantity: { not: null },
          missingSettledAt: null,
          request: {
            status: { not: TransportRequestStatus.ANULUAR },
            kind: { not: TransportKind.KTHIM },
          },
        },
        select: {
          loadedQuantity: true,
          receivedQuantity: true,
          request: {
            select: {
              transport: { select: { id: true, number: true } },
            },
          },
        },
      }),
      // Received on site (deliveries in, returns out).
      this.prisma.transportRequestLine.findMany({
        where: {
          productId,
          OR: [
            { receivedQuantity: { not: null } },
            { loadedQuantity: { not: null } },
          ],
          request: { status: { not: TransportRequestStatus.ANULUAR } },
        },
        select: {
          loadedQuantity: true,
          receivedQuantity: true,
          damagedQuantity: true,
          request: {
            select: {
              kind: true,
              project: { select: { id: true, title: true } },
            },
          },
        },
      }),
      // The older way: material handed out of the stock to a project.
      this.prisma.stockRequest.findMany({
        where: { productId, status: StockRequestStatus.ISSUED },
        select: {
          quantity: true,
          project: { select: { id: true, title: true } },
        },
      }),
      this.prisma.damageReport.findMany({
        where: { productId, status: DamageStatus.REPORTED },
        select: {
          quantity: true,
          location: true,
          project: { select: { id: true, title: true } },
        },
      }),
    ]);

    const customs = quantitiesOf(productId, records);
    const onRoad = new Map<
      number,
      {
        id: number;
        number: string;
        quantity: number;
        back: boolean;
        missing: number;
      }
    >();
    const row = (t: { id: number; number: string }, back: boolean) => {
      const r = onRoad.get(t.id) ?? {
        id: t.id,
        number: t.number,
        quantity: 0,
        back,
        missing: 0,
      };
      onRoad.set(t.id, r);
      return r;
    };
    // A customs release on a loaded "Direkt nga dogana" truck is counted
    // here, once, not also as "released" under Doganor.
    let customsOnTrucks = 0;
    for (const l of onRoadLines) {
      const t = l.request.transport;
      if (!t) continue;
      row(t, l.request.kind === TransportKind.KTHIM).quantity +=
        l.loadedQuantity ?? 0;
      if (l.request.customsReleaseId) customsOnTrucks += l.loadedQuantity ?? 0;
    }
    for (const l of shortLines) {
      const t = l.request.transport;
      const missing = (l.loadedQuantity ?? 0) - (l.receivedQuantity ?? 0);
      if (!t || missing <= 0) continue;
      const r = row(t, false);
      r.quantity += missing;
      r.missing += missing;
    }

    const sites = new Map<
      number,
      { id: number; title: string; quantity: number }
    >();
    const site = (p: { id: number; title: string }) => {
      const row = sites.get(p.id) ?? { ...p, quantity: 0 };
      sites.set(p.id, row);
      return row;
    };
    for (const l of siteLines) {
      if (l.request.kind === TransportKind.KTHIM) {
        // A return leaves the site when it is loaded.
        if (l.loadedQuantity !== null) {
          site(l.request.project).quantity -= l.loadedQuantity;
        }
      } else if (l.receivedQuantity !== null) {
        site(l.request.project).quantity +=
          l.receivedQuantity - (l.damagedQuantity ?? 0);
      }
    }
    for (const s of issued) {
      if (s.project) site(s.project).quantity += s.quantity;
    }

    const damaged = damage.reduce((n, d) => n + d.quantity, 0);
    return {
      /** Rule 1: the packing, editable from Stoku too. */
      product: {
        id: product.id,
        name: product.name,
        sku: product.sku,
        unit: product.unit,
        category: product.category,
        packing: packingOf(product),
        handling: product.transportHandling,
        manualUrl: product.handlingManualUrl,
      },
      customs: {
        /** The same number as this product's row in «Stoku doganor». */
        quantity: customsStock._sum.quantity ?? 0,
        reserved: customs.reserved,
        /** Released and not received yet (the customs' own trucks). */
        released: Math.max(0, onRoadOf(productId, records) - customsOnTrucks),
      },
      depot: {
        quantity: product.stockQuantity,
        warehouse: product.warehouse,
      },
      onRoad: {
        quantity: [...onRoad.values()]
          .filter((t) => !t.back)
          .reduce((n, t) => n + t.quantity, 0),
        trips: [...onRoad.values()],
      },
      onSite: {
        quantity: [...sites.values()].reduce(
          (n, s) => n + Math.max(0, s.quantity),
          0,
        ),
        projects: [...sites.values()]
          .filter((s) => s.quantity > 0)
          .sort((a, b) => b.quantity - a.quantity),
      },
      damaged: {
        quantity: damaged,
        where: damage.map((d) => ({
          quantity: d.quantity,
          location: d.location,
          project: d.project,
        })),
      },
    };
  }

  /** Stoku → Doganor: the Transporti side of one customs release. */
  async customsLink(ctx: TransportiContext, number: string) {
    if (!ctx.can.view) throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
    const release = await this.prisma.customsRelease.findUnique({
      where: { number },
      select: {
        id: true,
        number: true,
        projectId: true,
        destination: true,
        waitingSince: true,
        transportRequests: {
          where: { status: { not: TransportRequestStatus.ANULUAR } },
          select: {
            id: true,
            number: true,
            status: true,
            transport: {
              select: {
                id: true,
                number: true,
                status: true,
                day: true,
                windowFrom: true,
                windowTo: true,
              },
            },
          },
          orderBy: { id: 'desc' },
          take: 1,
        },
      },
    });
    if (!release) return { release: null, request: null, trip: null };
    const request = release.transportRequests[0] ?? null;
    const trip = request?.transport ?? null;
    return {
      release: {
        id: release.id,
        number: release.number,
        projectId: release.projectId,
        destination: release.destination,
        waitingSince: release.waitingSince.toISOString(),
      },
      request: request && {
        id: request.id,
        number: request.number,
        status: request.status,
      },
      trip: trip && {
        id: trip.id,
        number: trip.number,
        status: trip.status,
        day: dayOf(trip.day),
        windowFrom: trip.windowFrom,
        windowTo: trip.windowTo,
      },
    };
  }
}
