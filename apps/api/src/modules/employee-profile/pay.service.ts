import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EmployeeDocKind, PayMethod, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ProjectFilesStorage } from '../../integrations/storage/project-files.storage';
import {
  CancelDto,
  CreateBonusDto,
  CreateSalaryDto,
  UpdatePayDetailsDto,
} from './dto/employee-profile.dto';
import { PROFILE_FORBIDDEN } from './employee-profile.access';
import { EmployeeProfileService } from './employee-profile.service';
import { currentSalary, percentText, salaryChanges } from './engine/pay-engine';
import { asDate, dayOf } from './leave-data';
import {
  encryptText,
  last4,
  PROFILE_KEY_MISSING,
  profileKey,
} from './profile-crypto';
import { firstName, must, profileToday, type Tx } from './profile-shared';

// Paga dhe bonuset (spec 8.5) and certificates (8.2), phase 3.
// Rule A-4: every amount is withheld until the viewer asks for it
// ("Shfaq"): the tab's first answer carries no amount at all, so nothing
// sits in the page until then. Rule A-2: a change or a bonus is a new row;
// a wrong one is cancelled with a note and stays readable.
@Injectable()
export class PayService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: ProjectFilesStorage,
    private readonly profile: EmployeeProfileService,
  ) {}

  // ---------- Read ----------

  /** The Paga tab. `show`: with the amounts (after "Shfaq"). */
  async pay(userId: number, employeeId: number, show: boolean) {
    const { can } = await this.profile.accessTo(userId, employeeId);
    must(can.seePay);
    const today = profileToday();
    const [person, records, bonuses, details, finance] = await Promise.all([
      this.prisma.employee.findUniqueOrThrow({
        where: { id: employeeId },
        select: { fullName: true },
      }),
      this.prisma.salaryRecord.findMany({
        where: { employeeId },
        orderBy: [{ fromOn: 'desc' }, { id: 'desc' }],
        include: { annexDocument: true },
      }),
      this.prisma.bonus.findMany({
        where: { employeeId },
        orderBy: [{ paidOn: 'desc' }, { id: 'desc' }],
      }),
      this.prisma.payDetails.findUnique({ where: { employeeId } }),
      this.prisma.employeeSalary.findUnique({
        where: { employeeId },
        select: { monthlyEur: true },
      }),
    ]);
    const names = await this.profile.userNames([
      ...records.flatMap((r) => [r.approvedById, r.cancelledById]),
      ...bonuses.flatMap((b) => [b.approvedById, b.cancelledById]),
      ...records.map((r) => r.annexDocument?.uploadedById ?? null),
    ]);
    const amount = (cents: number | null) => (show ? cents : null);
    const rows = records.map((r) => ({ ...r, fromOn: dayOf(r.fromOn) }));
    const current = currentSalary(rows, today);
    // Before the first change is written here, Financa → Pagat still holds
    // the salary (discovery Q-3): it is shown as that, without a date.
    const fromFinance =
      !current && !rows.some((r) => !r.cancelledAt) && finance
        ? Math.round(Number(finance.monthlyEur) * 100)
        : null;
    const cancelled = (r: {
      cancelledAt: Date | null;
      cancelledById: number | null;
      cancelNote: string | null;
    }) =>
      r.cancelledAt
        ? {
            at: r.cancelledAt.toISOString(),
            by: names.get(r.cancelledById ?? -1) ?? null,
            note: r.cancelNote,
          }
        : null;
    const live = salaryChanges(rows).map(({ row, previousCents }) => ({
      id: row.id,
      fromOn: row.fromOn,
      previousCents: amount(previousCents),
      grossCents: amount(row.grossCents),
      firstRow: previousCents === null,
      upcoming: row.fromOn > today,
      reason: row.reason,
      approvedBy: names.get(row.approvedById ?? -1) ?? null,
      annex: row.annexDocument
        ? this.profile.documentView(row.annexDocument, names)
        : null,
      cancelled: null,
    }));
    const cancelledRows = rows
      .filter((r) => r.cancelledAt)
      .map((r) => ({
        id: r.id,
        fromOn: r.fromOn,
        previousCents: null,
        grossCents: amount(r.grossCents),
        firstRow: false,
        upcoming: false,
        reason: r.reason,
        approvedBy: names.get(r.approvedById ?? -1) ?? null,
        annex: null,
        cancelled: cancelled(r),
      }));
    return {
      shown: show,
      /** The lock line: who may see this tab (8.5). */
      audience: `E shohin vetëm pronarët, financa dhe ${firstName(person.fullName)}`,
      current: {
        grossCents: amount(current?.grossCents ?? fromFinance),
        hasSalary: Boolean(current) || fromFinance !== null,
        fromOn: current?.fromOn ?? null,
        fromFinance: !current && fromFinance !== null,
      },
      details: {
        method: details?.method ?? null,
        bank: details?.bank ?? null,
        accountMasked: details?.accountLast4
          ? `•••• ${details.accountLast4}`
          : null,
        pensionEmployeeBp: details?.pensionEmployeeBp ?? null,
        pensionEmployerBp: details?.pensionEmployerBp ?? null,
        pensionText:
          details?.pensionEmployeeBp != null &&
          details.pensionEmployerBp != null
            ? `${percentText(details.pensionEmployeeBp)} punonjësi + ${percentText(details.pensionEmployerBp)} ACE`
            : null,
      },
      changes: [...live, ...cancelledRows],
      bonuses: bonuses.map((b) => ({
        id: b.id,
        paidOn: dayOf(b.paidOn),
        amountCents: amount(b.amountCents),
        reason: b.reason,
        approvedBy: names.get(b.approvedById ?? -1) ?? null,
        cancelled: cancelled(b),
      })),
    };
  }

  // ---------- Write (owners) ----------

  /** Ndrysho pagën: a new row from a date, with an optional annex file. */
  async addSalary(
    userId: number,
    employeeId: number,
    dto: CreateSalaryDto,
    file: Express.Multer.File | undefined,
  ) {
    const { can } = await this.profile.accessTo(userId, employeeId);
    if (!can.editPay) {
      if (file) await this.files.discardUploads([file]);
      throw new ForbiddenException(PROFILE_FORBIDDEN);
    }
    const stored = file
      ? await this.files.storeIn(`employees/${employeeId}`, file, 'document')
      : null;
    return this.prisma.$transaction(async (tx) => {
      const annex = stored
        ? await tx.employeeDocument.create({
            data: {
              employeeId,
              kind: EmployeeDocKind.ANEKS,
              name: stored.name,
              mimeType: stored.mimeType,
              size: stored.size,
              storagePath: stored.storagePath,
              note: 'Aneks për pagën',
              uploadedById: userId,
            },
          })
        : null;
      const row = await tx.salaryRecord.create({
        data: {
          employeeId,
          grossCents: dto.grossCents,
          fromOn: asDate(dto.fromOn),
          reason: dto.reason.trim(),
          approvedById: userId,
          annexDocumentId: annex?.id ?? null,
          createdById: userId,
        },
        select: { id: true },
      });
      // The audit never holds the amount.
      await this.profile.log(
        tx,
        employeeId,
        userId,
        'salary.create',
        `Paga u ndryshua nga ${dto.fromOn}: ${dto.reason.trim()}${annex ? ' (me aneks)' : ''}.`,
      );
      await this.syncFinance(tx, employeeId, profileToday());
      return row;
    });
  }

  async cancelSalary(userId: number, salaryId: number, dto: CancelDto) {
    const row = await this.prisma.salaryRecord.findUnique({
      where: { id: salaryId },
      select: { employeeId: true, cancelledAt: true, fromOn: true },
    });
    if (!row || row.cancelledAt)
      throw new NotFoundException('Rreshti nuk u gjet');
    const { can } = await this.profile.accessTo(userId, row.employeeId);
    must(can.editPay);
    return this.prisma.$transaction(async (tx) => {
      const done = await tx.salaryRecord.updateMany({
        where: { id: salaryId, cancelledAt: null },
        data: {
          cancelledAt: new Date(),
          cancelledById: userId,
          cancelNote: dto.note,
        },
      });
      if (!done.count) throw new NotFoundException('Rreshti nuk u gjet');
      await this.profile.log(
        tx,
        row.employeeId,
        userId,
        'salary.cancel',
        `U anulua ndryshimi i pagës nga ${dayOf(row.fromOn)}: ${dto.note}.`,
      );
      await this.syncFinance(tx, row.employeeId, profileToday());
      return { ok: true };
    });
  }

  async addBonus(userId: number, employeeId: number, dto: CreateBonusDto) {
    const { can } = await this.profile.accessTo(userId, employeeId);
    must(can.editPay);
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.bonus.create({
        data: {
          employeeId,
          paidOn: asDate(dto.paidOn),
          amountCents: dto.amountCents,
          reason: dto.reason.trim(),
          approvedById: userId,
          createdById: userId,
        },
        select: { id: true },
      });
      await this.profile.log(
        tx,
        employeeId,
        userId,
        'bonus.create',
        `U shtua një bonus më ${dto.paidOn}: ${dto.reason.trim()}.`,
      );
      return row;
    });
  }

  async cancelBonus(userId: number, bonusId: number, dto: CancelDto) {
    const row = await this.prisma.bonus.findUnique({
      where: { id: bonusId },
      select: { employeeId: true, cancelledAt: true, paidOn: true },
    });
    if (!row || row.cancelledAt)
      throw new NotFoundException('Bonusi nuk u gjet');
    const { can } = await this.profile.accessTo(userId, row.employeeId);
    must(can.editPay);
    return this.prisma.$transaction(async (tx) => {
      const done = await tx.bonus.updateMany({
        where: { id: bonusId, cancelledAt: null },
        data: {
          cancelledAt: new Date(),
          cancelledById: userId,
          cancelNote: dto.note,
        },
      });
      if (!done.count) throw new NotFoundException('Bonusi nuk u gjet');
      await this.profile.log(
        tx,
        row.employeeId,
        userId,
        'bonus.cancel',
        `U anulua bonusi i ${dayOf(row.paidOn)}: ${dto.note}.`,
      );
      return { ok: true };
    });
  }

  /** The pay method, the bank account (encrypted) and the pension split. */
  async updateDetails(
    userId: number,
    employeeId: number,
    dto: UpdatePayDetailsDto,
  ) {
    const { can } = await this.profile.accessTo(userId, employeeId);
    must(can.editPay);
    let account:
      | { accountEncrypted: string | null; accountLast4: string | null }
      | undefined;
    if (dto.account !== undefined) {
      if (dto.account === null) {
        account = { accountEncrypted: null, accountLast4: null };
      } else {
        const key = profileKey();
        if (!key) throw new BadRequestException(PROFILE_KEY_MISSING);
        const clean = dto.account.replace(/\s+/g, '').toUpperCase();
        account = {
          accountEncrypted: encryptText(clean, key),
          accountLast4: last4(clean),
        };
      }
    }
    const data = {
      method: dto.method,
      bank: dto.bank,
      pensionEmployeeBp: dto.pensionEmployeeBp,
      pensionEmployerBp: dto.pensionEmployerBp,
      ...account,
      updatedById: userId,
    };
    return this.prisma.$transaction(async (tx) => {
      await tx.payDetails.upsert({
        where: { employeeId },
        create: {
          employeeId,
          createdById: userId,
          ...data,
          method: dto.method ?? PayMethod.BANKE,
        },
        update: data,
      });
      const fields = [
        dto.method !== undefined && 'mënyra',
        dto.bank !== undefined && 'banka',
        dto.account !== undefined && 'llogaria',
        (dto.pensionEmployeeBp !== undefined ||
          dto.pensionEmployerBp !== undefined) &&
          'pensioni',
      ].filter(Boolean);
      await this.profile.log(
        tx,
        employeeId,
        userId,
        'pay.details',
        `Pagesa u ndryshua: ${fields.join(', ') || '—'}.`,
      );
      return { ok: true };
    });
  }

  /**
   * Financa → Pagat reads EmployeeSalary (discovery Q-3): keep it equal to
   * the profile's current salary. Rows that start later are picked up by
   * the daily reminder pass on their day.
   */
  async syncFinance(db: Tx | PrismaService, employeeId: number, today: string) {
    const rows = await db.salaryRecord.findMany({
      where: { employeeId, cancelledAt: null },
      select: { id: true, grossCents: true, fromOn: true, cancelledAt: true },
    });
    const current = currentSalary(
      rows.map((r) => ({ ...r, fromOn: dayOf(r.fromOn) })),
      today,
    );
    if (!current) return false;
    const monthlyEur = new Prisma.Decimal(current.grossCents).div(100);
    const before = await db.employeeSalary.findUnique({
      where: { employeeId },
      select: { monthlyEur: true },
    });
    if (before && before.monthlyEur.equals(monthlyEur)) return false;
    await db.employeeSalary.upsert({
      where: { employeeId },
      create: { employeeId, monthlyEur },
      update: { monthlyEur },
    });
    return true;
  }
}
