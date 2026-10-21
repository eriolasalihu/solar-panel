import { useSearchParams } from 'react-router-dom';

export type FieldHubTab = 'review' | 'projects';
export type FieldHubFilter = 'all' | 'missing' | 'late';

/**
 * What the Terreni hub (computer) shows, kept in the URL so the numbers in
 * the page header can open it: `?pamja=projektet&filtri=vonohen`. The
 * inbox ("Për shqyrtim") with every project is the default.
 */
export function useFieldHubView() {
  const [params, setParams] = useSearchParams();
  const tab: FieldHubTab =
    params.get('pamja') === 'projektet' ? 'projects' : 'review';
  const raw = params.get('filtri');
  const filter: FieldHubFilter =
    raw === 'pa-raport' ? 'missing' : raw === 'vonohen' ? 'late' : 'all';

  const set = (next: { tab?: FieldHubTab; filter?: FieldHubFilter }) =>
    setParams(
      (prev) => {
        const copy = new URLSearchParams(prev);
        if (next.tab) {
          if (next.tab === 'projects') copy.set('pamja', 'projektet');
          else copy.delete('pamja');
        }
        if (next.filter) {
          if (next.filter === 'all') copy.delete('filtri');
          else {
            copy.set(
              'filtri',
              next.filter === 'missing' ? 'pa-raport' : 'vonohen',
            );
          }
        }
        return copy;
      },
      { replace: true },
    );

  return {
    tab,
    filter,
    setTab: (t: FieldHubTab) => set({ tab: t }),
    setFilter: (f: FieldHubFilter) => set({ filter: f }),
    showProjects: (f: FieldHubFilter) => set({ tab: 'projects', filter: f }),
  };
}
