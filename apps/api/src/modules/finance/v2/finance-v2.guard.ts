import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { PrismaService } from '../../../database/prisma.service';
import { JwtPayload } from '../../../types/auth.types';
import {
  FinanceAction,
  financaV2Enabled,
  financeCan,
  FinanceUser,
  financeUserSelect,
} from './finance-v2.access';

const ACTION_KEY = 'financeV2Action';

/** The action a route needs (default: `view`). */
export const FinanceCan = (action: FinanceAction) =>
  SetMetadata(ACTION_KEY, action);

export const NO_FINANCE_V2 = 'Financa nuk është e hapur për këtë llogari';
export const FINANCE_V2_OFF = 'Nuk u gjet';

type FinanceRequest = Request & { user: JwtPayload; financeUser?: FinanceUser };

/**
 * Every v2 route: 404 while FINANCA_V2 is off; else the login (read fresh
 * from the database, so a role change applies at once) must be allowed the
 * route's action.
 */
@Injectable()
export class FinanceV2Guard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (!financaV2Enabled()) throw new NotFoundException(FINANCE_V2_OFF);
    const request = context.switchToHttp().getRequest<FinanceRequest>();
    const user = await this.prisma.user.findUnique({
      where: { id: request.user.sub },
      select: financeUserSelect,
    });
    if (!user) throw new NotFoundException('Përdoruesi nuk u gjet');
    const action =
      this.reflector.getAllAndOverride<FinanceAction>(ACTION_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? 'view';
    if (!financeCan(user, action)) throw new ForbiddenException(NO_FINANCE_V2);
    request.financeUser = user;
    return true;
  }
}

/** The login the guard loaded. */
export const FinanceActor = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): FinanceUser =>
    ctx.switchToHttp().getRequest<FinanceRequest>().financeUser as FinanceUser,
);
