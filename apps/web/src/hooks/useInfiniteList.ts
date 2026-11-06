import { useIntersection } from '@mantine/hooks';
import { useEffect, useState } from 'react';

/**
 * Infinite scroll over a list already in memory: the first `step` items,
 * then `step` more each time `endRef` (an empty box under the list) comes
 * within 300px of the screen. A new `resetKey` (a filter, a search)
 * starts at the top again; a refresh of the same list (after any stock
 * change) keeps what is shown.
 */
const useInfiniteList = <T>(items: T[], resetKey: string, step = 20) => {
  const [count, setCount] = useState(step);
  const [seenKey, setSeenKey] = useState(resetKey);
  const { ref: endRef, entry } = useIntersection({ rootMargin: '300px' });
  const hasMore = count < items.length;

  if (resetKey !== seenKey) {
    setSeenKey(resetKey);
    setCount(step);
  }
  // Re-checked after each batch: still in view (a tall screen) → more.
  useEffect(() => {
    if (entry?.isIntersecting && count < items.length) setCount(count + step);
  }, [entry?.isIntersecting, count, items.length, step]);

  return { shown: items.slice(0, count), hasMore, endRef };
};

export default useInfiniteList;
