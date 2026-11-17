import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CustomsFileKind,
  CustomsRecord,
  CustomsReleaseStatus,
  Prisma,
  StockRole,
  StockUnit,
  UserKind,
} from '@prisma/client';
import { kosovoDay } from '../../common/kosovo-time';
import { trimToNull } from '../../common/normalize';
import { PrismaService } from '../../database/prisma.service';
import {
  CreateCustomsReservationDto,
  CreateCustomsShipmentDto,
  SaveCustomsDraftDto,
  SetCustomsSettingsDto,
  SetStorageCostDto,
  UpdateCustomsReservationDto,
  UpdateCustomsShipmentDto,
} from './dto/customs.dto';
import {
  customsDue,
  customsSum,
  daysInCustoms,
  inProcessOfShipment,
  kwpOf,
  leftInShipment,
  onRoadOf,
  openOfReservation,
  ProductRates,
  quantitiesOf,
  releasedFromShipment,
  requestLimit,
} from './customs.math';
import {
  can,
  canCancel,
  canCompleteStep,
  CustomsAction,
  CustomsUser,
  permissionsOf,
  rolesOf,
  stepRole,
} from './customs.permissions';
import { CustomsStore, day, firstName, money, toDay } from './customs.store';

export const NO_PERMISSION = 'Nuk keni leje për këtë veprim';

/** The four documents a shipment needs before the DUD. */
export const SHIPMENT_DOCUMENTS: CustomsFileKind[] = [
  CustomsFileKind.INVOICE,
  CustomsFileKind.PACKING_LIST,
  CustomsFileKind.CMR,
  CustomsFileKind.ORIGIN_CERTIFICATE,
];

/** A draft is the form's few fields, not a place to keep data. */
const MAX_DRAFT_CHARS = 4000;

const person = { select: { id: true, fullName: true, stockRole: true } };
const projectRef = { select: { id: true, title: true, siteType: true } };

const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);

/**
 * "Stoku doganor": the one picture every account reads (the board), and
 * the records around a release: shipments, reservations, product settings
 * and drafts. Every number in the board is derived here, from the records,
 * on each read; the amounts go only to the roles that may see them.
 */
@Injectable()
export class CustomsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: CustomsStore,
  ) {}

  /** Throws 403 unless the caller's role may do the action. */
  async allowed(userId: number, action: CustomsAction) {
    const user = await this.store.user(userId);
    if (!can(user, action)) throw new ForbiddenException(NO_PERMISSION);
    return user;
  }

  // ---------- The board ----------

  async board(userId: number) {
    const user = await this.store.user(userId);
    const amounts = can(user, 'seeAmounts');
    const transportCost = can(user, 'seeTransportCost');
    const now = new Date();
    const today = kosovoDay(now);

    const [shipments, reservations, releases, settings, draft, receivers] =
      await Promise.all([
        this.prisma.customsShipment.findMany({
          orderBy: [{ arrivedOn: 'asc' }, { id: 'asc' }],
          include: {
            supplier: { select: { id: true, name: true } },
            files: {
              where: { kind: { in: SHIPMENT_DOCUMENTS } },
              select: { id: true, kind: true, name: true },
            },
            allocations: {
              select: { dudNumber: true },
              where: { dudNumber: { not: null } },
            },
          },
        }),
        this.prisma.customsReservation.findMany({
          where: { removedAt: null },
          orderBy: { id: 'asc' },
          include: { project: projectRef, createdBy: person },
        }),
        this.prisma.customsRelease.findMany({
          orderBy: { id: 'desc' },
          include: {
            project: projectRef,
            receiver: person,
            requestedBy: person,
            steps: { orderBy: { step: 'asc' }, include: { doneBy: person } },
            allocations: {
              orderBy: { id: 'asc' },
              include: { shipment: { select: { number: true } } },
            },
            files: { select: { id: true, kind: true, name: true } },
          },
        }),
        this.prisma.customsProductSettings.findMany(),
        this.prisma.customsDraft.findUnique({ where: { userId } }),
        this.prisma.user.findMany({
          where: {
            stockRole: StockRole.REQUESTER,
            active: true,
            kind: UserKind.STAFF,
          },
          orderBy: { fullName: 'asc' },
          select: { id: true, fullName: true },
        }),
      ]);

    const productIds = [...new Set(shipments.map((s) => s.productId))];
    const products = await this.prisma.product.findMany({
      where: { id: { in: productIds } },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        sku: true,
        unit: true,
        powerWatts: true,
        supplier: { select: { name: true } },
      },
    });
    const records = await this.store.records(this.prisma);
    const rates = new Map<number, ProductRates>(
      settings.map((s) => [
        s.productId,
        {
          customsValue: money(s.customsValue),
          dutyRate: money(s.dutyRate),
          vatRate: money(s.vatRate),
        },
      ]),
    );
    const reservationById = new Map(records.reservations.map((r) => [r.id, r]));
    const shipmentById = new Map(records.shipments.map((s) => [s.id, s]));

    const productRows = products.map((p) => {
      const quantities = quantitiesOf(p.id, records);
      return {
        id: p.id,
        name: p.name,
        sku: p.sku,
        unit: p.unit,
        watts: p.powerWatts,
        supplier: p.supplier?.name ?? null,
        ...quantities,
        onRoad: onRoadOf(p.id, records),
        kwp: kwpOf(quantities.inCustoms, p.powerWatts),
        ...(amounts && {
          settings: rates.get(p.id) ?? null,
          due: customsSum(quantities.inCustoms, rates.get(p.id)),
        }),
      };
    });
    // Totals in "copë" add only what is counted in pieces.
    const pieces = productRows.filter((p) => p.unit === StockUnit.PIECE);
    const waitingProjects = new Set([
      ...reservations
        .filter((r) => {
          const record = reservationById.get(r.id);
          return record && openOfReservation(record, records.releases) > 0;
        })
        .map((r) => r.projectId),
      ...releases
        .filter(
          (r) =>
            r.status === CustomsReleaseStatus.ACTIVE && r.projectId !== null,
        )
        .map((r) => r.projectId as number),
    ]);
    const panelsWithoutWatts = pieces.some(
      (p) => p.inCustoms > 0 && p.kwp === null,
    );

    return {
      today,
      fetchedAt: now.toISOString(),
      me: {
        id: user.id,
        name: firstName(user.fullName),
        roles: rolesOf(user),
        can: permissionsOf(user),
      },
      totals: {
        inCustoms: sum(pieces.map((p) => p.inCustoms)),
        reserved: sum(pieces.map((p) => p.reserved)),
        free: sum(pieces.map((p) => p.free)),
        // Null ("—") when a product in customs has no watt value.
        kwp: panelsWithoutWatts ? null : sum(pieces.map((p) => p.kwp ?? 0)),
        waitingProjects: waitingProjects.size,
        ...(amounts && {
          due: customsDue(productIds, records, (id) => rates.get(id)),
        }),
      },
      products: productRows,
      shipments: shipments.map((s) => {
        const record = shipmentById.get(s.id)!;
        return {
          id: s.id,
          number: s.number,
          productId: s.productId,
          quantity: s.quantity,
          left: leftInShipment(record, records.releases),
          released: releasedFromShipment(s.id, records.releases),
          inProcess: inProcessOfShipment(s.id, records.releases),
          supplier: s.supplier,
          containerNumber: s.containerNumber,
          arrivedOn: day(s.arrivedOn),
          daysInCustoms: daysInCustoms(day(s.arrivedOn), today),
          opening: s.opening,
          note: s.note,
          dudNumbers: [...new Set(s.allocations.map((a) => a.dudNumber))],
          documents: SHIPMENT_DOCUMENTS.map((kind) => {
            const file = s.files.find((f) => f.kind === kind);
            return { kind, fileId: file?.id ?? null, name: file?.name ?? null };
          }),
          ...(amounts && { storageCostPerDay: money(s.storageCostPerDay) }),
        };
      }),
      reservations: reservations.map((r) => ({
        id: r.id,
        productId: r.productId,
        project: r.project,
        quantity: r.quantity,
        open: openOfReservation(reservationById.get(r.id)!, records.releases),
        neededOn: r.neededOn ? day(r.neededOn) : null,
        createdBy: r.createdBy ? firstName(r.createdBy.fullName) : null,
      })),
      releases: releases.map((r) => {
        const active = r.status === CustomsReleaseStatus.ACTIVE;
        const askedByLogistics = r.requestedBy.stockRole === StockRole.MANAGER;
        return {
          id: r.id,
          number: r.number,
          productId: r.productId,
          quantity: r.quantity,
          destination: r.destination,
          project: r.project,
          receiver: r.receiver
            ? { id: r.receiver.id, name: firstName(r.receiver.fullName) }
            : null,
          neededOn: r.neededOn ? day(r.neededOn) : null,
          requestedBy: {
            id: r.requestedBy.id,
            name: firstName(r.requestedBy.fullName),
            managesStock: askedByLogistics,
          },
          reservationId: r.reservationId,
          status: r.status,
          currentStep: r.currentStep,
          /** Whose turn the current step is (a role; the page names it). */
          waitsFor: active
            ? stepRole(r.currentStep, r, askedByLogistics)
            : null,
          waitingSince: r.waitingSince.toISOString(),
          closedAt: r.closedAt?.toISOString() ?? null,
          rejectReason: r.rejectReason,
          steps: r.steps.map((s) => ({
            step: s.step,
            doneAt: s.doneAt.toISOString(),
            doneBy: s.doneBy ? firstName(s.doneBy.fullName) : null,
            insteadOf: s.insteadOf,
          })),
          takenFrom: r.allocations.map((a) => ({
            shipmentId: a.shipmentId,
            shipment: a.shipment.number,
            quantity: a.quantity,
            dudNumber: a.dudNumber,
          })),
          transport: {
            carrier: r.carrier,
            truckPlate: r.truckPlate,
            driverPhone: r.driverPhone,
            pickupOn: r.pickupOn ? day(r.pickupOn) : null,
            ...(transportCost && { cost: money(r.transportCost) }),
          },
          receivedQuantity: r.receivedQuantity,
          receiptNote: r.receiptNote,
          files: r.files,
          ...(amounts && {
            estimate: customsSum(r.quantity, rates.get(r.productId)),
            customsPaid: money(r.customsPaid),
          }),
          my: {
            turn: active && canCompleteStep(user, r.currentStep, r),
            canCancel: canCancel(user, r),
          },
        };
      }),
      /** Who may be asked to receive on site. */
      receivers: receivers.map((u) => ({
        id: u.id,
        name: firstName(u.fullName),
      })),
      draft: draft?.data ?? null,
    };
  }

  // ---------- Shipments ----------

  async createShipment(dto: CreateCustomsShipmentDto, userId: number) {
    const user = await this.allowed(userId, 'writeShipment');
    if (dto.arrivedOn > kosovoDay(new Date())) {
      throw new BadRequestException(
        'Data e mbërritjes nuk mund të jetë në të ardhmen',
      );
    }
    return this.prisma.$transaction(async (tx) => {
      // The lock first: a repeated call waits here for the first one, then
      // finds its record and answers with it (never a second record).
      await this.store.lockProduct(tx, dto.productId);
      // A double click or a repeated call: the first shipment answers.
      const sent = await tx.customsShipment.findUnique({
        where: { clientKey: dto.clientKey },
        select: { id: true, number: true },
      });
      if (sent) return sent;
      await this.checkSupplier(tx, dto.supplierId);
      const number = await this.store.nextShipmentNumber(
        tx,
        dto.arrivedOn.slice(0, 4),
      );
      const shipment = await tx.customsShipment.create({
        data: {
          number,
          productId: dto.productId,
          quantity: dto.quantity,
          supplierId: dto.supplierId ?? null,
          containerNumber: trimToNull(dto.containerNumber) ?? null,
          arrivedOn: toDay(dto.arrivedOn),
          note: trimToNull(dto.note) ?? null,
          clientKey: dto.clientKey,
          createdById: user.id,
        },
        select: { id: true, number: true },
      });
      await this.store.history(tx, {
        record: CustomsRecord.SHIPMENT,
        recordId: shipment.id,
        action: 'CREATED',
        userId: user.id,
        new: { number, quantity: dto.quantity, arrivedOn: dto.arrivedOn },
      });
      return shipment;
    });
  }

  async updateShipment(
    id: number,
    dto: UpdateCustomsShipmentDto,
    userId: number,
  ) {
    const user = await this.allowed(userId, 'writeShipment');
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.customsShipment.findUnique({
        where: { id },
        include: { _count: { select: { allocations: true } } },
      });
      if (!before) throw new NotFoundException('Dërgesa nuk u gjet');
      await this.store.lockProduct(tx, before.productId);

      const quantityChanges =
        dto.quantity !== undefined && dto.quantity !== before.quantity;
      if (quantityChanges) {
        await this.checkNewQuantity(
          tx,
          before,
          dto.quantity!,
          user,
          dto.reason,
        );
      }
      if (dto.arrivedOn && dto.arrivedOn > kosovoDay(new Date())) {
        throw new BadRequestException(
          'Data e mbërritjes nuk mund të jetë në të ardhmen',
        );
      }
      await this.checkSupplier(tx, dto.supplierId);

      const data: Prisma.CustomsShipmentUncheckedUpdateInput = {
        quantity: dto.quantity,
        arrivedOn: dto.arrivedOn ? toDay(dto.arrivedOn) : undefined,
        supplierId: dto.supplierId,
        containerNumber: trimToNull(dto.containerNumber),
        note: trimToNull(dto.note),
      };
      const after = await tx.customsShipment.update({ where: { id }, data });
      await this.store.history(tx, {
        record: CustomsRecord.SHIPMENT,
        recordId: id,
        action: quantityChanges ? 'QUANTITY_CORRECTED' : 'CHANGED',
        userId: user.id,
        old: shipmentFacts(before),
        new: shipmentFacts(after),
        reason: trimToNull(dto.reason) ?? null,
      });
      return { id: after.id, number: after.number };
    });
  }

  /**
   * A shipment's quantity may change freely until a release takes from it.
   * After that it is a correction: admin only, with a reason. It can never
   * go below what was released or is in process, or make the product's
   * reserved quantity larger than what is in customs.
   */
  private async checkNewQuantity(
    tx: Prisma.TransactionClient,
    before: {
      id: number;
      productId: number;
      quantity: number;
      _count: { allocations: number };
    },
    quantity: number,
    user: CustomsUser,
    reason?: string | null,
  ) {
    if (before._count.allocations > 0) {
      if (!can(user, 'correctShipmentQuantity')) {
        throw new ForbiddenException(
          'Kjo dërgesë ka zhdoganime: sasinë e korrigjon vetëm një administrator.',
        );
      }
      if (!trimToNull(reason)) {
        throw new BadRequestException('Shkruani arsyen e korrigjimit');
      }
    }
    const records = await this.store.records(tx, before.productId);
    const taken =
      releasedFromShipment(before.id, records.releases) +
      inProcessOfShipment(before.id, records.releases);
    if (quantity < taken) {
      throw new ConflictException(
        `Nga kjo dërgesë janë zhdoganuar ose janë në proces ${taken}: sasia nuk mund të jetë më e vogël.`,
      );
    }
    const { inCustoms, reserved } = quantitiesOf(before.productId, records);
    const inCustomsAfter = inCustoms - before.quantity + quantity;
    if (reserved > inCustomsAfter) {
      throw new ConflictException(
        `Për këtë produkt janë rezervuar ${reserved}: në doganë nuk mund të mbeten më pak.`,
      );
    }
  }

  private async checkSupplier(
    tx: Prisma.TransactionClient,
    supplierId?: number | null,
  ) {
    if (supplierId == null) return;
    const supplier = await tx.supplier.findUnique({
      where: { id: supplierId },
      select: { id: true },
    });
    if (!supplier) throw new BadRequestException('Furnitori nuk u gjet');
  }

  async setStorageCost(id: number, dto: SetStorageCostDto, userId: number) {
    const user = await this.allowed(userId, 'changeSettings');
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.customsShipment.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Dërgesa nuk u gjet');
      await tx.customsShipment.update({
        where: { id },
        data: { storageCostPerDay: dto.storageCostPerDay },
      });
      await this.store.history(tx, {
        record: CustomsRecord.SHIPMENT,
        recordId: id,
        action: 'STORAGE_COST_CHANGED',
        userId: user.id,
        old: { storageCostPerDay: money(before.storageCostPerDay) },
        new: { storageCostPerDay: dto.storageCostPerDay },
      });
      return { id };
    });
  }

  // ---------- Reservations ----------

  async createReservation(dto: CreateCustomsReservationDto, userId: number) {
    const user = await this.allowed(userId, 'reserve');
    return this.prisma.$transaction(async (tx) => {
      // The lock first: a repeated call waits here for the first one, then
      // finds its record and answers with it (never a second record).
      await this.store.lockProduct(tx, dto.productId);
      const sent = await tx.customsReservation.findUnique({
        where: { clientKey: dto.clientKey },
        select: { id: true },
      });
      if (sent) return sent;
      const project = await tx.project.findUnique({
        where: { id: dto.projectId },
        select: { id: true },
      });
      if (!project) throw new BadRequestException('Projekti nuk u gjet');
      const records = await this.store.records(tx, dto.productId);
      const { free } = quantitiesOf(dto.productId, records);
      if (dto.quantity > free) throw new ConflictException(overFree(free));
      const reservation = await tx.customsReservation.create({
        data: {
          productId: dto.productId,
          projectId: dto.projectId,
          quantity: dto.quantity,
          neededOn: dto.neededOn ? toDay(dto.neededOn) : null,
          clientKey: dto.clientKey,
          createdById: user.id,
        },
        select: { id: true },
      });
      await this.store.history(tx, {
        record: CustomsRecord.RESERVATION,
        recordId: reservation.id,
        action: 'CREATED',
        userId: user.id,
        new: {
          projectId: dto.projectId,
          quantity: dto.quantity,
          neededOn: dto.neededOn ?? null,
        },
      });
      return reservation;
    });
  }

  async updateReservation(
    id: number,
    dto: UpdateCustomsReservationDto,
    userId: number,
  ) {
    const user = await this.allowed(userId, 'reserve');
    return this.prisma.$transaction(async (tx) => {
      const before = await this.openReservation(tx, id);
      await this.store.lockProduct(tx, before.productId);
      if (dto.quantity !== undefined && dto.quantity !== before.quantity) {
        const records = await this.store.records(tx, before.productId);
        const record = records.reservations.find((r) => r.id === id)!;
        const used =
          before.quantity - openOfReservation(record, records.releases);
        if (dto.quantity < used) {
          throw new ConflictException(
            `Nga ky rezervim janë kërkuar tashmë ${used}: sasia nuk mund të jetë më e vogël.`,
          );
        }
        // What it may hold: its own open part plus what is free.
        const limit = used + requestLimit(before.productId, id, records);
        if (dto.quantity > limit) {
          throw new ConflictException(overFree(limit - before.quantity));
        }
      }
      const after = await tx.customsReservation.update({
        where: { id },
        data: {
          quantity: dto.quantity,
          neededOn:
            dto.neededOn === undefined
              ? undefined
              : dto.neededOn === null
                ? null
                : toDay(dto.neededOn),
        },
      });
      await this.store.history(tx, {
        record: CustomsRecord.RESERVATION,
        recordId: id,
        action: 'CHANGED',
        userId: user.id,
        old: reservationFacts(before),
        new: reservationFacts(after),
      });
      return { id };
    });
  }

  /** The reservation ends; its row stays for the history. */
  async removeReservation(id: number, userId: number) {
    const user = await this.allowed(userId, 'reserve');
    return this.prisma.$transaction(async (tx) => {
      const before = await this.openReservation(tx, id);
      await this.store.lockProduct(tx, before.productId);
      await tx.customsReservation.update({
        where: { id },
        data: { removedAt: new Date() },
      });
      await this.store.history(tx, {
        record: CustomsRecord.RESERVATION,
        recordId: id,
        action: 'REMOVED',
        userId: user.id,
        old: reservationFacts(before),
      });
      return { id };
    });
  }

  private async openReservation(tx: Prisma.TransactionClient, id: number) {
    const reservation = await tx.customsReservation.findUnique({
      where: { id },
    });
    if (!reservation || reservation.removedAt) {
      throw new NotFoundException('Rezervimi nuk u gjet');
    }
    return reservation;
  }

  // ---------- Product settings ----------

  async setSettings(
    productId: number,
    dto: SetCustomsSettingsDto,
    userId: number,
  ) {
    const user = await this.allowed(userId, 'changeSettings');
    return this.prisma.$transaction(async (tx) => {
      await this.store.lockProduct(tx, productId);
      const before = await tx.customsProductSettings.findUnique({
        where: { productId },
      });
      const values = {
        customsValue: dto.customsValue ?? null,
        dutyRate: dto.dutyRate ?? null,
        vatRate: dto.vatRate ?? null,
      };
      await tx.customsProductSettings.upsert({
        where: { productId },
        create: { productId, ...values, updatedById: user.id },
        update: { ...values, updatedById: user.id },
      });
      await this.store.history(tx, {
        record: CustomsRecord.SETTINGS,
        recordId: productId,
        action: 'CHANGED',
        userId: user.id,
        old: before
          ? {
              customsValue: money(before.customsValue),
              dutyRate: money(before.dutyRate),
              vatRate: money(before.vatRate),
            }
          : null,
        new: values,
      });
      return { productId };
    });
  }

  // ---------- Drafts ----------

  /** "Ruaj si draft": one per person, seen only by them, reserving nothing. */
  async saveDraft(dto: SaveCustomsDraftDto, userId: number) {
    await this.allowed(userId, 'request');
    const data = dto.data as Prisma.InputJsonObject;
    if (JSON.stringify(data).length > MAX_DRAFT_CHARS) {
      throw new BadRequestException('Drafti është shumë i gjatë');
    }
    await this.prisma.customsDraft.upsert({
      where: { userId },
      create: { userId, data },
      update: { data },
    });
    return { saved: true };
  }

  async clearDraft(userId: number) {
    await this.prisma.customsDraft.deleteMany({ where: { userId } });
    return { saved: false };
  }
}

export const overFree = (free: number) =>
  `Nuk ka mjaftueshëm të lira në doganë: të lira janë ${Math.max(0, free)}.`;

const shipmentFacts = (s: {
  quantity: number;
  arrivedOn: Date;
  supplierId: number | null;
  containerNumber: string | null;
  note: string | null;
}) => ({
  quantity: s.quantity,
  arrivedOn: day(s.arrivedOn),
  supplierId: s.supplierId,
  containerNumber: s.containerNumber,
  note: s.note,
});

const reservationFacts = (r: {
  projectId: number;
  quantity: number;
  neededOn: Date | null;
}) => ({
  projectId: r.projectId,
  quantity: r.quantity,
  neededOn: r.neededOn ? day(r.neededOn) : null,
});
