// Ties an "X-Undo-Id" to the mutation whose request produced it, so the
// "Zhbëj" in a success toast undoes exactly that change and never a later
// one (another tab, a parallel save, a background request).
//
// Services return only `data` (and nothing at all for deletes), so the id
// can't ride on the result. Instead a mutation opens a capture just while it
// starts its request: the request interceptor (synchronous, see client.ts)
// stamps the capture on the request's config, and the response interceptor
// adds the id to that capture. JavaScript runs one thing at a time, so no
// other code can start a request inside that window.
//
// Anything we can't attribute for certain makes the toast skip its "Zhbëj"
// (the header button still lists every action): a mutationFn whose request
// starts after an `await` (no capture), one that made several actions, or
// any unattributed undo id arriving while the mutation ran (it may be that
// mutation's second request).

export type UndoCapture = { ids: number[] };

declare module 'axios' {
  interface InternalAxiosRequestConfig {
    /** Set by the request interceptor while a mutation is starting. */
    undoCapture?: UndoCapture;
  }
}

let active: UndoCapture | null = null;
/** Undo ids seen on requests no capture claimed. */
let unattributed = 0;

/** For the request interceptor: the capture open right now, if any. */
export const currentUndoCapture = () => active;

/** For the response interceptor: an undo id no capture claimed. */
export const noteUnattributedUndoId = () => {
  unattributed += 1;
};

/**
 * Runs `start` (a mutationFn) with a capture open for its synchronous part.
 * `undoId()` — read once the promise settled — is the one action the
 * mutation made, or null when that isn't certain.
 */
export function captureUndoId<T>(start: () => Promise<T>) {
  const capture: UndoCapture = { ids: [] };
  const unattributedBefore = unattributed;
  const previous = active;
  active = capture;
  let promise: Promise<T>;
  try {
    promise = start();
  } finally {
    active = previous;
  }
  return {
    promise,
    undoId: (): number | null =>
      capture.ids.length === 1 && unattributed === unattributedBefore
        ? (capture.ids[0] ?? null)
        : null,
  };
}
