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
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { PrismaService } from '../../database/prisma.service';
import { JwtPayload } from '../../types/auth.types';
import {
  capabilitiesOf,
  OFERTAT_FORBIDDEN,
  OFERTAT_NO_PERMISSION,
  OfertatAccess,
  ofertatAccessOf,
  OfertatCan,
  ofertatCan,
  OfertatCapability,
  OfertatUser,
  ofertatUserSelect,
} from './ofertat-access';
import { OFERTAT_OFF, ofertatEnabled } from './ofertat-flag';

const CAPABILITY_KEY = 'ofertatCapability';
const ALWAYS_KEY = 'ofertatAlways';

export interface OfertatContext {
  user: OfertatUser;
  access: OfertatAccess;
  can: OfertatCan;
}

type OfertatRequest = Request & { user: JwtPayload; ofertat?: OfertatContext };

// Runs after the global AuthGuard. With the flag off every route is 404
// (except /ofertat/me). Reads the login's roles fresh, so a role change
// applies at once, and refuses when the route's capability is missing.
@Injectable()
export class OfertatGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    const always = this.reflector.getAllAndOverride<boolean>(
      ALWAYS_KEY,
      targets,
    );
    if (!always && !ofertatEnabled()) throw new NotFoundException(OFERTAT_OFF);
    const capability =
      this.reflector.getAllAndOverride<OfertatCapability>(
        CAPABILITY_KEY,
        targets,
      ) ?? 'view';
    const request = context.switchToHttp().getRequest<OfertatRequest>();
    if (!request.ofertat) {
      const user = await this.prisma.user.findUnique({
        where: { id: request.user.sub },
        select: ofertatUserSelect,
      });
      if (!user) throw new UnauthorizedException('Përdoruesi nuk u gjet');
      const access = ofertatAccessOf(user);
      request.ofertat = { user, access, can: capabilitiesOf(access) };
    }
    if (always) return true;
    const { access } = request.ofertat;
    if (access === 'NONE') throw new ForbiddenException(OFERTAT_FORBIDDEN);
    if (!ofertatCan(access, capability)) {
      throw new ForbiddenException(OFERTAT_NO_PERMISSION);
    }
    return true;
  }
}

/** The capability a route needs ('view' by default). */
export const OfertatRoute = (capability: OfertatCapability = 'view') =>
  applyDecorators(
    SetMetadata(CAPABILITY_KEY, capability),
    UseGuards(OfertatGuard),
  );

/** A route that answers whatever the flag and the role (only /me). */
export const OfertatAlways = () =>
  applyDecorators(SetMetadata(ALWAYS_KEY, true), UseGuards(OfertatGuard));

export const CurrentOfertat = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): OfertatContext => {
    const { ofertat } = ctx.switchToHttp().getRequest<OfertatRequest>();
    if (!ofertat) throw new Error('@CurrentOfertat needs an Ofertat guard');
    return ofertat;
  },
);

/** 403 unless the caller has the capability (checks inside a handler). */
export const requireCan = (
  ctx: OfertatContext,
  capability: OfertatCapability,
) => {
  if (!ctx.can[capability]) throw new ForbiddenException(OFERTAT_NO_PERMISSION);
};
