import { useMemo } from 'react';
import {
  useContacts,
  useDependencies,
  useMeetings,
  usePartners,
  useProjects,
  useSuppliers,
  useTasks,
} from '@/api/queries';
import { PHASE_BY_KEY, PHASES } from '@/config';
import { DealOutcome } from '@/interfaces';
import { isOverdue } from '@/utils';

const CLIENT_DEALS_SHOWN = 5;
const TASKS_SHOWN = 8;
const WAITS_SHOWN = 3;
const MEETINGS_SHOWN = 3;

/**
 * Everything the Overview shows, loaded and derived in one place so the
 * page itself only lays things out.
 */
export function useDashboardData() {
  const partners = usePartners();
  const suppliers = useSuppliers();
  const contacts = useContacts();
  const projects = useProjects();
  const tasks = useTasks({ open: true });
  const waiting = useDependencies(true);
  const meetings = useMeetings();

  const deals = useMemo(() => {
    const all = projects.data ?? [];
    const open = all.filter((d) => d.outcome === DealOutcome.OPEN);
    return {
      all,
      open,
      wonCount: all.filter((d) => d.outcome === DealOutcome.WON).length,
      pipelineValue: open.reduce((sum, d) => sum + (d.valueEur ?? 0), 0),
      unvaluedCount: open.filter((d) => d.valueEur == null).length,
      ownedCount: open.filter((d) => d.managerId !== null).length,
      // Client phases (5-8), furthest along first.
      client: open
        .filter((d) => PHASE_BY_KEY[d.phase].block === 'CLIENT')
        .sort(
          (a, b) => PHASE_BY_KEY[b.phase].number - PHASE_BY_KEY[a.phase].number,
        )
        .slice(0, CLIENT_DEALS_SHOWN),
      byPhase: PHASES.map((p) => ({
        ...p,
        count: open.filter((d) => d.phase === p.phase).length,
      })).filter((p) => p.count > 0),
    };
  }, [projects.data]);

  const work = useMemo(() => {
    const openTasks = tasks.data ?? [];
    const waits = waiting.data ?? [];
    return {
      openTaskCount: openTasks.length,
      overdueCount: openTasks.filter((t) => isOverdue(t)).length,
      tasksShown: openTasks.slice(0, TASKS_SHOWN),
      waitCount: waits.length,
      // The API returns the longest wait first.
      longestWaitDays: waits[0]?.daysWaiting ?? null,
      waitsShown: waits.slice(0, WAITS_SHOWN),
      recentMeetings: (meetings.data ?? []).slice(0, MEETINGS_SHOWN),
    };
  }, [tasks.data, waiting.data, meetings.data]);

  const network = useMemo(() => {
    const partnerList = partners.data ?? [];
    const supplierList = suppliers.data ?? [];
    const contactList = contacts.data ?? [];
    const withContact = new Set(contactList.map((c) => c.partnerId));
    return {
      partners: partnerList,
      suppliers: supplierList,
      contactCount: contactList.length,
      countries: [...new Set(supplierList.map((s) => s.country))],
      partnersWithContactCount: partnerList.filter((p) => withContact.has(p.id))
        .length,
    };
  }, [partners.data, suppliers.data, contacts.data]);

  return {
    deals,
    work,
    network,
    status: {
      dealsLoading: projects.isLoading,
      tasksLoading: tasks.isLoading,
      waitingLoading: waiting.isLoading,
      networkLoading:
        partners.isLoading || suppliers.isLoading || contacts.isLoading,
      anyError: [
        partners,
        suppliers,
        contacts,
        projects,
        tasks,
        waiting,
        meetings,
      ].some((q) => q.isError),
    },
  };
}
