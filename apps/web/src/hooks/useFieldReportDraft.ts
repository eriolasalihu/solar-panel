import { useCallback, useEffect, useRef, useState } from 'react';
import type { FieldValue, FieldZone } from '@/interfaces';
import {
  clearDraftFiles,
  deleteDraftFile,
  loadDraftFiles,
  saveDraftFile,
  type DraftFile,
  type DraftFileKind,
} from '@/utils';

/** A material line the worker asks for ("2 shtylla rezervë"). */
export interface DraftNeedLine {
  productId: number;
  name: string;
  unit: string;
  quantity: number;
}

/** The typed part of a report draft (localStorage). */
export interface FieldDraftText {
  zone: FieldZone | null;
  values: Record<string, FieldValue>;
  workDone: string;
  /** Typed by hand: stop filling "Çka u krye sot" from the progress field. */
  workDoneTouched: boolean;
  problems: string;
  needs: string;
  needLines: DraftNeedLine[];
  planTomorrow: string;
  savedAt: string | null;
}

/** A draft file with its preview (photos). */
export interface DraftFileView extends DraftFile {
  url: string;
}

const EMPTY: FieldDraftText = {
  zone: null,
  values: {},
  workDone: '',
  workDoneTouched: false,
  problems: '',
  needs: '',
  needLines: [],
  planTomorrow: '',
  savedAt: null,
};

const PREFIX = 'ace-field-draft:';

const readText = (key: string): FieldDraftText | null => {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? { ...EMPTY, ...(JSON.parse(raw) as FieldDraftText) } : null;
  } catch {
    return null;
  }
};

const writeText = (key: string, text: FieldDraftText) => {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(text));
  } catch {
    // Full or blocked storage: the draft stays in memory.
  }
};

const removeText = (key: string) => {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    // ignore
  }
};

type Previews = Map<string, string>;

/** Frees the previews of `ids` (all when left out). */
const release = (urls: Previews, ids?: string[]) =>
  (ids ?? [...urls.keys()]).forEach((id) => {
    const url = urls.get(id);
    if (url) URL.revokeObjectURL(url);
    urls.delete(id);
  });

const withPreview = (urls: Previews, file: DraftFile): DraftFileView => {
  const url = URL.createObjectURL(file.file);
  urls.set(file.id, url);
  return { ...file, url };
};

let lastId = 0;
/** Ids that sort in the order the files were added. */
const nextId = () => {
  lastId = Math.max(lastId + 1, Date.now());
  return String(lastId);
};

/**
 * The draft key of a report: per project + phase + day, or per report
 * when fixing a returned one.
 */
export const fieldDraftKey = (
  projectId: number,
  phase: string,
  date: string,
  reportId?: number | null,
) => (reportId ? `report:${reportId}` : `${projectId}:${phase}:${date}`);

/**
 * The phase of the newest draft of a project for `date` in this browser,
 * so the screen reopens on what the worker was writing.
 */
export function lastDraftPhase(projectId: number, date: string) {
  try {
    let best: { phase: string; at: string } | null = null;
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i) ?? '';
      const [p, phase, day] = key.slice(PREFIX.length).split(':');
      const mine =
        key.startsWith(PREFIX) && p === String(projectId) && day === date;
      const at = mine
        ? (readText(key.slice(PREFIX.length))?.savedAt ?? '')
        : '';
      if (mine && phase && (!best || at > best.at)) best = { phase, at };
    }
    return best?.phase ?? null;
  } catch {
    return null;
  }
}

/**
 * A field report being written on the phone. Every change is saved at
 * once: the text in localStorage, the photos / voice / files in
 * IndexedDB, under `key` (null = nothing picked yet). Reopening the
 * screen, even after the browser was closed, brings it all back.
 * `seed` fills a new draft (fixing a returned report).
 */
export function useFieldReportDraft(
  key: string | null,
  seed?: () => Partial<FieldDraftText>,
) {
  const [text, setText] = useState<FieldDraftText>(EMPTY);
  const [files, setFiles] = useState<DraftFileView[]>([]);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const seedRef = useRef(seed);
  seedRef.current = seed;
  const urls = useRef<Previews>(new Map());

  // Load the draft of `key` (text at once, files when IndexedDB answers).
  useEffect(() => {
    let alive = true;
    const previews = urls.current;
    release(previews);
    setFiles([]);
    setText(
      key === null
        ? EMPTY
        : (readText(key) ?? { ...EMPTY, ...seedRef.current?.() }),
    );
    setLoadedKey(key);
    if (key !== null) {
      void loadDraftFiles(key).then((stored) => {
        if (alive) setFiles(stored.map((f) => withPreview(previews, f)));
      });
    }
    return () => {
      alive = false;
    };
  }, [key]);

  useEffect(() => {
    const previews = urls.current;
    return () => release(previews);
  }, []);

  const update = useCallback(
    (patch: Partial<FieldDraftText>) => {
      if (key === null) return;
      setText((prev) => {
        const next = { ...prev, ...patch, savedAt: new Date().toISOString() };
        writeText(key, next);
        return next;
      });
    },
    [key],
  );

  const setValue = useCallback(
    (fieldKey: string, value: FieldValue | undefined) => {
      if (key === null) return;
      setText((prev) => {
        const values = { ...prev.values };
        if (value === undefined) delete values[fieldKey];
        else values[fieldKey] = value;
        const next = { ...prev, values, savedAt: new Date().toISOString() };
        writeText(key, next);
        return next;
      });
    },
    [key],
  );

  const addFiles = useCallback(
    (entries: Omit<DraftFile, 'id'>[]) => {
      if (key === null) return;
      const added = entries.map((entry) => ({ ...entry, id: nextId() }));
      added.forEach((entry) => void saveDraftFile(key, entry));
      setFiles((prev) => [
        ...prev,
        ...added.map((f) => withPreview(urls.current, f)),
      ]);
    },
    [key],
  );

  const removeFile = useCallback((id: string) => {
    release(urls.current, [id]);
    void deleteDraftFile(id);
    setFiles((prev) => prev.filter((f) => f.id !== id));
  }, []);

  /** The one voice message (null removes it). */
  const setVoice = useCallback(
    (file: File | null, seconds = 0) => {
      files.filter((f) => f.kind === 'VOICE').forEach((f) => removeFile(f.id));
      if (file) {
        addFiles([
          {
            kind: 'VOICE',
            file,
            seconds,
            fieldKey: null,
            takenAt: new Date().toISOString(),
            lat: null,
            lng: null,
          },
        ]);
      }
    },
    [files, addFiles, removeFile],
  );

  /** Sent or thrown away: forget it all. */
  const clear = useCallback(async () => {
    if (key === null) return;
    removeText(key);
    release(urls.current);
    setFiles([]);
    setText(EMPTY);
    await clearDraftFiles(key);
  }, [key]);

  const filesOf = (kind: DraftFileKind, fieldKey: string | null = null) =>
    files.filter((f) => f.kind === kind && f.fieldKey === fieldKey);

  return {
    /** False until the draft of the current key is read. */
    ready: key !== null && loadedKey === key,
    text,
    files,
    filesOf,
    voice: files.find((f) => f.kind === 'VOICE') ?? null,
    update,
    setValue,
    addFiles,
    removeFile,
    setVoice,
    clear,
  };
}
