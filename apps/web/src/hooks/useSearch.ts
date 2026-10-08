import { useMemo, useState } from 'react';

/** The text fields of an item that a search box matches against. */
export type SearchFields<T> = (item: T) => (string | null | undefined)[];

/** Case-insensitive "contains" match on any of the given fields. */
export const matchesSearch = <T>(
  item: T,
  term: string,
  fields: SearchFields<T>,
) => !term || fields(item).some((v) => v?.toLowerCase().includes(term));

/**
 * A search box over a list: the text and the items that match it.
 * Pass `fields` as a module-level function so it doesn't change each render.
 */
export function useSearch<T>(items: T[], fields: SearchFields<T>) {
  const [search, setSearch] = useState('');

  const results = useMemo(() => {
    const term = search.trim().toLowerCase();
    return items.filter((item) => matchesSearch(item, term, fields));
  }, [items, search, fields]);

  return { search, setSearch, results };
}
