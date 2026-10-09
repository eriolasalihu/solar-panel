import { isSameMonth, parseISO } from 'date-fns';
import { useMemo, useState } from 'react';
import { useDamageReports } from '@/api/queries';
import { DAMAGE_FILTERS } from '@/config';
import {
  DamageStatus,
  type DamageLocation,
  type IDamageReport,
  type ListFilter,
} from '@/interfaces';
import { matchesSearch, type SearchFields } from './useSearch';

/** The numbers in the strip atop the tab. */
const summarize = (reports: IDamageReport[], now: Date) => {
  const waiting = reports.filter((r) => r.status === DamageStatus.REPORTED);
  return {
    waiting: waiting.length,
    // Same as the overview's damagedUnits: units lying in the warehouse.
    unitsOut: waiting
      .filter((r) => r.affectsStock)
      .reduce((sum, r) => sum + r.quantity, 0),
    decidedThisMonth: reports.filter(
      (r) => r.decidedAt !== null && isSameMonth(parseISO(r.decidedAt), now),
    ).length,
    total: reports.length,
  };
};

const SEARCH_FIELDS: SearchFields<IDamageReport> = (r) => [
  r.product.name,
  r.product.sku,
  r.reportedBy.fullName,
  r.project?.title,
  r.shipment?.name,
  r.description,
];

/**
 * "Malli i dëmtuar": the reports filtered by status (waiting ones first),
 * place and a search box, with a count per status and the summary numbers.
 */
export function useDamagedTab() {
  const { data: reports = [], isLoading, isError } = useDamageReports();
  const [status, setStatus] = useState<ListFilter<DamageStatus>>(
    DamageStatus.REPORTED,
  );
  const [location, setLocation] = useState<DamageLocation | null>(null);
  const [search, setSearch] = useState('');

  const summary = useMemo(() => summarize(reports, new Date()), [reports]);
  const byStatus =
    status === 'ALL' ? reports : reports.filter((r) => r.status === status);
  const term = search.trim().toLowerCase();
  const shown = byStatus.filter(
    (r) =>
      (location === null || r.location === location) &&
      matchesSearch(r, term, SEARCH_FIELDS),
  );
  const statuses = DAMAGE_FILTERS.map((f) => ({
    ...f,
    count:
      f.value === 'ALL'
        ? reports.length
        : reports.filter((r) => r.status === f.value).length,
  }));

  return {
    /** Every report, unfiltered: the open one stays open while filtering. */
    reports,
    shown,
    /** The status alone has nothing (not the search or the place). */
    statusEmpty: byStatus.length === 0,
    status,
    setStatus,
    statuses,
    location,
    setLocation,
    search,
    setSearch,
    summary,
    loading: isLoading,
    failed: isError,
  };
}
