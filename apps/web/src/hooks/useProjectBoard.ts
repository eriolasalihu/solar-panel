import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useProjects } from '@/api/queries';
import { BOARD_COLUMNS, STAGE_BY_KEY } from '@/config';
import {
  BoardColumn,
  ProjectStatus,
  type IProjectListItem,
} from '@/interfaces';

/** The board's quick filters: everything, only late, only waiting. */
export type BoardShow = 'all' | 'late' | 'waiting';

const SHOW_STATUS: Record<Exclude<BoardShow, 'all'>, ProjectStatus> = {
  late: ProjectStatus.LATE,
  waiting: ProjectStatus.WAITING,
};

const isShow = (value: string | null): value is Exclude<BoardShow, 'all'> =>
  value === 'late' || value === 'waiting';

const isColumn = (value: string | null): value is BoardColumn =>
  Object.values<string | null>(BoardColumn).includes(value);

const matches = (project: IProjectListItem, query: string) => {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [project.title, project.client.name, project.code, project.location]
    .filter(Boolean)
    .some((text) => text?.toLowerCase().includes(q));
};

/**
 * The "Tabela" tab: every project in its column, filtered by the search
 * box and the "Vetëm me vonesë / në pritje" chips. The chips and the
 * column picked on a phone live in the URL (`?show=late&column=…`), so
 * the KPI tiles on "Sot" can open the board already filtered.
 */
export function useProjectBoard() {
  const { data: projects = [], isLoading, isError } = useProjects();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');

  const showParam = params.get('show');
  const show: BoardShow = isShow(showParam) ? showParam : 'all';
  const columnParam = params.get('column');

  const setParam = (key: string, value: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value === null) next.delete(key);
        else next.set(key, value);
        return next;
      },
      { replace: true },
    );

  const columns = useMemo(() => {
    const visible = projects.filter(
      (p) =>
        (show === 'all' || p.status === SHOW_STATUS[show]) && matches(p, query),
    );
    return BOARD_COLUMNS.map(({ column, label }) => ({
      column,
      label,
      projects: visible.filter((p) => STAGE_BY_KEY[p.stage].column === column),
    }));
  }, [projects, show, query]);

  // On a phone one column shows at a time: the one asked for, else the
  // first that has something in it.
  const activeColumn = isColumn(columnParam)
    ? columnParam
    : (columns.find((c) => c.projects.length > 0)?.column ??
      BoardColumn.REQUEST_VISIT);

  return {
    columns,
    loading: isLoading,
    failed: isError,
    total: projects.length,
    shown: columns.reduce((sum, c) => sum + c.projects.length, 0),
    query,
    setQuery,
    show,
    /** Turns a chip on, or off again when it's already on. */
    toggleShow: (value: Exclude<BoardShow, 'all'>) =>
      setParam('show', show === value ? null : value),
    activeColumn,
    setActiveColumn: (column: BoardColumn) => setParam('column', column),
  };
}
