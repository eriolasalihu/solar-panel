import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { StockRole } from '@prisma/client';
import { Request } from 'express';
import { PrismaService } from '../../database/prisma.service';
import { JwtPayload } from '../../types/auth.types';

export const NO_FINANCE_ACCESS =
  'Financa është e hapur vetëm për Financën dhe administratorët';

/** Financa (User.customsFinance) or an admin. */
export const hasFinanceAccess = (user: {
  stockRole: StockRole;
  customsFinance: boolean;
}) => user.stockRole === StockRole.ADMIN || user.customsFinance;

// The finance office (costs, salaries): Financa and the admins only. Read
// from the database on each request, so a role change applies at once.
@Injectable()
export class FinanceAccessGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<Request & { user: JwtPayload }>();
    const user = await this.prisma.user.findUnique({
      where: { id: request.user.sub },
      select: { stockRole: true, customsFinance: true },
    });
    if (!user) throw new NotFoundException('Përdoruesi nuk u gjet');
    if (!hasFinanceAccess(user)) {
      throw new ForbiddenException(NO_FINANCE_ACCESS);
    }
    return true;
  }
}
