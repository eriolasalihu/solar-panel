import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';
import { JwtPayload } from '../../types/auth.types';

// The logged-in user's id, from the token the AuthGuard already checked.
// Usage: create(@CurrentUserId() userId: number) { ... }
export const CurrentUserId = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): number =>
    ctx.switchToHttp().getRequest<Request & { user: JwtPayload }>().user.sub,
);
