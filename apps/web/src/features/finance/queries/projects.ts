import { skipToken, useQuery } from '@tanstack/react-query';
import { projectsApi } from '../api/projects';

const k = (...parts: unknown[]) => ['finance', 'v2', ...parts] as const;

export const useMargins = (enabled = true) =>
  useQuery({ queryKey: k('margins'), queryFn: projectsApi.margins, enabled });

/** Projektet → Paratë; a 403 (not this engineer's project) is not retried. */
export const useProjectMoney = (id: number | null, enabled = true) =>
  useQuery({
    queryKey: k('project-money', id),
    queryFn: id === null || !enabled ? skipToken : () => projectsApi.money(id),
    retry: false,
  });
