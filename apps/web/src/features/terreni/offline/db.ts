import type { QueuedReport } from './queue';

// The queue on disk: IndexedDB `ace-terreni-queue` with the queued reports
// (their full payload) and the photo bytes, so a closed browser or a dead
// battery loses nothing. Everything fails soft: without IndexedDB (a
// private window) the queue just lives in memory for the session.

const DB_NAME = 'ace-terreni-queue';
const REPORTS = 'reports';
const PHOTOS = 'photos';

export interface StoredPhoto {
  /** `${reportId}/${clientPhotoId}` */
  key: string;
  reportId: string;
  clientPhotoId: string;
  blob: Blob;
  name: string;
  type: string;
  takenAt: string | null;
}

let opening: Promise<IDBDatabase | null> | null = null;

const open = () =>
  (opening ??= new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        db.createObjectStore(REPORTS, { keyPath: 'id' });
        const photos = db.createObjectStore(PHOTOS, { keyPath: 'key' });
        photos.createIndex('reportId', 'reportId');
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  }));

const run = async <T>(
  store: string,
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T | null> => {
  const db = await open();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(store, mode);
      const request = work(tx.objectStore(store));
      tx.oncomplete = () => resolve(request ? request.result : null);
      tx.onerror = () => resolve(null);
      tx.onabort = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
};

export const dbListReports = async (): Promise<QueuedReport[]> =>
  (await run<QueuedReport[]>(REPORTS, 'readonly', (s) => s.getAll())) ?? [];

export const dbPutReport = (item: QueuedReport) =>
  run(REPORTS, 'readwrite', (s) => {
    s.put(item);
  });

export const dbDeleteReport = (id: string) =>
  run(REPORTS, 'readwrite', (s) => {
    s.delete(id);
  });

export const dbPutPhoto = (photo: StoredPhoto) =>
  run(PHOTOS, 'readwrite', (s) => {
    s.put(photo);
  });

export const dbGetPhoto = (reportId: string, clientPhotoId: string) =>
  run<StoredPhoto | undefined>(PHOTOS, 'readonly', (s) =>
    s.get(`${reportId}/${clientPhotoId}`),
  );

export const dbDeletePhotos = async (reportId: string) => {
  const keys =
    (await run<IDBValidKey[]>(PHOTOS, 'readonly', (s) =>
      s.index('reportId').getAllKeys(reportId),
    )) ?? [];
  await run(PHOTOS, 'readwrite', (s) => {
    keys.forEach((key) => s.delete(key));
  });
};
