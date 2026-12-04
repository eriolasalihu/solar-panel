import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  TransportKind,
  TransportPhotoKind,
  TransportRequestStatus,
  TransportStatus,
} from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ProjectFilesStorage } from '../../integrations/storage/project-files.storage';
import { UrlSigner } from '../../integrations/storage/url-signer';
import { TRANSPORTI_FORBIDDEN } from './transporti-access';
import { canReceiveTrip } from './transporti-people';
import { tripInclude } from './transporti-views';
import { TransportiContext } from './transporti.guard';

export const MAX_TRIP_PHOTOS = 12;
export const MAX_TRIP_PHOTO_BYTES = 15 * 1024 * 1024;
const URL_PURPOSE = 'transport-photo';
const URL_TTL_SECONDS = 12 * 60 * 60;
const PHOTO_MESSAGE = 'Fotoja duhet të jetë imazh (JPG, PNG, WEBP ose HEIC).';

/** Taken at the depot (the loader) or on site (the receiver). */
const AT_DEPOT: TransportPhotoKind[] = [
  TransportPhotoKind.NGARKESA,
  TransportPhotoKind.RRIPAT,
];

export const KIND_LABEL: Record<TransportPhotoKind, string> = {
  NGARKESA: 'Ngarkesa nga prapa',
  RRIPAT: 'Rripat',
  PALETA: 'Paleta',
  PANELET: 'Panelet',
  KTHIM: 'Kthimi',
};

const photoDir = (tripId: number) => `transport/${tripId}`;

/**
 * The photos of a trip (blueprint §7 and the DMEGC manual: what a claim
 * needs). Stored like the damage photos: the uploads folder (R2 when set),
 * served through a signed link because <img src> sends no login.
 */
@Injectable()
export class TransportiPhotosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: ProjectFilesStorage,
    private readonly signer: UrlSigner,
  ) {}

  async upload(
    ctx: TransportiContext,
    tripId: number,
    kind: TransportPhotoKind,
    file: Express.Multer.File | undefined,
  ) {
    if (!file) throw new BadRequestException('Zgjidhni një foto.');
    const trip = await this.prisma.transport.findUnique({
      where: { id: tripId },
      include: tripInclude,
    });
    if (!trip) {
      await this.files.discardUploads([file]);
      throw new NotFoundException('Transporti nuk u gjet');
    }
    try {
      const atDepot = AT_DEPOT.includes(kind);
      const may = atDepot
        ? ctx.can.load
        : await canReceiveTrip(this.prisma, ctx, trip);
      if (!may) throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
      const open: TransportStatus[] = atDepot
        ? [TransportStatus.PLANIFIKUAR, TransportStatus.NE_RRUGE]
        : [TransportStatus.NE_RRUGE, TransportStatus.DOREZUAR];
      if (!open.includes(trip.status)) {
        throw new BadRequestException(
          'Ky transport nuk merr më foto të këtij lloji.',
        );
      }
      if (trip.photos.length >= MAX_TRIP_PHOTOS) {
        throw new BadRequestException(
          `Një transport ka deri ${MAX_TRIP_PHOTOS} foto.`,
        );
      }
    } catch (e) {
      await this.files.discardUploads([file]);
      throw e;
    }
    const stored = await this.files.storeImageIn(
      photoDir(tripId),
      file,
      PHOTO_MESSAGE,
    );
    const photo = await this.prisma.transportPhoto.create({
      data: {
        transportId: tripId,
        kind,
        storagePath: stored.storagePath,
        mime: stored.mimeType,
        size: stored.size,
        createdById: ctx.user.id,
      },
      select: { id: true, kind: true, createdAt: true },
    });
    return this.view(photo);
  }

  /**
   * «Kthe material» (§3 kind 5, §7 Projektet): the photo of what goes
   * back, on the request. It moves to the trip when the request is planned.
   */
  async uploadForRequest(
    ctx: TransportiContext,
    requestId: number,
    file: Express.Multer.File | undefined,
  ) {
    if (!file) throw new BadRequestException('Zgjidhni një foto.');
    const request = await this.prisma.transportRequest.findUnique({
      where: { id: requestId },
      select: {
        id: true,
        kind: true,
        status: true,
        requestedById: true,
        _count: { select: { photos: true } },
      },
    });
    try {
      if (!request) throw new NotFoundException('Kërkesa nuk u gjet');
      const may = request.requestedById === ctx.user.id || ctx.can.plan;
      if (!may) throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
      if (request.kind !== TransportKind.KTHIM) {
        throw new BadRequestException('Foto merr vetëm një kërkesë kthimi.');
      }
      if (request.status !== TransportRequestStatus.KERKUAR) {
        throw new BadRequestException('Kërkesa është planifikuar tashmë.');
      }
      if (request._count.photos >= MAX_TRIP_PHOTOS) {
        throw new BadRequestException(
          `Një kërkesë ka deri ${MAX_TRIP_PHOTOS} foto.`,
        );
      }
    } catch (e) {
      await this.files.discardUploads([file]);
      throw e;
    }
    const stored = await this.files.storeImageIn(
      `transport/kerkesa-${requestId}`,
      file,
      PHOTO_MESSAGE,
    );
    const photo = await this.prisma.transportPhoto.create({
      data: {
        requestId,
        kind: TransportPhotoKind.KTHIM,
        storagePath: stored.storagePath,
        mime: stored.mimeType,
        size: stored.size,
        createdById: ctx.user.id,
      },
      select: { id: true, kind: true, createdAt: true },
    });
    return this.view(photo);
  }

  /** The photos of a return request, with signed links. */
  async listForRequest(requestId: number) {
    const photos = await this.prisma.transportPhoto.findMany({
      where: { requestId },
      select: { id: true, kind: true, createdAt: true },
      orderBy: { id: 'asc' },
    });
    return photos.map((p) => this.view(p));
  }

  /** Who took it, or a planner, while the trip is not closed. */
  async remove(ctx: TransportiContext, photoId: number) {
    const photo = await this.prisma.transportPhoto.findUnique({
      where: { id: photoId },
      select: {
        id: true,
        storagePath: true,
        createdById: true,
        transport: { select: { status: true } },
      },
    });
    if (!photo) throw new NotFoundException('Fotoja nuk u gjet');
    if (photo.createdById !== ctx.user.id && !ctx.can.plan) {
      throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
    }
    if (photo.transport?.status === TransportStatus.MBYLLUR) {
      throw new BadRequestException('Transporti është mbyllur.');
    }
    await this.prisma.transportPhoto.delete({ where: { id: photoId } });
    await this.files.remove(photo.storagePath).catch(() => undefined);
    return { ok: true };
  }

  /** The photos of a trip, with signed links. */
  async list(tripId: number) {
    const photos = await this.prisma.transportPhoto.findMany({
      where: { transportId: tripId },
      select: { id: true, kind: true, createdAt: true },
      orderBy: { id: 'asc' },
    });
    return photos.map((p) => this.view(p));
  }

  verify(photoId: number, exp?: string, sig?: string) {
    return this.signer.verify(URL_PURPOSE, photoId, exp, sig);
  }

  async content(photoId: number) {
    const photo = await this.prisma.transportPhoto.findUnique({
      where: { id: photoId },
      select: { storagePath: true, mime: true },
    });
    if (!photo) throw new NotFoundException('Fotoja nuk u gjet');
    const { stream, size } = await this.files.open(photo.storagePath);
    return { stream, size, mimeType: photo.mime };
  }

  private view(p: { id: number; kind: TransportPhotoKind; createdAt: Date }) {
    const exp = this.signer.expiry(URL_TTL_SECONDS);
    return {
      id: p.id,
      kind: p.kind,
      label: KIND_LABEL[p.kind],
      createdAt: p.createdAt.toISOString(),
      url: `/transporti/foto/${p.id}/content?${this.signer.query(URL_PURPOSE, p.id, exp)}`,
    };
  }
}
