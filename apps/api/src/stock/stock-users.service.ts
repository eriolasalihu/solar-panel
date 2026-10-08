import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, StockRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateStockRoleDto } from './dto/stock-user.dto';

const select = {
  id: true,
  fullName: true,
  email: true,
  stockRole: true,
} satisfies Prisma.UserSelect;

// Who may do what in the Stock module (ADMIN only).
@Injectable()
export class StockUsersService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    // Staff logins only: field workers never get into the Stock module.
    return this.prisma.user.findMany({
      where: { kind: 'STAFF' },
      orderBy: [{ fullName: 'asc' }, { id: 'asc' }],
      select,
    });
  }

  async updateRole(id: number, dto: UpdateStockRoleDto) {
    return this.prisma.$transaction(async (tx) => {
      // Lock the admins so two demotions at once can't leave none.
      await tx.$queryRaw`SELECT id FROM "User" WHERE "stockRole" = 'ADMIN' OR id = ${id} FOR UPDATE`;
      const user = await tx.user.findUnique({ where: { id }, select });
      if (!user) throw new NotFoundException('Përdoruesi nuk u gjet');
      if (
        user.stockRole === StockRole.ADMIN &&
        dto.stockRole !== StockRole.ADMIN
      ) {
        const admins = await tx.user.count({
          where: { stockRole: StockRole.ADMIN },
        });
        if (admins <= 1) {
          throw new BadRequestException('Duhet të mbetet të paktën një admin');
        }
      }
      return tx.user.update({
        where: { id },
        data: { stockRole: dto.stockRole },
        select,
      });
    });
  }
}
