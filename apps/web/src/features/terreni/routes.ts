// The Terreni addresses (SPEC §7.1), kept here until the frontend stream
// wires them into src/routes. Every URL is shareable; the tab and the
// phase travel in the query string (?tab=faza|harta|plani|raportet|blueprint&faza=F3).

export type TerreniTab = 'faza' | 'harta' | 'plani' | 'raportet' | 'blueprint';

export const TERRENI_PATHS = {
  /** The list: tabs "Projektet në terren" | "Për shqyrtim". */
  LIST: '/terreni',
  /** The blueprint view (rail + tabs). */
  PROJECT: '/terreni/:projectId',
  /** The same view with the phase selected (deep link). */
  PHASE: '/terreni/:projectId/faza/:phaseCode',
  /** The report form (full page on a phone, modal on a desktop). */
  REPORT: '/terreni/:projectId/raporto/:phaseCode',
  /** Review one report (side panel on a desktop, full page on a phone). */
  REVIEW: '/terreni/shqyrtim/:reportId',
  /** One report from the archive (v2), opened over the archive's day. */
  ARCHIVE_REPORT: '/terreni/raportet/:reportId',
  /** The field reporter's home: own project, today, big "Raporto". */
  REPORTER: '/raportuesi',
  REPORTER_REPORT: '/raportuesi/raporto/:phaseCode',
  /** The reporter's phone + PIN login (the existing /terren/hyr screen). */
  REPORTER_LOGIN: '/login/telefon',
} as const;

export const terreniProjectPath = (
  projectId: number,
  options: { tab?: TerreniTab; faza?: string } = {},
) => {
  const params = new URLSearchParams();
  if (options.tab) params.set('tab', options.tab);
  if (options.faza) params.set('faza', options.faza);
  const query = params.toString();
  return `/terreni/${projectId}${query ? `?${query}` : ''}`;
};

export const terreniPhasePath = (projectId: number, phaseCode: string) =>
  `/terreni/${projectId}/faza/${phaseCode}`;

export const terreniReportPath = (projectId: number, phaseCode: string) =>
  `/terreni/${projectId}/raporto/${phaseCode}`;

export const terreniReviewPath = (reportId: string) =>
  `/terreni/shqyrtim/${reportId}`;

export const reporterReportPath = (
  phaseCode: string,
  opts: { noWork?: boolean; correct?: string } = {},
) => {
  const q = new URLSearchParams();
  if (opts.noWork) q.set('pa-pune', '1');
  if (opts.correct) q.set('korrigjo', opts.correct);
  const query = q.toString();
  return `/raportuesi/raporto/${phaseCode}${query ? `?${query}` : ''}`;
};

/** The archive on a day: '/terreni?tab=arkivi&dita=2026-11-23'. */
export const terreniArchivePath = (day?: string | null) =>
  `/terreni?tab=arkivi${day ? `&dita=${day}` : ''}`;

/** One archived report, the archive's day kept: '/terreni/raportet/:id?dita='. */
export const terreniArchiveReportPath = (
  reportId: string,
  day?: string | null,
) => `/terreni/raportet/${reportId}${day ? `?dita=${day}` : ''}`;

/** The list on the review tab: '/terreni?tab=shqyrtim'. */
export const terreniReviewQueuePath = () => '/terreni?tab=shqyrtim';
