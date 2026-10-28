import type { StockTab } from '@/interfaces';

export const ROUTE_PATHS = {
  DASHBOARD: '/',
  TODAY: '/sot',
  PROJECTS: '/projects',
  PROJECT: '/projects/:id',
  FINANCE: '/finance',
  PROCESS: '/process',
  MEETINGS: '/meetings',
  REPORT: '/weekly-report',
  LEADS: '/leads',
  COMPANY: '/company',
  PARTNERS: '/partners',
  SUPPLIERS: '/suppliers',
  STOCK: '/stock',
  STOCK_PRODUCT: '/stock/products/:id',
  PROFILE: '/profile',
  TRASH: '/trash',
  SEARCH: '/kerko',
  ENGINEER: '/engineer',
  ENGINEER_PROJECTS: '/engineer/projects',
  ENGINEER_PROJECT: '/engineer/projects/:id',
  ENGINEER_CALC: '/engineer/calc',
  ENGINEER_STOCK: '/engineer/stock',
  ENGINEER_FIELD: '/engineer/field',
  ENGINEER_FIELD_PROJECT: '/engineer/field/:projectId',
  ENGINEER_FIELD_WORKERS: '/engineer/field/workers',
  ENGINEER_FIELD_QUICK: '/engineer/field/raport',
  ENGINEER_NOTES: '/engineer/notes',
  // The field worker app (the contractor's phone + PIN login).
  TERREN: '/terren',
  TERREN_LOGIN: '/terren/hyr',
  TERREN_REPORT: '/terren/raporto/:projectId',
  TERREN_REPORTS: '/terren/raportet',
  LOGIN: '/login',
  /** Admins only: create a login for someone on the team. */
  // Old "Shto një llogari" address: opens Përdoruesit.
  REGISTER: '/register',
  USERS: '/users',
} as const;

/** A product's profile page in the stock workspace. */
export const stockProductPath = (id: number) => `/stock/products/${id}`;

/** The stock page on a tab: '/stock?tab=damaged'. */
export const stockTabPath = (tab: StockTab) => `/stock?tab=${tab}`;

/** A project's profile page. */
export const projectPath = (id: number) => `/projects/${id}`;

/** With `?project=`, so the screen opens on that project. */
const withProject = (path: string, projectId?: number | null) =>
  projectId == null ? path : `${path}?project=${projectId}`;

/** "Kalkulo", for a project's client when given. */
export const engineerCalcPath = (projectId?: number | null) =>
  withProject('/engineer/calc', projectId);

/** "Raport i shpejtë" (photos, voice, note), on a project when given. */
export const engineerFieldPath = (projectId?: number | null) =>
  withProject('/engineer/field/raport', projectId);

/** A project's field view in Inxhinieri > Terreni (phase rail, plan, reports). */
export const engineerFieldProjectPath = (projectId: number) =>
  `/engineer/field/${projectId}`;

/**
 * The field worker's report screen for a project; with `reportId`, it
 * fixes and resends that (returned) report.
 */
export const terrenReportPath = (projectId: number, reportId?: number) =>
  `/terren/raporto/${projectId}${reportId ? `?report=${reportId}` : ''}`;

/** The search page: '/kerko?q=gjilan&modul=PROJECT'. */
export const searchPath = (q: string, module?: string | null) => {
  const params = new URLSearchParams({ q });
  if (module) params.set('modul', module);
  return `/kerko?${params.toString()}`;
};
