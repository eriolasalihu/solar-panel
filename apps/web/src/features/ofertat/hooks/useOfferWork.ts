import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getApiErrorMessage } from '@/utils';
import {
  ofertatApi,
  type ListStatus,
  type OfferDocumentRow,
  type OfferView,
  type ServerRun,
} from '../api/ofertat';
import { useOffer } from '../queries';
import {
  RESULT_ORDER,
  type CheckOutcome,
  type DocumentKind,
  type Evaluation,
  type GuardSummary,
} from '../shared/ofertat-engine';
import {
  evaluateDraft,
  type OfferContext,
  type OfferDraft,
} from '../shared/ofertat-offer';

/** How long the page waits after the last change before it saves (7.2). */
const SAVE_AFTER_MS = 900;

const DOC_KINDS: Partial<Record<OfferDocumentRow['kind'], DocumentKind>> = {
  STATICS_REPORT: 'statics_report',
  GRID_CONSENT: 'grid_consent',
  SOIL_STUDY: 'soil_study',
};

/** Checks a role without cost access gets from the server only (A-12). */
const fromServer = (c: CheckOutcome) =>
  c.family === 'A' || c.key === 'B1_cost_groups';

export type SaveState =
  | { state: 'saved'; at: Date | null }
  | { state: 'saving'; at: Date | null }
  | { state: 'error'; at: Date | null; message: string };

/**
 * The working page's state (8.3): the draft as typed, the engine's live
 * result, and the autosave. The same engine as the server's (4.3), so the
 * page answers at once and the saved run agrees. A role without cost
 * access (A-12) gets the commercial checks from the server as pass / fail.
 */
export function useOfferWork(id: number) {
  const query = useOffer(id);
  const client = useQueryClient();
  const view = query.data;
  const [draft, setDraft] = useState<OfferDraft | null>(null);
  const [server, setServer] = useState<ServerRun | null>(null);
  const [status, setStatus] = useState<ListStatus | null>(null);
  const [documents, setDocuments] = useState<OfferDocumentRow[]>([]);
  const [save, setSave] = useState<SaveState>({ state: 'saved', at: null });
  const loadedFrom = useRef<string | null>(null);
  /** The version's updatedAt last loaded or saved (two tabs, 13.12). */
  const baseAt = useRef<string | undefined>(undefined);
  const dirty = useRef(false);
  const inFlight = useRef(false);
  const failed = useRef(false);
  const latest = useRef<OfferDraft | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const viewRef = useRef<OfferView | undefined>(view);
  viewRef.current = view;

  // Take the server's draft when it is new and nothing is being typed.
  useEffect(() => {
    if (!view) return;
    const stamp = `${view.version.id}:${view.version.updatedAt}`;
    if (loadedFrom.current === stamp || dirty.current) return;
    loadedFrom.current = stamp;
    baseAt.current = view.version.updatedAt;
    setDraft(view.draft);
    latest.current = view.draft;
    setServer(view.server);
    setStatus(view.offer.status);
    setDocuments(view.documents);
    setSave((s) =>
      s.at ? s : { state: 'saved', at: new Date(view.version.updatedAt) },
    );
  }, [view]);

  const flush = useCallback(async () => {
    const v = viewRef.current;
    if (!v || !latest.current || inFlight.current || !dirty.current) return;
    inFlight.current = true;
    dirty.current = false;
    const sent = latest.current;
    setSave((s) => ({ state: 'saving', at: s.at }));
    try {
      const res = await ofertatApi.saveOffer(
        v.offer.id,
        v.version.id,
        sent,
        baseAt.current,
      );
      baseAt.current = res.version.updatedAt;
      setServer(res.server);
      setStatus(res.status);
      loadedFrom.current = `${res.version.id}:${res.version.updatedAt}`;
      failed.current = false;
      setSave({ state: 'saved', at: new Date(res.version.updatedAt) });
      void client.invalidateQueries({ queryKey: ['ofertat', 'list'] });
    } catch (error) {
      failed.current = true;
      setSave((s) => ({
        state: 'error',
        at: s.at,
        message: getApiErrorMessage(error),
      }));
    } finally {
      inFlight.current = false;
      // Changes typed while saving go in the next save.
      if (dirty.current) {
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => void flush(), SAVE_AFTER_MS);
      }
    }
  }, [client]);

  /** Change the draft; it saves itself shortly after. */
  const update = useCallback(
    (change: (d: OfferDraft) => OfferDraft) => {
      setDraft((d) => {
        if (!d) return d;
        const next = change(d);
        latest.current = next;
        return next;
      });
      dirty.current = true;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), SAVE_AFTER_MS);
    },
    [flush],
  );

  // Leaving the page (to "Të gjitha kontrollet", back to the list): save now,
  // then let the next page read the saved version.
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      if (dirty.current) {
        void flush().then(() =>
          client.invalidateQueries({ queryKey: ['ofertat', 'offer', id] }),
        );
      }
    },
    [flush, client, id],
  );

  const addDocument = useCallback((doc: OfferDocumentRow) => {
    setDocuments((list) => [doc, ...list]);
  }, []);

  const context = useMemo<OfferContext | null>(() => {
    if (!view || !draft) return null;
    const panel =
      view.options.panels.find((p) => p.id === draft.panelProductId)?.panel ??
      null;
    const inverter =
      view.options.inverters.find((p) => p.id === draft.inverterProductId)
        ?.inverter ?? null;
    const docs: Partial<Record<DocumentKind, boolean>> = {};
    for (const d of documents) {
      const k = DOC_KINDS[d.kind];
      if (k) docs[k] = true;
    }
    return { ...view.context, panel, inverter, documents: docs };
  }, [view, draft, documents]);

  const evaluation = useMemo<Evaluation | null>(
    () => (draft && context ? evaluateDraft(draft, context) : null),
    [draft, context],
  );

  const seeCost = view?.can.seeCost ?? false;
  const checks = useMemo<CheckOutcome[]>(() => {
    if (!evaluation) return [];
    if (seeCost || !server) return evaluation.checks;
    const byKey = new Map(server.checks.map((c) => [c.key, c]));
    return evaluation.checks.map((c) =>
      fromServer(c) ? (byKey.get(c.key) ?? c) : c,
    );
  }, [evaluation, seeCost, server]);

  const summary = useMemo<GuardSummary | null>(() => {
    if (!evaluation) return null;
    if (seeCost || !server) return evaluation.summary;
    // Without costs the route comes from the server's last save.
    const count = (r: CheckOutcome['result']) =>
      checks.filter((c) => c.result === r).length;
    return {
      ...server.summary,
      pass: count('kalon'),
      fail: count('deshton'),
      missing: count('mungon'),
      warning: count('verejtje'),
      block: count('bllokon'),
      route: count('bllokon') ? 'bllokuar' : server.summary.route,
    };
  }, [evaluation, seeCost, server, checks]);

  const open = useMemo(
    () =>
      checks
        .filter((c) => c.result !== 'kalon')
        .sort(
          (a, b) =>
            RESULT_ORDER.indexOf(a.result) - RESULT_ORDER.indexOf(b.result),
        ),
    [checks],
  );

  return {
    query,
    view,
    draft,
    context,
    evaluation,
    checks,
    open,
    summary,
    status,
    documents,
    addDocument,
    update,
    save,
    retry: () => {
      dirty.current = true;
      void flush();
    },
    /** Save what is typed now (before sending or the PDF); false on failure. */
    saveNow: async () => {
      if (timer.current) clearTimeout(timer.current);
      while (inFlight.current) await new Promise((r) => setTimeout(r, 50));
      await flush();
      return !failed.current && !dirty.current;
    },
  };
}

export type OfferWork = ReturnType<typeof useOfferWork>;
