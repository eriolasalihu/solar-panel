import {
  IconBriefcase,
  IconCalendarEvent,
  IconHelmet,
  IconNotes,
  IconPackages,
  IconUsers,
  type Icon,
} from '@tabler/icons-react';
import { REPORT_STATUS_LABELS } from '@/features/terreni/shared/terreni-blueprint';
import type { ReportStatusCode } from '@/features/terreni/shared/terreni-blueprint';
import { TERRENI_PATHS, terreniProjectPath } from '@/features/terreni/routes';
import type {
  Department,
  ProductCategory,
  ProjectStage,
  SearchModule,
  SearchResult,
} from '@/interfaces';
import { projectPath, ROUTE_PATHS, stockProductPath } from '@/routes/paths';
import { DEPARTMENT_LABELS } from './company';
import { PRODUCT_CATEGORY_LABELS } from './products';
import { STAGE_BY_KEY } from './projects';

/** Under this many characters nothing is searched. */
export const SEARCH_MIN_CHARS = 2;

/** How a module is named and drawn in the search, with the menu's icons. */
export const SEARCH_MODULE_LOOKS: Record<
  SearchModule,
  { label: string; one: string; icon: Icon }
> = {
  PROJECT: { label: 'Projektet', one: 'Projekt', icon: IconBriefcase },
  REPORT: { label: 'Raportet e terrenit', one: 'Raport', icon: IconHelmet },
  PRODUCT: { label: 'Produktet', one: 'Produkt', icon: IconPackages },
  MEETING: { label: 'Takimet', one: 'Takim', icon: IconCalendarEvent },
  PERSON: { label: 'Njerëzit', one: 'Person', icon: IconUsers },
  NOTE: { label: 'Shënimet e mia', one: 'Shënim', icon: IconNotes },
};

/** The result's key (stage, phase, category, department) in words. */
export const searchTagText = (result: SearchResult): string | null => {
  const tag = result.tag;
  if (!tag) return null;
  switch (result.module) {
    case 'PROJECT':
      return STAGE_BY_KEY[tag as ProjectStage]?.label ?? null;
    case 'REPORT':
      // The report's status (SENT / APPROVED / REJECTED), in words.
      return REPORT_STATUS_LABELS[tag as ReportStatusCode] ?? null;
    case 'PRODUCT':
      return PRODUCT_CATEGORY_LABELS[tag as ProductCategory] ?? null;
    case 'PERSON':
      return DEPARTMENT_LABELS[tag as Department] ?? null;
    default:
      return null;
  }
};

/** Where a result opens: its own page, or its screen with it open. */
export const searchResultPath = (result: SearchResult): string => {
  switch (result.module) {
    case 'PROJECT':
      return projectPath(result.id);
    case 'REPORT':
      // On its project's Terreni page, on the reports tab, with the
      // report open (a Terreni report id is a UUID).
      return result.projectId
        ? `${terreniProjectPath(result.projectId, { tab: 'raportet' })}&report=${encodeURIComponent(String(result.id))}`
        : TERRENI_PATHS.LIST;
    case 'PRODUCT':
      return stockProductPath(result.id);
    case 'MEETING':
      return `${ROUTE_PATHS.MEETINGS}?tab=notes&meeting=${result.id}`;
    case 'PERSON':
      return `${ROUTE_PATHS.COMPANY}?person=${result.id}`;
    case 'NOTE':
    default:
      return `${ROUTE_PATHS.ENGINEER_NOTES}?note=${result.id}`;
  }
};
