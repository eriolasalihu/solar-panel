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
  STOCK_CUSTOMS_REQUEST: '/stock/doganor/zhdogano',
  STOCK_CUSTOMS_RELEASE: '/stock/doganor/dergesa/:number',
  PROFILE: '/profile',
  TRASH: '/trash',
  SEARCH: '/kerko',
  ENGINEER: '/engineer',
  ENGINEER_PROJECTS: '/engineer/projects',
  ENGINEER_PROJECT: '/engineer/projects/:id',
  ENGINEER_CALC: '/engineer/calc',
  /** Ofertat, behind OFERTAT_V1 (the rest: src/features/ofertat/routes.ts). */
  OFERTAT: '/ofertat',
  ENGINEER_STOCK: '/engineer/stock',
  ENGINEER_NOTES: '/engineer/notes',
  /** Terreni, the ground projects' phases (the rest: src/features/terreni/routes.ts). */
  TERRENI: '/terreni',
  /** The field reporter's app (the contractor's phone + PIN login). */
  REPORTER: '/raportuesi',
  REPORTER_LOGIN: '/login/telefon',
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

/** The search page: '/kerko?q=gjilan&modul=PROJECT'. */
export const searchPath = (q: string, module?: string | null) => {
  const params = new URLSearchParams({ q });
  if (module) params.set('modul', module);
  return `/kerko?${params.toString()}`;
};

/** "Stoku doganor" on one of its tabs: produktet, dergesat or levizje. */
export type CustomsTab = 'produktet' | 'dergesat' | 'levizje';
export const customsStockPath = (tab?: CustomsTab) =>
  `/stock?stoku=doganor${tab && tab !== 'produktet' ? `&skeda=${tab}` : ''}`;

/** What the form "Zhdogano dhe dërgo" opens with. */
export interface CustomsRequestPrefill {
  productId?: number;
  quantity?: number;
  destination?: 'site' | 'main_depot' | 'second_depot';
  projectId?: number;
  reservationId?: number;
}
export const customsRequestPath = (prefill: CustomsRequestPrefill = {}) => {
  const params = new URLSearchParams();
  const set = (key: string, value: string | number | undefined) => {
    if (value !== undefined) {
      params.set(key, String(value));
    }
  };
  set('produkti', prefill.productId);
  set('sasia', prefill.quantity);
  set('ku', prefill.destination);
  set('projekti', prefill.projectId);
  set('rezervimi', prefill.reservationId);
  const query = params.toString();
  return `/stock/doganor/zhdogano${query ? `?${query}` : ''}`;
};

/** The page that follows one release ("Ndjekja e dërgesës"). */
export const customsReleasePath = (number: string) =>
  `/stock/doganor/dergesa/${number}`;
