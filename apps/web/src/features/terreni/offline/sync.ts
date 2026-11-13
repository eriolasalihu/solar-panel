import { isAxiosError } from 'axios';
import { useAuthStore } from '@/stores';
import { getApiErrorMessage } from '@/utils';
import { createTerreniApi } from '../api';
import type { TerreniApi } from '../api';
import { dbGetPhoto } from './db';
import { isComplete, nextToSend, QUEUE_TEXT, type QueuedReport } from './queue';
import { dispatchQueue, getQueueState, hydrateQueue } from './store';

// The sync worker: sends what is queued, oldest first, one report at a
// time — the report row (idempotent on the client UUID, so a resend after
// a lost answer is harmless), then its photos one by one (idempotent per
// clientPhotoId). Runs on `online`, when the app comes back to the front,
// after every enqueue, from the service worker's background sync, and
// every minute while something waits. Never twice at once.

const RETRY_MS = 60_000;
/** A 4xx (bad content) is "needs fix"; everything else is tried again. */
const REJECT_STATUSES = new Set([400, 403, 404, 409, 413, 422]);

let running: Promise<void> | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
const doneListeners = new Set<(item: QueuedReport) => void>();

const now = () => new Date().toISOString();

const classify = (error: unknown): 'rejected' | 'deferred' => {
  if (isAxiosError(error)) {
    const status = error.response?.status;
    return status && REJECT_STATUSES.has(status) ? 'rejected' : 'deferred';
  }
  // The mock adapter throws plain Errors with the server's sentences.
  return error instanceof Error && error.message && navigator.onLine
    ? 'rejected'
    : 'deferred';
};

const errorText = (error: unknown) =>
  !navigator.onLine || (isAxiosError(error) && !error.response)
    ? QUEUE_TEXT.offline
    : getApiErrorMessage(error);

async function sendOne(api: TerreniApi, item: QueuedReport) {
  const id = item.id;
  dispatchQueue({ type: 'start', id, now: now() });
  try {
    let reportId = id;
    if (!item.submitted) {
      const result =
        item.scope.kind === 'my'
          ? await api.submitMyReport(item.input)
          : await api.submitReport(item.scope.projectId, item.input);
      reportId = result.reportId;
      dispatchQueue({ type: 'submitted', id, now: now() });
    }
    for (const photo of item.photos) {
      if (photo.uploaded) continue;
      const stored = await dbGetPhoto(id, photo.clientPhotoId);
      if (stored) {
        const meta = { takenAt: stored.takenAt };
        if (item.scope.kind === 'my') {
          await api.uploadMyPhoto(
            reportId,
            photo.clientPhotoId,
            stored.blob,
            meta,
          );
        } else {
          await api.uploadPhoto(
            reportId,
            photo.clientPhotoId,
            stored.blob,
            meta,
          );
        }
      }
      // A photo whose bytes are gone (storage cleared) can't be sent: the
      // report goes without it, the reviewer sees fewer photos.
      dispatchQueue({
        type: 'photoUploaded',
        id,
        clientPhotoId: photo.clientPhotoId,
        now: now(),
      });
    }
    const current = getQueueState().items.find((i) => i.id === id);
    if (current && isComplete(current)) {
      dispatchQueue({ type: 'done', id });
      doneListeners.forEach((listener) => listener(current));
    }
    return true;
  } catch (error) {
    const kind = classify(error);
    dispatchQueue({ type: kind, id, error: errorText(error), now: now() });
    return false;
  }
}

/** Sends every pending report; resolves when the pass is over. */
export function syncQueue(api: TerreniApi = createTerreniApi()) {
  if (running) return running;
  running = (async () => {
    await hydrateQueue();
    if (!navigator.onLine) return;
    const userId = useAuthStore.getState().user?.id ?? null;
    if (userId === null) return;
    for (const item of nextToSend(getQueueState(), userId)) {
      const sent = await sendOne(api, item);
      // The connection is gone: the rest waits for the next pass.
      if (!sent && !navigator.onLine) break;
    }
  })().finally(() => {
    running = null;
  });
  return running;
}

/** Hears every report that reached the server in full (a toast). */
export const onQueueSent = (listener: (item: QueuedReport) => void) => {
  doneListeners.add(listener);
  return () => {
    doneListeners.delete(listener);
  };
};

let triggersInstalled = false;

/** Installs the triggers once per tab (the first Terreni screen). */
export function installSyncTriggers() {
  if (triggersInstalled || typeof window === 'undefined') return;
  triggersInstalled = true;
  const kick = () => void syncQueue();
  window.addEventListener('online', kick);
  window.addEventListener('focus', kick);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') kick();
  });
  // The service worker's background sync (sw.js) wakes the page up.
  navigator.serviceWorker?.addEventListener('message', (event) => {
    if ((event.data as { type?: string } | null)?.type === 'terreni-sync')
      kick();
  });
  timer ??= setInterval(() => {
    if (
      nextToSend(getQueueState(), useAuthStore.getState().user?.id ?? null)
        .length
    )
      kick();
  }, RETRY_MS);
  void hydrateQueue().then(kick);
}

/** Asks the service worker to retry when the connection returns, if it can. */
export async function requestBackgroundSync() {
  try {
    const registration = await navigator.serviceWorker?.ready;
    const sync = (
      registration as
        | (ServiceWorkerRegistration & {
            sync?: { register: (tag: string) => Promise<void> };
          })
        | undefined
    )?.sync;
    await sync?.register('terreni-queue');
  } catch {
    // Background Sync is Chrome-only; the page's own triggers do the rest.
  }
}
