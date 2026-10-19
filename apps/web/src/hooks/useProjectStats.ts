import { useMemo, useState } from 'react';
import { useProjects } from '@/api/queries';
import {
  BOARD_COLUMNS,
  PROJECT_STAGES,
  SITE_TYPE_LABELS,
  STAGE_BY_KEY,
} from '@/config';
import {
  DealOutcome,
  ProjectStatus,
  type IProjectListItem,
} from '@/interfaces';

/** One bar of a ranked list: its words, its number. */
export type StatRow<K extends string = string> = {
  key: K;
  label: string;
  value: number;
};

/** The period the trend numbers compare: the last 30, 90 or 365 days. */
export type StatsPeriod = 'month' | 'quarter' | 'year';

export const STATS_PERIOD_DAYS: Record<StatsPeriod, number> = {
  month: 30,
  quarter: 90,
  year: 365,
};

/** A number this period, the one before, and its change (null: nothing before). */
export type Trend = {
  current: number;
  previous: number;
  change: number | null;
};

/** One person's share of the active work, for the "Ekipi" table. */
export type TeamRow = {
  key: string;
  name: string;
  active: number;
  late: number;
  valueEur: number;
  capacityKw: number;
};

const MONTHS = 12;
const DAY = 24 * 60 * 60 * 1000;

/** "2026-10" for a date. */
const monthKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

const countBy = <T>(items: T[], keyOf: (item: T) => string) => {
  const counts = new Map<string, number>();
  for (const item of items) {
    const key = keyOf(item);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
};

/** Ranked, biggest first; zero rows left out. */
const ranked = (
  counts: Map<string, number>,
  labelOf: (key: string) => string,
) =>
  [...counts.entries()]
    .filter(([, value]) => value > 0)
    .map(([key, value]) => ({ key, label: labelOf(key), value }))
    .sort((a, b) => b.value - a.value);

/** A project still being worked on: not lost, not finished. */
const isActive = (p: IProjectListItem) =>
  p.outcome !== DealOutcome.LOST && p.status !== ProjectStatus.DONE;

const sum = (items: IProjectListItem[], of: (p: IProjectListItem) => number) =>
  items.reduce((total, p) => total + of(p), 0);

const trend = (current: number, previous: number): Trend => ({
  current,
  previous,
  change: previous > 0 ? (current - previous) / previous : null,
});

/**
 * The dashboard's numbers ("Pasqyra"), worked out from the projects list
 * (GET /projects): the headline figures; what came in this period against
 * the one before (by `createdAt`); twelve months of new projects, power
 * and value; the active projects by board column, stage, status, site
 * type and person; and the latest changes.
 */
export function useProjectStats() {
  const { data: projects = [], isLoading, isError } = useProjects();
  const [period, setPeriod] = useState<StatsPeriod>('quarter');

  const stats = useMemo(() => {
    const now = Date.now();
    const days = STATS_PERIOD_DAYS[period];
    const created = (p: IProjectListItem) => new Date(p.createdAt).getTime();
    const inThis = projects.filter((p) => created(p) > now - days * DAY);
    const inPrevious = projects.filter(
      (p) =>
        created(p) <= now - days * DAY && created(p) > now - 2 * days * DAY,
    );

    const active = projects.filter(isActive);
    const won = projects.filter((p) => p.outcome === DealOutcome.WON).length;
    const lost = projects.filter((p) => p.outcome === DealOutcome.LOST).length;
    const valued = active.filter((p) => p.valueEur != null);
    const kw = (p: IProjectListItem) => p.capacityKw ?? 0;
    const eur = (p: IProjectListItem) => p.valueEur ?? 0;

    // The last twelve months, oldest first, empty months included.
    const today = new Date();
    const months = Array.from(
      { length: MONTHS },
      (_, i) =>
        new Date(today.getFullYear(), today.getMonth() - (MONTHS - 1 - i), 1),
    );
    const byMonthKey = new Map<string, IProjectListItem[]>();
    for (const p of projects) {
      const key = monthKey(new Date(p.createdAt));
      byMonthKey.set(key, [...(byMonthKey.get(key) ?? []), p]);
    }
    const monthly = months.map((date) => {
      const list = byMonthKey.get(monthKey(date)) ?? [];
      return {
        date,
        count: list.length,
        capacityKw: sum(list, kw),
        valueEur: sum(list, eur),
      };
    });

    const byColumn = BOARD_COLUMNS.map(({ column, label }) => ({
      key: column,
      label,
      value: active.filter((p) => STAGE_BY_KEY[p.stage].column === column)
        .length,
    }));

    const byStage: StatRow[] = PROJECT_STAGES.map((s) => ({
      key: s.stage,
      label: `${s.number}. ${s.label}`,
      value: active.filter((p) => p.stage === s.stage).length,
    }));

    const byStatus = [
      ProjectStatus.LATE,
      ProjectStatus.WAITING,
      ProjectStatus.ON_TIME,
      ProjectStatus.NEW,
    ].map((status) => ({
      key: status,
      value: active.filter((p) => p.status === status).length,
    }));

    const team = new Map<string, TeamRow>();
    for (const p of active) {
      const key = p.manager ? String(p.manager.id) : 'none';
      const row = team.get(key) ?? {
        key,
        name: p.manager?.fullName ?? 'Pa përgjegjës',
        active: 0,
        late: 0,
        valueEur: 0,
        capacityKw: 0,
      };
      row.active += 1;
      row.late += p.status === ProjectStatus.LATE ? 1 : 0;
      row.valueEur += eur(p);
      row.capacityKw += kw(p);
      team.set(key, row);
    }

    return {
      activeCount: active.length,
      doneCount: projects.filter((p) => p.status === ProjectStatus.DONE).length,
      lateCount: active.filter((p) => p.status === ProjectStatus.LATE).length,
      valueEur: sum(valued, eur),
      unvaluedCount: active.length - valued.length,
      capacityKw: sum(active, kw),
      won,
      lost,
      winRate: won + lost > 0 ? won / (won + lost) : null,
      newProjects: trend(inThis.length, inPrevious.length),
      newCapacityKw: trend(sum(inThis, kw), sum(inPrevious, kw)),
      newValueEur: trend(sum(inThis, eur), sum(inPrevious, eur)),
      monthly,
      byColumn,
      byStage,
      byStatus,
      bySiteType: ranked(
        countBy(active, (p) => p.siteType),
        (key) => SITE_TYPE_LABELS[key as keyof typeof SITE_TYPE_LABELS] ?? key,
      ),
      team: [...team.values()].sort((a, b) => b.active - a.active),
      recent: [...projects]
        .sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
        )
        .slice(0, 6),
    };
  }, [projects, period]);

  return {
    ...stats,
    period,
    setPeriod,
    loading: isLoading,
    failed: isError,
    total: projects.length,
  };
}
