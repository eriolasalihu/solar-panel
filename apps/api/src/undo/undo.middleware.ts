import { NextFunction, Request, Response } from 'express';
import { UNDO_SKIPPED_PATHS, undoContext } from './undo-context';

const CHANGES = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

/**
 * Opens the undo context for every data-changing request, so all the
 * database writes it makes are tagged as one action (see PrismaService).
 * Registered in main.ts, before the routes.
 */
export function undoMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  if (
    !CHANGES.has(req.method) ||
    UNDO_SKIPPED_PATHS.some((p) => p.test(req.path))
  ) {
    next();
    return;
  }
  undoContext.run(
    { method: req.method, path: req.path, userId: null, changeSetId: null },
    next,
  );
}
