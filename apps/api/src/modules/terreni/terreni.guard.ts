import {
  applyDecorators,
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Injectable,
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
  hasCapability,
  TERRENI_FORBIDDEN,
  TERRENI_NO_PERMISSION,
  terreniAccessOf,
  TerreniCapability,
  TerreniUser,
  terreniUserSelect,
} from './terreni-access';
import type {
  TerreniAccessLevel,
  TerreniCapabilities,
} from './shared/terreni-types';

export const TERRENI_CAPABILITY_KEY = 'terreniCapability';
/** Fazat: staff with no Terreni role still reach their own phases. */
export const TERRENI_SELF_KEY = 'terreniSelf';

/** What the guard puts on the request for the handler. */
export interface TerreniContext {
  user: TerreniUser;
  access: TerreniAccessLevel;
  capabilities: TerreniCapabilities;
}

export type TerreniRequest = Request & {
  user: JwtPayload;
  terreni?: TerreniContext;
};

// Runs after the global AuthGuard. Reads the login's roles fresh (a role
// change applies at once), works out its Terreni access and refuses when
// the route's capability is missing: 403 "Terreni nuk është i hapur për ju"
// for NONE, 403 "Nuk keni leje…" for a lower level. Project scoping for a
// RAPORTUES (own project only) is done in the services, not here.
@Injectable()
export class TerreniGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const capability =
      this.reflector.getAllAndOverride<TerreniCapability>(
        TERRENI_CAPABILITY_KEY,
        [context.getHandler(), context.getClass()],
      ) ?? 'read';
    const request = context.switchToHttp().getRequest<TerreniRequest>();
    if (!request.terreni) {
      const user = await this.prisma.user.findUnique({
        where: { id: request.user.sub },
        select: terreniUserSelect,
      });
      if (!user) throw new UnauthorizedException('Përdoruesi nuk u gjet');
      const access = terreniAccessOf(user);
      request.terreni = { user, access, capabilities: capabilitiesOf(access) };
    }
    const { access } = request.terreni;
    const self = this.reflector.getAllAndOverride<boolean>(TERRENI_SELF_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    // Named on a phase or a supply, any staff member sees it: the service
    // narrows what a login without a Terreni role may read or do.
    if (self && access === 'NONE' && request.terreni.user.kind === 'STAFF') {
      return true;
    }
    if (access === 'NONE') throw new ForbiddenException(TERRENI_FORBIDDEN);
    if (!hasCapability(access, capability)) {
      throw new ForbiddenException(TERRENI_NO_PERMISSION);
    }
    return true;
  }
}

/**
 * The capability a route needs (docs/terreni-toke/access-matrix.md):
 * 'read' (default), 'report', 'review', 'manage' or 'audit'.
 * Usage: @TerreniAccess('manage') on a handler, or on the controller for
 * its default. Field workers also need @FieldWorkerAllowed() (AuthGuard).
 */
export const TerreniAccess = (capability: TerreniCapability = 'read') =>
  applyDecorators(
    SetMetadata(TERRENI_CAPABILITY_KEY, capability),
    UseGuards(TerreniGuard),
  );

/**
 * Fazat routes: 'read' for Terreni users, and also open to staff with no
 * Terreni role (their own phases and supplies; the service checks).
 */
export const TerreniSelfAccess = () =>
  applyDecorators(
    SetMetadata(TERRENI_SELF_KEY, true),
    SetMetadata(TERRENI_CAPABILITY_KEY, 'read'),
    UseGuards(TerreniGuard),
  );

/** The caller's Terreni context, as loaded by TerreniGuard. */
export const CurrentTerreni = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): TerreniContext => {
    const { terreni } = ctx.switchToHttp().getRequest<TerreniRequest>();
    if (!terreni) throw new Error('@CurrentTerreni needs @TerreniAccess');
    return terreni;
  },
);
