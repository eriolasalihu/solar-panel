import { AsyncLocalStorage } from 'async_hooks';

/**
 * The request being served, for undo ("Zhbëj"): every database write it
 * makes is tagged with one ChangeSet id, so the whole action can be undone.
 * Set by UndoMiddleware for data-changing requests (POST/PATCH/PUT/DELETE).
 */
export interface UndoRequest {
  method: string;
  path: string;
  /** Set by UndoInterceptor once the AuthGuard has checked the login. */
  userId: number | null;
  /** The ChangeSet, created by the first write (null = nothing written yet). */
  changeSetId: Promise<number> | null;
}

export const undoContext = new AsyncLocalStorage<UndoRequest>();

/**
 * Requests that are not undoable user actions: logins, the undo itself,
 * reading notifications (marking one read is not a change to the data) and
 * the trash, whose restore records itself (kind RESTORE, like the undo).
 */
export const UNDO_SKIPPED_PATHS = [
  /^\/auth(\/|$)/,
  /^\/undo(\/|$)/,
  /^\/notifications(\/|$)/,
  /^\/trash(\/|$)/,
  // Stoku doganor keeps its own history and its own rules for undoing a
  // step; the general "Zhbëj" must not take a step back behind them.
  /^\/stock\/customs\//,
  // Financa v2 keeps its own append-only FinanceAudit and cancels instead
  // of deleting; "Zhbëj" must not step around it.
  /^\/finance\/v2\//,
];

/** The SQL that tags the current transaction (read by undo_record_row()). */
export const TAG_SQL = "SELECT set_config('app.change_set', $1, true)";
