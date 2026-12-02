import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { createTerreniApi } from '@/features/terreni/api';
import type {
  ReportsQuery,
  TerreniAccessLevel,
  TerreniCapabilities,
} from '@/features/terreni/shared';
import { TERRENI_KEYS } from './keys';

// The reads of the module, each one endpoint of docs/terreni-toke/api.md
// through the TerreniApi adapter (mock or http). Screens take these; they
// never call the adapter themselves.

const NO_ACCESS: TerreniCapabilities = {
  read: false,
  report: false,
  review: false,
  manage: false,
  audit: false,
  archive: false,
};

/** The API refuses a login without a Terreni role with 403. */
const isForbidden = (error: unknown) =>
  isAxiosError(error) && error.response?.status === 403;

/**
 * Who the caller is in Terreni (level and the five capabilities), once per
 * session. A 403 means the module is closed for this login (level NONE):
 * the menu entry hides and the pages say so, no error toast.
 */
export function useTerreniMe(enabled = true) {
  const query = useQuery({
    queryKey: TERRENI_KEYS.me,
    queryFn: () => createTerreniApi().me(),
    staleTime: Infinity,
    retry: (count, error) => !isForbidden(error) && count < 1,
    enabled,
  });
  const forbidden = query.isError && isForbidden(query.error);
  const access: TerreniAccessLevel | undefined = query.data
    ? query.data.access
    : forbidden
      ? 'NONE'
      : undefined;
  return {
    ...query,
    access,
    capabilities: query.data?.capabilities ?? NO_ACCESS,
    /** Known and closed: nothing of Terreni for this login. */
    closed: access === 'NONE',
  };
}

/** The ground blueprint (19 phases, 51 steps, 51 checks); cached for the session. */
export const useTerreniTemplate = (enabled = true, code?: string | null) =>
  useQuery({
    // A roof project names its template ("kulm-v1"); no code: the ground one.
    queryKey: code ? TERRENI_KEYS.templateOf(code) : TERRENI_KEYS.template,
    queryFn: () => createTerreniApi().template(code ?? undefined),
    staleTime: Infinity,
    enabled,
  });

/** "Projektet në terren": every project, with its progress. */
export const useTerreniProjects = (enabled = true) =>
  useQuery({
    queryKey: TERRENI_KEYS.projects,
    queryFn: () => createTerreniApi().listProjects(),
    enabled,
  });

/** "Për shqyrtim": the SENT reports (reviewers only). */
export const useReviewQueue = (enabled: boolean) =>
  useQuery({
    queryKey: TERRENI_KEYS.reviewQueue,
    queryFn: () => createTerreniApi().reviewQueue(),
    enabled,
  });

/** The blueprint view of one project; idle while `projectId` is null. */
export const useTerreniProject = (projectId: number | null) =>
  useQuery({
    queryKey: TERRENI_KEYS.project(projectId ?? 0),
    queryFn: () => createTerreniApi().project(projectId as number),
    enabled: projectId !== null,
  });

/** The Harta (tables and trench segments) of a ground project. */
export const useHarta = (projectId: number | null, enabled = true) =>
  useQuery({
    queryKey: TERRENI_KEYS.harta(projectId ?? 0),
    queryFn: () => createTerreniApi().harta(projectId as number),
    enabled: projectId !== null && enabled,
  });

/** A project's reports, newest first (one page; the tab shows 50). */
export const useTerreniReports = (
  projectId: number | null,
  query: ReportsQuery = {},
  enabled = true,
) =>
  useQuery({
    queryKey: TERRENI_KEYS.reports(projectId ?? 0, query),
    queryFn: () => createTerreniApi().reports(projectId as number, query),
    enabled: projectId !== null && enabled,
  });

/** One report (the review panel opened by its link). */
export const useTerreniReport = (reportId: string | null) =>
  useQuery({
    queryKey: TERRENI_KEYS.report(reportId ?? ''),
    queryFn: () => createTerreniApi().report(reportId as string),
    enabled: reportId !== null,
  });

/** The report sheet (Raporti v2): the report with its before / after and checks. */
export const useReportSheet = (reportId: string | null, enabled = true) =>
  useQuery({
    queryKey: TERRENI_KEYS.sheet(reportId ?? ''),
    queryFn: () => createTerreniApi().reportSheet(reportId as string),
    enabled: reportId !== null && enabled,
  });

/** "Arkivi i raporteve": one work day (Raporti v2). */
export const useArchiveDay = (date: string, enabled = true) =>
  useQuery({
    queryKey: TERRENI_KEYS.archiveDay(date),
    queryFn: () => createTerreniApi().archiveDay(date),
    enabled: enabled && Boolean(date),
    placeholderData: keepPreviousData,
  });

/** The archive's month calendar. */
export const useArchiveMonth = (month: string, enabled = true) =>
  useQuery({
    queryKey: TERRENI_KEYS.archiveMonth(month),
    queryFn: () => createTerreniApi().archiveMonth(month),
    enabled: enabled && Boolean(month),
    placeholderData: keepPreviousData,
  });

/** Reports by number or by words of the note, across every day. */
export const useArchiveSearch = (q: string, enabled = true) =>
  useQuery({
    queryKey: TERRENI_KEYS.archiveSearch(q),
    queryFn: () => createTerreniApi().archiveSearch(q),
    enabled: enabled && q.trim().length > 0,
    placeholderData: keepPreviousData,
  });

/** Raporti v2 office form: the unit grids of the project's phases. */
export const useFormUnits = (projectId: number | null, enabled = true) =>
  useQuery({
    queryKey: TERRENI_KEYS.formUnits(projectId ?? 0),
    queryFn: () => createTerreniApi().formUnits(projectId!),
    enabled: enabled && projectId !== null,
  });

/** The reporter's home: his project, the phases in progress, his last reports. */
export const useReporterContext = (enabled = true) =>
  useQuery({
    queryKey: TERRENI_KEYS.myContext,
    queryFn: () => createTerreniApi().myContext(),
    enabled,
  });

/** The reporter's own reports, newest first. */
export const useMyReports = (limit = 20, enabled = true) =>
  useQuery({
    queryKey: [...TERRENI_KEYS.myReports, limit],
    queryFn: () => createTerreniApi().myReports(limit),
    enabled,
  });
