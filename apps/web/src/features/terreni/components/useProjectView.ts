import { useCallback, useMemo } from 'react';
import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import type { TerreniTab } from '../routes';
import { terreniProjectPath, terreniReportPath } from '../routes';
import type { ProjectDetail } from '@/features/terreni/shared';

const TABS: TerreniTab[] = ['faza', 'harta', 'plani', 'raportet', 'blueprint'];

/** The phase the view opens on: in progress first, else the next one to do. */
export const defaultPhaseCode = (detail: ProjectDetail | undefined) => {
  if (!detail?.progress) return null;
  const first =
    detail.progress.phasesInProgress[0] ?? detail.progress.nextPhase;
  return first ?? detail.phases[0]?.code ?? null;
};

/**
 * '/terreni/:projectId' (and '/terreni/:projectId/faza/:phaseCode',
 * '/terreni/:projectId/raporto/:phaseCode'): the project id, the picked
 * phase and tab, all in the URL so back, reload and a shared link land on
 * the same place. Picking a phase writes `?faza=`; the deep-link path
 * form is read too, and folds back into the query on the next pick.
 */
export function useProjectView(detail: ProjectDetail | undefined) {
  const params = useParams<{ projectId: string; phaseCode?: string }>();
  const { pathname } = useLocation();
  const id = Number(params.projectId);
  const valid = Number.isInteger(id) && id > 0;
  const [search, setSearch] = useSearchParams();
  const navigate = useNavigate();

  const codes = useMemo(
    () => new Set(detail?.phases.map((p) => p.code) ?? []),
    [detail],
  );
  const rawTab = search.get('tab');
  const tab: TerreniTab = TABS.includes(rawTab as TerreniTab)
    ? (rawTab as TerreniTab)
    : 'faza';
  const requested = search.get('faza') ?? params.phaseCode ?? null;
  const phaseCode =
    requested && codes.has(requested) ? requested : defaultPhaseCode(detail);
  const reporting = pathname.includes('/raporto/')
    ? (params.phaseCode ?? null)
    : null;

  const set = useCallback(
    (next: { faza?: string; tab?: TerreniTab }) => {
      if (params.phaseCode) {
        void navigate(
          terreniProjectPath(id, {
            tab: next.tab ?? (tab === 'faza' ? undefined : tab),
            faza: next.faza ?? params.phaseCode,
          }),
          { replace: true },
        );
        return;
      }
      setSearch(
        (prev) => {
          const copy = new URLSearchParams(prev);
          if (next.faza) copy.set('faza', next.faza);
          if (next.tab) {
            if (next.tab === 'faza') copy.delete('tab');
            else copy.set('tab', next.tab);
          }
          return copy;
        },
        { replace: true },
      );
    },
    [id, navigate, params.phaseCode, setSearch, tab],
  );

  return {
    valid,
    projectId: valid ? id : null,
    phaseCode,
    tab,
    /** Picking a phase on Plani / Fazat e punës opens it on Faza (as the prototype). */
    setPhase: (faza: string, openTab = false) =>
      set({
        faza,
        tab:
          openTab || tab === 'blueprint' || tab === 'plani'
            ? 'faza'
            : undefined,
      }),
    setTab: (next: TerreniTab) => set({ tab: next }),
    /** The report form route is open, for this phase. */
    reporting,
    openReport: (faza: string) => void navigate(terreniReportPath(id, faza)),
    closeReport: () =>
      void navigate(
        terreniProjectPath(id, {
          tab: tab === 'faza' ? undefined : tab,
          faza: phaseCode ?? undefined,
        }),
        { replace: true },
      ),
  };
}
