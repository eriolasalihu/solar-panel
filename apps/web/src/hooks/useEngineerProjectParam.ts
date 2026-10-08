import { useSearchParams } from 'react-router-dom';

/**
 * The project a screen opens on, from `?project=` (Kalkulo, Terreni);
 * null when none or not a valid id. `setProjectId` replaces it in the URL.
 */
export function useEngineerProjectParam() {
  const [params, setParams] = useSearchParams();
  const raw = Number(params.get('project'));
  const projectId = Number.isInteger(raw) && raw > 0 ? raw : null;

  const setProjectId = (id: number) =>
    setParams({ project: String(id) }, { replace: true });

  return { projectId, setProjectId };
}
