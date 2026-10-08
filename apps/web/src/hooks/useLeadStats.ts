import { differenceInCalendarDays } from 'date-fns';
import { useMemo } from 'react';
import { OPEN_LEAD_STATUSES } from '@/config';
import { LeadStatus, type ILead } from '@/interfaces';

/** The four numbers at the top of the leads page. */
export function useLeadStats(leads: ILead[]) {
  return useMemo(() => {
    const open = leads.filter((l) => OPEN_LEAD_STATUSES.includes(l.status));
    const converted = leads.filter(
      (l) => l.status === LeadStatus.CONVERTED,
    ).length;
    const lost = leads.filter((l) => l.status === LeadStatus.LOST).length;
    const decided = converted + lost;
    const now = new Date();
    return {
      openCount: open.length,
      newThisWeek: leads.filter(
        (l) => differenceInCalendarDays(now, new Date(l.createdAt)) < 7,
      ).length,
      converted,
      lost,
      /** Percent of decided leads that converted; null before any decision. */
      conversionRate: decided ? Math.round((converted / decided) * 100) : null,
      openKw: open.reduce((sum, l) => sum + (l.estimatedKw ?? 0), 0),
    };
  }, [leads]);
}
