import { useEffect, useState } from 'react';
import { pingApi } from '@/api/services';
import { Callout } from '@/components/common';

// GET / answers in well under a second when the server is up. Slower than
// this means Render is starting it after a sleep (free plan), which takes
// about a minute.
const SLOW_AFTER_MS = 3_000;
// While it starts, Render can answer with a 502/503 instead of holding the
// request, so a failed ping is retried for a while before giving up.
const RETRY_EVERY_MS = 5_000;
const GIVE_UP_AFTER_MS = 120_000;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// One wake-up at a time for the whole page. Two identical GETs in flight make
// the browser queue the second behind the first, which would double the wait.
let wakeInFlight: Promise<void> | null = null;

const wakeServer = (): Promise<void> => {
  wakeInFlight ??= (async () => {
    const startedAt = Date.now();
    for (;;) {
      try {
        await pingApi();
        return;
      } catch {
        if (Date.now() - startedAt > GIVE_UP_AFTER_MS) return;
        await wait(RETRY_EVERY_MS);
      }
    }
  })().finally(() => {
    wakeInFlight = null;
  });
  return wakeInFlight;
};

/**
 * Wakes the API as soon as the page opens or the tab comes back to the front,
 * before the first real request needs it, and says so while it takes long.
 * Shown on every page, login included. Nothing is shown when the server
 * answers quickly. A server that stays down is ApiStatus's job.
 */
const ServerWaking = () => {
  const [waking, setWaking] = useState(false);

  useEffect(() => {
    let active = true;
    const slowTimers = new Set<ReturnType<typeof setTimeout>>();

    const wake = () => {
      const timer = setTimeout(() => setWaking(true), SLOW_AFTER_MS);
      slowTimers.add(timer);
      void wakeServer().finally(() => {
        clearTimeout(timer);
        slowTimers.delete(timer);
        if (active && slowTimers.size === 0) setWaking(false);
      });
    };

    const onVisible = () => {
      if (document.visibilityState === 'visible') wake();
    };

    wake();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      slowTimers.forEach(clearTimeout);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  if (!waking) return null;

  return (
    <div className='pointer-events-none fixed inset-x-0 bottom-4 z-[1000] flex justify-center px-4'>
      <Callout
        tone='info'
        role='status'
        title='Serveri po ndizet…'
        className='pointer-events-auto w-full max-w-md shadow-lg'
      >
        Pas një pushimi, hapja e parë zgjat deri në një minutë. Faqja vazhdon
        vetë sapo serveri të jetë gati.
      </Callout>
    </div>
  );
};

export default ServerWaking;
