import type { SubmitReportInput } from '@/features/terreni/shared';

/*
 * The offline send queue (SPEC §7.5), as a pure reducer so it can be unit
 * tested without IndexedDB. A queued report carries the full
 * SubmitReportInput (its client UUID makes a resend harmless) and the list
 * of its photos; the store (store.ts) keeps the state, the database (db.ts)
 * persists it, the sync worker (sync.ts) drives the transitions:
 *
 *   enqueue → pending ─(sending)─ submitted ─ photos uploaded ─ done
 *                      └─ network error: back to pending (retried later)
 *                      └─ 4xx: needs_fix, with the server's sentence
 */

/** Where the report goes: the reporter's own project, or a project as staff. */
export type QueueScope =
  { kind: 'my' } | { kind: 'project'; projectId: number };

export type QueueStatus = 'pending' | 'sending' | 'needs_fix';

export interface QueuedPhoto {
  clientPhotoId: string;
  /** The name shown in the list; the bytes live in IndexedDB. */
  name: string;
  size: number;
  uploaded: boolean;
}

export interface QueuedReport {
  /** = input.id, the client UUID. */
  id: string;
  /** The login that wrote it (another reporter on the same phone never sends it). */
  userId: number | null;
  scope: QueueScope;
  /** For the list: the phase's "8.3 Montimi i konstruksionit". */
  phaseLabel: string;
  projectTitle: string;
  input: SubmitReportInput;
  photos: QueuedPhoto[];
  status: QueueStatus;
  /** The server accepted the report row; only photos may be missing. */
  submitted: boolean;
  attempts: number;
  /** The last failure, in the server's words (or ours, offline). */
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface QueueState {
  items: QueuedReport[];
}

export const EMPTY_QUEUE: QueueState = { items: [] };

export type QueueAction =
  | {
      type: 'enqueue';
      item: Omit<
        QueuedReport,
        | 'status'
        | 'submitted'
        | 'attempts'
        | 'error'
        | 'createdAt'
        | 'updatedAt'
      >;
      now: string;
    }
  | { type: 'start'; id: string; now: string }
  | { type: 'submitted'; id: string; now: string }
  | { type: 'photoUploaded'; id: string; clientPhotoId: string; now: string }
  | { type: 'done'; id: string }
  /** A network / server error: the item waits for the next try. */
  | { type: 'deferred'; id: string; error: string; now: string }
  /** A 4xx: the server refused the content; someone must correct it. */
  | { type: 'rejected'; id: string; error: string; now: string }
  | { type: 'retry'; id: string; now: string }
  | { type: 'remove'; id: string }
  | { type: 'hydrate'; items: QueuedReport[] };

const update = (
  state: QueueState,
  id: string,
  change: (item: QueuedReport) => QueuedReport,
): QueueState => ({
  items: state.items.map((item) => (item.id === id ? change(item) : item)),
});

export function queueReducer(
  state: QueueState,
  action: QueueAction,
): QueueState {
  switch (action.type) {
    case 'hydrate':
      // Whatever was "sending" when the app closed is pending again.
      return {
        items: action.items.map((item) =>
          item.status === 'sending' ? { ...item, status: 'pending' } : item,
        ),
      };
    case 'enqueue': {
      // Idempotent: the same client UUID is never queued twice.
      if (state.items.some((item) => item.id === action.item.id)) return state;
      return {
        items: [
          ...state.items,
          {
            ...action.item,
            status: 'pending',
            submitted: false,
            attempts: 0,
            error: null,
            createdAt: action.now,
            updatedAt: action.now,
          },
        ],
      };
    }
    case 'start':
      return update(state, action.id, (item) => ({
        ...item,
        status: 'sending',
        attempts: item.attempts + 1,
        updatedAt: action.now,
      }));
    case 'submitted':
      return update(state, action.id, (item) => ({
        ...item,
        submitted: true,
        error: null,
        updatedAt: action.now,
      }));
    case 'photoUploaded':
      return update(state, action.id, (item) => ({
        ...item,
        photos: item.photos.map((photo) =>
          photo.clientPhotoId === action.clientPhotoId
            ? { ...photo, uploaded: true }
            : photo,
        ),
        updatedAt: action.now,
      }));
    case 'done':
    case 'remove':
      return { items: state.items.filter((item) => item.id !== action.id) };
    case 'deferred':
      return update(state, action.id, (item) => ({
        ...item,
        status: 'pending',
        error: action.error,
        updatedAt: action.now,
      }));
    case 'rejected':
      return update(state, action.id, (item) => ({
        ...item,
        status: 'needs_fix',
        error: action.error,
        updatedAt: action.now,
      }));
    case 'retry':
      return update(state, action.id, (item) => ({
        ...item,
        status: 'pending',
        error: null,
        updatedAt: action.now,
      }));
    default:
      return state;
  }
}

/** The items of one login (null: everything, for tests). */
export const forUser = (state: QueueState, userId: number | null) =>
  userId === null
    ? state.items
    : state.items.filter((item) => item.userId === userId);

/** What the sync worker should send next: pending items, oldest first. */
export const nextToSend = (state: QueueState, userId: number | null = null) =>
  forUser(state, userId).filter((item) => item.status === 'pending');

/** "Në pritje për dërgim" count: everything not yet accepted in full. */
export const pendingCount = (state: QueueState, userId: number | null = null) =>
  forUser(state, userId).filter((item) => item.status !== 'needs_fix').length;

/** Items the server refused: "Kërkon korrigjim". */
export const needsFixCount = (
  state: QueueState,
  userId: number | null = null,
) =>
  forUser(state, userId).filter((item) => item.status === 'needs_fix').length;

/** A queued report is complete once the row and every photo are on the server. */
export const isComplete = (item: QueuedReport) =>
  item.submitted && item.photos.every((photo) => photo.uploaded);

export const QUEUE_TEXT = {
  pending: 'Në pritje për dërgim',
  sending: 'Duke u dërguar…',
  needsFix: 'Kërkon korrigjim',
  offline: 'Pa internet — dërgohet vetë kur të ketë sinjal.',
  savedOffline:
    'Raporti u ruajt në këtë telefon dhe dërgohet vetë kur të ketë internet.',
  sent: 'Raporti u dërgua për shqyrtim',
  retry: 'Provo përsëri',
  remove: 'Hiq',
} as const;
