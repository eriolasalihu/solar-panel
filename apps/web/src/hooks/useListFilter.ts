import { useMemo, useState } from 'react';
import type { ListFilter } from '@/interfaces';
import { matchesSearch, type SearchFields } from './useSearch';

/**
 * Filter pills plus a search box over a list. `countOf` counts the whole
 * list (not the searched one), so each pill shows its real size.
 * Pass `categoryOf` and `fields` as module-level functions.
 */
export function useListFilter<T, C extends string>(
  items: T[],
  {
    categoryOf,
    fields,
  }: { categoryOf: (item: T) => C; fields: SearchFields<T> },
) {
  const [filter, setFilter] = useState<ListFilter<C>>('ALL');
  const [search, setSearch] = useState('');

  const results = useMemo(() => {
    const term = search.trim().toLowerCase();
    return items.filter(
      (item) =>
        (filter === 'ALL' || categoryOf(item) === filter) &&
        matchesSearch(item, term, fields),
    );
  }, [items, filter, search, categoryOf, fields]);

  const countOf = (f: ListFilter<C>) =>
    f === 'ALL'
      ? items.length
      : items.filter((item) => categoryOf(item) === f).length;

  return { filter, setFilter, search, setSearch, results, countOf };
}
