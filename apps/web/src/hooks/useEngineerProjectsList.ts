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

const fields: SearchFields<IEngineerProject> = (p) => [
  p.name,
  p.client,
  p.city,
];

/**
 * "Projektet": search plus Të gjitha · Vonohen · Sot. The filter lives in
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
    setParams(param ? { filter: param } : {}, { replace: true });
  };

  const countOf = (f: EngineerProjectsFilter) =>
    projects.filter(matches[f]).length;

  return {
    filter,
    setFilter,
    search,
    setSearch,
    results: results.filter(matches[filter]),
    countOf,
  };
}
