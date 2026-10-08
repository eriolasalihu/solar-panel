// The files of a field report draft (photos, the voice message, PDFs),
// kept in IndexedDB so a closed browser or a dead battery doesn't lose
// them; the text part of the draft lives in localStorage
// (useFieldReportDraft). Everything here fails soft: without IndexedDB
// (private mode) the draft's files just live in memory.

const DB_NAME = 'ace-field-drafts';
const STORE = 'files';

/** What a draft file is for (the report's multipart fields). */
export type DraftFileKind = 'PHOTO' | 'PROBLEM_PHOTO' | 'FILE' | 'VOICE';

export interface DraftFile {
  id: string;
  kind: DraftFileKind;
  file: File;
  /** The report field it belongs to (PHOTO / NUMBER_PHOTO / FILE fields). */
  fieldKey: string | null;
  takenAt: string | null;
  lat: number | null;
  lng: number | null;
  /** VOICE only. */
  seconds?: number;
}

interface StoredFile extends Omit<DraftFile, 'file'> {
  draftKey: string;
  blob: Blob;
  name: string;
  type: string;
}

let opening: Promise<IDBDatabase | null> | null = null;

const open = () =>
  (opening ??= new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        const store = request.result.createObjectStore(STORE, {
          keyPath: 'id',
        });
        store.createIndex('draftKey', 'draftKey');
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  }));

const run = async <T>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T | null> => {
  const db = await open();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, mode);
      const request = work(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request ? request.result : null);
      tx.onerror = () => resolve(null);
      tx.onabort = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
};

/** Keeps one file of the draft `draftKey`. */
export const saveDraftFile = (draftKey: string, entry: DraftFile) =>
  run('readwrite', (store) => {
    const { file, ...rest } = entry;
    const stored: StoredFile = {
      ...rest,
      draftKey,
      blob: file,
      name: file.name,
      type: file.type,
    };
    store.put(stored);
  });

export const deleteDraftFile = (id: string) =>
  run('readwrite', (store) => {
    store.delete(id);
  });

/** The files of a draft, oldest first. */
export async function loadDraftFiles(draftKey: string): Promise<DraftFile[]> {
  const rows = await run<StoredFile[]>('readonly', (store) =>
    store.index('draftKey').getAll(draftKey),
  );
  return (rows ?? []).map((row) => ({
    id: row.id,
    kind: row.kind,
    fieldKey: row.fieldKey,
    takenAt: row.takenAt,
    lat: row.lat,
    lng: row.lng,
    seconds: row.seconds,
    file: new File([row.blob], row.name, { type: row.type }),
  }));
}

/** Drops every file of a draft (sent, or thrown away). */
export async function clearDraftFiles(draftKey: string) {
  const rows = await loadDraftFiles(draftKey);
  await Promise.all(rows.map((row) => deleteDraftFile(row.id)));
}
