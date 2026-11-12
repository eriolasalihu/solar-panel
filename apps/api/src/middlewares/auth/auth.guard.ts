import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { UserKind } from '@prisma/client';
import { Request } from 'express';
import { PrismaService } from '../../database/prisma.service';
import { FIELD_WORKER_ALLOWED_KEY } from './field-worker.decorator';
import { IS_PUBLIC_KEY } from './public.decorator';
import type { StockRequestContext } from './stock-roles.guard';
import { JwtPayload } from '../../types/auth.types';

export const FIELD_WORKER_FORBIDDEN = 'Kjo pjesë nuk është e hapur për ju.';
export const ACCOUNT_INACTIVE =
  'Llogaria juaj është çaktivizuar. Kontaktoni zyrën.';

export type AuthedRequest = Request & {
  user: JwtPayload;
  userKind?: UserKind;
};

// Runs before every request (registered as APP_GUARD in AuthModule).
// It reads "Authorization: Bearer <token>", checks the token was signed by
// us and hasn't expired, and puts the user id on request.user.
// Then it reads the account (kind, active) fresh from the database, so a
// deactivated field worker is out at once, and refuses field workers on
// every route not marked @FieldWorkerAllowed().
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: JwtPayload }>();
    const [type, token] = request.headers.authorization?.split(' ') ?? [];
    if (type !== 'Bearer' || !token) {
      throw new UnauthorizedException('Ju lutemi kyçuni');
    }

    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(token);
    } catch {
      throw new UnauthorizedException(
        'Sesioni juaj është i pavlefshëm ose ka skaduar',
      );
    }
    if (!Number.isInteger(payload?.sub)) {
      throw new UnauthorizedException(
        'Sesioni juaj është i pavlefshëm ose ka skaduar',
      );
    }
    request.user = payload;

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      // The stock role too, so StockRolesGuard needn't ask the database again.
      select: { kind: true, active: true, stockRole: true },
    });
    // The token is valid but the account was deleted.
    if (!user) {
      throw new UnauthorizedException(
        'Sesioni juaj është i pavlefshëm ose ka skaduar',
      );
    }
    if (!user.active) throw new ForbiddenException(ACCOUNT_INACTIVE);
    (request as AuthedRequest).userKind = user.kind;
    (request as StockRequestContext).stockRole = user.stockRole;

    if (user.kind === UserKind.FIELD_WORKER) {
      const allowed = this.reflector.getAllAndOverride<boolean>(
        FIELD_WORKER_ALLOWED_KEY,
        [context.getHandler(), context.getClass()],
      );
      if (!allowed) throw new ForbiddenException(FIELD_WORKER_FORBIDDEN);
    }
    return true;
  }
}
