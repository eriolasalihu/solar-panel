import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  ConfirmHolidaysDto,
  CreateHolidayDto,
} from './dto/employee-profile.dto';
import { EmployeeProfileService } from './employee-profile.service';
import { workingDayList } from './engine/leave-engine';
import { asDate, dayOf, LeaveData, LIVE_STATES } from './leave-data';
import { profileToday, type Tx } from './profile-shared';
import { short } from './leave-text';

// Festat zyrtare (spec 5, owners): the list per year, add, cancel (never
// delete, A-8) and "Konfirmo listën". A change recounts the absences that
// have not started yet (6.1).
@Injectable()
export class HolidaysService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly profile: EmployeeProfileService,
    private readonly data: LeaveData,
  ) {}

  async holidays(year: number) {
    const rows = await this.prisma.publicHoliday.findMany({
      where: {
        cancelledAt: null,
        onDate: { gte: asDate(`${year}-01-01`), lte: asDate(`${year}-12-31`) },
      },
      orderBy: { onDate: 'asc' },
    });
    return {
      year,
      confirmed: rows.length > 0 && rows.every((r) => r.confirmedAt),
      rows: rows.map((r) => ({
        id: r.id,
        onDate: dayOf(r.onDate),
        name: r.name,
        confirmed: Boolean(r.confirmedAt),
      })),
    };
  }

  async addHoliday(userId: number, dto: CreateHolidayDto) {
    await this.profile.mustOwner(userId);
    const clash = await this.prisma.publicHoliday.findFirst({
      where: { onDate: asDate(dto.onDate), cancelledAt: null },
    });
    if (clash)
      throw new ConflictException(`Më ${short(dto.onDate)} ka tashmë festë.`);
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.publicHoliday.create({
        data: {
          onDate: asDate(dto.onDate),
          name: dto.name.trim(),
          createdById: userId,
          confirmedAt: new Date(),
          confirmedById: userId,
        },
        select: { id: true },
      });
      await this.recountFuture(tx);
      return row;
    });
  }

  /** A wrong holiday is cancelled, never deleted (rule A-8). */
  async cancelHoliday(userId: number, id: number) {
    await this.profile.mustOwner(userId);
    return this.prisma.$transaction(async (tx) => {
      const moved = await tx.publicHoliday.updateMany({
        where: { id, cancelledAt: null },
        data: { cancelledAt: new Date(), cancelledById: userId },
      });
      if (moved.count !== 1) throw new NotFoundException('Festa nuk u gjet');
      await this.recountFuture(tx);
      return { ok: true };
    });
  }

  /** "Konfirmo listën" each January (spec 5). */
  async confirmHolidays(userId: number, dto: ConfirmHolidaysDto) {
    await this.profile.mustOwner(userId);
    const res = await this.prisma.publicHoliday.updateMany({
      where: {
        cancelledAt: null,
        confirmedAt: null,
        onDate: {
          gte: asDate(`${dto.year}-01-01`),
          lte: asDate(`${dto.year}-12-31`),
        },
      },
      data: { confirmedAt: new Date(), confirmedById: userId },
    });
    return { confirmed: res.count };
  }

  /** 6.1: absences not started yet get their working days again. */
  private async recountFuture(tx: Tx) {
    const holidays = await this.data.holidays(tx);
    const rows = await tx.absence.findMany({
      where: {
        state: { in: LIVE_STATES },
        fromOn: { gt: asDate(profileToday()) },
      },
      select: {
        id: true,
        fromOn: true,
        toOn: true,
        excludedDates: true,
        workingDays: true,
      },
    });
    for (const r of rows) {
      const n = workingDayList(
        dayOf(r.fromOn),
        dayOf(r.toOn),
        holidays,
        r.excludedDates,
      ).length;
      if (n !== r.workingDays)
        await tx.absence.update({
          where: { id: r.id },
          data: { workingDays: n },
        });
    }
  }
}
