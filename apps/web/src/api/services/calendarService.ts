import { apiClient } from '@/api/client';
import type { CalendarEntryPayload, ICalendarItem } from '@/interfaces';

// The company calendar (nestjs-api's /calendar). The server gathers the
// dated things of every module; only entries are stored by the calendar.

/** Everything from `from` to `to` ('yyyy-MM-dd', both included, ≤ 62 days). */
export async function getCalendar(
  from: string,
  to: string,
): Promise<ICalendarItem[]> {
  const { data } = await apiClient.get<ICalendarItem[]>('/calendar', {
    params: { from, to },
  });
  return data;
}

export async function createCalendarEntry(
  payload: CalendarEntryPayload,
): Promise<ICalendarItem> {
  const { data } = await apiClient.post<ICalendarItem>(
    '/calendar/entries',
    payload,
  );
  return data;
}

export async function updateCalendarEntry({
  id,
  payload,
}: {
  id: number;
  payload: Partial<CalendarEntryPayload>;
}): Promise<ICalendarItem> {
  const { data } = await apiClient.patch<ICalendarItem>(
    `/calendar/entries/${id}`,
    payload,
  );
  return data;
}

export async function deleteCalendarEntry(id: number): Promise<void> {
  await apiClient.delete(`/calendar/entries/${id}`);
}
