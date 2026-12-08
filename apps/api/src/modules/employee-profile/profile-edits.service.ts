import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ContractKind, EmployeeDocKind, EmployeeStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ProjectFilesStorage } from '../../integrations/storage/project-files.storage';
import {
  CancelDto,
  CreateContractDto,
  CreateEducationDto,
  LeaveCompanyDto,
  UpdateDutiesDto,
  UpdateHeaderDto,
  UpdatePersonalDto,
  UploadDocumentDto,
} from './dto/employee-profile.dto';
import { PROFILE_FORBIDDEN } from './employee-profile.access';
import {
  encryptText,
  last4,
  PROFILE_KEY_MISSING,
  profileKey,
} from './profile-crypto';
import { must } from './profile-shared';
import { asDate } from './leave-data';
import {
  DOCUMENT_LABEL,
  EmployeeProfileService,
} from './employee-profile.service';

const optDate = (d: string | null | undefined) =>
  d === undefined ? undefined : d === null ? null : asDate(d);

const PERSONAL_FIELD_LABEL: Record<keyof UpdatePersonalDto, string> = {
  legalName: 'emri',
  bornOn: 'datëlindja',
  personalNo: 'numri personal',
  address: 'adresa',
  privatePhone: 'telefoni privat',
  privateEmail: 'email-i privat',
  emergencyName: 'kontakti emergjent',
  emergencyRelation: 'lidhja e kontaktit',
  emergencyPhone: 'telefoni i kontaktit',
};

// The profile's writes (phase 1): Ndrysho profilin, Largohet / Kthe në Aktiv,
// the personal data, education, contracts and annexes, the duties and the
// documents. Each checks the right again and writes one audit row; a wrong
// row is cancelled with a note, never deleted (A-2).
@Injectable()
export class ProfileEditsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: ProjectFilesStorage,
    private readonly profile: EmployeeProfileService,
  ) {}

  /** Ndrysho profilin (owners). */
  async updateHeader(userId: number, employeeId: number, dto: UpdateHeaderDto) {
    const { can } = await this.profile.accessTo(userId, employeeId);
    must(can.editHeader);
    if (dto.reportsToId === employeeId) {
      throw new BadRequestException('Një person nuk raporton te vetja.');
    }
    if (dto.reportsToId) {
      const boss = await this.prisma.employee.findUnique({
        where: { id: dto.reportsToId },
        select: { id: true },
      });
      if (!boss)
        throw new BadRequestException('Personi i zgjedhur nuk ekziston.');
    }
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.employee.update({
        where: { id: employeeId },
        data: {
          fullName: dto.fullName?.trim(),
          role: dto.role?.trim(),
          department: dto.department,
          reportsToId: dto.reportsToId,
          email:
            dto.email === undefined ? undefined : dto.email?.trim() || null,
          phone:
            dto.phone === undefined ? undefined : dto.phone?.trim() || null,
        },
        select: { id: true },
      });
      await this.profile.log(
        tx,
        employeeId,
        userId,
        'header.update',
        'Të dhënat e punës u ndryshuan.',
      );
      return updated;
    });
  }

  /** "Shëno si të larguar" (owners): the profile stays (rule A-8). */
  async leaveCompany(userId: number, employeeId: number, dto: LeaveCompanyDto) {
    const { can } = await this.profile.accessTo(userId, employeeId);
    must(can.editHeader);
    return this.prisma.$transaction(async (tx) => {
      await tx.employee.update({
        where: { id: employeeId },
        data: { status: EmployeeStatus.LARGUAR, leftOn: asDate(dto.leftOn) },
      });
      await this.profile.log(
        tx,
        employeeId,
        userId,
        'status.larguar',
        `U shënua si i larguar më ${dto.leftOn}${dto.note ? `: ${dto.note}` : ''}.`,
      );
      return { ok: true };
    });
  }

  /** Back to Aktiv (a mistake, or a return). */
  async rejoin(userId: number, employeeId: number) {
    const { can } = await this.profile.accessTo(userId, employeeId);
    must(can.editHeader);
    return this.prisma.$transaction(async (tx) => {
      await tx.employee.update({
        where: { id: employeeId },
        data: { status: EmployeeStatus.AKTIV, leftOn: null },
      });
      await this.profile.log(
        tx,
        employeeId,
        userId,
        'status.aktiv',
        'U kthye në aktiv.',
      );
      return { ok: true };
    });
  }

  /** Profili personal: owners all, the employee the contact fields only. */
  async updatePersonal(
    userId: number,
    employeeId: number,
    dto: UpdatePersonalDto,
  ) {
    const { can } = await this.profile.accessTo(userId, employeeId);
    must(can.editOwnContacts || can.editPersonal);
    const ownerOnly: (keyof UpdatePersonalDto)[] = [
      'legalName',
      'bornOn',
      'personalNo',
    ];
    if (!can.editPersonal && ownerOnly.some((k) => dto[k] !== undefined)) {
      throw new ForbiddenException(
        'Emrin, datëlindjen dhe numrin personal i ndryshojnë vetëm pronarët.',
      );
    }
    let personalNo:
      | { personalNoEncrypted: string | null; personalNoLast4: string | null }
      | undefined;
    if (dto.personalNo !== undefined) {
      if (dto.personalNo === null) {
        personalNo = { personalNoEncrypted: null, personalNoLast4: null };
      } else {
        const key = profileKey();
        if (!key) throw new BadRequestException(PROFILE_KEY_MISSING);
        const clean = dto.personalNo.replace(/\s+/g, '');
        personalNo = {
          personalNoEncrypted: encryptText(clean, key),
          personalNoLast4: last4(clean),
        };
      }
    }
    const data = {
      legalName: dto.legalName,
      bornOn: optDate(dto.bornOn),
      address: dto.address,
      privatePhone: dto.privatePhone,
      privateEmail: dto.privateEmail,
      emergencyName: dto.emergencyName,
      emergencyRelation: dto.emergencyRelation,
      emergencyPhone: dto.emergencyPhone,
      ...personalNo,
      updatedById: userId,
    };
    return this.prisma.$transaction(async (tx) => {
      await tx.personalDetails.upsert({
        where: { employeeId },
        create: { employeeId, createdById: userId, ...data },
        update: data,
      });
      // The audit names the fields, never their values.
      const fields = Object.entries(dto)
        .filter(([, v]) => v !== undefined)
        .map(([k]) => PERSONAL_FIELD_LABEL[k as keyof UpdatePersonalDto])
        .filter(Boolean);
      await this.profile.log(
        tx,
        employeeId,
        userId,
        'personal.update',
        `Të dhënat personale u ndryshuan: ${fields.join(', ') || '—'}.`,
      );
      return { ok: true };
    });
  }

  async addEducation(
    userId: number,
    employeeId: number,
    dto: CreateEducationDto,
  ) {
    const { can } = await this.profile.accessTo(userId, employeeId);
    must(can.editPersonal);
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.education.create({
        data: {
          employeeId,
          degree: dto.degree.trim(),
          field: dto.field?.trim() || null,
          school: dto.school.trim(),
          year: dto.year ?? null,
          createdById: userId,
        },
        select: { id: true },
      });
      await this.profile.log(
        tx,
        employeeId,
        userId,
        'education.create',
        `U shtua arsimi: ${dto.degree}, ${dto.school}.`,
      );
      return row;
    });
  }

  async cancelEducation(userId: number, educationId: number, dto: CancelDto) {
    const row = await this.prisma.education.findUnique({
      where: { id: educationId },
      select: { employeeId: true, cancelledAt: true, degree: true },
    });
    if (!row || row.cancelledAt)
      throw new NotFoundException('Rreshti nuk u gjet');
    const { can } = await this.profile.accessTo(userId, row.employeeId);
    must(can.editPersonal);
    return this.prisma.$transaction(async (tx) => {
      await tx.education.update({
        where: { id: educationId },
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
        'education.cancel',
        `U anulua arsimi ${row.degree}: ${dto.note}.`,
      );
      return { ok: true };
    });
  }

  /** A new contract or annex: a new row, the old ones stay (rule A-2). */
  async addContract(
    userId: number,
    employeeId: number,
    dto: CreateContractDto,
    file: Express.Multer.File | undefined,
  ) {
    const { can } = await this.profile.accessTo(userId, employeeId);
    if (!can.editContract) {
      if (file) await this.files.discardUploads([file]);
      throw new ForbiddenException(PROFILE_FORBIDDEN);
    }
    if (dto.endsOn && dto.endsOn < dto.startsOn) {
      if (file) await this.files.discardUploads([file]);
      throw new BadRequestException('Data e mbarimit është para fillimit.');
    }
    if (dto.kind === ContractKind.CONTRACT && !dto.type) {
      if (file) await this.files.discardUploads([file]);
      throw new BadRequestException('Zgjidhni llojin e kontratës.');
    }
    const stored = file
      ? await this.files.storeIn(`employees/${employeeId}`, file, 'document')
      : null;
    const annex = dto.kind === ContractKind.ANNEX;
    return this.prisma.$transaction(async (tx) => {
      const document = stored
        ? await tx.employeeDocument.create({
            data: {
              employeeId,
              kind: annex ? EmployeeDocKind.ANEKS : EmployeeDocKind.KONTRATE,
              name: stored.name,
              mimeType: stored.mimeType,
              size: stored.size,
              storagePath: stored.storagePath,
              uploadedById: userId,
            },
          })
        : null;
      const row = await tx.employmentContract.create({
        data: {
          employeeId,
          kind: dto.kind,
          type: dto.type ?? null,
          number: dto.number ?? null,
          signedOn: optDate(dto.signedOn) ?? null,
          startsOn: asDate(dto.startsOn),
          endsOn: optDate(dto.endsOn) ?? null,
          probationEndsOn: optDate(dto.probationEndsOn) ?? null,
          hoursPerWeek: dto.hoursPerWeek ?? null,
          workplace: dto.workplace ?? null,
          noticeDays: dto.noticeDays ?? null,
          note: dto.note ?? null,
          documentId: document?.id ?? null,
          createdById: userId,
        },
        select: { id: true },
      });
      await this.profile.log(
        tx,
        employeeId,
        userId,
        annex ? 'annex.create' : 'contract.create',
        annex
          ? `U shtua një aneks, nga ${dto.startsOn}.`
          : `U shtua një kontratë, nga ${dto.startsOn}${dto.endsOn ? ` deri ${dto.endsOn}` : ''}.`,
      );
      return row;
    });
  }

  async cancelContract(userId: number, contractId: number, dto: CancelDto) {
    const row = await this.prisma.employmentContract.findUnique({
      where: { id: contractId },
      select: { employeeId: true, cancelledAt: true, kind: true },
    });
    if (!row || row.cancelledAt)
      throw new NotFoundException('Kontrata nuk u gjet');
    const { can } = await this.profile.accessTo(userId, row.employeeId);
    must(can.editContract);
    return this.prisma.$transaction(async (tx) => {
      await tx.employmentContract.update({
        where: { id: contractId },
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
        'contract.cancel',
        `${row.kind === ContractKind.ANNEX ? 'Aneksi' : 'Kontrata'} u anulua: ${dto.note}.`,
      );
      return { ok: true };
    });
  }

  /** Përgjegjësitë: the whole list in order (owners). */
  async updateDuties(userId: number, employeeId: number, dto: UpdateDutiesDto) {
    const { can } = await this.profile.accessTo(userId, employeeId);
    must(can.editDuties);
    const lines = dto.lines.map((l) => l.trim()).filter(Boolean);
    return this.prisma.$transaction(async (tx) => {
      await tx.jobDuty.deleteMany({ where: { employeeId } });
      if (lines.length) {
        await tx.jobDuty.createMany({
          data: lines.map((text, position) => ({
            employeeId,
            position,
            text,
            createdById: userId,
          })),
        });
      }
      await this.profile.log(
        tx,
        employeeId,
        userId,
        'duties.update',
        `Përgjegjësitë u ndryshuan (${lines.length} rreshta).`,
      );
      return { ok: true };
    });
  }

  async uploadDocument(
    userId: number,
    employeeId: number,
    dto: UploadDocumentDto,
    file: Express.Multer.File | undefined,
  ) {
    if (!file)
      throw new BadRequestException('Zgjidhni skedarin (fusha «file»)');
    const { can } = await this.profile.accessTo(userId, employeeId);
    if (!can.uploadDocuments || !can.documentKinds.includes(dto.kind)) {
      await this.files.discardUploads([file]);
      throw new ForbiddenException(PROFILE_FORBIDDEN);
    }
    const stored = await this.files.storeIn(
      `employees/${employeeId}`,
      file,
      'document',
    );
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.employeeDocument.create({
        data: {
          employeeId,
          kind: dto.kind,
          name: stored.name,
          mimeType: stored.mimeType,
          size: stored.size,
          storagePath: stored.storagePath,
          note: dto.note?.trim() || null,
          uploadedById: userId,
        },
        select: { id: true },
      });
      await this.profile.log(
        tx,
        employeeId,
        userId,
        'document.upload',
        `U ngarkua: ${DOCUMENT_LABEL[dto.kind]}.`,
      );
      return row;
    });
  }

  async cancelDocument(userId: number, documentId: number, dto: CancelDto) {
    const row = await this.prisma.employeeDocument.findUnique({
      where: { id: documentId },
      select: { employeeId: true, cancelledAt: true, kind: true },
    });
    if (!row || row.cancelledAt)
      throw new NotFoundException('Dokumenti nuk u gjet');
    const { can } = await this.profile.accessTo(userId, row.employeeId);
    must(can.editHeader); // owners only
    return this.prisma.$transaction(async (tx) => {
      await tx.employeeDocument.update({
        where: { id: documentId },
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
        'document.cancel',
        `U anulua: ${DOCUMENT_LABEL[row.kind]}: ${dto.note}.`,
      );
      return { ok: true };
    });
  }
}
