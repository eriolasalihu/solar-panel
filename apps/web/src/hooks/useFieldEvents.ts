import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { getFieldStreamToken } from '@/api/services';
import { ENV_VARIABLES } from '@/config';
import type { FieldEvent, FieldEventType } from '@/interfaces';
import { useAuthStore } from '@/stores';

// "Puna në terren" live: one EventSource per tab (GET /field/events with a
// 60-second stream token, since EventSource can't send the login header),
// shared by every screen that calls useFieldEvents(). Each event refreshes
// the field queries; while the stream is down, they refresh every 30 s.

const EVENT_TYPES: FieldEventType[] = [
  'report.submitted',
  'report.reviewed',
  'phase.updated',
  'plan.updated',
];
const POLL_MS = 30_000;
const MAX_BACKOFF_MS = 60_000;

type Listener = (event: FieldEvent) => void;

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

/**
 * Every field query but the template and the weather (cached on its own);
 * plus what an event changes elsewhere. `fieldOnly`: the 30-second refresh
 * while the stream is down, which leaves projects and stock to their own
 * timing.
 */
const refresh = (event?: FieldEvent, fieldOnly = false) => {
  if (!client) return;
  void client.invalidateQueries({
    predicate: ({ queryKey }) =>
      queryKey[0] === 'field' &&
      queryKey[1] !== 'process' &&
      queryKey[1] !== 'weather',
  });
  if (fieldOnly) return;
  // A report opens issues on its project and, approved, may ask the
  // warehouse for material.
  const report = !event || event.type.startsWith('report.');
  if (report) {
    void client.invalidateQueries({ queryKey: ['notifications'] });
    void client.invalidateQueries({ queryKey: ['stock'] });
  }
  // A phase moving can move the project's stage.
  if (report || event.type === 'phase.updated') {
    void client.invalidateQueries({ queryKey: ['projects'] });
  }
};

const startPolling = () => {
  pollTimer ??= setInterval(() => refresh(undefined, true), POLL_MS);
};

const stopPolling = () => {
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = null;
};

const parse = (data: string, fallbackType: FieldEventType) => {
  try {
    const body = JSON.parse(data) as Partial<FieldEvent>;
    return { ...body, type: body.type ?? fallbackType } as FieldEvent;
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

const handle = (event: FieldEvent | null) => {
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
  let token: string;
  try {
    token = await getFieldStreamToken();
  } catch {
    scheduleRetry();
    return;
  }
  if (stopped) return;
  const url = `${ENV_VARIABLES.API_BASE_URL}/field/events?token=${encodeURIComponent(token)}`;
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
    // The token lives 60 s, so a dropped stream reconnects with a new one.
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
 * Keeps "Puna në terren" screens live: field queries refresh on every
 * report sent or reviewed, phase or plan change (and every 30 s while the
 * stream is down). Call it on the screens that show field data; they share
 * one connection. `onEvent` hears each event (e.g. a "new report" toast).
 * Returns whether the live stream is connected.
 */
export function useFieldEvents(onEvent?: Listener) {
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
