import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EmployeeDocKind } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ProjectFilesStorage } from '../../integrations/storage/project-files.storage';
import { NotificationsService } from '../notifications/notifications.service';
import { CancelDto, CreateCertificateDto } from './dto/employee-profile.dto';
import { PROFILE_FORBIDDEN } from './employee-profile.access';
import { EmployeeProfileService } from './employee-profile.service';
import { asDate } from './leave-data';
import { must, notifyOwners } from './profile-shared';

// Certifikatat (spec 8.2), phase 3: the employee or an owner adds one; an
// owner's is confirmed at once, otherwise the owners are told and confirm
// it. A wrong one is cancelled with a note, never deleted (A-2).
@Injectable()
export class CertificatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: ProjectFilesStorage,
    private readonly profile: EmployeeProfileService,
    private readonly notifications: NotificationsService,
  ) {}

  /** + Shto certifikatë: the employee or an owner; an owner's is confirmed. */
  async addCertificate(
    userId: number,
    employeeId: number,
    dto: CreateCertificateDto,
    file: Express.Multer.File | undefined,
  ) {
    const { can, viewer } = await this.profile.accessTo(userId, employeeId);
    const fail = async (e: Error) => {
      if (file) await this.files.discardUploads([file]);
      throw e;
    };
    if (!can.addCertificate)
      return fail(new ForbiddenException(PROFILE_FORBIDDEN));
    if (dto.issuedOn && dto.expiresOn && dto.expiresOn < dto.issuedOn)
      return fail(
        new BadRequestException('Data e skadimit është para lëshimit.'),
      );
    const stored = file
      ? await this.files.storeIn(`employees/${employeeId}`, file, 'document')
      : null;
    const name = dto.name.trim();
    return this.prisma.$transaction(async (tx) => {
      const document = stored
        ? await tx.employeeDocument.create({
            data: {
              employeeId,
              kind: EmployeeDocKind.CERTIFIKATE,
              name: stored.name,
              mimeType: stored.mimeType,
              size: stored.size,
              storagePath: stored.storagePath,
              note: name,
              uploadedById: userId,
            },
          })
        : null;
      const owner = viewer === 'owner';
      const row = await tx.certificate.create({
        data: {
          employeeId,
          name,
          issuedOn: dto.issuedOn ? asDate(dto.issuedOn) : null,
          expiresOn: dto.expiresOn ? asDate(dto.expiresOn) : null,
          documentId: document?.id ?? null,
          createdById: userId,
          confirmedById: owner ? userId : null,
          confirmedAt: owner ? new Date() : null,
        },
        select: { id: true },
      });
      await this.profile.log(
        tx,
        employeeId,
        userId,
        'certificate.create',
        `U shtua certifikata «${name}»${dto.expiresOn ? `, vlen deri ${dto.expiresOn}` : ''}.`,
      );
      if (!owner) {
        const person = await tx.employee.findUniqueOrThrow({
          where: { id: employeeId },
          select: { fullName: true },
        });
        await notifyOwners(this.notifications, tx, userId, {
          type: 'profile.certificate',
          title: `${person.fullName} shtoi një certifikatë`,
          body: `«${name}»: hapeni dhe konfirmojeni.`,
          link: `/company/${employeeId}/personal`,
        });
      }
      return row;
    });
  }

  /** An owner confirms the certificate (and its paper). */
  async confirmCertificate(userId: number, certificateId: number) {
    const row = await this.certificate(certificateId);
    const { can } = await this.profile.accessTo(userId, row.employeeId);
    must(can.confirmCertificate);
    return this.prisma.$transaction(async (tx) => {
      const done = await tx.certificate.updateMany({
        where: { id: certificateId, cancelledAt: null, confirmedAt: null },
        data: { confirmedAt: new Date(), confirmedById: userId },
      });
      if (!done.count) return { ok: true };
      await this.profile.log(
        tx,
        row.employeeId,
        userId,
        'certificate.confirm',
        `U konfirmua certifikata «${row.name}».`,
      );
      return { ok: true };
    });
  }

  /** A wrong certificate is cancelled with a note (owners). */
  async cancelCertificate(
    userId: number,
    certificateId: number,
    dto: CancelDto,
  ) {
    const row = await this.certificate(certificateId);
    const { can } = await this.profile.accessTo(userId, row.employeeId);
    must(can.confirmCertificate);
    return this.prisma.$transaction(async (tx) => {
      await tx.certificate.update({
        where: { id: certificateId },
        data: {
          cancelledAt: new Date(),
          cancelledById: userId,
          cancelNote: dto.note,
        },
      });
      await this.profile.log(
        tx,
        row.employeeId,
        userId,
        'certificate.cancel',
        `U anulua certifikata «${row.name}»: ${dto.note}.`,
      );
      return { ok: true };
    });
  }

  private async certificate(id: number) {
    const row = await this.prisma.certificate.findUnique({
      where: { id },
      select: { employeeId: true, name: true, cancelledAt: true },
    });
    if (!row || row.cancelledAt)
      throw new NotFoundException('Certifikata nuk u gjet');
    return row;
  }
}
