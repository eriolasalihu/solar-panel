import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useAuthStore } from '@/stores';
import { createTerreniApi } from '@/features/terreni/api';
import type { TerreniEvent, TerreniEventType } from '@/features/terreni/shared';
import { TERRENI_KEYS } from './keys';

// Terreni live (docs/terreni-toke/api.md §8): one EventSource per tab on
// GET /terreni/events with a 60-second token (EventSource can't send the
// login header), shared by every screen that calls useTerreniEvents().
// Each event refreshes the Terreni queries; while the stream is down they
// refresh every 30 s. The mock adapter has no stream: nothing to connect.

const EVENT_TYPES: TerreniEventType[] = [
  'report.submitted',
  'report.reviewed',
  'phase.updated',
  'plan.updated',
  'problem.updated',
];
const POLL_MS = 30_000;
const MAX_BACKOFF_MS = 60_000;

type Listener = (event: TerreniEvent) => void;

let source: EventSource | null = null;
let live = false;
let attempt = 0;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let pollTimer: ReturnType<typeof setInterval> | null = null;
let client: QueryClient | null = null;
let stopped = true;
const listeners = new Set<Listener>();
const statusListeners = new Set<() => void>();

const setLive = (next: boolean) => {
  if (live === next) return;
  live = next;
  statusListeners.forEach((notify) => notify());
};

/** Everything but the template (cached for the session) and "me". */
const refresh = (event?: TerreniEvent) => {
  if (!client) return;
  void client.invalidateQueries({
    predicate: ({ queryKey }) =>
      queryKey[0] === 'terreni' &&
      queryKey[1] !== 'template' &&
      queryKey[1] !== 'me',
  });
  if (!event || event.type.startsWith('report.')) {
    void client.invalidateQueries({ queryKey: ['notifications'] });
  }
  // A phase closing moves the project's stage.
  if (event?.type === 'phase.updated') {
    void client.invalidateQueries({ queryKey: ['projects'] });
  }
};

const startPolling = () => {
  pollTimer ??= setInterval(() => refresh(), POLL_MS);
};

const stopPolling = () => {
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = null;
};

const parse = (data: string, fallbackType: TerreniEventType) => {
  try {
    const body = JSON.parse(data) as Partial<TerreniEvent>;
    return { ...body, type: body.type ?? fallbackType } as TerreniEvent;
  } catch {
    return null;
  }
};

const closeSource = () => {
  source?.close();
  source = null;
  setLive(false);
};

const scheduleRetry = () => {
  if (stopped) return;
  startPolling();
  const delay = Math.min(MAX_BACKOFF_MS, 1000 * 2 ** attempt);
  attempt += 1;
  retryTimer = setTimeout(() => void connect(), delay);
};

const handle = (event: TerreniEvent | null) => {
  if (!event) return;
  refresh(event);
  listeners.forEach((listener) => listener(event));
};

async function connect() {
  retryTimer = null;
  if (stopped || typeof EventSource === 'undefined') {
    startPolling();
    return;
  }
  const api = createTerreniApi();
  let url: string | null;
  try {
    const { token } = await api.eventsToken();
    url = api.eventsUrl(token);
  } catch {
    scheduleRetry();
    return;
  }
  // No stream (the mock adapter): the screens refresh after their own writes.
  if (stopped || url === null) return;
  const next = new EventSource(url);
  source = next;
  next.onopen = () => {
    // Back after a gap: catch up on what was missed.
    if (attempt > 0) refresh();
    attempt = 0;
    stopPolling();
    setLive(true);
  };
  next.onmessage = (message: MessageEvent<string>) =>
    handle(parse(message.data, 'report.submitted'));
  EVENT_TYPES.forEach((type) =>
    next.addEventListener(type, (message) =>
      handle(parse((message as MessageEvent<string>).data, type)),
    ),
  );
  next.onerror = () => {
    // The token lives 60 s: a dropped stream reconnects with a new one.
    if (source !== next) return;
    closeSource();
    scheduleRetry();
  };
}

const start = () => {
  stopped = false;
  attempt = 0;
  void connect();
};

const stop = () => {
  stopped = true;
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
  stopPolling();
  closeSource();
};

let users = 0;

const subscribeStatus = (notify: () => void) => {
  statusListeners.add(notify);
  return () => statusListeners.delete(notify);
};

/**
 * Keeps the Terreni screens live: the queries refresh on every report
 * sent or reviewed, phase, plan or problem change. Call it on the screens
 * that show Terreni data; they share one connection. `onEvent` hears each
 * event (a toast for the reporter when his report is reviewed). Returns
 * whether the live stream is connected ("Drejtpërdrejt").
 */
export function useTerreniEvents(onEvent?: Listener) {
  const queryClient = useQueryClient();
  const loggedIn = useAuthStore((s) => s.token !== null);
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  useEffect(() => {
    if (!loggedIn) return undefined;
    client = queryClient;
    const listener: Listener = (event) => onEventRef.current?.(event);
    listeners.add(listener);
    users += 1;
    if (users === 1) start();
    return () => {
      listeners.delete(listener);
      users -= 1;
      if (users === 0) stop();
    };
  }, [queryClient, loggedIn]);

  const connected = useSyncExternalStore(subscribeStatus, () => live);
  return { live: connected };
}

/** Used by the offline sync: refresh what a sent report changed. */
export const refreshTerreniQueries = (queryClient: QueryClient) =>
  queryClient.invalidateQueries({ queryKey: TERRENI_KEYS.all });
