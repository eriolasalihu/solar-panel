import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useSyncExternalStore } from 'react';
import useNotification from '@/hooks/useNotification';
import { useAuthStore } from '@/stores';
import { refreshTerreniQueries } from '@/features/terreni/queries';
import type { SubmitReportInput } from '@/features/terreni/shared';
import { dbPutPhoto } from './db';
import type { PreparedPhoto } from './photos';
import {
  forUser,
  needsFixCount,
  pendingCount,
  QUEUE_TEXT,
  type QueuedReport,
  type QueueScope,
} from './queue';
import { dispatchQueue, getQueueState, subscribeQueue } from './store';
import {
  installSyncTriggers,
  onQueueSent,
  requestBackgroundSync,
  syncQueue,
} from './sync';

const DEVICE_KEY = 'ace-terreni-device';
const SEQUENCE_KEY = 'ace-terreni-seq';

const fallbackUuid = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });

/** A v4 UUID: the report's id, made on the phone (SPEC B-4). */
export const newReportId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : fallbackUuid();

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private mode: the ids still work for this session.
  }
};

let memoryDevice: string | null = null;
let memorySequence = 0;

/** This phone's id, kept across sessions. */
export const deviceId = () => {
  const stored = read(DEVICE_KEY);
  if (stored) return stored;
  memoryDevice ??= newReportId().slice(0, 8);
  write(DEVICE_KEY, memoryDevice);
  return memoryDevice;
};

/** "{deviceId}:{sequence}", unique per reporter and device (SPEC B-4). */
export const nextClientId = () => {
  const current = Number(read(SEQUENCE_KEY)) || memorySequence;
  const next = current + 1;
  memorySequence = next;
  write(SEQUENCE_KEY, String(next));
  return `${deviceId()}:${next}`;
};

export const DEVICE_INFO = () => ({
  deviceId: deviceId(),
  app: 'terreni-pwa 1.0',
  platform: /android/i.test(navigator.userAgent)
    ? 'android'
    : /iphone|ipad/i.test(navigator.userAgent)
      ? 'ios'
      : 'web',
});

export interface EnqueueInput {
  scope: QueueScope;
  input: SubmitReportInput;
  photos: PreparedPhoto[];
  phaseLabel: string;
  projectTitle: string;
}

/**
 * Puts a report in the queue (photos' bytes to disk first) and tries to
 * send at once. Resolves with whether it reached the server now; if not,
 * it waits for the connection ("Në pritje për dërgim").
 */
export async function enqueueReport({
  scope,
  input,
  photos,
  phaseLabel,
  projectTitle,
}: EnqueueInput): Promise<{ sent: boolean; error: string | null }> {
  await Promise.all(
    photos.map((photo) =>
      dbPutPhoto({
        key: `${input.id}/${photo.clientPhotoId}`,
        reportId: input.id,
        clientPhotoId: photo.clientPhotoId,
        blob: photo.file,
        name: photo.file.name,
        type: photo.file.type,
        takenAt: photo.takenAt,
      }),
    ),
  );
  dispatchQueue({
    type: 'enqueue',
    now: new Date().toISOString(),
    item: {
      id: input.id,
      userId: useAuthStore.getState().user?.id ?? null,
      scope,
      phaseLabel,
      projectTitle,
      input,
      photos: photos.map((photo) => ({
        clientPhotoId: photo.clientPhotoId,
        name: photo.file.name,
        size: photo.file.size,
        uploaded: false,
      })),
    },
  });
  await syncQueue();
  const after = getQueueState().items.find((item) => item.id === input.id);
  if (!after) return { sent: true, error: null };
  void requestBackgroundSync();
  return { sent: false, error: after.error };
}

/**
 * The queue for a screen: its items and counts, retry / remove, and the
 * triggers installed. Shows a toast when a queued report finally lands.
 */
export function useOfflineQueue() {
  const state = useSyncExternalStore(subscribeQueue, getQueueState);
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const queryClient = useQueryClient();
  const notify = useNotification();

  useEffect(() => {
    installSyncTriggers();
    return onQueueSent((item) => {
      void refreshTerreniQueries(queryClient);
      notify.success(`${QUEUE_TEXT.sent} · ${item.phaseLabel}`);
    });
    // The toast helper is a plain object made on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryClient]);

  const now = () => new Date().toISOString();
  return {
    items: forUser(state, userId),
    pending: pendingCount(state, userId),
    needsFix: needsFixCount(state, userId),
    retry: (id: string) => {
      dispatchQueue({ type: 'retry', id, now: now() });
      void syncQueue();
    },
    remove: (id: string) => dispatchQueue({ type: 'remove', id }),
    syncNow: () => syncQueue(),
  };
}

export type { QueuedReport };
