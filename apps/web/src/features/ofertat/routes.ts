// The Ofertat addresses (docs/ofertat/OFERTAT-SPEC.md 4.2). Phase 1 builds
// the limits pages, phase 2 the list, the new offer and its checks.

export const OFERTAT_PATHS = {
  LIST: '/ofertat',
  LIMITS: '/ofertat/kufijte',
  LIMITS_TECHNICAL: '/ofertat/kufijte/teknika',
  RECIPES: '/ofertat/kufijte/recetat',
  CATALOG: '/ofertat/kufijte/katalogu',
  REPORT: '/ofertat/raporti',
  NEW: '/ofertat/e-re',
  OFFER: '/ofertat/:id',
  CHECKS: '/ofertat/:id/kontrollet',
  DECISION: '/ofertat/:id/vendimi',
  /** The old address of the calculator; redirects when the flag is on. */
  KALKULO: '/kalkulo',
} as const;

export const offerPath = (id: number) => `/ofertat/${id}`;
export const decisionPath = (id: number) => `/ofertat/${id}/vendimi`;
export const checksPath = (id: number, tab?: 'teknika') =>
  `/ofertat/${id}/kontrollet${tab ? `?tab=${tab}` : ''}`;

/** The four sub-tabs of "Kufijtë e rojës", in the spec's order (8.8). */
export const LIMIT_TABS = [
  { path: OFERTAT_PATHS.LIMITS, label: 'Çmimi, fitimi dhe miratimi' },
  { path: OFERTAT_PATHS.LIMITS_TECHNICAL, label: 'Plotësia dhe teknika' },
  { path: OFERTAT_PATHS.RECIPES, label: 'Recetat' },
  { path: OFERTAT_PATHS.CATALOG, label: 'Katalogu' },
] as const;

/** The page tabs, in the spec's order (4.1). */
export const PAGE_TABS = [
  { path: OFERTAT_PATHS.LIST, label: 'Ofertat' },
  { path: OFERTAT_PATHS.LIMITS, label: 'Kufijtë e rojës' },
  { path: OFERTAT_PATHS.REPORT, label: 'Raporti i rojës' },
] as const;
