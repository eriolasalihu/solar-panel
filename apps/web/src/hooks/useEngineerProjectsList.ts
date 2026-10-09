import { useSearchParams } from 'react-router-dom';
import {
  EngineerProjectStatus,
  type EngineerProjectsFilter,
  type IEngineerProject,
} from '@/interfaces';
import { useSearch, type SearchFields } from './useSearch';

const FILTER_PARAMS: Record<string, EngineerProjectsFilter> = {
  late: 'LATE',
  today: 'TODAY',
};

const matches: Record<
  EngineerProjectsFilter,
  (p: IEngineerProject) => boolean
> = {
  ALL: () => true,
  LATE: (p) => p.status === EngineerProjectStatus.LATE,
  TODAY: (p) => p.today,
};

/**
 * Urgency, lowest first: late, then something on today's agenda, then the
 * rest, with finished ones last. Ties keep the server's order (stable sort).
 */
const urgency = (p: IEngineerProject) => {
  if (p.status === EngineerProjectStatus.LATE) return 0;
  if (p.today) return 1;
  return p.finished ? 3 : 2;
};

const byUrgency = (a: IEngineerProject, b: IEngineerProject) =>
  urgency(a) - urgency(b);

const fields: SearchFields<IEngineerProject> = (p) => [
  p.name,
  p.client,
  p.city,
];

/**
 * "Projektet": search plus Të gjitha · Vonohen · Sot, most urgent first. The filter lives in
 * `?filter=` so the tiles on "Sot" open the list already filtered.
 */
export function useEngineerProjectsList(projects: IEngineerProject[]) {
  const [params, setParams] = useSearchParams();
  const filter = FILTER_PARAMS[params.get('filter') ?? ''] ?? 'ALL';
  const { search, setSearch, results } = useSearch(projects, fields);

  /** Takes the control's string; anything unknown shows them all. */
  const setFilter = (next: string) => {
    const param = Object.keys(FILTER_PARAMS).find(
      (key) => FILTER_PARAMS[key] === next,
    );
    // Other params (the open `?project=` of the wide view) are kept.
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (param) next.set('filter', param);
        else next.delete('filter');
        return next;
      },
      { replace: true },
    );
  };

  const countOf = (f: EngineerProjectsFilter) =>
    projects.filter(matches[f]).length;

  return {
    filter,
    setFilter,
    search,
    setSearch,
    results: results.filter(matches[filter]).sort(byUrgency),
    countOf,
  };
}
