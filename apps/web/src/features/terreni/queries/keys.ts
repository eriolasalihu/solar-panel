import type { ReportsQuery } from '@/features/terreni/shared';

// Every Terreni query starts with 'terreni', so one invalidation of
// TERRENI_KEYS.all (a live event, a mutation) refreshes the whole module.
export const TERRENI_KEYS = {
  all: ['terreni'] as const,
  me: ['terreni', 'me'] as const,
  template: ['terreni', 'template'] as const,
  templateOf: (code: string) => ['terreni', 'template', code] as const,
  projects: ['terreni', 'projects'] as const,
  reviewQueue: ['terreni', 'review-queue'] as const,
  project: (projectId: number) => ['terreni', 'project', projectId] as const,
  harta: (projectId: number) => ['terreni', 'harta', projectId] as const,
  reports: (projectId: number, query: ReportsQuery = {}) =>
    ['terreni', 'reports', projectId, query] as const,
  report: (reportId: string) => ['terreni', 'report', reportId] as const,
  sheet: (reportId: string) => ['terreni', 'sheet', reportId] as const,
  archiveDay: (date: string) => ['terreni', 'archive', 'day', date] as const,
  archiveMonth: (month: string) =>
    ['terreni', 'archive', 'month', month] as const,
  archiveSearch: (q: string) => ['terreni', 'archive', 'search', q] as const,
  formUnits: (projectId: number) =>
    ['terreni', 'projects', projectId, 'form-units'] as const,
  myContext: ['terreni', 'my', 'context'] as const,
  myReports: ['terreni', 'my', 'reports'] as const,
};
