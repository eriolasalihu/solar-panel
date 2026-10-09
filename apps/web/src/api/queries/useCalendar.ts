import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  createCalendarEntry,
  deleteCalendarEntry,
  getCalendar,
  updateCalendarEntry,
} from '@/api/services';
import { useApiMutation } from './useApiMutation';

// The calendar lives under 'calendar'. Its other items are read live from
// their modules, so those modules' changes show on the next fetch.
const CALENDAR = [['calendar']] as const;

/**
 * The items of the visible range. The previous range stays on screen while
 * the next month or week loads, so the grid doesn't flash empty.
 */
export const useCalendar = (from: string, to: string) =>
  useQuery({
    queryKey: ['calendar', from, to],
    queryFn: () => getCalendar(from, to),
    placeholderData: keepPreviousData,
  });

export const useCreateCalendarEntry = () =>
  useApiMutation({
    mutationFn: createCalendarEntry,
    invalidate: CALENDAR,
    successMessage: (item) => `«${item.title}» u shtua në kalendar.`,
  });

export const useUpdateCalendarEntry = () =>
  useApiMutation({
    mutationFn: updateCalendarEntry,
    invalidate: CALENDAR,
    successMessage: 'Ndryshimet u ruajtën.',
  });

export const useDeleteCalendarEntry = () =>
  useApiMutation({
    mutationFn: deleteCalendarEntry,
    invalidate: CALENDAR,
    successMessage: 'U hoq nga kalendari.',
  });
