import { useCallback, useState } from 'react';
import type { SearchRecent, SearchResult } from '@/interfaces';
import { useAuthStore } from '@/stores';

const MAX_RECENT = 8;
const keyOf = (userId: number | undefined) =>
  `ace-search-recent:${userId ?? 'anon'}`;

const read = (key: string): SearchRecent[] => {
  try {
    const raw = localStorage.getItem(key);
    const list = raw ? (JSON.parse(raw) as SearchRecent[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};

const write = (key: string, list: SearchRecent[]) => {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    // Not kept on this device; the search still works.
  }
};

/**
 * What this person opened from the search lately, newest first, on this
 * device only (per user). Shown while the search box is empty.
 */
export function useSearchRecent() {
  const userId = useAuthStore((s) => s.user?.id);
  const key = keyOf(userId);
  const [recent, setRecent] = useState<SearchRecent[]>(() => read(key));

  const add = useCallback(
    (result: SearchResult) => {
      const next = [
        { ...result, openedAt: new Date().toISOString() },
        ...read(key).filter(
          (r) => !(r.module === result.module && r.id === result.id),
        ),
      ].slice(0, MAX_RECENT);
      write(key, next);
      setRecent(next);
    },
    [key],
  );

  const clear = useCallback(() => {
    write(key, []);
    setRecent([]);
  }, [key]);

  /** Read again when the box opens (another tab may have added some). */
  const refresh = useCallback(() => setRecent(read(key)), [key]);

  return { recent, add, clear, refresh };
}
