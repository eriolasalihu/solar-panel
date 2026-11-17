import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CustomsDestination,
  CustomsRecord,
  CustomsReleaseStatus,
  StockRole,
  UserKind,
} from '@prisma/client';
import { trimToNull } from '../../common/normalize';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  CancelCustomsReleaseDto,
  CreateCustomsReleaseDto,
} from './dto/customs.dto';
import { openOfReservation, requestLimit } from './customs.math';
import {
  APPROVAL_STEP,
  can,
  canCancel,
  CustomsRole,
  FIRST_STEP,
  PAYMENT_STEP,
  rolesOf,
} from './customs.permissions';
import { NO_PERMISSION, overFree } from './customs.service';
import { CustomsStore, Db, firstName, toDay } from './customs.store';

/** Where the page shows a release. */
export const releaseLink = (number: string) =>
  `/stock/doganor/dergesa/${number}`;

/**
 * A release from customs: the request (step 1) and its cancellation. The
 * steps after it (approval to receipt), corrections and undo are in
 * customs-steps.service.ts.
 */
@Injectable()
export class CustomsReleasesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: CustomsStore,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * Step 1: whoever needs the material asks. The quantity becomes
   * Rezervuar; nothing leaves customs. The check against "I lirë" and the
   * write are one transaction under the product lock.
   */
  async create(dto: CreateCustomsReleaseDto, userId: number) {
    const user = await this.store.user(userId);
    if (!can(user, 'request')) throw new ForbiddenException(NO_PERMISSION);
    const onSite = dto.destination === CustomsDestination.SITE;
    if (onSite && (dto.projectId == null || dto.receiverId == null)) {
      throw new BadRequestException(
        'Për terren zgjidhni projektin dhe kush e pranon.',
      );
    }
    if (onSite && !dto.neededOn) {
      throw new BadRequestException('Zgjidhni datën kur duhet në terren.');
    }

    return this.prisma.$transaction(async (tx) => {
      // The lock first: a repeated call waits here for the first one, then
      // finds its record and answers with it (never a second record).
      await this.store.lockProduct(tx, dto.productId);
      // A double click or a repeated call: the first release answers.
      const sent = await tx.customsRelease.findUnique({
        where: { clientKey: dto.clientKey },
        select: { id: true, number: true },
      });
      if (sent) return sent;
      if (onSite) await this.checkSite(tx, dto.projectId!, dto.receiverId!);

      const records = await this.store.records(tx, dto.productId);
      const reservationId = onSite
        ? await this.ownReservation(tx, dto, records)
        : null;
      const limit = requestLimit(dto.productId, reservationId, records);
      if (dto.quantity > limit) throw new ConflictException(overFree(limit));

      const number = await this.store.nextReleaseNumber(tx);
      const release = await tx.customsRelease.create({
        data: {
          number,
          productId: dto.productId,
          quantity: dto.quantity,
          destination: dto.destination,
          projectId: onSite ? dto.projectId : null,
          receiverId: onSite ? dto.receiverId : null,
          neededOn: onSite && dto.neededOn ? toDay(dto.neededOn) : null,
          requestedById: user.id,
          reservationId,
          currentStep: APPROVAL_STEP,
          clientKey: dto.clientKey,
          steps: { create: { step: FIRST_STEP, doneById: user.id } },
        },
        select: { id: true, number: true },
      });
      await this.store.history(tx, {
        record: CustomsRecord.RELEASE,
        recordId: release.id,
        action: 'REQUESTED',
        step: FIRST_STEP,
        userId: user.id,
        new: {
          number,
          quantity: dto.quantity,
          destination: dto.destination,
          projectId: onSite ? dto.projectId : null,
          reservationId,
        },
      });
      // The request is sent: the draft it may have come from is used up.
      await tx.customsDraft.deleteMany({ where: { userId: user.id } });

      // Only whose turn is next: the stock manager, or the admins when
      // the stock manager is the one asking.
      const approvers = await this.store.usersWithRole(
        tx,
        rolesOf(user).includes(CustomsRole.LOGISTICS)
          ? CustomsRole.ADMIN
          : CustomsRole.LOGISTICS,
      );
      await this.notifications.notify(
        tx,
        approvers.filter((id) => id !== user.id),
        {
          type: 'CUSTOMS_RELEASE_REQUESTED',
          title: `${number}: kërkesë e re për zhdoganim`,
          body: `${firstName(user.fullName)} kërkon ${dto.quantity} copë. Pret aprovimin tuaj.`,
          link: releaseLink(number),
        },
      );
      return release;
    });
  }

  /** The project exists, and the receiver is an engineer who can log in. */
  private async checkSite(tx: Db, projectId: number, receiverId: number) {
    const [project, receiver] = await Promise.all([
      tx.project.findUnique({ where: { id: projectId }, select: { id: true } }),
      tx.user.findFirst({
        where: {
          id: receiverId,
          active: true,
          kind: UserKind.STAFF,
          stockRole: { in: [StockRole.REQUESTER, StockRole.ADMIN] },
        },
        select: { id: true },
      }),
    ]);
    if (!project) throw new BadRequestException('Projekti nuk u gjet');
    if (!receiver) {
      throw new BadRequestException('Pranuesi duhet të jetë një inxhinier.');
    }
  }

  /**
   * The reservation a site request is made from: an open one, for the same
   * product and the request's own project. Anything else is no reservation
   * (the request then takes from the free stock).
   */
  private async ownReservation(
    tx: Db,
    dto: CreateCustomsReleaseDto,
    records: Awaited<ReturnType<CustomsStore['records']>>,
  ): Promise<number | null> {
    if (dto.reservationId == null) return null;
    const reservation = await tx.customsReservation.findUnique({
      where: { id: dto.reservationId },
      select: { id: true, productId: true, projectId: true, removedAt: true },
    });
    const record = records.reservations.find((r) => r.id === dto.reservationId);
    const fits =
      reservation &&
      record &&
      !reservation.removedAt &&
      reservation.productId === dto.productId &&
      reservation.projectId === dto.projectId &&
      openOfReservation(record, records.releases) > 0;
    return fits ? reservation.id : null;
  }

  /**
   * Cancel: the person who asked until customs is paid, an admin until the
   * release. The quantity is free again and a reservation it came from is
   * whole again (both follow from the status). A paid amount stays on the
   * record.
   */
  async cancel(id: number, dto: CancelCustomsReleaseDto, userId: number) {
    const user = await this.store.user(userId);
    return this.prisma.$transaction(async (tx) => {
      const found = await tx.customsRelease.findUnique({
        where: { id },
        select: { productId: true },
      });
      if (!found) throw new NotFoundException('Zhdoganimi nuk u gjet');
      await this.store.lockProduct(tx, found.productId);
      // Read again under the lock: someone may have moved it meanwhile.
      const release = await tx.customsRelease.findUniqueOrThrow({
        where: { id },
      });
      if (release.status !== CustomsReleaseStatus.ACTIVE) {
        throw new ConflictException('Kjo kërkesë është mbyllur tashmë.');
      }
      if (!canCancel(user, release)) {
        throw new ForbiddenException(
          release.currentStep > PAYMENT_STEP
            ? 'Malli ka dalë nga dogana ose dogana është paguar: kërkesën e anulon vetëm një administrator, deri në lirim.'
            : NO_PERMISSION,
        );
      }
      const now = new Date();
      await tx.customsRelease.update({
        where: { id },
        data: { status: CustomsReleaseStatus.CANCELLED, closedAt: now },
      });
      await this.store.history(tx, {
        record: CustomsRecord.RELEASE,
        recordId: id,
        action: 'CANCELLED',
        step: release.currentStep,
        userId: user.id,
        old: { status: release.status, currentStep: release.currentStep },
        new: { status: CustomsReleaseStatus.CANCELLED },
        reason: trimToNull(dto.reason) ?? null,
      });
      if (release.requestedById !== user.id) {
        await this.notifications.notify(tx, [release.requestedById], {
          type: 'CUSTOMS_RELEASE_CANCELLED',
          title: `${release.number}: kërkesa u anulua`,
          body: `E anuloi ${firstName(user.fullName)}.`,
          link: releaseLink(release.number),
        });
      }
      return { id, number: release.number };
    });
  }
}
