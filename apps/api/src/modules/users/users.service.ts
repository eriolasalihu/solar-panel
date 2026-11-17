import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, StockRole, UserKind } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { normalizeEmail, SALT_ROUNDS } from '../auth/auth.service';
import { assertConfirmed } from '../../common/confirm';
import { PrismaService } from '../../database/prisma.service';
import { CreateUserDto, UpdateUserDto } from './dto/user.dto';

type Tx = Prisma.TransactionClient;

const select = {
  id: true,
  fullName: true,
  email: true,
  stockRole: true,
  terreniRole: true,
  customsFinance: true,
  active: true,
  createdAt: true,
  employee: { select: { id: true, fullName: true, role: true } },
} satisfies Prisma.UserSelect;

type UserRow = Prisma.UserGetPayload<{ select: typeof select }>;

const toResponse = ({ stockRole, ...u }: UserRow) => ({
  ...u,
  role: stockRole,
});

const LAST_ADMIN =
  'Duhet të mbetet të paktën një administrator aktiv. Bëni dikë tjetër administrator më parë.';

/**
 * "Përdoruesit": the office logins, in one place. An admin creates them
 * with their role and person in Company structure, changes either, and
 * deactivates whoever leaves (their history keeps the name). There is
 * always at least one active admin. The Terreni role (Rroni = INXHINIER,
 * Agoni = INXHINIER_ASISTENT) is set here too. Field workers (phone + PIN,
 * the Terreni reporters) are made and changed through /terreni/reporters.
 */
@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    const users = await this.prisma.user.findMany({
      where: { kind: UserKind.STAFF },
      // Active first, then by name.
      orderBy: [{ active: 'desc' }, { fullName: 'asc' }, { id: 'asc' }],
      select,
    });
    return users.map(toResponse);
  }

  async create(dto: CreateUserDto) {
    const email = normalizeEmail(dto.email);
    await this.assertEmailFree(email);
    if (dto.employeeId != null) await this.assertEmployeeFree(dto.employeeId);
    const user = await this.prisma.user.create({
      data: {
        fullName: dto.fullName.trim(),
        email,
        passwordHash: await bcrypt.hash(dto.password, SALT_ROUNDS),
        stockRole: dto.role,
        terreniRole: dto.terreniRole,
        customsFinance: dto.customsFinance ?? false,
        employeeId: dto.employeeId ?? null,
      },
      select,
    });
    return toResponse(user);
  }

  async update(id: number, dto: UpdateUserDto, actorId: number) {
    if (dto.active === false) {
      assertConfirmed(dto.confirm);
      if (id === actorId) {
        throw new BadRequestException('Nuk mund ta çaktivizoni veten.');
      }
    }
    const email = dto.email != null ? normalizeEmail(dto.email) : undefined;
    if (email !== undefined) await this.assertEmailFree(email, id);
    if (dto.employeeId != null) {
      await this.assertEmployeeFree(dto.employeeId, id);
    }

    const user = await this.prisma.$transaction(async (tx) => {
      // Lock the admins so two changes at once can't leave none.
      await tx.$queryRaw`SELECT id FROM "User" WHERE "stockRole" = 'ADMIN' OR id = ${id} FOR UPDATE`;
      const current = await tx.user.findUnique({
        where: { id },
        select: { kind: true, stockRole: true, active: true },
      });
      if (!current) throw new NotFoundException('Përdoruesi nuk u gjet');
      if (current.kind !== UserKind.STAFF) {
        throw new BadRequestException(
          'Raportuesit e terrenit ndryshohen te Terreni → «Raportuesit».',
        );
      }
      const losesAdmin =
        current.stockRole === StockRole.ADMIN &&
        current.active &&
        ((dto.role !== undefined && dto.role !== StockRole.ADMIN) ||
          dto.active === false);
      if (losesAdmin) await this.assertAnotherAdmin(tx, id);

      return tx.user.update({
        where: { id },
        data: {
          ...(dto.fullName != null && { fullName: dto.fullName.trim() }),
          email,
          stockRole: dto.role,
          terreniRole: dto.terreniRole,
          customsFinance: dto.customsFinance,
          employeeId: dto.employeeId,
          active: dto.active,
        },
        select,
      });
    });
    return toResponse(user);
  }

  // ---------- Helpers ----------

  private async assertAnotherAdmin(tx: Tx, exceptId: number) {
    const others = await tx.user.count({
      where: {
        stockRole: StockRole.ADMIN,
        active: true,
        kind: UserKind.STAFF,
        NOT: { id: exceptId },
      },
    });
    if (others === 0) throw new BadRequestException(LAST_ADMIN);
  }

  private async assertEmailFree(email: string, exceptId?: number) {
    const taken = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (taken && taken.id !== exceptId) {
      throw new ConflictException('Ekziston tashmë një llogari me këtë email');
    }
  }

  /** The person exists and no other login is theirs. */
  private async assertEmployeeFree(employeeId: number, exceptUserId?: number) {
    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
      select: {
        fullName: true,
        user: { select: { id: true, fullName: true } },
      },
    });
    if (!employee) {
      throw new BadRequestException(`Personi ${employeeId} nuk ekziston`);
    }
    if (employee.user && employee.user.id !== exceptUserId) {
      throw new ConflictException(
        `${employee.fullName} ka tashmë llogari (${employee.user.fullName}).`,
      );
    }
  }
}
