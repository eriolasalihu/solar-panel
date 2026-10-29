import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { from, Observable } from 'rxjs';
import { catchError, mergeMap } from 'rxjs/operators';
import { JwtPayload } from '../../types/auth.types';
import { PrismaService } from '../../database/prisma.service';
import { undoContext } from './undo-context';

// Runs after the AuthGuard: tells the undo context who is acting, and once
// the action is done answers with "X-Undo-Id" (the action that can now be
// undone). An action that changed nothing leaves no ChangeSet behind.
@Injectable()
export class UndoInterceptor implements NestInterceptor {
  constructor(private readonly prisma: PrismaService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = undoContext.getStore();
    if (!request || context.getType() !== 'http') return next.handle();
    const http = context.switchToHttp();
    const user = http.getRequest<Request & { user?: JwtPayload }>().user;
    request.userId = user?.sub ?? null;
    const res = http.getResponse<Response>();

    const settle = async () => {
      if (!request.changeSetId) return null;
      const id = await request.changeSetId;
      const rows = await this.prisma.changeRow.count({
        where: { changeSetId: id },
      });
      if (rows === 0) {
        await this.prisma.changeSet
          .delete({ where: { id } })
          .catch(() => undefined);
        return null;
      }
      return id;
    };

    return next.handle().pipe(
      mergeMap((data) =>
        from(
          settle().then((id) => {
            if (id && !res.headersSent) res.setHeader('X-Undo-Id', String(id));
            return data;
          }),
        ),
      ),
      // A failed request keeps its ChangeSet only if some writes were saved
      // before it failed (so they can still be undone).
      catchError((error: unknown) =>
        from(
          settle().then(() => {
            throw error;
          }),
        ),
      ),
    );
  }
}
