import { useCallback, useEffect, useRef, useState } from 'react';
import {
  deleteMyFieldDraft,
  getMyFieldDrafts,
  saveMyFieldDraft,
} from '@/api/services';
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

/** Quiet time after the last change before the text goes to the server. */
const SERVER_DELAY_MS = 3000;

/**
 * Where the text stands on the server: 'pending' (changed, waiting for the
 * pause), 'saving', 'saved' (at `serverAt`), 'local' (offline or the save
 * failed: kept on the phone, retried on the next change or when back
 * online), 'idle' (nothing typed since it was opened).
 */
export type DraftServerState =
  'idle' | 'pending' | 'saving' | 'saved' | 'local';

/** The text as the server keeps it: everything but the local timestamp. */
const toServerData = (text: FieldDraftText): Record<string, unknown> => {
  const data: Record<string, unknown> = { ...text };
  delete data.savedAt;
  return data;
};

/** A server draft back into the form; unknown keys are ignored. */
const fromServerData = (
  data: Record<string, unknown>,
  updatedAt: string,
): FieldDraftText => {
  const pick = <K extends keyof FieldDraftText>(k: K, ok: boolean) =>
    ok ? { [k]: data[k] as FieldDraftText[K] } : {};
  const str = (k: keyof FieldDraftText) => typeof data[k] === 'string';
  return {
    ...EMPTY,
    ...pick('zone', typeof data.zone === 'object'),
    ...pick('values', typeof data.values === 'object' && data.values !== null),
    ...pick('workDone', str('workDone')),
    ...pick('workDoneTouched', typeof data.workDoneTouched === 'boolean'),
    ...pick('problems', str('problems')),
    ...pick('needs', str('needs')),
    ...pick('needLines', Array.isArray(data.needLines)),
    ...pick('planTomorrow', str('planTomorrow')),
    savedAt: updatedAt,
  };
};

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

type DraftOptions = {
  /** Fills a new draft (fixing a returned report). */
  seed?: () => Partial<FieldDraftText>;
  /** Stored with the server copy, so it can be found per project/report. */
  projectId?: number | null;
  reportId?: number | null;
};

/**
 * A field report being written on the phone. Every change is saved at
 * once: the text in localStorage, the photos / voice / files in
 * IndexedDB, under `key` (null = nothing picked yet). Reopening the
 * screen, even after the browser was closed, brings it all back.
 *
 * The text also goes to the server (PUT /field/my/drafts) after a 3 s
 * pause, so a dead or lost phone loses nothing: opening a form whose
 * local draft is empty takes the server's copy (`restoredAt` says when it
 * was saved). Quietly: no toasts, a failure just waits for the next
 * change or for the signal to come back. Photos stay on the phone.
 */
export function useFieldReportDraft(
  key: string | null,
  { seed, projectId = null, reportId = null }: DraftOptions = {},
) {
  const [text, setText] = useState<FieldDraftText>(EMPTY);
  const [files, setFiles] = useState<DraftFileView[]>([]);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [server, setServer] = useState<DraftServerState>('idle');
  const [serverAt, setServerAt] = useState<string | null>(null);
  const [restoredAt, setRestoredAt] = useState<string | null>(null);
  const seedRef = useRef(seed);
  seedRef.current = seed;
  const urls = useRef<Previews>(new Map());

  // The server copy works from refs: the timer, the "online" event and
  // leaving the screen all push the latest text of the key it belongs to.
  const textRef = useRef(text);
  textRef.current = text;
  const metaRef = useRef({ projectId, reportId });
  metaRef.current = { projectId, reportId };
  /** Changed since the last successful server save. */
  const dirty = useRef(false);

  const push = useCallback((forKey: string, draft: FieldDraftText) => {
    if (!navigator.onLine) {
      setServer('local');
      return;
    }
    dirty.current = false;
    setServer('saving');
    saveMyFieldDraft({
      key: forKey,
      projectId: metaRef.current.projectId,
      reportId: metaRef.current.reportId,
      data: toServerData(draft),
    })
      .then((saved) => {
        // A newer change is already waiting: it keeps the 'pending' state.
        if (dirty.current) return;
        setServer('saved');
        setServerAt(saved.updatedAt);
      })
      .catch(() => {
        dirty.current = true;
        setServer('local');
      });
  }, []);

  // Load the draft of `key` (text at once, files when IndexedDB answers);
  // with nothing on the phone, ask the server for its copy.
  useEffect(() => {
    let alive = true;
    const previews = urls.current;
    release(previews);
    setFiles([]);
    const local = key === null ? null : readText(key);
    setText(
      key === null ? EMPTY : (local ?? { ...EMPTY, ...seedRef.current?.() }),
    );
    setLoadedKey(key);
    dirty.current = false;
    setServer('idle');
    setServerAt(null);
    setRestoredAt(null);
    if (key !== null) {
      void loadDraftFiles(key).then((stored) => {
        if (alive) setFiles(stored.map((f) => withPreview(previews, f)));
      });
    }
    if (key !== null && local === null) {
      getMyFieldDrafts()
        .then((drafts) => {
          const found = drafts.find((d) => d.key === key);
          // Typing already started: what is on the screen wins.
          if (!alive || !found || dirty.current) return;
          const restored = fromServerData(found.data, found.updatedAt);
          writeText(key, restored);
          setText(restored);
          setServer('saved');
          setServerAt(found.updatedAt);
          setRestoredAt(found.updatedAt);
        })
        .catch(() => {
          // Offline or refused: start from the phone's (empty) draft.
        });
    }
    return () => {
      alive = false;
      // Leaving this draft (another phase, another screen): send what
      // hasn't reached the server yet.
      if (key !== null && dirty.current) push(key, textRef.current);
    };
  }, [key, push]);

  // The pause after the last change, then the server copy.
  useEffect(() => {
    if (key === null || server !== 'pending') return undefined;
    const timer = window.setTimeout(
      () => push(key, textRef.current),
      SERVER_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [key, server, text.savedAt, push]);

  // Back online, or the app goes to the background (phone locked, app
  // switched): send what is waiting now.
  useEffect(() => {
    if (key === null) return undefined;
    const flush = () => {
      if (dirty.current) push(key, textRef.current);
    };
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('online', flush);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('online', flush);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [key, push]);

  /** A typed change: kept on the phone now, on the server after the pause. */
  const changed = useCallback(() => {
    dirty.current = true;
    setServer('pending');
  }, []);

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
      changed();
    },
    [key, changed],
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
      changed();
    },
    [key, changed],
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

  /**
   * Sent or thrown away: forget it all, here and on the server (best
   * effort: sending the report deletes the server copy too).
   */
  const clear = useCallback(async () => {
    if (key === null) return;
    dirty.current = false;
    setServer('idle');
    setServerAt(null);
    setRestoredAt(null);
    removeText(key);
    release(urls.current);
    setFiles([]);
    setText(EMPTY);
    void deleteMyFieldDraft(key).catch(() => undefined);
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
    /** The server copy: its state, when it was last saved there. */
    server,
    serverAt,
    /** Set when the text came back from the server (the phone had none). */
    restoredAt,
  };
}
