import { useEngineerProjects, useEngineerToday } from '@/api/queries';
import {
  AgendaKind,
  EngineerPhase,
  type IAgendaItem,
  type IEngineerProject,
} from '@/interfaces';
import { useEngineerProjectParam } from './useEngineerProjectParam';

const FIELD_KINDS = new Set([AgendaKind.VISIT, AgendaKind.WORK]);

/**
 * Where the engineer most likely is: the first open project with field
 * work on today's agenda, else the first one being installed.
 */
const inferProjectId = (
  projects: IEngineerProject[],
  agenda: IAgendaItem[],
) => {
  const open = projects.filter((p) => !p.finished);
  const openIds = new Set(open.map((p) => p.id));
  const today = agenda.find(
    (a) =>
      FIELD_KINDS.has(a.kind) &&
      a.projectId !== null &&
      openIds.has(a.projectId),
  );
  return (
    today?.projectId ??
    open.find((p) => p.phase === EngineerPhase.INSTALL)?.id ??
    null
  );
};

/**
 * "Terreni"'s project: the one in `?project=`, else the one inferred from
 * today, so the screen opens ready without a picker.
 */
export function useFieldProject() {
  const { projectId, setProjectId } = useEngineerProjectParam();
  const { data: projects = [], isLoading, isError } = useEngineerProjects();
  const { data: today } = useEngineerToday();

  return {
    projects,
    projectsLoading: isLoading,
    projectsFailed: isError,
    projectId: projectId ?? inferProjectId(projects, today?.agenda ?? []),
    setProjectId,
  };
}
