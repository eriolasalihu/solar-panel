import {
  applyDecorators,
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { PrismaService } from '../../database/prisma.service';
import { FieldWorkerAllowed } from '../../middlewares/auth/field-worker.decorator';
import { JwtPayload } from '../../types/auth.types';
import {
  TRANSPORTI_FORBIDDEN,
  TransportiCan,
  transportiCan,
  TransportiUser,
  transportiUserSelect,
} from './transporti-access';
import { TRANSPORTI_OFF, transportiEnabled } from './transporti-flag';

const ALWAYS_KEY = 'transportiAlways';
const FIELD_KEY = 'transportiField';

export interface TransportiContext {
  user: TransportiUser;
  can: TransportiCan;
}

type TransportiRequest = Request & {
  user: JwtPayload;
  transporti?: TransportiContext;
};

/** /transporti/me: answers even with the flag off. */
export const TransportiAlways = () => SetMetadata(ALWAYS_KEY, true);

/**
 * Open to a field reporter too (Sot, the trip, «Gati», «U pranua», its
 * photos): the service lets him through only for the own site.
 */
export const TransportiField = () =>
  applyDecorators(SetMetadata(FIELD_KEY, true), FieldWorkerAllowed());

export const CurrentTransporti = createParamDecorator(
  (_data: unknown, context: ExecutionContext): TransportiContext => {
    const request = context.switchToHttp().getRequest<TransportiRequest>();
    return request.transporti as TransportiContext;
  },
);

// Runs after the global AuthGuard. With the flag off every route is 404
// (except /transporti/me). Reads the login's roles fresh, so a role change
// applies at once. The finer rights (ask, plan, receive) are checked in
// TransportiService, where the trip is known.
@Injectable()
export class TransportiGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const always = this.reflector.getAllAndOverride<boolean>(ALWAYS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!always && !transportiEnabled()) {
      throw new NotFoundException(TRANSPORTI_OFF);
    }
    const request = context.switchToHttp().getRequest<TransportiRequest>();
    const user = await this.prisma.user.findUnique({
      where: { id: request.user.sub },
      select: transportiUserSelect,
    });
    if (!user) throw new UnauthorizedException('Përdoruesi nuk u gjet');
    const can = transportiCan(user);
    request.transporti = { user, can };
    const field = this.reflector.getAllAndOverride<boolean>(FIELD_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!always && !can.view && !(field && can.receiveOwn))
      throw new ForbiddenException(TRANSPORTI_FORBIDDEN);
    return true;
  }
}
