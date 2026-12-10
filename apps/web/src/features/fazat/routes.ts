// Fazat dhe përgjegjësit: the project's tab lives at /projects/:id?tab=fazat;
// the plan («Projekt i ri», step 2, and «Ndrysho planin») is its own page.

export const FAZAT_PATHS = {
  PLAN: '/projects/:projectId/plani',
} as const;

export const fazatPlanPath = (projectId: number) =>
  `/projects/${projectId}/plani`;
export const fazatTabPath = (projectId: number, code?: string) =>
  `/projects/${projectId}?tab=fazat${code ? `&faza=${code}` : ''}`;
