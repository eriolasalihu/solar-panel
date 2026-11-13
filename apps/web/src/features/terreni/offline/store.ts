import {
  dbDeletePhotos,
  dbDeleteReport,
  dbListReports,
  dbPutReport,
} from './db';
import {
  EMPTY_QUEUE,
  queueReducer,
  type QueueAction,
  type QueueState,
} from './queue';

// The queue in memory, mirrored to IndexedDB after every action, read by
// the screens through useSyncExternalStore (useOfflineQueue.ts). One
// store per tab; the sync worker (sync.ts) is the only writer besides
// the form's enqueue.

let state: QueueState = EMPTY_QUEUE;
let hydrated: Promise<void> | null = null;
const listeners = new Set<() => void>();

const notify = () => listeners.forEach((listener) => listener());

export const getQueueState = () => state;

export const subscribeQueue = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Applies an action and persists what it changed. */
export const dispatchQueue = (action: QueueAction) => {
  const previous = state;
  state = queueReducer(previous, action);
  if (state === previous) return;
  notify();
  if (action.type === 'hydrate') return;
  if (action.type === 'done' || action.type === 'remove') {
    void dbDeleteReport(action.id);
    void dbDeletePhotos(action.id);
    return;
  }
  const id = action.type === 'enqueue' ? action.item.id : action.id;
  const changed = state.items.find((i) => i.id === id);
  if (changed) void dbPutReport(changed);
};

/** Loads the queue from disk once (the first screen that needs it). */
export const hydrateQueue = () =>
  (hydrated ??= dbListReports().then((items) => {
    if (items.length) dispatchQueue({ type: 'hydrate', items });
  }));

/** Tests and logout: forget everything in memory (the disk is kept). */
export const resetQueueMemory = () => {
  state = EMPTY_QUEUE;
  hydrated = null;
  notify();
};
