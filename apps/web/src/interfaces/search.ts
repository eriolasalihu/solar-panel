/** What the header search looks in, in the order the groups are shown. */
export const SEARCH_MODULES = [
  'PROJECT',
  'REPORT',
  'PRODUCT',
  'MEETING',
  'PERSON',
  'NOTE',
] as const;
export type SearchModule = (typeof SEARCH_MODULES)[number];

/** One hit, as the API sends it (nestjs-api's search module). */
export interface SearchResult {
  id: number;
  module: SearchModule;
  title: string;
  subtitle: string | null;
  /** A key: the stage, phase, category or department. */
  tag: string | null;
  projectId: number | null;
  timestamp: string;
}

export interface SearchGroup {
  module: SearchModule;
  total: number;
  results: SearchResult[];
}

export interface SearchPreview {
  query: string;
  groups: SearchGroup[];
}

export interface SearchModuleResults {
  query: string;
  module: SearchModule;
  total: number;
  results: SearchResult[];
}

/** A result opened from the search, kept on this device. */
export interface SearchRecent extends SearchResult {
  openedAt: string;
}
