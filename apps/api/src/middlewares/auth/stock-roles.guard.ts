import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { StockRole } from '@prisma/client';
import { Request } from 'express';
import { JwtPayload } from '../../types/auth.types';
import { PrismaService } from '../../database/prisma.service';

// Metadata key set by @StockRoles().
export const STOCK_ROLE_KEY = 'stockRole';

// Higher includes everything below it.
const RANK: Record<StockRole, number> = {
  VIEWER: 1,
  REQUESTER: 2,
  MANAGER: 3,
  ADMIN: 4,
};

export const hasStockRole = (role: StockRole, minimum: StockRole) =>
  RANK[role] >= RANK[minimum];

export type StockRequestContext = Request & {
  user: JwtPayload;
  stockRole?: StockRole;
};

// Runs after the global AuthGuard. The role isn't in the token (it can change
// while a token is valid), so it is read from the database on each request
// and kept on request.stockRole for the handler (see @CurrentStockRole()).
@Injectable()
export class StockRolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const minimum =
      this.reflector.getAllAndOverride<StockRole>(STOCK_ROLE_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? StockRole.VIEWER;
    const request = context.switchToHttp().getRequest<StockRequestContext>();

    if (!request.stockRole) {
      const user = await this.prisma.user.findUnique({
        where: { id: request.user.sub },
        select: { stockRole: true },
      });
      // The token is valid but the account was deleted.
      if (!user) throw new NotFoundException('Përdoruesi nuk u gjet');
      request.stockRole = user.stockRole;
    }

    if (!hasStockRole(request.stockRole, minimum)) {
      throw new ForbiddenException('Nuk keni leje për këtë veprim');
    }
    return true;
  }
}
