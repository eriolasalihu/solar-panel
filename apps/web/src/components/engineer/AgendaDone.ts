import { useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useCalendar } from '@/api/queries';
import { useApiMutation } from '@/api/queries/useApiMutation';
import { updateProjectEvent } from '@/api/services';
import { ProjectEventStatus, type ICalendarItem } from '@/interfaces';
import { toApiDate } from '@/utils';

// Which of today's agenda events are done, and "U krye ✓".
//
// IAgendaItem has no status, but the company calendar lists the same
// ProjectEvents (key "event-<id>") with `done`, so today's calendar says it.
// Marking one done is the projects' PATCH /projects/events/:id; the
// calendar's copy is ticked at once so the row doesn't wait for the refetch.

const eventKey = (id: number) => `event-${id}`;

export function useAgendaDone() {
  const queryClient = useQueryClient();
  const day = toApiDate(new Date());
  const calendarKey = ['calendar', day, day];
  const { data: calendar } = useCalendar(day, day);

  const doneIds = useMemo(() => {
    const ids = new Set<number>();
    for (const item of calendar ?? []) {
      if (item.source === 'PROJECT_EVENT' && item.done) {
        ids.add(Number(item.key.slice('event-'.length)));
      }
    }
    return ids;
  }, [calendar]);

  const mark = useApiMutation({
    mutationFn: (id: number) =>
      updateProjectEvent(id, { status: ProjectEventStatus.DONE }),
    onMutate: async (id: number) => {
      await queryClient.cancelQueries({ queryKey: calendarKey });
      const previous = queryClient.getQueryData<ICalendarItem[]>(calendarKey);
      queryClient.setQueryData<ICalendarItem[]>(calendarKey, (items) =>
        items?.map((item) =>
          item.key === eventKey(id) ? { ...item, done: true } : item,
        ),
      );
      return { previous };
    },
    onError: (_error, _id, context) =>
      queryClient.setQueryData(calendarKey, context?.previous),
    invalidate: [['calendar'], ['engineer'], ['projects']],
    successMessage: 'U shënua e kryer.',
  });

  return {
    doneIds,
    markDone: (id: number) => mark.mutate(id),
    /** The event being saved, for its button's spinner. */
    pendingId: mark.isPending ? (mark.variables ?? null) : null,
  };
}
