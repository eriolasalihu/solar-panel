import { useEngineerToday, useGivenTasks, useMyTasks } from '@/api/queries';
import { useMyFazat } from '@/features/fazat/queries';
import { useTaskAccess } from '@/hooks';
import {
  ProjectStage,
  ProjectStatus,
  WaitingAction,
  type IProjectsOverview,
} from '@/interfaces';
import { firstName, isOverdue } from '@/utils';

export type TodayCounts = {
  /** Pickups to confirm, offers and Fazat decisions (change requests,
   * phases 3+ days late, plans nobody answered). */
  waiting: number;
  /** Null while the projects are loading. */
  lateProjects: { count: number; titles: string[] } | null;
  /** The owners: the tasks they gave; everyone else: their own. */
  lateTasks: { count: number; open: number; byPerson: string[] };
  /** Projects in the installation stage; null while loading. */
  installing: { count: number; titles: string[] } | null;
};

/**
 * The few numbers on top of "Sot", counted from what the page already
 * loads: the same queries (and the same conditions) as the cards under
 * them, so nothing is asked twice.
 */
export function useTodayCounts(
  overview: IProjectsOverview | undefined,
): TodayCounts {
  const { canAssign, employeeId } = useTaskAccess();
  const { data: given = [] } = useGivenTasks(canAssign);
  const { data: mine = [] } = useMyTasks(employeeId !== null);
  const { data: today } = useEngineerToday();
  const { data: fazat } = useMyFazat();

  const waiting =
    (today?.waiting ?? []).filter(
      (w) =>
        w.action === WaitingAction.CONFIRM_PICKUP ||
        w.action === WaitingAction.DECIDE_OFFER,
    ).length + (fazat?.decisions.length ?? 0);

  const tasks = canAssign ? given : mine;
  const late = tasks.filter((t) => isOverdue(t));
  // "Besi 5 · Rron 1": who is late, most first (the owners' view only).
  const perPerson = new Map<string, number>();
  if (canAssign) {
    for (const t of late) {
      if (!t.assignee) continue;
      const name = firstName(t.assignee.fullName);
      perPerson.set(name, (perPerson.get(name) ?? 0) + 1);
    }
  }
  const byPerson = [...perPerson.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => `${name} ${count}`);

  const installing = overview?.projects.filter(
    (p) =>
      p.stage === ProjectStage.INSTALLATION && p.status !== ProjectStatus.DONE,
  );

  return {
    waiting,
    lateProjects: overview
      ? { count: overview.kpis.late, titles: overview.kpis.lateTitles }
      : null,
    lateTasks: {
      count: late.length,
      open: tasks.filter((t) => t.doneAt === null).length,
      byPerson,
    },
    installing: installing
      ? { count: installing.length, titles: installing.map((p) => p.title) }
      : null,
  };
}
