import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useProjects } from '@/api/queries';
import { useAuthStore } from '@/stores';
import {
  BOARD_COLUMNS,
  PROJECT_STAGES,
  PROJECT_STATUS_LOOKS,
  SITE_TYPE_LABELS,
  STAGE_BY_KEY,
} from '@/config';
import {
  BoardColumn,
  ProjectStage,
  ProjectStatus,
  SiteType,
  type IProjectListItem,
} from '@/interfaces';

/** How "Projektet" shows the projects: columns, or one table. */
export type BoardView = 'board' | 'list';

/** The order the statuses are offered in the filter panel. */
const STATUS_ORDER = [
  ProjectStatus.LATE,
  ProjectStatus.WAITING,
  ProjectStatus.ON_TIME,
  ProjectStatus.NEW,
  ProjectStatus.DONE,
];

/** Old links (the KPI tiles, Pasqyra): `?show=late` / `?show=waiting`. */
const LEGACY_SHOW: Record<string, ProjectStatus> = {
  late: ProjectStatus.LATE,
  waiting: ProjectStatus.WAITING,
};

const isColumn = (value: string | null): value is BoardColumn =>
  Object.values<string | null>(BoardColumn).includes(value);

/** "a,b" → ["a", "b"], keeping only the allowed values. */
const listOf = <T extends string>(
  raw: string | null,
  allowed?: readonly T[],
): T[] =>
  (raw ?? '')
    .split(',')
    .filter(Boolean)
    .filter((v): v is T => !allowed || allowed.includes(v as T));

const matches = (project: IProjectListItem, query: string) => {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [project.title, project.client.name, project.code, project.location]
    .filter(Boolean)
    .some((text) => text?.toLowerCase().includes(q));
};

type Filters = {
  q: string;
  /** «Fazat e mia»: projects where I hold a phase or bring a need. */
  mine: boolean;
  status: ProjectStatus[];
  stage: ProjectStage[];
  manager: string[];
  city: string[];
  site: SiteType[];
};
type FilterKey = Exclude<keyof Filters, 'q' | 'mine'>;

/** Which URL param holds which filter. */
const PARAM: Record<keyof Filters, string> = {
  q: 'q',
  mine: 'fazat',
  status: 'gjendja',
  stage: 'faza',
  manager: 'pergjegjesi',
  city: 'qyteti',
  site: 'lloji',
};

const pass = (
  project: IProjectListItem,
  f: Filters,
  me: number | null,
  skip?: FilterKey | 'mine',
) =>
  matches(project, f.q) &&
  (skip === 'mine' ||
    !f.mine ||
    (me !== null && project.phaseHolders.includes(me))) &&
  (skip === 'status' ||
    f.status.length === 0 ||
    f.status.includes(project.status)) &&
  (skip === 'stage' ||
    f.stage.length === 0 ||
    f.stage.includes(project.stage)) &&
  (skip === 'manager' ||
    f.manager.length === 0 ||
    f.manager.includes(String(project.manager?.id ?? 'none'))) &&
  (skip === 'city' ||
    f.city.length === 0 ||
    f.city.includes(project.location ?? '')) &&
  (skip === 'site' || f.site.length === 0 || f.site.includes(project.siteType));

const countBy = (
  projects: IProjectListItem[],
  key: (p: IProjectListItem) => string,
) => {
  const counts = new Map<string, number>();
  for (const p of projects) counts.set(key(p), (counts.get(key(p)) ?? 0) + 1);
  return counts;
};

/**
 * The "Projektet" tab: every project in its column, narrowed by the
 * filter panel (search, status, stage, who leads it, city, kind of site).
 * Every filter lives in the URL (`?gjendja=LATE&qyteti=Gjilan`), so a
 * link, a reload or a KPI tile opens the board already filtered; so do
 * the board/list view (`?view=board`; list is the default) and the column picked on a phone.
 * Each option's count is what it would find with the other filters on.
 */
export function useProjectBoard() {
  const { data: projects = [], isLoading, isError } = useProjects();
  const [params, setParams] = useSearchParams();
  const me = useAuthStore((s) => s.user?.id ?? null);

  const legacy = LEGACY_SHOW[params.get('show') ?? ''];
  const filters: Filters = {
    q: params.get(PARAM.q) ?? '',
    mine: params.get(PARAM.mine) === 'te-miat',
    status: legacy ? [legacy] : listOf(params.get(PARAM.status), STATUS_ORDER),
    stage: listOf(
      params.get(PARAM.stage),
      PROJECT_STAGES.map((s) => s.stage),
    ),
    manager: listOf(params.get(PARAM.manager)),
    city: listOf(params.get(PARAM.city)),
    site: listOf(params.get(PARAM.site), Object.values(SiteType)),
  };
  const columnParam = params.get('column');
  const view: BoardView = params.get('view') === 'board' ? 'board' : 'list';

  const update = (changes: Record<string, string | null>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('show');
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true },
    );

  const setFilter = <K extends keyof Filters>(key: K, value: Filters[K]) =>
    update({
      [PARAM[key]]: Array.isArray(value)
        ? value.join(',')
        : typeof value === 'boolean'
          ? value
            ? 'te-miat'
            : null
          : value,
    });
  const setStatus = (value: ProjectStatus[]) => setFilter('status', value);

  const reset = () =>
    update(Object.fromEntries(Object.values(PARAM).map((p) => [p, null])));

  const visible = useMemo(
    () => projects.filter((p) => pass(p, filters, me)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [projects, params, me],
  );

  const columns = useMemo(
    () =>
      BOARD_COLUMNS.map(({ column, label }) => ({
        column,
        label,
        projects: visible.filter(
          (p) => STAGE_BY_KEY[p.stage].column === column,
        ),
      })),
    [visible],
  );

  // The panel's options, each with what it would find.
  const options = useMemo(() => {
    const without = (skip: FilterKey | 'mine') =>
      projects.filter((p) => pass(p, filters, me, skip));
    // «Fazat e mia»: how many projects it would find.
    const mine =
      me === null
        ? 0
        : without('mine').filter((p) => p.phaseHolders.includes(me)).length;
    const status = countBy(without('status'), (p) => p.status);
    const stage = countBy(without('stage'), (p) => p.stage);
    const manager = countBy(without('manager'), (p) =>
      String(p.manager?.id ?? 'none'),
    );
    const city = countBy(without('city'), (p) => p.location ?? '');
    const site = countBy(without('site'), (p) => p.siteType);

    const managers = new Map<string, string>();
    for (const p of projects) {
      managers.set(
        String(p.manager?.id ?? 'none'),
        p.manager?.fullName ?? 'Pa përgjegjës',
      );
    }
    const cities = [
      ...new Set(projects.map((p) => p.location).filter(Boolean)),
    ] as string[];
    const sites = [...new Set(projects.map((p) => p.siteType))];

    return {
      mine,
      status: STATUS_ORDER.filter((s) =>
        projects.some((p) => p.status === s),
      ).map((s) => ({
        value: s,
        label: PROJECT_STATUS_LOOKS[s].label,
        count: status.get(s) ?? 0,
      })),
      stage: PROJECT_STAGES.map((s) => ({
        value: s.stage,
        label: `${s.number}. ${s.label}`,
        count: stage.get(s.stage) ?? 0,
      })),
      manager: [...managers.entries()]
        .sort((a, b) => a[1].localeCompare(b[1], 'sq'))
        .map(([value, label]) => ({
          value,
          label,
          count: manager.get(value) ?? 0,
        })),
      city: cities
        .sort((a, b) => a.localeCompare(b, 'sq'))
        .map((c) => ({ value: c, label: c, count: city.get(c) ?? 0 })),
      site: sites.map((s) => ({
        value: s,
        label: SITE_TYPE_LABELS[s],
        count: site.get(s) ?? 0,
      })),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects, params, me]);

  const labelOf = (key: FilterKey, value: string) =>
    options[key].find((o) => o.value === value)?.label ?? value;

  // The filters that are on, as chips above the board.
  const chips = [
    ...(filters.mine
      ? [
          {
            key: 'mine',
            label: 'Fazat e mia',
            onRemove: () => setFilter('mine', false),
          },
        ]
      : []),
    ...(filters.q
      ? [
          {
            key: 'q',
            label: `«${filters.q}»`,
            onRemove: () => setFilter('q', ''),
          },
        ]
      : []),
    ...(['status', 'stage', 'manager', 'city', 'site'] as FilterKey[]).flatMap(
      (key) =>
        (filters[key] as string[]).map((value) => ({
          key: `${key}-${value}`,
          label: labelOf(key, value),
          onRemove: () =>
            setFilter(
              key,
              (filters[key] as string[]).filter((v) => v !== value) as never,
            ),
        })),
    ),
  ];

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
    shown: visible.length,
    filters,
    options,
    chips,
    activeCount: chips.length,
    setQuery: (q: string) => setFilter('q', q),
    setMine: (on: boolean) => setFilter('mine', on),
    setStatus,
    setStage: (v: ProjectStage[]) => setFilter('stage', v),
    setManager: (v: string[]) => setFilter('manager', v),
    setCity: (v: string[]) => setFilter('city', v),
    setSite: (v: SiteType[]) => setFilter('site', v),
    reset,
    view,
    setView: (value: BoardView) =>
      update({ view: value === 'board' ? 'board' : null }),
    activeColumn,
    setActiveColumn: (column: BoardColumn) => update({ column }),
  };
}
